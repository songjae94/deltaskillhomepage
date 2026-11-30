'use strict';
// Pure tests of the actual cleanBody node copier. No page execution/network/DB.
// The tiny DOM supplies already parsed nodes; dress/layout is intentionally outside this test.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const source=fs.readFileSync(path.resolve(__dirname,'../../app/draw-teacher-v59.js'),'utf8');
const M='http://www.w3.org/1998/Math/MathML',H='http://www.w3.org/1999/xhtml';
class Element {
 constructor(namespaceURI,localName,attributes={},children=[]){this.nodeType=1;this.namespaceURI=namespaceURI;this.localName=localName;this.attributes=Object.entries(attributes).map(([name,value])=>({name,value}));this.childNodes=children;}
 get textContent(){return this.childNodes.map(n=>n.textContent).join('');}
 getAttribute(name){return this.attributes.find(a=>a.name===name)?.value??null;}
 hasAttribute(name){return this.getAttribute(name)!==null;}
 setAttribute(name,value){const a=this.attributes.find(a=>a.name===name);if(a)a.value=value;else this.attributes.push({name,value});}
 append(...children){this.childNodes.push(...children);}
 querySelector(tag){for(const child of this.childNodes){if(child.localName===tag)return child;const match=child.querySelector?.(tag);if(match)return match;}return null;}
}
const text=data=>({nodeType:3,data,get textContent(){return this.data;}});
const math=(tag,children=[],attributes={})=>new Element(M,tag,attributes,children);
function copier(nodes,originalWhitelist=false,solution=false){
 const declarations=['HTML_NS','htmlTags','mathTags','mathAttrs','keepClass'].map(name=>source.match(new RegExp('  const '+name+'[^\\n]+'))?.[0]).join('\n');
 assert.ok(declarations.includes('const mathTags'));
 const begin=source.indexOf('  function cleanBody('),end=source.indexOf('  // Our own presentation hooks only:',begin);
 const document={createElement:tag=>tag==='template'?{set innerHTML(_value){this.content={childNodes:nodes};}}:new Element(H,tag),createElementNS:(ns,tag)=>new Element(ns,tag),createTextNode:text};
 const ctx=vm.createContext({document,Node:{TEXT_NODE:3,COMMENT_NODE:8,ELEMENT_NODE:1}});
 vm.runInContext((originalWhitelist?declarations.replace('mpadded mphantom','mpadded'):declarations)+'\nfunction dress(){}\n'+source.slice(begin,end)+'\nthis.run=cleanBody;',ctx);
 return ctx.run('private fixture held in memory',solution);
}
const hash=value=>createHash('sha256').update(value).digest('hex');
// Namespace URI is compared explicitly; cleanBody intentionally consumes redundant xmlns attributes.
const tree=node=>node.nodeType===3?['text',node.data]:[node.namespaceURI,node.localName,node.attributes.filter(a=>a.name!=='xmlns').map(a=>[a.name,a.value]),node.childNodes.map(tree)];
const phantom=()=>math('math',[math('mrow',[math('mi',[text('x')]),math('mphantom',[math('mfrac',[math('mn',[text('1')]),math('mi',[text('y')])])])])]);
test('standard MathML mphantom is preserved with its namespace and all hidden children',()=>{
 const input=phantom(),output=copier([input]).childNodes[0];
 assert.equal(hash(JSON.stringify(tree(output))),hash(JSON.stringify(tree(input))));
 assert.equal(output.querySelector('mphantom').namespaceURI,M);
 assert.throws(()=>copier([input],true),/render/);
});
const staging=process.env.R3_CANONICAL_STAGING;
test('exact six canonical staging rows: all 24 bodies pass; text/math/annotation hashes preserved',{skip:!staging},()=>{
 const before=hash(fs.readFileSync(staging));
 const py=String.raw`import json,sys
from html.parser import HTMLParser
H='http://www.w3.org/1999/xhtml';M='http://www.w3.org/1998/Math/MathML'
class Parse(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=True);self.root={'kids':[]};self.stack=[self.root]
 def handle_starttag(self,tag,attrs):
  ns=M if tag=='math' or self.stack[-1].get('ns')==M else H
  n={'ns':ns,'tag':tag,'attrs':dict(attrs),'kids':[]};self.stack[-1]['kids'].append(n)
  if tag not in ('br','img','hr','wbr','meta','link','input'):self.stack.append(n)
 def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs);self.handle_endtag(tag)
 def handle_endtag(self,tag):
  if self.stack[-1].get('tag')==tag:self.stack.pop()
 def handle_data(self,text):self.stack[-1]['kids'].append({'text':text})
rows=json.load(open(sys.argv[1]));out=[]
for r in rows:
 bodies=[]
 for edition in ('original','revised'):
  b=json.loads(r['ingest_payload'][edition+'_body_text'])
  for field in ('question_html','solution_html'):
   p=Parse();p.feed(b[field]);bodies.append({'solution':field=='solution_html','nodes':p.root['kids'],'phantom':'<mphantom' in b[field]})
 out.append({'render_id':r['render_id'],'bodies':bodies})
print(json.dumps(out,ensure_ascii=False))`;
 const fixtures=JSON.parse(execFileSync('python3',['-c',py,staging],{encoding:'utf8',maxBuffer:8*1024*1024}));
 assert.equal(fixtures.length,6);assert.equal(fixtures.map(x=>x.render_id).sort((a,b)=>a-b).join(','),'1847,2251,2252,2373,2618,2855');
 const decode=x=>'text'in x?text(x.text):new Element(x.ns,x.tag,x.attrs,x.kids.map(decode));
 const all=(nodes,tag)=>nodes.flatMap(n=>n.nodeType===1?[...(n.localName===tag?[n]:[]),...all(n.childNodes,tag)]:[]);
 let passed=0,oldPhantomRejects=0;
 for(const fixture of fixtures)for(const body of fixture.bodies){
  const input=body.nodes.map(decode),output=copier(input,false,body.solution).childNodes;
  assert.equal(hash(output.map(n=>n.textContent).join('')),hash(input.map(n=>n.textContent).join('')));
  assert.equal(hash(JSON.stringify(all(output,'math').map(tree))),hash(JSON.stringify(all(input,'math').map(tree))));
  assert.equal(hash(all(output,'annotation').map(n=>n.textContent).join('\n')),hash(all(input,'annotation').map(n=>n.textContent).join('\n')));
  if(body.phantom){assert.throws(()=>copier(input,true,body.solution),/render/);oldPhantomRejects++;}
  passed++;
 }
 assert.equal(passed,24);assert.equal(oldPhantomRejects,7);assert.equal(hash(fs.readFileSync(staging)),before);
});
test('canonical TeX annotation survives unchanged; existing canonical renderer still uses it',()=>{
 const input=math('math',[math('semantics',[math('mphantom',[math('mi',[text('x')])]),math('annotation',[text('\\phantom{x}')],{encoding:'application/x-tex'})])]);
 const output=copier([input]).childNodes[0];
 assert.equal(hash(output.querySelector('annotation').textContent),hash(input.querySelector('annotation').textContent));
 const renderer=fs.readFileSync(path.resolve(__dirname,'../../app/math-render-v23.js'),'utf8');
 assert.match(renderer,/annotation\[encoding="application\/x-tex"\]/);assert.match(renderer,/canonicalHTML\(source,display,standalone\)/);
});
test('HTML mphantom and unknown MathML elements remain forbidden',()=>{
 for(const node of [new Element(H,'mphantom',{},[text('x')]),math('script',[text('x')]),math('unknown',[text('x')])])assert.throws(()=>copier([node]),/render/);
});
test('phantom style, events, href and nonexisting attributes remain forbidden',()=>{
 for(const attrs of [{style:'visibility:visible'},{onclick:'bad()'},{href:'https://example.test'},{bogus:'1'}])assert.throws(()=>copier([math('math',[math('mphantom',[text('x')],attrs)])]),/render/);
});
test('existing MathML attribute constraints remain enforced',()=>{
 assert.throws(()=>copier([math('math',[math('mphantom',[text('x')],{scriptlevel:'99'})])]),/render/);
 assert.throws(()=>copier([math('math',[math('annotation',[text('x')],{encoding:'text/html'})])]),/render/);
 const output=copier([math('math',[math('mphantom',[text('x')],{displaystyle:'true',scriptlevel:'1'})])]);
 assert.equal(output.querySelector('mphantom').getAttribute('scriptlevel'),'1');
});
test('existing solution-class exclusion is not bypassed by phantom support',()=>{
 assert.throws(()=>copier([math('math',[math('mphantom',[text('x')],{class:'solution'})])]),/render/);
});
const root=process.env.R3_PRIVATE_RENDER_ROOT;
test('six private revised fixtures are identified without relaxing unsupported spacing attributes',{skip:!root},()=>{
 // No source text, answers, row IDs or AST are printed. Failure comparisons contain hashes only.
 const py=String.raw`import pathlib,re,xml.etree.ElementTree as E,json
root=pathlib.Path(__import__('sys').argv[1]);out=[]
def node(e):
 ns,tag=e.tag[1:].split('}',1) if e.tag.startswith('{') else ('',e.tag)
 kids=[]
 if e.text:kids.append({'text':e.text})
 for c in e:
  kids.append(node(c))
  if c.tail:kids.append({'text':c.tail})
 return {'ns':ns,'tag':tag,'attrs':e.attrib,'kids':kids}
for p in sorted(root.glob('revised-*.html')):
 html=p.read_text()
 if '<mphantom' not in html:continue
 nodes=[node(E.fromstring(m)) for m in re.findall(r'<math\b.*?</math>',html,re.S)]
 out.append(nodes)
print(json.dumps(out,ensure_ascii=False))`;
 const fixtures=JSON.parse(execFileSync('python3',['-c',py,root],{encoding:'utf8',maxBuffer:8*1024*1024}));
 assert.equal(fixtures.length,6);
 const decode=x=>'text'in x?text(x.text):new Element(x.ns,x.tag,x.attrs,x.kids.map(decode));
 for(const fixture of fixtures){
  const inputs=fixture.map(decode);assert.ok(inputs.some(n=>n.querySelector('mphantom')));
  assert.throws(()=>copier(inputs,true),/render/);
  // Raw KaTeX exports can also contain mpadded.width / mo.lspace / mspace.width.
  // Those attributes are still outside cleanBody's contract. Do not silently strip them here.
  const allowed=new Set(source.match(/const mathAttrs = new Set\('([^']+)'/)[1].split(' '));allowed.add('class');
  const unsupported=node=>node.nodeType===1&&(node.attributes.some(a=>!allowed.has(a.name))||node.childNodes.some(unsupported));
  if(inputs.some(unsupported))assert.throws(()=>copier(inputs),/render/);
  else {
    const output=copier(inputs).childNodes;
    assert.equal(hash(JSON.stringify(output.map(tree))),hash(JSON.stringify(inputs.map(tree))));
  }
 }
});
