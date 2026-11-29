// Synthetic item-judge responses only. Existing queue behavior is isolated in fresh contexts.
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
const binding=target=>({version_sha:(target==='revision'?'c':'a').repeat(64),original_sha:'a'.repeat(64),target,source_binding_sha:'d'.repeat(64)});
function item(target='original'){
 return {item_id:'synthetic-item-a',book:'synthetic-book',unit:'synthetic-unit',stage:1,n:1,fix_state:'미수정',round:1,verdict:0,machine:[],worker:[],pics:0,history:[],
  question_html:'<p>합성 원판 문제</p>',solution_html:'<p>합성 원판 해설</p>',answer:'합성 정답',
  revision:target==='revision'?{round:2,question_html:'<p>합성 수정판 문제</p>',solution_html:'<p>합성 수정판 해설</p>',answer:'합성 수정 정답'}:null,
  review_binding:target?binding(target):null,delivery:{status:'pending',services:{study:false,time_attack:false,draw:false}}};
}
async function open(t,{data=item(),queue=[],verdict}={}){
 const context=await browser.newContext({viewport:{width:1440,height:1100}});t.after(()=>context.close());
 await context.addInitScript(({queue})=>{
  localStorage.setItem('dsj.token',JSON.stringify({token:'synthetic-token',reviewer:'합성 검토자',exp:Date.now()+600000}));
  localStorage.setItem('dsj.queue',JSON.stringify(queue));
 },{queue});
 const page=await context.newPage(),calls=[];
 await page.route('**/functions/v1/item-judge',async route=>{
  const body=route.request().postDataJSON();calls.push(body);
  if(body.action==='list'){await route.fulfill({json:{book:data.book,unit:data.unit,items:[{item_id:data.item_id,n:1,verdict:0,fix_state:'미수정',round:1,machine:false,sample:false}]}});return;}
  if(body.action==='item'){await route.fulfill({json:structuredClone(data)});return;}
  if(body.action==='verdict'){
   if(verdict){await verdict(route,body);return;}
   await route.fulfill({json:{verdict:body.verdict,fix_state:'통과',round:1,delivery:{status:'pending',services:{study:false,time_attack:false,draw:false}}}});return;
  }
  await route.fulfill({status:400,json:{error:'synthetic_unsupported'}});
 });
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
 await page.goto(base+'/work/judge/index.html#unit/synthetic-book/synthetic-unit?f=all');
 await page.locator('#jb-review-target').waitFor();
 return {page,calls,data};
}
test('original verdict sends only the exact server review binding and separates pending delivery',async t=>{
 const {page,calls,data}=await open(t);
 assert((await page.locator('#jb-review-target').textContent()).includes('판정 대상: 원판'));
 assert(!calls.some(c=>c.action==='verdict'));
 await page.locator('[data-v="1"]').click();
 await page.waitForFunction(()=>document.getElementById('jb-sync').textContent.includes('판정 저장됨'));
 const request=calls.find(c=>c.action==='verdict');assert.deepEqual(request.review_binding,data.review_binding);
 assert((await page.locator('#jb-sync').textContent()).includes('서비스 연결 대기'));
 assert(!(await page.locator('#jb-sync').textContent()).includes('3서비스 연결 완료'));
});
test('revision target is visibly distinct and its exact source/revision hashes are sent',async t=>{
 const {page,calls,data}=await open(t,{data:item('revision')});
 assert((await page.locator('#jb-review-target').textContent()).includes('판정 대상: 수정판'));
 assert((await page.locator('.jb-paper').nth(1).textContent()).includes('수정판 · 판정 대상'));
 await page.locator('[data-v="1"]').click();
 await page.waitForFunction(()=>document.getElementById('jb-sync').textContent.includes('판정 저장됨'));
 assert.deepEqual(calls.find(c=>c.action==='verdict').review_binding,data.review_binding);
});
test('missing binding and unavailable revision target cannot create a judgment',async t=>{
 for(const data of [item(null),{...item('original'),review_binding:binding('revision')}]){
  const {page,calls}=await open(t,{data});
  assert((await page.locator('#jb-review-target').textContent()).includes('미확인'));
  assert(await page.locator('[data-v="1"]').isDisabled());
  await page.keyboard.press('1');await page.waitForTimeout(30);
  assert(!calls.some(c=>c.action==='verdict'));
 }
});
test('legacy unbound queue is retained without sending and does not block bound queued jobs',async t=>{
 const queue=[{item_id:'legacy-synthetic',client_id:'legacy-id',verdict:1},{item_id:'bound-synthetic',client_id:'bound-id',verdict:1,review_binding:binding('original')}];
 const {page,calls}=await open(t,{queue});
 await page.waitForFunction(()=>document.getElementById('jb-sync').textContent.includes('판정 저장됨'));
 assert.equal(calls.filter(c=>c.action==='verdict').length,1);assert.equal(calls.find(c=>c.action==='verdict').client_id,'bound-id');
 assert((await page.locator('#jb-sync').textContent()).includes('정확한 판본 재확인 1건'));
 const remaining=await page.evaluate(()=>JSON.parse(localStorage.getItem('dsj.queue')));
 assert.equal(remaining.length,1);assert.equal(remaining[0].client_id,'legacy-id');assert(!remaining[0].review_binding);
});
test('binding rejection preserves the queued input for recheck rather than retrying on focus',async t=>{
 const queue=[{item_id:'synthetic-item-a',client_id:'synthetic-stale',verdict:1,note:'합성 기록',review_binding:binding('original')}];
 const {page,calls}=await open(t,{queue,verdict:async route=>route.fulfill({status:409,json:{error:'binding_changed'}})});
 await page.waitForFunction(()=>document.getElementById('jb-sync').textContent.includes('정확한 판본 재확인'));
 await page.evaluate(()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('online'));});await page.waitForTimeout(60);
 assert.equal(calls.filter(c=>c.action==='verdict').length,1);
 const remaining=await page.evaluate(()=>JSON.parse(localStorage.getItem('dsj.queue')));
 assert.equal(remaining.length,1);assert.equal(remaining[0].requires_recheck,true);assert.equal(remaining[0].note,'합성 기록');
 assert(!(await page.locator('#jb-sync').textContent()).includes('판정 저장됨'));
});
test('item delivery never promotes held, unbound or incomplete service results to connected',async t=>{
 for(const delivery of [
  {status:'held',services:{study:true,time_attack:true,draw:true}},
  {status:'unbound',services:{study:false,time_attack:false,draw:false}},
  {status:'connected',services:{study:true,time_attack:false,draw:true}},
  {status:'connected',services:{study:true,time_attack:true,draw:true}},
 ]){
  const {page,calls}=await open(t,{data:{...item(),delivery}});const text=await page.locator('#jb-delivery').textContent();
  assert.equal(text.includes('3서비스 연결 완료'),delivery.status==='connected'&&Object.values(delivery.services).every(v=>v===true));
  if(delivery.status==='held')assert(text.includes('연결 보류'));
  if(delivery.status==='unbound')assert(text.includes('정확한 판본 재확인'));
  assert(!calls.some(c=>c.action==='verdict'||c.action.includes('service')));
 }
});
test('a delayed original verdict cannot connect the newer revision currently displayed',async t=>{
 const data=item();let release;const ready=new Promise(resolve=>release=resolve);
 const {page}=await open(t,{data,verdict:async(route,body)=>{await ready;await route.fulfill({json:{verdict:body.verdict,fix_state:'통과',round:1,delivery:{status:'connected',services:{study:true,time_attack:true,draw:true}}}});}});
 Object.assign(data,item('revision'));
 await page.locator('[data-v="1"]').click();
 await page.waitForFunction(()=>document.getElementById('jb-review-target')?.textContent.includes('판정 대상: 수정판'));
 release();await page.waitForFunction(()=>document.getElementById('jb-sync').textContent.includes('판정 저장됨'));
 assert((await page.locator('#jb-delivery').textContent()).includes('서비스 연결 대기'));
 assert(!(await page.locator('#jb-delivery').textContent()).includes('3서비스 연결 완료'));
});
test('a local draft for the same item does not carry into a different source/revision binding',async t=>{
 const data=item(),{page,calls}=await open(t,{data});
 await page.locator('[data-v="2"]').click();await page.locator('[name=note]').fill('이전 원판의 합성 메모');
 Object.assign(data,item('revision'));await page.reload();await page.locator('#jb-review-target').waitFor();
 assert((await page.locator('#jb-review-target').textContent()).includes('판정 대상: 수정판'));
 assert.equal(await page.locator('[name=note]').inputValue(),'');
 assert.equal(await page.locator('[data-v][aria-pressed=true]').count(),0);
 assert(!calls.some(c=>c.action==='verdict'));
});
test('legacy fractional answer display uses the shared renderer and unsupported answers cannot submit',async t=>{
 const data={...item(),answer:'$\\frac{1}{2}$'};
 const first=await open(t,{data});
 assert(await first.page.locator('[data-answer] .katex .mfrac').count()>0);
 assert(!(await first.page.locator('[data-answer]').innerText()).includes('$'));
 assert(await first.page.locator('[data-v="1"]').isEnabled());
 assert(!first.calls.some(c=>c.action==='verdict'));
 const second=await open(t,{data:{...item(),answer:'\\(\\unsupportedSyntheticCommand{1}\\)'}});
 assert.equal(await second.page.locator('[data-answer]').getAttribute('data-answer-state'),'invalid');
 assert(await second.page.locator('[data-v="1"]').isDisabled());
 await second.page.keyboard.press('1');assert(!second.calls.some(c=>c.action==='verdict'));
});

test('same render with a changed source binding starts a separate draft',async t=>{
 const data=item(),{page,calls}=await open(t,{data});
 await page.locator('[data-v="2"]').click();await page.locator('[name=note]').fill('원자료 이전판 합성 메모');
 data.review_binding={...data.review_binding,source_binding_sha:'e'.repeat(64)};
 await page.reload();await page.locator('#jb-review-target').waitFor();
 assert.equal(await page.locator('[name=note]').inputValue(),'');
 assert.equal(await page.locator('[data-v][aria-pressed=true]').count(),0);
 assert(!calls.some(c=>c.action==='verdict'));
});
