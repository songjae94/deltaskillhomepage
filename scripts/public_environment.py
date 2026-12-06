"""Build only the browser configuration explicitly permitted for this deployment."""
import hashlib
import json
import os
import re
from pathlib import Path
from urllib.parse import urlsplit

class EnvironmentError(ValueError):
    pass

def require(ok, code):
    if not ok:
        raise EnvironmentError(code)

def read_object(path):
    def unique(pairs):
        obj = {}
        for key, value in pairs:
            require(key not in obj, 'duplicate configuration field')
            obj[key] = value
        return obj
    try:
        data = json.loads(Path(path).read_text(), object_pairs_hook=unique)
    except (OSError, UnicodeError, json.JSONDecodeError):
        raise EnvironmentError('configuration file unreadable') from None
    require(isinstance(data, dict), 'invalid configuration object')
    return data

UI_FIELDS=('SITE_ENVIRONMENT','PREVIEW_SITE_ORIGIN','SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY','PAYMENT_MODE','TOSS_CLIENT_KEY')
PIN_FIELDS={'siteOrigin','supabaseOrigin','dbKeyDigest','paymentKeyDigest'}
ORIGINS=('siteOrigin','apiOrigin','storageOrigin')

def origin(s):
    require(isinstance(s,str) and re.fullmatch(r'https://[a-z0-9.-]+(?::[1-9][0-9]{0,4})?',s), 'invalid HTTPS origin')
    try:
        u = urlsplit(s)
        port = u.port
    except ValueError:
        raise EnvironmentError('invalid HTTPS port') from None
    require(u.hostname and all(re.fullmatch('[a-z0-9]([a-z0-9-]*[a-z0-9])?',p) for p in u.hostname.split('.')), 'invalid hostname')
    require('.' in u.hostname and not u.hostname.endswith(('.localhost','.local')) and not re.fullmatch('[0-9.]+',u.hostname), 'invalid public origin')
    require(port != 443, 'use canonical HTTPS origin')
    return s

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def preview_config(env, trusted):
    website=origin(env.get('PREVIEW_SITE_ORIGIN',''))
    backend=origin(env.get('SUPABASE_URL',''))
    key=env.get('SUPABASE_PUBLISHABLE_KEY','')
    pay_mode=env.get('PAYMENT_MODE','')
    pay_key=env.get('TOSS_CLIENT_KEY','')
    require(re.fullmatch(r'sb_publishable_[A-Za-z0-9_-]{12,}',key), 'preview DB publishable key required')
    require(pay_mode in {'mock','test'}, 'preview payment mode must be mock or test')
    require(isinstance(trusted,dict) and set(trusted)=={'profiles'} and isinstance(trusted['profiles'],list),'approved preview registry required')
    approved=[]
    for profile in trusted['profiles']:
        require(isinstance(profile,dict) and set(profile)==PIN_FIELDS,'invalid preview approval record')
        origin(profile['siteOrigin']);origin(profile['supabaseOrigin'])
        require(isinstance(profile['dbKeyDigest'],str) and re.fullmatch('[a-f0-9]{64}',profile['dbKeyDigest']), 'invalid approved DB key digest')
        require(profile['paymentKeyDigest'] is None or isinstance(profile['paymentKeyDigest'],str) and re.fullmatch('[a-f0-9]{64}',profile['paymentKeyDigest']),'invalid approved payment key digest')
        if profile['siteOrigin']==website and profile['supabaseOrigin']==backend:
            approved.append(profile)
    require(len(approved)==1 and digest(key)==approved[0]['dbKeyDigest'],'preview target or public key is unapproved')
    if pay_mode=='mock':
        require(not pay_key,'mock payment requires an empty payment key')
    else:
        require(re.fullmatch(r'test_ck_[A-Za-z0-9_-]{8,}',pay_key),'test payment public key required')
        require(digest(pay_key)==approved[0]['paymentKeyDigest'],'unapproved test payment key')
    return dict(environment='preview',siteOrigin=website,apiOrigin=backend,storageOrigin=backend,
                dbPublicKey=key,paymentMode=pay_mode,paymentPublicKey=pay_key)

def deployment_origins(public, env):
    if not (env.get('CF_PAGES') or env.get('CF_PAGES_BRANCH') or env.get('CF_PAGES_URL')):
        return [public['siteOrigin']]
    require(env.get('CF_PAGES')=='1', 'trusted Pages build context required')
    alias=urlsplit(public['siteOrigin'])
    branch=env.get('CF_PAGES_BRANCH','')
    labels=alias.hostname.split('.')
    require(len(labels)==4 and labels[-2:]==['pages','dev'] and labels[0]==branch and alias.port is None,'approved branch alias required')
    immutable=origin(env.get('CF_PAGES_URL','').removesuffix('/'))
    deploy=urlsplit(immutable)
    parts=deploy.hostname.split('.')
    require(deploy.port is None and len(parts)==4 and parts[1:]==labels[1:] and re.fullmatch('[0-9a-f]{8,32}',parts[0]) and parts[0]!=branch,'same-project immutable deployment required')
    return [public['siteOrigin'], immutable]

# Never emit the text, value, path or matched substring in errors.
BYPASS = re.compile(r'(?:https?:)?//[a-z0-9-]+\.supabase\.(?:co|in)\b|\b(?:sb_(?:publishable|secret)_|(?:test|live)_(?:ck|sk)_|eyJ[a-z0-9_-]{8,}\.)|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----',re.I)
SECRET_ASSIGNMENT = re.compile(r'''(?:["']?\b(?:service_role_key|supabase_service_role_key|database_url|db_password|payment_secret_key|server_secret)["']?)\s*[:=]\s*["'][^"']+''',re.I)
REMOTE = re.compile(r'(?:https?:)?//([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?=[:/\s\x22\x27<>?#]|$)',re.I)
def audit(stage, denied, allowed):
    for item in stage.rglob('*'):
        if item.is_symlink():
            raise EnvironmentError('unexpected symlink in public build')
        if not item.is_file():
            continue
        name=item.name.lower()
        require(not (name.startswith('.env') or item.suffix.lower() in {'.map','.pem','.key','.p12'}), 'private artifact in public build')
        if item.suffix.lower() not in {'.js','.mjs','.cjs','.html','.htm','.json','.css','.xml','.txt','.svg','.webmanifest'} and name not in {'_headers','_redirects'}:
            continue
        content=item.read_text().lower().replace('\\/','/')
        require(not BYPASS.search(content) and not SECRET_ASSIGNMENT.search(content), 'embedded service endpoint or key in artifact')
        require(not any(h in content for h in denied), 'foreign deployment hostname in artifact')
        # Namespace URIs describe markup; they do not identify runtime services.
        for namespace in ('http://www.w3.org/2000/svg','http://www.w3.org/1999/xlink','http://www.w3.org/1998/math/mathml','http://www.w3.org/1999/xhtml'):
            content=content.replace(namespace,'')
        require(all(host in allowed for host in REMOTE.findall(content)), 'unapproved remote hostname in artifact')

def install_environment(stage, root, environ=None):
    env=os.environ if environ is None else environ
    stage,root=Path(stage),Path(root)
    channel=env.get('SITE_ENVIRONMENT','')
    require(channel in {'dev','preview'}, 'explicit local or preview environment required')
    if env.get('CF_PAGES') or env.get('CF_PAGES_BRANCH'):
        require(channel!='dev','local mock cannot run on Pages')
    if channel=='dev':
        require(not any(env.get(k) for k in UI_FIELDS[1:]), 'dev cannot consume remote settings')
        public={'environment':'dev','paymentMode':'mock'}
    else:
        trusted=read_object(root/'scripts'/'preview-approved-targets.json')
        public=preview_config(env,trusted)
        public['allowedPageOrigins']=deployment_origins(public,env)
    denied=set()
    allowed=set() if channel=='dev' else {urlsplit(public[k]).hostname for k in ORIGINS}
    audit(stage,denied,allowed)
    runtime=(Path(__file__).with_name('public-runtime.js')).read_text()
    mock_source=Path(__file__).with_name('local-mock.js').read_text() if channel=='dev' else 'const mock = null;'
    require(runtime.count('/* LOCAL_MOCK_IMPLEMENTATION */')==1,'mock placeholder invalid')
    runtime=runtime.replace('/* LOCAL_MOCK_IMPLEMENTATION */',mock_source)
    encoded=json.dumps(public,ensure_ascii=True,separators=(',',':'))
    require(runtime.count('/* PUBLIC_CONFIG */ null')==1,'runtime placeholder invalid')
    name='site-environment.js'
    require(not (stage/name).exists(),'runtime path already in use')
    (stage/name).write_text(runtime.replace('/* PUBLIC_CONFIG */ null',encoded))
    connect="'self'" if channel=='dev' else "'self' "+' '.join(sorted({public['apiOrigin'],public['storageOrigin']}))
    policy='connect-src '+connect+"; form-action 'self'; base-uri 'self'"
    if public['paymentMode']=='mock':
        policy+="; script-src 'self' 'unsafe-inline'; frame-src 'self'"
    tag='<meta http-equiv="Content-Security-Policy" content="'+policy+'"><script src="/'+name+'"></script>'
    pages=0
    for page in stage.rglob('*.html'):
        text=page.read_text()
        # Inject before the first page script. Avoid matching <header> or JS strings.
        head=re.search(r'<head(?:\s[^>]*)?>',text,re.I)
        script=re.search(r'<script\b',text,re.I)
        pos=head.end() if head and (not script or head.end()<=script.start()) else 0
        page.write_text(text[:pos]+tag+text[pos:])
        pages+=1
    require(pages>0, 'missing HTML entry')
    headers=stage/'_headers'
    existing=headers.read_text() if headers.exists() else ''
    require(not re.search(r'^\s*Content-Security-Policy\s*:',existing,re.I|re.M),'merge existing enforcing CSP explicitly')
    # Cloudflare Pages applies this common section to all static documents.
    headers.write_text(existing.rstrip()+'\n/*\n  Content-Security-Policy: '+policy+'\n')
    return {'environment':channel,'html_entries':pages,'generated_runtime':1}
