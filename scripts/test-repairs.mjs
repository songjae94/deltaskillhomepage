// Browser tests use synthetic documents and an intercepted API; no production calls.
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
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+decodeURIComponent(pathname));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{const body=await fs.readFile(file);const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png'}[path.extname(file)]||'application/octet-stream';res.writeHead(200,{'Content-Type':type});res.end(body);}
  catch{res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({channel:'chrome',headless:true});
});
after(async()=>{await browser?.close();await new Promise(resolve=>server?.close(resolve));});
function fixture(){
 const original={question_html:'<p>원문 합성 본문</p><math xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>1</mn><mn>2</mn></mfrac></math>',solution_html:'<p>원문 합성 해설</p>',answer:'합성 정답 A'};
 const revised={question_html:'<p>수정 합성 본문</p>',solution_html:'<p>수정 합성 해설</p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6KwAAAABJRU5ErkJggg==" alt="합성 그림">',answer:'합성 정답 B'};
 const rows=['A','B'].map((label,i)=>({version_id:'synthetic-version-'+label,item_id:'synthetic-item',version_sha:(i?'c':'b').repeat(64),original_sha:'a'.repeat(64),title:'비교 확인 '+label,version_label:'수정 '+(i+1)+'판',review_round:3,completed_at:'2026-11-29T08:00:00Z',verdict:null}));
 return {defaultFilter:'all',rows,items:new Map(rows.map(r=>[r.version_id,{...r,original:{...original},revised:{...revised}}]))};
}
async function open(t,{data=fixture(),save,mutate,repairList,queue=false,width=1440,round=3,captureSource=false}={}){
 const context=await browser.newContext({viewport:{width,height:1100}});t.after(()=>context.close());
 await context.addInitScript(({queue,captureSource})=>{
  localStorage.setItem('dsj.token',JSON.stringify({token:'synthetic-auth-token',exp:Date.now()+600000}));
  if(captureSource){
   const originalFetch=window.fetch.bind(window);
   window.fetch=async(...args)=>{
    const response=await originalFetch(...args),read=response.json.bind(response);
    response.json=async()=>{const dto=await read();if(dto?.original&&dto?.revised){window.__neqSource=dto;window.__neqBefore=JSON.stringify({original:dto.original,revised:dto.revised,version_id:dto.version_id,version_sha:dto.version_sha,original_sha:dto.original_sha});}return dto;};
    return response;
   };
  }

  if(queue)localStorage.setItem('dsj.queue',JSON.stringify([{item_id:'synthetic-old-item',verdict:1}]));
 },{queue,captureSource});
 const page=await context.newPage(),calls=[];
 await page.route('**/functions/v1/item-judge',async route=>{
  const body=route.request().postDataJSON();calls.push(body);
  if(body.action==='repair_list'){
   if(repairList){await repairList(route,body);return;}
   const offset=body.offset,limit=body.limit,selected=data.rows.filter(row=>(row.review_round??1)===body.review_round);
   await route.fulfill({json:{review_round:body.review_round,...(body.sample?{sample:true,sample_date:body.sample_date}:{}),versions:selected.slice(offset,offset+limit),total:selected.length,offset,limit,...(offset===0?{holds:data.holdsByRound?.[body.review_round]??data.holds??[]}:{})}});return;
  }
  if(body.action==='repair_item'){const item=structuredClone(data.items.get(body.version_id));await route.fulfill({json:mutate?mutate(item):item});return;}
  if(body.action==='repair_verdict'){
   if(save){await save(route,body);return;}
   await route.fulfill({json:{saved:true,duplicate:false,verdict:{decision:body.decision,reason:body.reason,created_at:'2026-11-29T08:01:00Z'}}});return;
  }
  await route.fulfill({status:400,json:{error:'unsupported_synthetic_action'}});
 });
 // No outside network, even if a future stylesheet introduces an external asset.
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.fallback():route.abort());
 await page.goto(base+'/work/judge/repairs.html'+'?round='+round);
 await page.waitForFunction(()=>{const text=document.getElementById('rp-list-status').textContent;return text.includes('수정 완료 판본')||text.includes('현재 수신분 미판정')||text.includes('공개 대기')||text.includes('아직 완료')||text.includes('3차 수정본 수신 대기')||text.includes('확인하지 못했습니다')||text.includes('다시 로그인');});
 if(data.defaultFilter&&!/확인하지 못했습니다|다시 로그인/.test(await page.locator('#rp-list-status').textContent()))await page.locator('#rp-filter').selectOption(data.defaultFilter);
 const select=async(label='A')=>{await page.getByRole('button',{name:new RegExp('비교 확인 '+label)}).click();await page.locator('.rp-papers,.rp-error').waitFor();};
 return {page,calls,data,select};
}
test('opening, choosing, focusing and old local queues never send a verdict',async t=>{
 const {page,calls,select}=await open(t,{queue:true});
 assert.equal(await page.getByRole('heading',{level:1}).textContent(),'3차 수정 검토');
 assert.deepEqual(calls.map(c=>c.action),['repair_list']);
 await select();await page.getByLabel('수정',{exact:true}).check();
 await page.locator('#rp-reason').fill('합성 검토 이유');
 await page.evaluate(()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('online'));});
 await page.waitForTimeout(50);
 assert.deepEqual(calls.map(c=>c.action),['repair_list','repair_item']);
});
test('original/revised question, explanation, answer, image and math use the existing safe renderer',async t=>{
 const {page,select}=await open(t);await select();
 for(const side of ['original','revised'])assert(await page.locator('[data-paper='+side+'] .dq59-body').count()>=2);
 assert.equal(await page.locator('[data-paper=original] [data-answer]').textContent(),'합성 정답 A');
 assert.equal(await page.locator('[data-paper=revised] [data-answer]').textContent(),'합성 정답 B');
 assert.equal(await page.locator('[data-paper=revised] img').count(),1);
 assert(await page.locator('[data-paper=original] math,.rp-paper .katex').count()>0);
 assert.equal(await page.locator('[data-rejected]').count(),0);
});
test('pass sends usable without reason and advances only after acknowledged exact-version save',async t=>{
 let release;const ready=new Promise(resolve=>release=resolve);
 const {page,calls,select,data}=await open(t,{save:async(route,body)=>{await ready;await route.fulfill({json:{saved:true,duplicate:false,verdict:{decision:body.decision,reason:body.reason,created_at:'2026-11-29T08:01:00Z'},delivery:{status:'pending',services:{study:false,time_attack:false,draw:false}}}});}});await select();
 assert.deepEqual(await page.locator('[name=decision]').evaluateAll(nodes=>nodes.map(n=>n.value)),['usable','revise']);
 await page.getByLabel('통과',{exact:true}).dblclick();await page.waitForFunction(()=>document.getElementById('rp-status').textContent.includes('저장하고'));
 assert.match(await page.locator('.rp-item-head h2').textContent(),/비교 확인 A/);assert.equal(calls.filter(c=>c.action==='repair_item').length,1);
 assert(await page.getByLabel('통과',{exact:true}).isDisabled());release();
 await page.waitForFunction(()=>document.querySelector('.rp-item-head h2')?.textContent.includes('비교 확인 B'));
 const saves=calls.filter(c=>c.action==='repair_verdict');assert.equal(saves.length,1);assert.equal(saves[0].version_id,data.rows[0].version_id);assert.equal(saves[0].version_sha,data.rows[0].version_sha);assert.equal(saves[0].original_sha,data.rows[0].original_sha);assert.equal(saves[0].decision,'usable');assert.equal(saves[0].reason,'');
 assert.match(saves[0].client_id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);assert.match(await page.locator('#rp-saved').textContent(),/미판정/);
});

test('failed transmission retains form and reuses the request ID only on a manual retry',async t=>{
 let attempts=0;
 const {page,calls,select}=await open(t,{save:async(route,body)=>{
  if(++attempts===1){await route.abort();return;}
  await route.fulfill({json:{saved:true,duplicate:true,verdict:{decision:body.decision,reason:body.reason,created_at:'2026-11-29T08:01:00Z'}}});
 }});await select();
 await page.getByLabel('수정',{exact:true}).check();await page.locator('#rp-reason').fill('실패해도 남겨야 하는 이유');
 await page.getByRole('button',{name:'수정 저장',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('rp-form-message').textContent.includes('입력은 유지'));
 assert.equal(await page.locator('#rp-reason').inputValue(),'실패해도 남겨야 하는 이유');assert(await page.getByLabel('수정',{exact:true}).isChecked());
 await page.waitForTimeout(80);assert.equal(attempts,1);
 await page.getByRole('button',{name:'수정 저장',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('rp-status').textContent.includes('저장됨'));
 const saves=calls.filter(c=>c.action==='repair_verdict');assert.equal(saves.length,2);assert.deepEqual(saves[0],saves[1]);
});
test('editing a failed draft creates a new request ID and never inherits another version draft',async t=>{
 const {page,calls,select}=await open(t,{save:async route=>route.fulfill({status:503,json:{error:'unavailable'}})});await select();
 await page.getByLabel('수정',{exact:true}).check();await page.locator('#rp-reason').fill('첫 이유');
 await page.getByRole('button',{name:'수정 저장',exact:true}).click();await page.waitForFunction(()=>document.getElementById('rp-form-message').textContent.includes('입력은 유지'));
 await page.locator('#rp-reason').fill('바뀐 이유');await page.getByRole('button',{name:'수정 저장',exact:true}).click();await page.waitForFunction(()=>document.getElementById('rp-form-message').textContent.includes('입력은 유지'));
 const saves=calls.filter(c=>c.action==='repair_verdict');assert.equal(saves.length,2);assert.notEqual(saves[0].client_id,saves[1].client_id);
 await select('B');assert.equal(await page.locator('#rp-reason').inputValue(),'');assert.equal(await page.locator('[name=decision]:checked').count(),0);assert((await page.locator('#rp-saved').textContent()).includes('미판정'));
 await select('A');assert.equal(await page.locator('#rp-reason').inputValue(),'바뀐 이유');
});
test('a changed source/revision binding is refused without showing or judging the returned content',async t=>{
 const {page,calls,select}=await open(t,{mutate:item=>({...item,original_sha:'d'.repeat(64)})});await select();
 assert((await page.locator('.rp-error').textContent()).includes('판본이 바뀌었습니다'));
 assert.equal(await page.locator('.rp-papers').count(),0);assert.equal(await page.locator('#rp-form').count(),0);assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('a missing verdict field is an unavailable response, never a fabricated unjudged version',async t=>{
 const {page,select}=await open(t,{mutate:item=>{delete item.verdict;return item;}});await select();
 assert.equal(await page.locator('.rp-error').count(),1);assert.equal(await page.locator('#rp-saved').count(),0);assert.equal(await page.locator('#rp-form').count(),0);
});
test('a saved verdict on an earlier version never carries into the next version or its form',async t=>{
 const data=fixture(),verdict={decision:'problem',reason:'이전 판본에만 해당하는 이유',created_at:'2026-11-29T08:01:00Z'};
 data.rows[0].verdict=verdict;data.items.get(data.rows[0].version_id).verdict=verdict;
 const {page,calls,select}=await open(t,{data});await select('A');
 assert((await page.locator('#rp-saved').textContent()).includes('수정'));
 assert.equal(await page.locator('[name=decision]:checked').count(),0);
 assert.equal(await page.locator('#rp-reason').inputValue(),'');
 await select('B');
 assert((await page.locator('#rp-saved').textContent()).includes('미판정'));
 assert(!(await page.locator('#rp-saved').textContent()).includes(verdict.reason));
 assert.equal(await page.locator('[name=decision]:checked').count(),0);
 assert.equal(await page.locator('#rp-reason').inputValue(),'');
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('unsafe markup is rejected by the shared cleaner without executing or submitting',async t=>{
 const {page,calls,select}=await open(t,{mutate:item=>({...item,revised:{...item.revised,question_html:'<script>window.syntheticExecuted=true</script><p>합성</p>'}})});await select();
 assert.equal(await page.locator('[data-paper=revised] [data-rejected=true]').count(),1);assert.equal(await page.evaluate(()=>window.syntheticExecuted),undefined);assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('an actually empty list stays empty without sample or fabricated judgments',async t=>{
 const {page,calls}=await open(t,{data:{rows:[],items:new Map()}});
 assert((await page.locator('#rp-list-status').textContent()).includes('3차 수정본 수신 대기'));
 assert.equal(await page.locator('.rp-list button').count(),0);assert.equal(await page.locator('#rp-form').count(),0);assert.deepEqual(calls.map(c=>c.action),['repair_list']);
});
test('1440px comparison is side by side; 390px stacks without document overflow',async t=>{
 for(const width of [1440,390]){
  const {page,select}=await open(t,{width});await select();await page.evaluate(()=>document.fonts.ready);
  const layout=await page.evaluate(()=>{const a=document.querySelector('[data-paper=original]').getBoundingClientRect(),b=document.querySelector('[data-paper=revised]').getBoundingClientRect();return {width:innerWidth,scroll:document.documentElement.scrollWidth,ax:a.x,ay:a.y,bx:b.x,by:b.y};});
  assert.equal(layout.scroll,width);
  if(width===1440){assert(layout.bx>layout.ax);assert(Math.abs(layout.ay-layout.by)<2);}else assert(layout.by>layout.ay);
  await page.screenshot({path:path.resolve(root,'../repairs-preview-'+width+'.png'),fullPage:true});
 }
});
function bulk(count){const data=fixture();data.rows=Array.from({length:count},(_,i)=>({...data.rows[0],version_id:'synthetic-bulk-'+i,title:'합성 수정본 '+i}));return data;}
test('201 versions load both pages before displaying a verified complete list',async t=>{
 const {page,calls}=await open(t,{data:bulk(201)});
 assert.equal(await page.locator('.rp-list button').count(),201);
 assert((await page.locator('#rp-list-status').textContent()).includes('201개'));
 assert.deepEqual(calls.map(c=>({action:c.action,offset:c.offset,limit:c.limit})),[
  {action:'repair_list',offset:0,limit:200},{action:'repair_list',offset:200,limit:200}]);
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('a changing total rejects the whole partial result and offers an explicit refresh',async t=>{
 const data=bulk(201);
 const {page,calls}=await open(t,{data,repairList:async(route,body)=>route.fulfill({json:{review_round:body.review_round,versions:data.rows.slice(body.offset,body.offset+200),total:body.offset===0?201:202,offset:body.offset,limit:200}})});
 assert.equal(await page.locator('.rp-list button').count(),0);
 assert((await page.locator('#rp-list-status').textContent()).includes('조회 중 목록이 바뀌었거나'));
 assert.equal(calls.length,2);assert(!(await page.locator('#rp-list-status').textContent()).includes('판본 201개'));
 assert(await page.locator('#rp-refresh').isEnabled());
});
test('duplicate version IDs across page boundaries never masquerade as full coverage',async t=>{
 const data=bulk(201);data.rows[200].version_id=data.rows[0].version_id;
 const {page,calls}=await open(t,{data});
 assert.equal(await page.locator('.rp-list button').count(),0);
 assert((await page.locator('#rp-list-status').textContent()).includes('중복·누락'));
 assert.equal(calls.length,2);
});
test('invalid pagination metadata and empty nonfinal pages stop after a bounded request',async t=>{
 for(const kind of ['too-large','wrong-offset','wrong-limit','empty-page']){
  const {page,calls}=await open(t,{repairList:async(route,body)=>route.fulfill({json:{versions:[],
   total:kind==='too-large'?100001:1,offset:kind==='wrong-offset'?1:body.offset,limit:kind==='wrong-limit'?100:200}})});
  assert.equal(calls.length,1);assert.equal(await page.locator('.rp-list button').count(),0);
  assert((await page.locator('#rp-list-status').textContent()).includes('확인하지 못했습니다'));
 }
});
test('repair delivery names only services confirmed by the server, including print-only items',async t=>{
 for(const delivery of [
  {status:'connected',services:{study:true,time_attack:true,draw:true}},
  {status:'connected',services:{study:true,time_attack:false,draw:true}},
  {status:'connected',services:{study:false,time_attack:false,draw:true}},
  {status:'connected',services:{study:false,time_attack:false,draw:false}},
  {status:'held',services:{study:true,time_attack:true,draw:true},reason:'검토 대기 <합성>'},
  {status:'unbound',services:{study:false,time_attack:false,draw:false}},
  {status:'revoked',services:{study:false,time_attack:false,draw:false}},
  {status:'pending',services:{study:'true',time_attack:false,draw:false}},
 ]){
  const {page,calls,select}=await open(t,{mutate:item=>({...item,delivery})});await select();
  const text=await page.locator('.rp-delivery').textContent();
  const complete=delivery.status==='connected'&&Object.values(delivery.services).some(v=>v===true);
  assert.equal(text.includes('연결 완료 · '),complete);
  if(complete){
   const heading=await page.locator('.rp-delivery h3').textContent();
   for(const [key,label] of [['study','공부하기'],['time_attack','타임어택'],['draw','프린트 만들기']])assert.equal(heading.includes(label),delivery.services[key]===true);
  }
  if(delivery.status==='held')assert(text.includes('연결 보류')&&text.includes('<합성>'));
  if(delivery.status==='unbound')assert(text.includes('정확한 판본 재확인'));
  if(delivery.status==='revoked')assert(text.includes('연결 해제됨'));
  if(delivery.status==='pending')assert(text.includes('미확인'));
  assert((await page.locator('.rp-item-head').textContent()).includes('판정 대상: 수정판'));
  assert(!calls.some(c=>c.action.includes('service')||c.action==='repair_verdict'));
 }
});
for(const width of [1440,390])test('print-only service status fits at '+width,async t=>{
 const {page,select}=await open(t,{width,mutate:item=>({...item,delivery:{status:'connected',services:{study:false,time_attack:false,draw:true}}})});await select();
 await page.locator('.rp-review-meta summary').click();
 const box=page.locator('.rp-delivery');
 assert.match(await box.locator('h3').textContent(),/^연결 완료 · 프린트 만들기$/);
 assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth));
 if(process.env.R3_UI_CAPTURE_DIR)await box.screenshot({path:path.join(process.env.R3_UI_CAPTURE_DIR,'r3-service-status-'+width+'.png')});
});
test('saved pass and service delivery ACK remain separate after the pending queue empties',async t=>{
 const data=fixture();data.rows=data.rows.slice(0,1);
 const {page,select}=await open(t,{data,save:async(route,body)=>route.fulfill({json:{saved:true,duplicate:false,verdict:{decision:body.decision,reason:'',created_at:'2026-11-29T08:01:00Z'},delivery:{status:'pending',services:{study:false,time_attack:false,draw:false}}}})});
 await select();await page.getByLabel('통과',{exact:true}).click();await page.waitForFunction(()=>document.getElementById('rp-status').textContent.includes('저장됨'));
 assert.match(await page.locator('#rp-status').textContent(),/서비스 연결 대기/);assert(!(await page.locator('#rp-status').textContent()).includes('3서비스 연결 완료'));assert.equal(await page.locator('#rp-form').count(),0);
});

test('198 completed versions and two held sources remain separate, visible and non-actionable',async t=>{
 const data=bulk(198);
 data.holds=[{title:'합성 그림 보류',reason_code:'figure_missing'},{title:'합성 수정본 보류',reason_code:'revised_missing'}];
 const notes=['화면 렌더 독립검사 미완료','추가 풀이 일치 검증 미완료','동일 원문의 형제 문항과 내용 중복'];
 data.rows[0].review_notes=notes;
 const source=fixture();data.items.set(data.rows[0].version_id,{...source.items.values().next().value,...data.rows[0],review_notes:notes});
 const {page,calls}=await open(t,{data});
 assert.equal(await page.locator('.rp-list button').count(),198);
 assert((await page.locator('#rp-list-status').textContent()).includes('198개'));
 assert((await page.locator('#rp-holds h2').textContent()).includes('2개'));
 assert.equal(await page.locator('#rp-holds button:disabled').count(),2);
 assert.equal(await page.locator('#rp-holds button:enabled').count(),0);
 assert((await page.locator('#rp-holds').textContent()).includes('수정 그림이 없어'));
 assert((await page.locator('#rp-holds').textContent()).includes('수정본 본문을 확인하지 못했습니다'));
 assert.deepEqual(calls.map(c=>c.action),['repair_list']);
 const button=page.locator('.rp-list button').first();
 for(const note of notes)assert((await button.textContent()).includes(note));
 await button.click();await page.locator('.rp-papers').waitFor();
 for(const note of notes)assert((await page.locator('.rp-review-notes').textContent()).includes(note));
 assert.equal(await page.locator('[name=decision]:checked').count(),0);
 assert(!calls.some(c=>c.action==='repair_verdict'||c.action.includes('service')));
});
test('unverified source hold cannot be approved and unknown hold metadata does not claim completeness',async t=>{
 const data=fixture();data.holds=[{title:'합성 원문 보류',reason_code:'source_unverified'}];
 const {page,calls}=await open(t,{data});
 assert((await page.locator('#rp-holds').textContent()).includes('비교할 원문 판본을 확인하지 못했습니다'));
 assert(await page.locator('#rp-holds button').isDisabled());assert.deepEqual(calls.map(c=>c.action),['repair_list']);
 const bad=fixture();bad.holds=[{title:'합성 보류',reason_code:'unknown'}];
 const second=await open(t,{data:bad});
 assert.equal(await second.page.locator('.rp-list button').count(),0);
 assert((await second.page.locator('#rp-list-status').textContent()).includes('전체 목록을 확인하지 못했습니다'));
});
test('delimited fractional answers render through MathML annotation without changing version bindings',async t=>{
 const {page,calls,select,data}=await open(t,{mutate:item=>({...item,original:{...item.original,answer:'\\(\\frac{3}{4}\\)'},revised:{...item.revised,answer:'$\\frac{1}{2}$'}})});await select();
 for(const side of ['original','revised']){
  const answer=page.locator('[data-paper='+side+'] [data-answer]');
  assert.equal(await answer.getAttribute('data-answer-state'),'ready');
  assert(await answer.locator('.katex .mfrac').count()>0);
  assert(!(await answer.innerText()).includes('$'));
 }
 for(const side of ['original','revised']){
  const annotation=await page.locator('[data-paper='+side+'] [data-answer] annotation').textContent();
  assert(annotation.includes('\\dfrac'));
 }
 assert(await page.getByLabel('통과',{exact:true}).isEnabled());
 assert.equal(data.rows[0].version_sha,'b'.repeat(64));
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('malformed math and inserted tags show a safe notice and block repair submission',async t=>{
 for(const answer of ['$\\frac{1}{2}','<img src=x onerror="window.syntheticAnswerExecuted=true">']){
  const {page,calls,select}=await open(t,{mutate:item=>({...item,revised:{...item.revised,answer}})});await select();
  const box=page.locator('[data-paper=revised] [data-answer]');
  assert.equal(await box.getAttribute('data-answer-state'),'invalid');
  assert(!(await box.textContent()).includes(answer));assert((await box.textContent()).includes('정답 표시 형식 확인 필요'));assert.equal(await box.locator('img,script').count(),0);
  assert.equal(await page.evaluate(()=>window.syntheticAnswerExecuted),undefined);
  assert(await page.getByLabel('통과',{exact:true}).isDisabled());
  assert(!calls.some(c=>c.action==='repair_verdict'));
 }
});

test('modify requires content, creates only revise and never offers a new problem decision',async t=>{
 const {page,calls,select}=await open(t);await select();assert.equal(await page.locator('[name=decision][value=problem]').count(),0);
 await page.getByLabel('수정',{exact:true}).check();assert.notEqual(await page.locator('#rp-reason').getAttribute('required'),null);await page.getByRole('button',{name:'수정 저장',exact:true}).click();assert(!calls.some(c=>c.action==='repair_verdict'));
 await page.locator('#rp-reason').fill('합성 수정 내용');await page.getByRole('button',{name:'수정 저장',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.rp-item-head h2')?.textContent.includes('비교 확인 B'));assert.equal(calls.find(c=>c.action==='repair_verdict').decision,'revise');
});

function roundsFixture(){
 const template=fixture(),paper=template.items.values().next().value;
 const verdict=code=>({decision:code,reason:code==='usable'?'':'합성 추가 수정 이유',created_at:'2026-11-29T08:00:00Z'});
 const first=Array.from({length:198},(_,i)=>({...template.rows[0],version_id:'synthetic-round1-'+i,item_id:'synthetic-item-'+i,
  title:'1차 합성 검토 '+i,version_label:'합성 1차판 '+i,review_round:1,verdict:verdict(i===197?'revise':'usable'),
  publication:{status:i===197?'excluded':'published',published_version_id:i===197?null:'synthetic-round1-'+i,published_version_label:i===197?null:'합성 1차판 '+i}}));
 const second=Array.from({length:34},(_,i)=>({...template.rows[1],version_id:'synthetic-round2-'+i,item_id:i<25?'synthetic-item-'+i:'synthetic-new-item-'+i,
  title:'2차 합성 검토 '+i,version_label:'합성 2차판 '+i,review_round:3,verdict:null,
  publication:{status:'candidate',published_version_id:i<25?'synthetic-round1-'+i:null,published_version_label:i<25?'합성 1차판 '+i:null}}));
 const rows=[...first,...second],items=new Map(rows.map(row=>[row.version_id,{...structuredClone(paper),...row}]));
 return {rows,items,holdsByRound:{1:[],3:Array.from({length:4},(_,i)=>({title:'합성 공급 안내 '+i,reason_code:i<3?'supplier_unchanged':'supplier_discarded',review_round:3}))}};
}
async function chooseFirst(page){await page.locator('.rp-list button').first().click();await page.locator('.rp-papers,.rp-error').waitFor();}
test('round navigation preserves the first 198 judgments and separates 34 second-round candidates plus four disabled notices',async t=>{
 const data=roundsFixture(),{page,calls}=await open(t,{data,round:1});
 assert.equal(await page.locator('.rp-list button').count(),198);
 assert.equal(await page.locator('.rp-list .is-usable').count(),197);assert.equal(await page.locator('.rp-list .is-revise').count(),1);
 assert.equal(calls[0].review_round,1);assert.equal(await page.locator('[data-round="1"]').getAttribute('aria-current'),'page');
 await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').click();
 await page.waitForFunction(()=>document.getElementById('rp-list-status')?.textContent?.includes('34개'));
 assert.equal(await page.getByRole('heading',{level:1}).textContent(),'3차 수정 검토');
 assert.equal(await page.locator('.rp-list button').count(),34);assert.equal(await page.locator('.rp-list .is-usable,.rp-list .is-revise').count(),0);
 assert.equal(await page.locator('#rp-holds button:disabled').count(),4);assert.equal(await page.locator('#rp-holds button:enabled').count(),0);
 assert.match(await page.locator('#rp-holds').textContent(),/추가 수정 없이 유지/);assert.match(await page.locator('#rp-holds').textContent(),/폐기로 분류/);
 assert.deepEqual(calls.filter(c=>c.action==='repair_list').map(c=>c.review_round),[1,3]);
 await page.locator('[data-round="1"]').click();await page.waitForFunction(()=>document.getElementById('rp-list-status')?.textContent?.includes('198개'));
 assert.equal(await page.locator('.rp-list .is-usable').count(),197);assert.equal(await page.locator('.rp-list .is-revise').count(),1);
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('a round-two candidate names the separately published old edition without inheriting its usable verdict',async t=>{
 const {page,calls}=await open(t,{data:roundsFixture(),round:3});await chooseFirst(page);
 const publication=await page.locator('.rp-publication').textContent();
 assert.match(publication,/새 검토 후보/);assert.match(publication,/현재 제공 대상: 합성 1차판 0/);assert(!publication.includes('이 판이 승인된 제공 대상'));
 assert.match(await page.locator('#rp-saved').textContent(),/미판정/);assert.equal(await page.locator('[name=decision]:checked').count(),0);
 assert.equal(await page.locator('.rp-papers + #rp-form').count(),1);
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('round-two list rejects another round, a missing round, or a row from another round without displaying partial candidates',async t=>{
 const data=roundsFixture(),rows=data.rows.filter(r=>r.review_round===3);
 for(const kind of ['wrong-envelope','missing-envelope','wrong-row','missing-row']){
  const {page,calls}=await open(t,{data,round:3,repairList:async(route,body)=>{
   const response={review_round:kind==='wrong-envelope'?1:3,versions:structuredClone(rows),total:34,offset:body.offset,limit:body.limit,holds:[]};
   if(kind==='missing-envelope')delete response.review_round;
   if(kind==='wrong-row')response.versions[0].review_round=1;
   if(kind==='missing-row')delete response.versions[0].review_round;
   await route.fulfill({json:response});
  }});
  assert.equal(await page.locator('.rp-list button').count(),0);assert.match(await page.locator('#rp-list-status').textContent(),/전체 목록을 확인하지 못했습니다/);
  assert.equal(calls.length,1);assert.equal(calls[0].review_round,3);
 }
});
test('an item from the wrong round is blocked before papers or judgment controls appear',async t=>{
 const {page,calls}=await open(t,{data:roundsFixture(),round:3,mutate:item=>({...item,review_round:1})});await chooseFirst(page);
 assert.equal(await page.locator('.rp-error').count(),1);assert.equal(await page.locator('.rp-papers,#rp-form').count(),0);
 assert(!calls.some(c=>c.action==='repair_verdict'));
});
for(const decision of ['revise','usable'])test('saved '+decision+' leaves pending and publication is visible in explicit completed history',async t=>{
 const data=roundsFixture(),id='synthetic-round2-0';
 const {page,calls}=await open(t,{data,round:3,save:async(route,body)=>{
  const verdict={decision:body.decision,reason:body.reason,created_at:'2026-11-29T08:01:00Z'},publication=body.decision==='usable'?{status:'published',published_version_id:id,published_version_label:'합성 2차판 0'}:{status:'candidate',published_version_id:'synthetic-round1-0',published_version_label:'합성 1차판 0'},delivery={status:'pending',services:{study:false,time_attack:false,draw:false}};
  Object.assign(data.items.get(id),{verdict,publication,delivery});Object.assign(data.rows.find(r=>r.version_id===id),{verdict,publication});await route.fulfill({json:{saved:true,duplicate:false,verdict,publication,delivery}});
 }});await chooseFirst(page);
 if(decision==='usable')await page.getByLabel('통과',{exact:true}).click();else{await page.getByLabel('수정',{exact:true}).check();await page.locator('#rp-reason').fill('합성 수정');await page.getByRole('button',{name:'수정 저장',exact:true}).click();}
 await page.waitForFunction(()=>document.querySelector('.rp-item-head h2')?.textContent.includes('2차 합성 검토 1'));assert.equal(await page.locator('.rp-list button').count(),33);
 await page.locator('#rp-filter').selectOption('reviewed');assert.equal(await page.locator('.rp-list button').count(),1);await chooseFirst(page);
 assert.match(await page.locator('#rp-saved').textContent(),decision==='usable'?/통과/:/수정/);assert.match(await page.locator('.rp-publication').textContent(),decision==='usable'?/이 판이 승인된 제공 대상/:/새 검토 후보.*현재 제공 대상: 합성 1차판 0/);assert.match(await page.locator('.rp-delivery').textContent(),/서비스 연결 대기/);assert.equal(calls.filter(c=>c.action==='repair_verdict').length,1);
});
test('neq presentation marks exactly six original/revised problem-solution-answer overlays at .68 without touching controls, source, annotations or binding',async t=>{
 const data=fixture(),row=data.rows[0],source=data.items.get(row.version_id);
 const tex=[String.raw`a\neq b`,String.raw`x\notin A`,String.raw`u\not\equiv v`];
 const math=s=>'<math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow></mrow><annotation encoding="application/x-tex">'+s+'</annotation></semantics></math>';
 for(const side of ['original','revised'])source[side]={question_html:tex.map(math).join(''),solution_html:tex.map(math).join(''),answer:tex.map(s=>'\\('+s+'\\)').join(' · ')};
 const {page,calls,select}=await open(t,{data,captureSource:true});await select();
 const result=await page.evaluate(()=>{
  const root=document.querySelector('.rp-papers'),annotations=[...root.querySelectorAll('annotation')].map(x=>x.textContent);
  const groups=[...root.querySelectorAll('.katex')].map(node=>({tex:node.querySelector('annotation')?.textContent,count:node.querySelectorAll('.ds-neq-slash-v1').length}));
  const matrices=[...root.querySelectorAll('.ds-neq-slash-v1')].map(node=>new DOMMatrixReadOnly(getComputedStyle(node).transform).d);
  const locationCounts=[...root.querySelectorAll('.rp-paper')].map(p=>['[data-question]','[data-solution]','[data-answer]'].map(s=>p.querySelectorAll(s+' .ds-neq-slash-v1').length));
  const remove=node=>node.querySelectorAll('.ds-neq-slash-v1').forEach(n=>n.classList.remove('ds-neq-slash-v1'));
  const marked=root.cloneNode(true);remove(marked);const original=marked.innerHTML;
  remove(root);const count=window.DSNeqPresentationV1.mark(root),again=window.DSNeqPresentationV1.mark(root);
  const after=root.cloneNode(true);remove(after);
  const dto=window.__neqSource;
  return {groups,matrices,locationCounts,count,again,markupUnchanged:original===after.innerHTML,annotationsUnchanged:JSON.stringify(annotations)===JSON.stringify([...root.querySelectorAll('annotation')].map(x=>x.textContent)),sourceUnchanged:window.__neqBefore===JSON.stringify({original:dto.original,revised:dto.revised,version_id:dto.version_id,version_sha:dto.version_sha,original_sha:dto.original_sha}),moduleVersion:window.DSNeqPresentationV1.version};
 });
 assert.equal(result.moduleVersion,'neq-slash-v1');assert.deepEqual(result.locationCounts,[[1,1,1],[1,1,1]]);assert.equal(result.count,6);assert.equal(result.again,0);assert.equal(result.matrices.length,6);assert(result.matrices.every(x=>Math.abs(x-.68)<1e-8));
 assert.equal(result.groups.filter(g=>g.tex?.includes('\\neq')).length,6);assert(result.groups.filter(g=>g.tex?.includes('\\neq')).every(g=>g.count===1));
 assert.equal(result.groups.filter(g=>g.tex?.includes('\\notin')).length,6);assert(result.groups.filter(g=>g.tex?.includes('\\notin')).every(g=>g.count===0));
 assert.equal(result.groups.filter(g=>g.tex?.includes('\\not\\equiv')).length,6);assert(result.groups.filter(g=>g.tex?.includes('\\not\\equiv')).every(g=>g.count===0));
 assert(result.markupUnchanged&&result.annotationsUnchanged&&result.sourceUnchanged);assert.equal(row.version_sha,'b'.repeat(64));assert.equal(row.original_sha,'a'.repeat(64));assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('round three is open and empty supply never loads old candidates',async t=>{
 const {page,calls}=await open(t,{data:{rows:[],items:new Map(),holds:[]},round:3,queue:true});
 assert(await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').isVisible());assert.match(await page.locator('#rp-list-status').textContent(),/3차 수정본 수신 대기/);assert.equal(await page.locator('#rp-form,.rp-list button').count(),0);assert.equal(calls.length,1);assert.equal(calls[0].review_round,3);
});
for(const round of [1,2])test('closed round '+round+' preserves history without judgment controls',async t=>{
 const data=fixture();for(const row of data.rows)row.review_round=round;for(const item of data.items.values())item.review_round=round;
 const {page,calls,select}=await open(t,{data,round});await select();assert.equal(await page.locator('#rp-form,[name=decision]').count(),0);assert.match(await page.locator('#rp-detail').textContent(),/판정은 마감/);assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('reviewed round two defaults to zero pending without claiming all supply complete, and late exact versions enter as unjudged',async t=>{
 const data=roundsFixture();for(const row of data.rows.filter(r=>r.review_round===3)){row.verdict={decision:'usable',reason:'',created_at:'2026-11-29T08:00:00Z'};data.items.get(row.version_id).verdict=row.verdict;}
 const {page,calls}=await open(t,{data,round:3});assert.equal(await page.locator('.rp-list button').count(),0);assert.match(await page.locator('#rp-list-status').textContent(),/현재 수신분 미판정 0개.*추가 수신 대기/);assert.match(await page.locator('#rp-detail').textContent(),/수신 완료를 뜻하지 않습니다/);assert.equal(await page.locator('#rp-form').count(),0);
 await page.locator('#rp-filter').selectOption('reviewed');assert.equal(await page.locator('.rp-list button').count(),34);await page.locator('#rp-filter').selectOption('pending');
 const old=data.rows.find(r=>r.version_id==='synthetic-round2-0'),fresh={...old,version_id:'synthetic-late-exact-version',version_sha:'d'.repeat(64),verdict:null,title:'합성 늦은 새판'};data.rows.push(fresh);data.items.set(fresh.version_id,{...data.items.get(old.version_id),...fresh});
 await page.evaluate(()=>dispatchEvent(new Event('focus')));await page.waitForFunction(()=>document.getElementById('rp-list-status')?.textContent?.includes('미판정 1개'));assert.equal(await page.locator('.rp-list button').count(),1);await chooseFirst(page);assert.match(await page.locator('#rp-saved').textContent(),/미판정/);assert.equal(await page.locator('[name=decision]:checked').count(),0);assert(!calls.some(c=>c.action==='repair_verdict'));
});
test('a failed pass keeps current item and retries the exact request without advancing or taking a reason',async t=>{
 let count=0;const {page,calls,select}=await open(t,{save:async(route,body)=>{if(++count===1){await route.abort();return;}await route.fulfill({json:{saved:true,duplicate:true,verdict:{decision:'usable',reason:'',created_at:'2026-11-29T08:01:00Z'}}});}});await select();await page.getByLabel('통과',{exact:true}).click();await page.waitForFunction(()=>document.getElementById('rp-form-message')?.textContent.includes('입력은 유지'));
 assert.match(await page.locator('.rp-item-head h2').textContent(),/비교 확인 A/);assert.equal(calls.filter(c=>c.action==='repair_item').length,1);await page.getByLabel('통과',{exact:true}).click();await page.waitForFunction(()=>document.querySelector('.rp-item-head h2')?.textContent.includes('비교 확인 B'));const jobs=calls.filter(c=>c.action==='repair_verdict');assert.equal(jobs.length,2);assert.deepEqual(jobs[0],jobs[1]);assert.equal(jobs[0].reason,'');
});
test('second-round pending pagination keeps all supplied rows and advances across the page boundary only after save',async t=>{
 const template=fixture(),paper=template.items.values().next().value,data={rows:[],items:new Map(),holds:Array.from({length:230},(_,i)=>({title:'합성 별도 보류 '+i,reason_code:'figure_missing',review_round:3}))};
 for(let i=0;i<235;i++){const row={...template.rows[0],version_id:'synthetic-page-'+i,title:'합성 경계 문항 '+i,review_round:3,verdict:i<201?null:{decision:'usable',reason:'',created_at:'2026-11-29T08:00:00Z'}};data.rows.push(row);data.items.set(row.version_id,{...structuredClone(paper),...row});}
 let release;const ready=new Promise(resolve=>release=resolve);
 const {page,calls}=await open(t,{data,round:3,save:async(route,body)=>{await ready;await route.fulfill({json:{saved:true,duplicate:false,verdict:{decision:'usable',reason:'',created_at:'2026-11-29T08:01:00Z'}}});}});
 assert.equal(await page.locator('.rp-list button').count(),201);assert.equal(await page.locator('#rp-holds button:disabled').count(),230);assert.deepEqual(calls.filter(c=>c.action==='repair_list').map(c=>c.offset),[0,200]);
 await page.locator('.rp-list button').nth(199).click();await page.locator('.rp-papers').waitFor();await page.getByLabel('통과',{exact:true}).click();assert.match(await page.locator('.rp-item-head h2').textContent(),/문항 199/);release();await page.waitForFunction(()=>document.querySelector('.rp-item-head h2')?.textContent.includes('문항 200'));assert.equal(await page.locator('.rp-list button').count(),200);assert.equal(calls.filter(c=>c.action==='repair_verdict').length,1);assert.equal(calls.filter(c=>c.action==='repair_item').at(-1).version_id,'synthetic-page-200');
});
test('a mismatched saved decision is not acknowledged and cannot remove the current exact version',async t=>{
 const {page,calls,select}=await open(t,{save:async route=>route.fulfill({json:{saved:true,duplicate:false,verdict:{decision:'revise',reason:'합성 잘못된 응답',created_at:'2026-11-29T08:01:00Z'}}})});await select();await page.getByLabel('통과',{exact:true}).click();await page.waitForFunction(()=>document.getElementById('rp-form-message')?.textContent.includes('입력은 유지'));assert.match(await page.locator('.rp-item-head h2').textContent(),/비교 확인 A/);assert.equal(calls.filter(c=>c.action==='repair_item').length,1);assert.equal(calls.filter(c=>c.action==='repair_verdict').length,1);
});

for(const width of [1440,390])test('judgment directly follows explanations at '+width,async t=>{
 const {page,select}=await open(t,{width});await select();assert.equal(await page.locator('.rp-papers + #rp-form').count(),1);assert.equal(await page.locator('#rp-form + details.rp-review-meta').count(),1);assert(await page.getByLabel('통과',{exact:true}).isVisible());assert(!(await page.locator('.rp-review-meta').getAttribute('open')));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/tmp/repairs-1130-'+width+'.png',fullPage:true});
});

test('sample tab filters 200 without replacing full list and shares exact verdicts',async t=>{
 const base=fixture(),proto=base.items.values().next().value;
 const rows=Array.from({length:205},(_,i)=>({...base.rows[0],version_id:'sample-test-'+i,title:'표본 시험 '+i}));
 const data={rows,items:new Map(rows.map(r=>[r.version_id,{...proto,...r}]))};
 const {page,calls}=await open(t,{data,repairList:async(route,body)=>{
  const selected=body.sample===true?rows.slice(0,200):rows;
  await route.fulfill({json:{review_round:3,...(body.sample?{sample:true,sample_date:body.sample_date}:{}),versions:selected.slice(body.offset,body.offset+body.limit),total:selected.length,offset:body.offset,limit:body.limit,holds:[]}});
 },save:async(route,body)=>{
  const verdict={decision:body.decision,reason:body.reason,created_at:'2026-11-30T06:30:00Z'};
  rows.find(r=>r.version_id===body.version_id).verdict=verdict;data.items.get(body.version_id).verdict=verdict;
  await route.fulfill({json:{saved:true,duplicate:false,verdict}});
 }});
 assert.equal(await page.locator('#rp-list button').count(),205);
 assert(calls.filter(c=>c.action==='repair_list').every(c=>!c.sample));
 await page.locator('[data-sample]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===200);
 assert.match(await page.locator('h1').textContent(),/샘플 판정/);
 assert.equal(await page.locator('[data-sample]').getAttribute('aria-current'),'page');
 await page.locator('#rp-list button').first().click();await page.locator('#rp-form').waitFor();
 await page.getByLabel('통과',{exact:true}).dblclick();
 await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===199);
 await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').click();
 await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===204);
 await page.locator('#rp-filter').selectOption('all');
 assert.equal(await page.locator('#rp-list button').count(),205);
 assert.match(await page.locator('#rp-list button').first().textContent(),/통과/);
 assert.equal(calls.filter(c=>c.action==='repair_verdict').length,1);
});

for(const width of [1440,390])test('full and sample tabs stay usable at '+width,async t=>{
 const {page}=await open(t,{width});
 await page.locator('[data-sample]').click();
 await page.waitForFunction(()=>document.querySelector('[data-sample]').getAttribute('aria-current')==='page');
 assert(await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').isVisible());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(process.env.R3_UI_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.R3_UI_CAPTURE_DIR,'r3-sample-tabs-'+width+'.png')});
});
test('sample date is explicit, read-only, and never changes the full-list request',async t=>{
 const {page,calls}=await open(t);
 assert.equal(await page.locator('#rp-sample-day').isVisible(),false);
 await page.locator('[data-sample]').click();await page.locator('#rp-sample-date').waitFor();
 const today=await page.locator('#rp-sample-date').inputValue();
 await page.waitForFunction(()=>!document.getElementById('rp-sample-date').disabled);
 assert(calls.some(c=>c.action==='repair_list'&&c.sample===true&&c.sample_date===today));
 await page.locator('#rp-sample-date').fill('2026-11-29');await page.locator('#rp-sample-date').dispatchEvent('change');
 await page.waitForFunction(()=>!document.getElementById('rp-sample-date').disabled);
 assert.equal(calls.at(-1).sample_date,'2026-11-29');
 assert(calls.every(c=>c.action==='repair_list'));
 await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').click();
 await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===2);
 assert.equal(calls.at(-1).sample,undefined);assert.equal(calls.at(-1).sample_date,undefined);
});

test('sample tab refuses a stale API response that returns the full inventory',async t=>{
 const data=fixture();const {page}=await open(t,{data,repairList:async(route,body)=>route.fulfill({json:{review_round:3,versions:data.rows,total:2,offset:body.offset,limit:body.limit,holds:[]}})});
 await page.locator('[data-sample]').click();
 await page.waitForFunction(()=>document.getElementById('rp-list-status').textContent.includes('확인하지 못했습니다'));
 assert.equal(await page.locator('#rp-list button').count(),0);
});

for(const width of [1440,390])test('piecewise mixed rows preserve source and bindings in administrator papers at '+width,async t=>{
 const data=fixture();
 const tex=String.raw`f(x)=\begin{cases}\dfrac{1}{x+1}&x<0\\\sqrt{x^2+1}&0\le x<1\\2^{\frac12}&x\ge1\end{cases}`;
 const math='<div class="cond-line 수식줄"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow></mrow><annotation encoding="application/x-tex">'+tex.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</annotation></semantics></math></div>';
 for(const item of data.items.values()){item.original.question_html='<p>함수</p>'+math+'<p>의 값을 구하시오.</p>';item.revised.question_html=item.original.question_html;item.revised.solution_html='<p>구간을 확인한다.</p>'+math;}
 const before=JSON.stringify([...data.items]);const {page,calls,select}=await open(t,{data,width,captureSource:true});await select();await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>document.querySelectorAll('.rp-papers .katex').length>=3);
 const annotations=await page.locator('.rp-papers annotation[encoding="application/x-tex"]').allTextContents();assert(annotations.filter(s=>s===tex).length>=3);
 assert.equal(JSON.stringify([...data.items]),before);assert.equal(calls.filter(c=>c.action==='repair_verdict').length,0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.equal(await page.locator('.rp-papers .katex-error').count(),0);
 assert(await page.locator('.rp-papers .mfrac').count()>=3);
 if(process.env.R3_UI_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.R3_UI_CAPTURE_DIR,'admin-piecewise-'+width+'.png'),fullPage:true});
});

for(const width of [1440,390])test('one-off sample2 shows only fixed 50 exact versions and shares saved verdicts at '+width,async t=>{
 const base=fixture(),proto=base.items.values().next().value;
 const rows=Array.from({length:55},(_,i)=>({...base.rows[0],version_id:'named-test-'+i,title:'표본2 시험 '+i}));
 rows[0].verdict={decision:'usable',reason:'',created_at:'2026-11-30T08:00:00Z'};
 const data={rows,items:new Map(rows.map(r=>[r.version_id,{...proto,...r}]))};
 const {page,calls}=await open(t,{data,width,repairList:async(route,b)=>{
  const selected=b.sample_set?rows.slice(0,50):rows;
  await route.fulfill({json:{review_round:3,...(b.sample_set?{sample_set:b.sample_set,sample_set_status:'ready'}:{}),versions:selected.slice(b.offset,b.offset+b.limit),total:selected.length,offset:b.offset,limit:b.limit,holds:[]}});
 },save:async(route,b)=>{const verdict={decision:b.decision,reason:b.reason,created_at:'2026-11-30T09:00:00Z'};rows.find(r=>r.version_id===b.version_id).verdict=verdict;data.items.get(b.version_id).verdict=verdict;await route.fulfill({json:{saved:true,duplicate:false,verdict}});}});
 await page.locator('[data-sample-set]').click();await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===49);
 assert.equal(await page.locator('h1').textContent(),'3차 샘플2');assert.equal(await page.locator('[aria-current="page"]').count(),1);assert.equal(await page.locator('#rp-sample-day').isVisible(),false);
 assert(calls.filter(c=>c.sample_set).every(c=>c.sample_set==='round3-sample2-20261130'&&c.limit===50&&!Object.hasOwn(c,'sample')&&!Object.hasOwn(c,'sample_date')));
 await page.locator('#rp-filter').selectOption('all');assert.equal(await page.locator('#rp-list button').count(),50);
 assert.match(await page.locator('#rp-list button').first().textContent(),/通過|통과/);
 await page.locator('#rp-list button').nth(1).click();await page.locator('#rp-form').waitFor();
 if(process.env.R3_UI_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.R3_UI_CAPTURE_DIR,'sample2-'+width+'.png'),fullPage:true});
 await page.getByLabel('통과',{exact:true}).dblclick();await page.waitForFunction(()=>document.getElementById('rp-status').textContent.includes('저장'));
 assert.equal(calls.filter(c=>c.action==='repair_verdict').length,1);
 assert.equal(calls.find(c=>c.action==='repair_verdict').version_id,'named-test-1');
 await page.locator('[data-round="3"]:not([data-sample]):not([data-sample-set])').click();await page.waitForFunction(()=>document.querySelectorAll('#rp-list button').length===53);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
});
for(const mode of ['pending','wrong-set','wrong-total','legacy'])test('sample2 fails closed or shows pending without fetching full inventory: '+mode,async t=>{
 const data=fixture();const {page,calls}=await open(t,{data,repairList:async(route,b)=>{
 const named=b.sample_set;await route.fulfill({json:{review_round:3,...(named&&mode!=='legacy'?{sample_set:mode==='wrong-set'?'other':b.sample_set,sample_set_status:mode==='pending'?'pending':'ready'}:{}),versions:named&&mode==='pending'?[]:data.rows,total:named&&mode==='pending'?0:2,offset:b.offset,limit:b.limit,holds:[]}});
 }});
 await page.locator('[data-sample-set]').click();await page.waitForFunction(()=>/준비 중|확인하지 못했습니다/.test(document.getElementById('rp-list-status')?.textContent||''));
 assert.equal(await page.locator('#rp-list button').count(),0);assert.equal(await page.locator('#rp-form').count(),0);
 assert.equal(calls.filter(c=>c.action==='repair_verdict').length,0);
 if(mode==='pending')assert.equal(await page.locator('[data-sample-set-pending]').count(),1);
});

test('invalid or mixed sample2 URL never falls back to daily or full list',async t=>{
 const {page,calls}=await open(t);const baseUrl=new URL(page.url());
 for(const query of ['round=3&sample_set=other','round=3&sample_set=round3-sample2-20261130&sample=1','round=2&sample_set=round3-sample2-20261130']){
  const before=calls.length;await page.goto(baseUrl.origin+baseUrl.pathname+'?'+query);await page.waitForFunction(()=>document.getElementById('rp-list-status').textContent.includes('주소를 확인하지 못했습니다'));
  assert.equal(calls.length,before);assert.equal(await page.locator('#rp-list button').count(),0);
 }
});

test('SVG explanations render only as isolated images at desktop and mobile widths',async t=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"><path d="M10 70 L150 10" stroke="black"/><script>parent.syntheticExecuted=true</script><image href="https://invalid.example/forbidden.png"/></svg>';
 for(const width of [1440,390]){
  const {page,calls,select}=await open(t,{width,mutate:item=>({...item,revised:{...item.revised,solution_html:'<p>합성 해설</p><figure><img width="63%" alt="합성 그래프" src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'"></figure>'}})});
  const outside=[];page.on('request',r=>{if(r.url().includes('invalid.example'))outside.push(r.url());});
  await select();const img=page.locator('[data-paper=revised] [data-solution] img');
  await img.evaluate(i=>i.decode());
  assert.equal(await page.locator('[data-rejected]').count(),0);
  assert.equal(await img.evaluate(i=>i.naturalWidth),160);
  assert.equal(await page.evaluate(()=>window.syntheticExecuted),undefined);
  assert.deepEqual(outside,[]);assert(!calls.some(c=>c.action==='repair_verdict'));
 }
});
test('inline SVG and non-image data URLs remain rejected',async t=>{
 for(const markup of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>','<img src="data:text/html;base64,PHNjcmlwdD4=">']){
  const {page,select}=await open(t,{mutate:item=>({...item,revised:{...item.revised,solution_html:markup}})});await select();
  assert.equal(await page.locator('[data-paper=revised] [data-rejected=true]').count(),1);
 }
});
