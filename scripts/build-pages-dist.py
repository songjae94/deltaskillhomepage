#!/usr/bin/env python3
"""Package reviewed individual public files; never publish the repository root."""
import hashlib
import json
import os
import posixpath
import re
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent.parent
BLOCKED = {'docs', 'scripts', 'node_modules', 'work', '_dev', 'admin', 'pilot', 'pilot2', 'next-58c3'}
SUFFIXES = {'.html', '.css', '.js', '.json', '.svg', '.png', '.webp', '.jpg', '.jpeg', '.gif', '.woff', '.woff2', '.ttf', '.ico', '.mp4', '.webm', '.pdf', '.xml', '.txt'}


def checked_path(raw):
    if not isinstance(raw, str):
        raise ValueError('Disallowed public path')
    path = PurePosixPath(raw)
    if (not isinstance(raw, str) or str(path) != raw or path.is_absolute()
            or any(p in {'..', '.'} or p.startswith('.') for p in path.parts)
            or '\\' in raw or ':' in raw or not path.parts
            or path.parts[0] in BLOCKED
            or path.parts[0].startswith(('review-', 'judge-'))
            or path.name in {'CNAME', '_redirects', '_headers', '_worker.js'}
            or path.suffix.lower() not in SUFFIXES):
        raise ValueError('Disallowed public path')
    source = ROOT
    for part in path.parts:
        source = source / part
        if source.is_symlink():
            raise ValueError('Symlink in public path')
    if not source.is_file() or not source.resolve().is_relative_to(ROOT):
        raise ValueError('Missing public file')
    return source


class RequiredAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        for key, value in attributes.items():
            if value and (key in {'src', 'poster'} or (tag == 'link' and key == 'href'
                    and attributes.get('rel') in {'stylesheet', 'icon', 'preload'})):
                self.references.append(value)


def check_static_dependencies(paths):
    for raw in paths:
        suffix = Path(raw).suffix.lower()
        if suffix not in {'.html', '.css'}:
            continue
        text = checked_path(raw).read_text()
        if suffix == '.html':
            parser = RequiredAssets()
            parser.feed(text)
            references = parser.references
        else:
            references = [match.group(1).strip(' \"\'') for match in re.finditer(r'url\(([^)]+)\)', text)]
        for reference in references:
            url = urlsplit(reference)
            if url.scheme or url.netloc or not url.path:
                continue
            path = unquote(url.path)
            relative = posixpath.normpath(path.lstrip('/') if path.startswith('/')
                                         else posixpath.join(posixpath.dirname(raw), path))
            if path.endswith('/'):
                relative = posixpath.join(relative, 'index.html')
            if relative not in paths:
                raise ValueError('Required static dependency outside public manifest: ' + relative)


def main():
    if ('CF_PAGES' in os.environ or 'CF_PAGES_BRANCH' in os.environ) and os.environ.get('CF_PAGES_BRANCH') != 'pages-preview':
        raise SystemExit('Only pages-preview may build on Pages')
    major = subprocess.check_output(['node', '-p', 'process.versions.node.split(".")[0]'], text=True).strip()
    if major != '22':
        raise SystemExit('Node 22 required')
    for script in ['build-app-runtime.py', 'build-home-entry.py']:
        subprocess.run(['python3', str(ROOT / 'scripts' / script)], check=True)
    data = json.loads((ROOT / 'scripts/pages-public-files.json').read_text())
    entries = data['files']
    paths = [entry['path'] for entry in entries]
    if len(set(paths)) != len(paths) or 'index.html' not in paths:
        raise ValueError('Invalid public manifest')
    for entry in entries:
        checked_path(entry['path'])
        if entry['path'] != 'index.html' and entry['from'] not in paths:
            raise ValueError('Missing dependency provenance')
    check_static_dependencies(set(paths))
    output = ROOT / 'dist'
    if output.is_symlink() or (output.exists() and not output.is_dir()):
        raise ValueError('Unsafe output path')
    staging = Path(tempfile.mkdtemp(prefix='.pages-build-', dir=ROOT))
    audit = []
    try:
        for entry in entries:
            raw = entry['path']
            source = checked_path(raw)
            target = staging / raw
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
            src_hash = hashlib.sha256(source.read_bytes()).hexdigest()
            dst_hash = hashlib.sha256(target.read_bytes()).hexdigest()
            if src_hash != dst_hash:
                raise ValueError('Copy hash mismatch')
            audit.append({'path': raw, 'bytes': target.stat().st_size, 'source_sha256': src_hash, 'dist_sha256': dst_hash})
        if output.exists():
            shutil.rmtree(output)
        staging.rename(output)
    finally:
        if staging.exists():
            shutil.rmtree(staging)
    (ROOT / 'dist-audit.json').write_text(json.dumps({'files': audit, 'file_count': len(audit), 'excluded': sorted(BLOCKED | {'CNAME', '_redirects', '_headers', '_worker.js'})}, indent=2) + '\n')
    print(json.dumps({'output': 'dist', 'files': len(audit), 'hash_mismatches': 0}))


if __name__ == '__main__':
    main()
