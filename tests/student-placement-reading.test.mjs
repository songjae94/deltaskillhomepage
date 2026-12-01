import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const source=await readFile(new URL('../app/student-placement-reading.js',import.meta.url),'utf8');
const row=(id,format='short',basic=true)=>({id,version:'fixture-v1',subject:'공통수학2',answerFormat:format,metadata:{placement:{basic,answerFormat:format,difficulty:'쉬움'}}});
const basic=row('fixture-basic'),written={...row('fixture-written','written'),metadata:{}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(overrides={}){
  const requests=[],printed=[];let account='owner-a',closed=false;
  const api={catalog:async (args,options)=>{requests.push(['catalog',args,options]);return {questions:[basic,written]};},draw:async args=>{requests.push(['draw',args]);return {questions:[{...basic,questionHTML:'<p>synthetic question</p>'}],ticket:'fixture-ticket'};},previewSolutions:async args=>{requests.push(['solution',args]);return {questions:[{...basic,solutionHTML:'<p>synthetic solution</p>'}]};},...overrides};
  const window={};vm.runInNewContext(source,{window});
  const controller=window.DSPlacementReading.create({api:()=>api,subjects:()=>['공통수학2','대수'],renderFrame:(html,title)=>`FRAME:${title}:${html}`,mathStyle:async()=>'<style>fixture</style>',redraw(){},owner:()=>account,live:()=>!closed,onClose(){},onPrint:args=>printed.push(args)});
  return {controller,requests,printed,account:value=>{account=value;},close:()=>{closed=true;},api};
}
const action=(h,value)=>h.controller.click({dataset:{placementAction:value}});
const select=(h,selector,value)=>h.controller.change({value,matches:s=>s===selector});
const normal=value=>JSON.parse(JSON.stringify(value));

test('basic catalog requires placement and includes short without grading; draw is exact, answers stay hidden',async()=>{
  const h=harness();await h.controller.start('basic','공통수학2');
  assert.deepEqual(normal(h.requests[0][1]),{purpose:'print',placementGroup:'basic',subject:'공통수학2',formats:['choice','short','written'],difficulty:'쉬움'});
  assert.match(h.controller.html(),/문항 선택 \(1개\)/);assert.equal(h.requests[0][2].force,true);
  select(h,'[data-placement-index]','0');await tick();
  const draw=h.requests.find(([type])=>type==='draw')[1];assert.deepEqual(normal(draw.questionIds),[basic.id]);assert.equal(draw.count,1);assert.equal(draw.includeSolutions,false);
  assert.match(h.controller.html(),/synthetic question/);assert.doesNotMatch(h.controller.html(),/synthetic solution|data-ssp-check/);
  action(h,'solution');await tick();assert.match(h.controller.html(),/synthetic solution/);assert.deepEqual(normal(h.requests.at(-1)),['solution',{ticket:'fixture-ticket'}]);
});
test('written admits legacy written only, never interprets short as written',async()=>{
  const h=harness();await h.controller.start('written','공통수학2');
  assert.match(h.controller.html(),/문항 선택 \(1개\)/);assert.doesNotMatch(h.controller.html(),/fixture-basic/);
  assert.deepEqual(normal(h.requests[0][1].formats),['written']);assert.equal(h.requests[0][1].difficulty,undefined);
});
test('empty, failed catalog, retry and subject changes preserve safe empty state',async()=>{
  let fail=true;const h=harness({catalog:async()=>{if(fail)throw Error('fixture-failure');return {questions:[]};}});
  await h.controller.start('basic','공통수학2');assert.match(h.controller.html(),/목록을 불러오지 못/);
  fail=false;action(h,'retry');await tick();assert.match(h.controller.html(),/지금 제공할 수 있는 문항이 없/);
  select(h,'[data-placement-subject]','대수');await tick();assert.match(h.controller.html(),/<option selected>대수/);
});
test('cancel, account change and newer group reject late catalog and question responses',async()=>{
  let finish;const h=harness({catalog:()=>new Promise(resolve=>{finish=resolve;})});
  const pending=h.controller.start('basic','공통수학2');h.controller.cancel();finish({questions:[basic]});await pending;
  assert.equal(h.controller.active(),false);assert.doesNotMatch(h.controller.html(),/문항 선택 \(1개\)/);
  h.api.catalog=async()=>({questions:[basic]});await h.controller.start('basic','공통수학2');
  let drawFinish;h.api.draw=()=>new Promise(resolve=>{drawFinish=resolve;});select(h,'[data-placement-index]','0');
  h.account('owner-b');drawFinish({questions:[{...basic,questionHTML:'stale secret'}],ticket:'fixture'});await tick();assert.doesNotMatch(h.controller.html(),/stale secret/);
  h.controller.cancel();
});
test('solution denial removes both question and ticket; retry requests fresh draw',async()=>{
  const h=harness({previewSolutions:async()=>{throw Object.assign(Error('held'),{status:403});}});
  await h.controller.start('basic','공통수학2');select(h,'[data-placement-index]','0');await tick();
  action(h,'solution');await tick();assert.doesNotMatch(h.controller.html(),/synthetic question/);assert.match(h.controller.html(),/현재 제공 상태/);
  action(h,'retry');await tick();assert.equal(h.requests.filter(([type])=>type==='draw').length,2);
});
test('version change and wrong group fail closed; current hold rejection never shows source',async()=>{
  const h=harness({draw:async()=>({questions:[{...basic,version:'changed',questionHTML:'blocked source'}],ticket:'fixture'})});
  await h.controller.start('basic','공통수학2');select(h,'[data-placement-index]','0');await tick();assert.doesNotMatch(h.controller.html(),/blocked source/);
  h.api.draw=async()=>({questions:[{...basic,metadata:{placement:{basic:false,difficulty:'쉬움'}},questionHTML:'wrong group'}],ticket:'fixture'});action(h,'retry');await tick();assert.doesNotMatch(h.controller.html(),/wrong group/);
  h.api.draw=async()=>{throw Object.assign(Error('hold'),{status:409});};action(h,'retry');await tick();assert.doesNotMatch(h.controller.html(),/blocked source/);
});
test('previous/next perform fresh exact draws, print keeps group and subject, back cancels',async()=>{
  const second=row('fixture-second','choice'),opened=[];
  const h=harness({catalog:async()=>({questions:[basic,second]}),draw:async args=>{opened.push(args.questionIds[0]);return {questions:[{...(args.questionIds[0]===basic.id?basic:second),questionHTML:'synthetic'}],ticket:'fixture'};}});
  await h.controller.start('basic','공통수학2');action(h,'next');await tick();action(h,'next');await tick();action(h,'previous');await tick();
  assert.match(h.controller.html(),/<option value="0" selected>/);assert.deepEqual(opened,[basic.id,second.id,basic.id]);
  action(h,'print');assert.equal(h.printed[0].placementGroup,'basic');assert.equal(h.printed[0].subject,'공통수학2');
  action(h,'back');assert.equal(h.controller.active(),false);
});

test('collection display overrides survey phase and hides unrelated plan controls without changing the saved phase',async()=>{
  const integration=await readFile(new URL('../app/student-study-paths.js',import.meta.url),'utf8');
  const start=integration.indexOf('if(placementReading?.active())'),end=integration.indexOf('  const previousPlanPhase',start);
  const plan={hidden:false},status={hidden:false},filters={hidden:false},body={hidden:true,style:{}};
  const root={dataset:{planPhase:'survey'},toggleAttribute(){},querySelector:selector=>({'[data-study-plan]':plan,'.ssp-plan-status':status,'.ssp-desk-filters':filters}[selector])};
  const context={root,body,planPhase:'survey',placementReading:{active:()=>true,html:()=>'<article>fixture</article>'},paintBody:(node,html)=>{node.html=html;}};
  vm.runInNewContext('(function(){'+integration.slice(start,end)+'})()',context);
  assert.equal(root.dataset.planPhase,'active');assert.equal(root.dataset.sspView,'placement-reading');assert.equal(context.planPhase,'survey');
  assert.equal(body.hidden,false);assert.equal(body.style.display,'block');assert.equal(plan.hidden,true);assert.equal(status.hidden,true);assert.equal(filters.hidden,true);
  const normalStart=integration.indexOf("  const planPane=root.querySelector('[data-study-plan]');",end);
  vm.runInNewContext(integration.slice(normalStart,integration.indexOf('\n',normalStart)),{root});assert.equal(plan.hidden,false);
});
