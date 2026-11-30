import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../app/student-timed.js',import.meta.url),'utf8');
const pure={};vm.runInNewContext(source.slice(source.indexOf('function createTimedUnitRange'),source.indexOf('// End pure scope state.'))+';this.create=createTimedUnitRange;this.counts=timedCountOptions;this.constrain=constrainTimedCount;',pure);
const normal=x=>JSON.parse(JSON.stringify(x));
test('draft single/multiple/final scope, deduplication, empty application and reset',()=>{
 const range=pure.create();range.single('U1');assert.deepEqual(normal(range.ids('U1')),['U1']);
 range.begin('multiple','U1');range.toggle('U2',true);range.toggle('U2',true);assert.deepEqual(normal(range.ids('U1')),['U1']);
 assert(range.apply(['U1','U2']));assert.deepEqual(normal(range.ids()),['U1','U2']);
 range.begin('final');range.toggle('U1',false);range.toggle('U2',false);assert.equal(range.apply(['U1','U2']),false);assert.deepEqual(normal(range.ids()),['U1','U2']);
 range.toggle('U2',true);assert(range.apply(['U1','U2']));assert.equal(range.snapshot().appliedMode,'final');assert.deepEqual(normal(range.ids()),['U2']);
 range.reset();assert.deepEqual(normal(range.snapshot()),{appliedMode:'single',applied:[],draftMode:'single',draft:[]});
});
test('1..25 count choices and server shortage/zero are bounded',()=>{
 assert.deepEqual(normal(pure.counts(3)),[1,2,3]);assert.deepEqual(normal(pure.counts(0)),[]);assert.equal(pure.counts(38980).length,25);
 assert.equal(pure.constrain(25,3),3);assert.equal(pure.constrain(10,0),0);assert.equal(pure.constrain(0,7),7);
});
function harness(){
 const events={},requests=[],quoted=[],started=[];let total=4,quoteFailure=null;
 const units=[{id:'U1',label:'첫 단원',types:[]},{id:'U2',label:'둘째 단원',types:[]}];
 const rows=Array.from({length:4},(_,i)=>({id:'r3_'+i,version:'v'+i,subject:'공통수학2',sourceKind:'existing_print',answerType:'choice',unitId:i===0?'U1':'U2',unitIds:i===0?['U1']:i===1?['U1','U2']:['U2'],stage:'1'}));
 const store={getItem:()=>null,setItem(){throw Error('writes prohibited');},removeItem(){}};
 const window={DSFinalPracticeBank:[],DSService:{session:()=>true},DSWorkbookScope:{books:[{id:'B',subject:'공통수학2',label:'교재',units},{id:'G',subject:'기하',label:'기하교재',units:[{id:'G1',label:'기하단원',types:[]}]}]},DSTimedExam:{create:()=>({reset(){},render:()=>'',tick(){}})},DSCSATStudent:{mockSetup:()=>'<p>수능 기존 화면</p>'},addEventListener(){},DSStudentServices:{start:async args=>{started.push(normal(args));throw Error('fixture stops before starting');},timedCatalog:async args=>{requests.push(normal(args));const matches=rows.filter(q=>args.subject===q.subject&&(!args.unitIds?.length||args.unitIds.some(u=>q.unitIds.includes(u)))).slice(0,total);return {questions:args.selectionLimit?matches.slice(0,args.selectionLimit):[],totalCount:matches.length,levelCounts:{'1':matches.length},inventory:[],catalogVersion:'a'.repeat(64)};},quote:async args=>{quoted.push(normal(args));if(quoteFailure)throw Object.assign(Error(quoteFailure),{code:quoteFailure});return {questions:args.questionIds.map(id=>rows.find(q=>q.id===id)),chargePoints:0,firstFreeAvailable:true,catalogVersion:'a'.repeat(64)};}}};
 const document={addEventListener:(name,fn)=>(events[name]??=[]).push(fn),querySelector:()=>null};
 const instrumented=source.replace('return {render:html,fixedStartLabel,',"return {_test:{criteria,action,customSetup,unitRange,availableCount,accountChanged,setReceived:()=>{receivedSource={title:'받은 자료'};}},render:html,fixedStartLabel,");
 vm.runInNewContext(instrumented,{window,document,location:{hash:'#student',search:'',href:'https://fixture/app/#student'},localStorage:store,sessionStorage:store,setInterval(){},setTimeout,clearTimeout,requestAnimationFrame(){},URLSearchParams,URL,console,crypto:globalThis.crypto});
 const runner=window.DSStudentTimed,emit=async dataset=>{const target={dataset,value:dataset.value,checked:dataset.checked,matches:()=>false,closest:selector=>selector.includes('"school"')?{}:null,hasAttribute:key=>key==='data-time-range-mode'?('timeRangeMode'in dataset):key==='data-time-range-unit'?('timeRangeUnit'in dataset):false};for(const fn of events.change||[])fn({target});await new Promise(r=>setTimeout(r,0));};
 return {runner,window,requests,quoted,started,emit,setTotal:n=>total=n,setQuoteFailure:code=>quoteFailure=code};
}
test('UI draft edits request nothing, applied union requests once, scope reaches quote, subject resets',async()=>{
 const h=harness(),t=h.runner._test;
 await h.emit({timeField:'unit',value:'U1'});assert.deepEqual(normal(t.criteria().unitIds),['U1']);assert.equal(h.requests.length,1);
 await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U2',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});assert.equal(h.requests.length,1);
 await t.action('quote');assert.equal(h.quoted.length,0);assert.match(h.runner.render(),/data-time-action="quote" disabled/);
 await t.action('apply-range');assert.equal(h.requests.length,2);assert.deepEqual(normal(h.requests.at(-1).unitIds),['U1','U2']);assert.equal(t.availableCount(),4);
 let html=h.runner.render();assert(html.includes('1문항 · 2분'));assert(html.includes('4문항 · 8분'));assert(!html.includes('5문항 · 10분'));assert(html.includes('선택한 2개 단원'));
 await h.emit({timeField:'preset',value:'4'});await t.action('quote');assert.equal(h.quoted.length,1);assert.deepEqual(h.quoted[0].selectionScope.unitIds,['U1','U2']);assert.equal(h.quoted[0].questionIds.length,4);await t.action('start');assert.deepEqual(h.started[0].selectionScope,h.quoted[0].selectionScope);
 await t.action('dismiss');await h.emit({timeRangeMode:'',value:'final'});assert.equal(h.requests.length,3); // only bounded selection above
 await h.emit({timeRangeUnit:'U1',checked:false});await h.emit({timeRangeUnit:'U2',checked:false});await t.action('apply-range');assert.equal(h.requests.length,3);assert.deepEqual(normal(t.criteria().unitIds),['U1','U2']);await t.action('quote');assert.equal(h.quoted.length,1);
 await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');assert.equal(h.requests.length,4);assert.deepEqual(normal(t.criteria().unitIds),['U2']);assert.equal(t.unitRange.snapshot().appliedMode,'final');
 await h.emit({timeField:'subject',value:'기하'});assert.deepEqual(normal(t.criteria().unitIds),[]);assert.equal(t.unitRange.snapshot().appliedMode,'single');
 html=h.runner.render();assert.match(html,/data-time-action="quote" disabled/);assert(html.includes('지금 출제할 수 있는 문항이 없어요'));
});
test('received and CSAT setup omit range controls',()=>{
 const h=harness();assert(!h.window.DSCSATTimed.render().includes('data-time-range-mode'));
 h.window.DSService.session=()=>false;assert(!h.runner.render().includes('data-time-range-mode'));h.window.DSService.session=()=>true;h.runner._test.setReceived();assert(!h.runner._test.customSetup().includes('data-time-range-mode'));
});

test('fresh bounded selection shrinks to actual availability; zero never reaches quote',async()=>{
 const h=harness(),t=h.runner._test;
 await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U1',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');h.runner.render();
 await t.action('catalog');h.setTotal(2);await t.action('quote');assert.equal(h.quoted[0].questionIds.length,2);assert(h.runner.render().includes('2문항 · 4분'));
 await t.action('dismiss');h.setTotal(0);await t.action('catalog');h.runner.render();await t.action('quote');assert.equal(h.quoted.length,1);assert.match(h.runner.render(),/data-time-action="quote" disabled/);
});

test('returning to single mode cannot start with a prior multi-unit quote',async()=>{
 const h=harness(),t=h.runner._test;await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U1',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');h.runner.render();await t.action('quote');
 await h.emit({timeRangeMode:'',value:'single'});await t.action('start');assert.equal(h.started.length,0);assert.deepEqual(normal(t.criteria().unitIds),['U1','U2']);
 await h.emit({timeField:'unit',value:'U1'});assert.deepEqual(normal(t.criteria().unitIds),['U1']);await t.action('start');assert.equal(h.started.length,0);
});

test('initial summary has no metadata; applied bounded preparation removes duplicate selection RPC',async()=>{
 const h=harness(),t=h.runner._test;h.runner.mount();await new Promise(r=>setTimeout(r,0));assert.equal(h.requests.length,1);assert.equal(h.requests[0].selectionLimit,undefined);
 await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U1',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');
 assert.equal(h.requests.length,2);assert(h.requests[1].selectionLimit<=25);let html=h.runner.render();assert(html.includes('<details class="dst-extra"><summary>시험 범위 선택'));
 await t.action('quote');assert.equal(h.requests.length,2);assert.equal(h.quoted.length,1);await t.action('dismiss');
 await h.emit({timeField:'preset',value:'2'});await t.action('quote');assert.equal(h.requests.length,2);assert.equal(h.quoted[1].questionIds.length,2);await t.action('dismiss');
 h.setQuoteFailure('not_permitted');await t.action('quote');assert.equal(h.quoted.length,3);assert.equal(h.requests.length,2);
 h.setQuoteFailure(null);await t.action('quote');assert.equal(h.requests.length,3);assert.equal(h.quoted.length,4);
 await t.action('dismiss');await h.emit({timeField:'level',value:'2'});assert.equal(h.requests.length,4);assert.equal(h.requests.at(-1).level,'2');await t.action('quote');assert.equal(h.quoted.length,4);
});
test('preset growth beyond prepared rows triggers fresh bounded selection',async()=>{
 const h=harness(),t=h.runner._test;await t.action('catalog');h.runner.render();await h.emit({timeField:'preset',value:'2'});
 await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U1',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');h.runner.render();assert.equal(h.requests.at(-1).selectionLimit,2);
 const before=h.requests.length;await h.emit({timeField:'preset',value:'4'});assert.equal(h.requests.length,before+1);await t.action('quote');assert.equal(h.requests.length,before+1);assert.equal(h.requests.at(-1).selectionLimit,4);assert.equal(h.quoted.at(-1).questionIds.length,4);
});

test('a failed start invalidates prepared metadata before the next quote',async()=>{
 const h=harness(),t=h.runner._test;await h.emit({timeRangeMode:'',value:'multiple'});await h.emit({timeRangeUnit:'U1',checked:true});await h.emit({timeRangeUnit:'U2',checked:true});await t.action('apply-range');h.runner.render();await t.action('quote');const n=h.requests.length;
 h.window.DSStudentServices.start=async()=>{throw Object.assign(Error('not_permitted'),{code:'not_permitted'});};await t.action('start');await t.action('dismiss');await t.action('quote');assert.equal(h.requests.length,n+1);assert.equal(h.quoted.length,2);
});
