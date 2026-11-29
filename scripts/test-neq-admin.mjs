// Local synthetic admin render tests. No existing Chrome session or production API.
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
let server,browser,base;
before(async()=>{
 server=http.createServer(async(req,res)=>{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const data=await fs.readFile(file);res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'chrome',headless:true});
});
after(async()=>{await browser?.close();await new Promise(resolve=>server?.close(resolve));});
function fixture(){
 const tex=[String.raw`a\neq b`,String.raw`x\notin A`,String.raw`u\not\equiv v`];
 const math=s=>'<math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow></mrow><annotation encoding="application/x-tex">'+s+'</annotation></semantics></math>';
 const body={question_html:tex.map(math).join(''),solution_html:tex.map(math).join(''),answer:tex.map(s=>'\\('+s+'\\)').join(' · ')};
 return {item_id:'synthetic-neq-only',book:'synthetic-book',unit:'synthetic-unit',stage:1,n:1,fix_state:'미수정',round:1,verdict:0,machine:[],worker:[],pics:0,history:[],...body,
  revision:{round:2,...body},review_binding:{version_sha:'c'.repeat(64),original_sha:'a'.repeat(64),target:'revision',source_binding_sha:'d'.repeat(64)},delivery:{status:'pending',services:{study:false,time_attack:false,draw:false}}};
}
for(const url of ['/work/judge/index.html','/review-d7q4m2/index.html'])test('legacy neq integration '+url+' preserves source/binding and marks only six exact overlays',async t=>{
 const context=await browser.newContext({viewport:{width:1440,height:1100}});t.after(()=>context.close());
 await context.addInitScript(()=>{
  localStorage.setItem('dsj.token',JSON.stringify({token:'synthetic-token',reviewer:'합성 검토자',exp:Date.now()+600000}));localStorage.setItem('dsj.queue','[]');
  const source=d=>JSON.stringify({question_html:d.question_html,solution_html:d.solution_html,answer:d.answer,revision:d.revision,review_binding:d.review_binding});
  const originalFetch=window.fetch.bind(window);
  window.fetch=async(...args)=>{const response=await originalFetch(...args),read=response.json.bind(response);response.json=async()=>{const dto=await read();if(dto?.review_binding){window.__neqDto=dto;window.__neqBefore=source(dto);}return dto;};return response;};
 });
 const page=await context.newPage(),data=fixture(),calls=[];
 await page.route('**/functions/v1/item-judge',async route=>{
  const body=route.request().postDataJSON();calls.push(body);
  if(body.action==='list'){await route.fulfill({json:{book:data.book,unit:data.unit,items:[{item_id:data.item_id,n:1,verdict:0,fix_state:'미수정',round:1,machine:false,sample:false}]}});return;}
  if(body.action==='item'){await route.fulfill({json:data});return;}
  await route.fulfill({status:400,json:{error:'unexpected_synthetic_action'}});
 });
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
 await page.goto(base+url+'#unit/synthetic-book/synthetic-unit?f=all');await page.locator('#jb-review-target').waitFor();
 const result=await page.evaluate(()=>{
  const root=document.querySelector('.jb-papers'),dto=window.__neqDto;
  const source=JSON.stringify({question_html:dto.question_html,solution_html:dto.solution_html,answer:dto.answer,revision:dto.revision,review_binding:dto.review_binding});
  const annotations=[...root.querySelectorAll('annotation')].map(n=>n.textContent);
  const groups=[...root.querySelectorAll('.katex')].map(n=>({tex:n.querySelector('annotation')?.textContent,count:n.querySelectorAll('.ds-neq-slash-v1').length}));
  const matrices=[...root.querySelectorAll('.ds-neq-slash-v1')].map(n=>new DOMMatrixReadOnly(getComputedStyle(n).transform).d);
  const locations=[...root.querySelectorAll('.jb-paper')].map(p=>['[data-q]','[data-s]','[data-answer]'].map(s=>p.querySelectorAll(s+' .ds-neq-slash-v1').length));
  const strip=r=>r.querySelectorAll('.ds-neq-slash-v1').forEach(n=>n.classList.remove('ds-neq-slash-v1'));
  const clone=root.cloneNode(true);strip(clone);const baseline=clone.innerHTML;
  strip(root);const count=window.DSNeqPresentationV1.mark(root),again=window.DSNeqPresentationV1.mark(root);
  const after=root.cloneNode(true);strip(after);
  return {count,again,locations,matrices,groups,sourceUnchanged:source===window.__neqBefore,binding:dto.review_binding,markupUnchanged:after.innerHTML===baseline,annotationUnchanged:JSON.stringify(annotations)===JSON.stringify([...root.querySelectorAll('annotation')].map(n=>n.textContent))};
 });
 assert.equal(result.count,6);assert.equal(result.again,0);assert.deepEqual(result.locations,[[1,1,1],[1,1,1]]);assert.equal(result.matrices.length,6);assert(result.matrices.every(x=>Math.abs(x-.68)<1e-8));
 for(const [command,markers] of [[String.raw`\neq`,1],[String.raw`\notin`,0],[String.raw`\not\equiv`,0]]){
  const matches=result.groups.filter(g=>g.tex?.includes(command));assert.equal(matches.length,6);assert(matches.every(g=>g.count===markers));
 }
 assert(result.sourceUnchanged&&result.markupUnchanged&&result.annotationUnchanged);assert.deepEqual(result.binding,data.review_binding);
 await page.evaluate(()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('online'));});
 assert(!calls.some(c=>c.action==='verdict'||c.action==='repair_verdict'));assert.deepEqual(calls.map(c=>c.action),['list','item']);
});
