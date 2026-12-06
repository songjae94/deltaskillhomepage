#!/usr/bin/env python3
"""Build a bounded order-screen demonstration, with no remote service configuration."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlsplit, urljoin
from html.parser import HTMLParser
from public_environment import audit, require, origin, deployment_origins

ROOT = Path(__file__).resolve().parent.parent
FONT = '/assets/vendor/pretendard-1.3.9/pretendard.css'
REMOVED_SCRIPTS = {'/auth.js'}
ENTRY = ['orders/index.html', '404.html']
POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; frame-src 'self'; form-action 'none'; object-src 'none'; base-uri 'self'; worker-src 'none'"

class Tags(HTMLParser):
    def __init__(self):
        super().__init__(); self.refs = []
    def handle_starttag(self, tag, pairs):
        a = dict(pairs)
        if tag in {'script', 'img', 'source', 'video', 'audio', 'iframe'} and a.get('src'):
            self.refs.append(a['src'])
        if a.get('poster'): self.refs.append(a['poster'])
        if tag == 'link' and a.get('rel') in {'stylesheet', 'icon', 'apple-touch-icon', 'preload'}:
            self.refs.append(a.get('href', ''))

def transform(text):
    def script(m):
        p = Tags(); p.feed(m.group())
        return '' if any(urlsplit(s).path in REMOVED_SCRIPTS for s in p.refs) else m.group()
    text = re.sub(r'<script\b[^>]*>.*?</script\s*>', script, text, flags=re.S|re.I)
    def tag(m):
        raw = m.group()
        attrs = dict(re.findall(r'([\w:-]+)\s*=\s*[\"\x27]([^\"\x27]*)[\"\x27]', raw))
        external = any(v.startswith(('https://','http://','//')) for v in attrs.values())
        if not external: return raw
        if raw.lower().startswith('<link'):
            if attrs.get('rel') == 'stylesheet':
                require('pretendard@v1.3.9/' in attrs.get('href',''), 'unreviewed external stylesheet')
                return '<link rel="stylesheet" href="'+FONT+'">'
            require(attrs.get('rel') in {'canonical','preconnect','dns-prefetch'}, 'external asset not reviewed')
            return ''
        if raw.lower().startswith('<meta'): return ''
        if raw.lower().startswith('<a '):
            # Keep visible text and styling; the isolated demonstration has no external navigation.
            return re.sub(r'\bhref\s*=\s*([\"\x27]).*?\1', 'aria-disabled="true"',raw,flags=re.S)
        return raw
    return re.sub(r'<(?:link|meta|a)\b[^>]*>', tag, text, flags=re.I)

def dependencies(path, text):
    refs=[]
    if path.endswith('.html'):
        parser=Tags(); parser.feed(text); refs += parser.refs
    if path.endswith(('.html','.css')):
        refs += re.findall(r'url\(\s*[\"\x27]?([^\)\"\x27]+)',text)
        refs += re.findall(r'@import\s+[\"\x27]([^\"\x27]+)',text)
    result=[]
    for ref in refs:
        if ref.startswith(('data:','#')): continue
        require(not urlsplit(ref).netloc and not urlsplit(ref).scheme,'external asset dependency')
        normalized=urlsplit(urljoin('/'+path, ref)).path.lstrip('/')
        require(normalized and '..' not in Path(normalized).parts,'invalid dependency')
        result.append(normalized)
    return result

def build(cloudflare=False):
    # No SUPABASE/TOSS setting is read, compared, copied or serialized in this mode.
    config={'environment':'preview-mock','paymentMode':'mock'}
    if cloudflare:
        require(os.environ.get('CF_PAGES')=='1' and os.environ.get('CF_PAGES_BRANCH')=='g3-orders-review','protected preview branch required')
        immutable=origin(os.environ.get('CF_PAGES_URL','').removesuffix('/'))
        labels=urlsplit(immutable).hostname.split('.')
        require(len(labels)==4 and labels[-2:]==['pages','dev'],'Pages build origin required')
        alias='https://g3-orders-review.'+'.'.join(labels[1:])
        config.update(siteOrigin=alias,allowedPageOrigins=deployment_origins({'siteOrigin':alias},os.environ))
    else:
        require(not any(os.environ.get(k) for k in ['CF_PAGES','CF_PAGES_BRANCH','CF_PAGES_URL']),'local build cannot impersonate Pages')
        config.update(localMock=True)
    stage=Path(tempfile.mkdtemp(prefix='.protected-mock-',dir=ROOT)); seen=set()
    try:
        pending=ENTRY.copy()
        while pending:
            path=pending.pop()
            if path in seen: continue
            require(path not in {'auth.js','pay-config.json'} and not re.search(r'bank|catalog|runtime-|public-data|\.pdf$|^admin/|^work/|^hq/',path),'private or unreviewed dependency')
            src=ROOT/path
            require(src.is_file() and not src.is_symlink() and src.resolve().is_relative_to(ROOT),'missing or unsafe dependency')
            seen.add(path); target=stage/path; target.parent.mkdir(parents=True,exist_ok=True)
            if src.suffix in {'.html','.css','.js'}:
                text=src.read_text()
                if src.suffix=='.html': text=transform(text)
                if src.suffix=='.css':
                    text=re.sub(r'/\*.*?\*/','',text,flags=re.S)
                    text=re.sub(r'@import\s+url\([^;]*pretendard@v1\.3\.9/[^;]*\);', '@import url('+FONT+');', text)
                target.write_text(text); pending += dependencies(path,text)
            else: shutil.copyfile(src,target)
        # No root index: / remains unprovided and uses the custom 404, never the order screen.
        audit(stage,set(),set())
        runtime=(ROOT/'scripts/protected-mock-runtime.js').read_text()
        require(runtime.count('/* MOCK_CONFIG */ null')==1,'mock config marker')
        runtime=runtime.replace('/* MOCK_CONFIG */ null',json.dumps(config,separators=(',',':')))
        (stage/'site-environment.js').write_text(runtime)
        (stage/'_test-assets').mkdir();(stage/'_test-assets/fixture.txt').write_text('SYNTHETIC FIXTURE ONLY\nNo customer, curriculum or paid content.\n')
        for page in stage.rglob('*.html'):
            text=page.read_text(); text=re.sub(r'(<head\b[^>]*>)',r'\1<meta http-equiv="Content-Security-Policy" content="'+POLICY+'"><script src="/site-environment.js"></script>',text,count=1,flags=re.I)
            page.write_text(text)
        # Preserve the upstream license verbatim; it is not executable and is not a hostname allowlist.
        license_path='assets/vendor/pretendard-1.3.9/LICENSE.txt'
        shutil.copyfile(ROOT/license_path,stage/license_path)
        (stage/'_headers').write_text('/*\n  Content-Security-Policy: '+POLICY+'\n  X-Content-Type-Options: nosniff\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n')
        out=ROOT/'dist'
        require(not out.is_symlink(),'unsafe dist')
        if out.exists(): shutil.rmtree(out)
        stage.rename(out)
        report={'scope':'protected-mock-orders-only','source_files':len(seen),'files':len([p for p in out.rglob('*') if p.is_file()]),'real_key_serialization':0,'server_calls':0,'homepage_included':False,'real_api_verified':False,'cloudflare_context':cloudflare,'routes':['/orders/'],'root_provided':False,'unimplemented_navigation':'all other page destinations','source_paths':sorted(seen)}
        (ROOT/'dist-mock-audit.json').write_text(json.dumps(report,indent=2)+'\n')
        print(json.dumps({k:v for k,v in report.items() if k!='source_paths'}))
    finally:
        if stage.exists(): shutil.rmtree(stage)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--cloudflare',action='store_true');args=p.parse_args();build(args.cloudflare)
