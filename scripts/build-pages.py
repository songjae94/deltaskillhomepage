"""Reproduce the reviewed static snapshot; never serialize service environment values."""
from pathlib import Path
from urllib.parse import urlsplit
import hashlib,json,os,re,shutil,sys
ROOT=Path(__file__).resolve().parents[1]
BRANCH='g3-full-review'
ORIGIN_SHA256='cdf74feff6caf68b83a925b0aece936591837b98639a71ffee6af606d9524340'
def require(ok,message):
    if not ok:raise ValueError(message)
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
    require(os.environ.get('CF_PAGES')=='1','Cloudflare preview context required')
    require(os.environ.get('CF_PAGES_BRANCH')==BRANCH,'Dedicated review branch required')
    require(os.environ.get('SITE_ENVIRONMENT')=='preview','Preview environment required')
    require(os.environ.get('PAYMENT_MODE')=='mock','Mock payment mode required')
    alias=os.environ.get('PREVIEW_SITE_ORIGIN','')
    if re.fullmatch(r'https://pages-preview\.[a-z0-9-]+\.pages\.dev',alias):
        alias='https://'+BRANCH+'.'+alias.split('.',1)[1]
    require(hashlib.sha256(alias.encode()).hexdigest()==ORIGIN_SHA256,'Review origin fingerprint mismatch')
    host=urlsplit(alias).hostname
    where=os.environ.get('CF_PAGES_URL','').removesuffix('/')
    parsed=urlsplit(where);parts=(parsed.hostname or '').split('.')
    require(len(parts)==4 and re.fullmatch(r'[0-9a-f]{8,32}',parts[0]) and parts[1:]==host.split('.')[1:] and where=='https://'+'.'.join(parts),'Same-project immutable origin required')
    base=ROOT/'public';manifest=json.loads((ROOT/'artifact-manifest.json').read_text())
    require(not any(x.is_symlink() for x in base.rglob('*')),'Symlink is not allowed')
    actual={str(x.relative_to(base)):digest(x) for x in base.rglob('*') if x.is_file()}
    require(actual==manifest,'Reviewed artifact fingerprint mismatch')
    for name in manifest:
        require(not Path(name).is_absolute() and '..' not in Path(name).parts,'Invalid artifact path')
    runtime=(base/'site-environment.js').read_text()
    matched=re.search(r'Object\.freeze\((\{[^\n]+\})\);',runtime)
    require(matched is not None,'Runtime config not found')
    config=json.loads(matched.group(1))
    require(config==dict(environment='preview',profile=BRANCH,siteOrigin=alias,allowedPageOrigins=[alias],paymentMode='mock'),'Reviewed runtime must match reserved alias and mock-only config')
    out=ROOT/'dist'
    require(not out.is_symlink(),'Output symlink is not allowed')
    if out.exists():shutil.rmtree(out)
    shutil.copytree(base,out)
    require({str(x.relative_to(out)):digest(x) for x in out.rglob('*') if x.is_file()}==manifest,'Output mismatch')
    print(json.dumps({'result':'PASS','files':len(manifest),'profile':BRANCH,'service_environment_serialized':False}))
if __name__=='__main__':
    try:main()
    except Exception as exc:
        print('Build rejected: '+str(exc),file=sys.stderr);sys.exit(1)
