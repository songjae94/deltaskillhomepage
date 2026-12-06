import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const read = name => readFile(new URL('../app/'+name,import.meta.url),'utf8');
const [ui, supply, curriculum] = await Promise.all([
  read('student-timed.js'), read('timed-question-selection.js'), read('timed-curriculum.js'),
]);
const clone = obj => JSON.parse(JSON.stringify(obj));
const pause = () => new Promise(done=>setTimeout(done,0));
const unit = (id,label,type='T1') => ({id,label,types:[{id:type,label:'같은 풀이 유형'}]});
const subject = '공통수학2';
const books = [
  {id:'B',subject,label:'기준 교재',units:[unit('U1','함수'),unit('U2','명제','T2')]},
  {id:'OTHER',subject,label:'다른 연계교재',units:[unit('O1','함수'),unit('O2','명제','T2')]},
];
const item = (id,bookId,unitId,typeId='T1') => ({id,originalGroupId:'original-'+id,version:'v-'+id,bookId,unitId,typeId,subject,sourceKind:'existing_print',answerType:'choice',stage:'2',difficulty:'보통'});
const rows = [item('native','B','U1'),item('other1','OTHER','O1'),item('other2','OTHER','O1'),item('second','B','U2','T2')];

function harness({member=true,preview=false}={}) {
  const events={}, windowEvents={}, storage=new Map(), calls={catalog:[],quote:[],start:[],draw:[]};
  let resultVersion=null, failedStart=false, permitted=rows, user=member;
  const store={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const questionList=ids=>ids.map(id=>({...rows.find(q=>q.id===id),questionHTML:'<p>문항</p>',...(resultVersion?{version:resultVersion}:{})}));
  const document={addEventListener:(name,fn)=>(events[name]??=[]).push(fn),querySelector:()=>null,querySelectorAll:()=>[]};
  const catalog=async args=>{calls.catalog.push(clone(args));return {questions:permitted,catalogVersion:'a'.repeat(64)};};
  const window={
    document,addEventListener:(name,fn)=>(windowEvents[name]??=[]).push(fn),
    DSFinalPracticeBank:[],DSWorkbookScope:{books:clone(books)},DSService:{session:()=>user},
    DSTimedExam:{create:()=>({reset(){},render:()=>'<main>시험 중</main>',tick(){}})},
    DSCSATStudent:{mockSetup:()=>'<p>수능 기존 화면</p>'},
    DSStudentServices:{catalog,quote:async args=>{calls.quote.push(clone(args));return {questions:questionList(args.questionIds),chargePoints:300,remaining:900,catalogVersion:'a'.repeat(64)};},
      start:async args=>{calls.start.push(clone(args));if(failedStart)throw Object.assign(Error('quote_changed'),{code:'quote_changed'});return {set:{setId:'set-1',startedAt:new Date().toISOString(),durationSeconds:args.durationSeconds,status:'running',responses:{},questionIds:args.questionIds,versions:args.questionIds.map(id=>'v-'+id),preparedQuestions:questionList(args.questionIds).map(q=>({...q,format:'sandbox-html'}))}};}},
    DSGuestWorkbook:{catalog,draw:async args=>{calls.draw.push(clone(args));return {ticket:'test-ticket',questions:questionList(args.questionIds)};}},
  };
  const context=vm.createContext({window,document,localStorage:store,sessionStorage:store,history:{replaceState(){}},location:{href:'https://example.test/app/',hash:'#student',search:''},setTimeout,clearTimeout,requestAnimationFrame(){},setInterval(){},URL,URLSearchParams,crypto:globalThis.crypto});
  vm.runInContext(curriculum,context);vm.runInContext(supply,context);
  vm.runInContext(ui.replace('return {render:html,fixedStartLabel,','return {_test:{action,criteria,unitOptions,accountChanged,setReceived:()=>{receivedSource={title:"받은 자료"};}},render:html,fixedStartLabel,'),context);
  const runner=window.DSStudentTimed;
  if(!preview)void runner._test.action('open-settings');
  async function click(dataset){
    const attr='[data-'+Object.keys(dataset)[0].replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+']';
    const button={dataset,closest:selector=>selector.includes('"school"')?{}:null};
    for(const fn of events.click||[])fn({target:{closest:selector=>selector===attr?button:null}});
    await pause();
  }
  async function change(dataset,value,checked){
    const element={dataset,value,checked,matches:()=>false,closest:selector=>selector.includes('"school"')?{}:null,
      hasAttribute:name=>Object.keys(dataset).some(k=>'data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())===name)};
    for(const fn of events.change||[])fn({target:element});
    await pause();
  }
  const field=(key,value)=>change({timeField:key},String(value));
  const chapter=async id=>{await change({timeRangeMode:''},'multiple');await change({timeRangeUnit:id},'',true);};
  async function chooseBook(){await click({timeMethod:'book'});await field('book','B');}
  return {runner,window,storage,calls,click,change,field,chapter,chooseBook,action:runner._test.action,
    setVersion:v=>resultVersion=v,setAllowed:qs=>permitted=qs,failStart:()=>failedStart=true,
    signIn:async()=>{user=true;for(const fn of windowEvents['ds-session-change']||[])fn();await pause();}};
}

test('subject first and no hidden selection; member free choice and zero remain distinguishable',async()=>{
  const h=harness();h.runner.mount();assert.equal(h.calls.catalog.length,0);
  const first=h.runner.render();assert(first.indexOf('data-time-field="subject"')<first.indexOf('data-time-method="book"'));assert(!first.includes('aria-pressed="true"'));
  await h.chooseBook();assert.equal(h.runner._test.criteria().difficulty,undefined);
  assert.match(h.runner.render(),/출제 가능 4문항 · 요청 10문항/);
  await h.click({timeMethod:'difficulty'});assert.equal(h.runner._test.criteria().bookId,undefined);
  await h.click({timeDifficulty:'쉬움'});assert.match(h.runner.render(),/출제 가능 0문항/);
  assert(!h.window.DSCSATTimed.render().includes('data-time-range-mode'));
  h.runner._test.setReceived();assert(!h.runner.render().includes('data-time-range-mode'));
});

test('manual time, explicit reduction, approved base-first supplement and stable paid start scope',async()=>{
  const h=harness();await h.chooseBook();const id=h.runner._test.unitOptions().find(u=>u.label==='함수').id;
  await h.chapter(id);await h.field('minutes',40);await h.field('preset',5);await h.action('quote');
  assert.equal(h.calls.quote.length,0);assert.match(h.runner.render(),/2문항 부족/);assert.match(h.runner.render(),/직접 지정한 40분 유지/);
  await h.action('reduce-count');assert.match(h.runner.render(),/요청 3문항/);
  await h.field('preset',3);await h.action('quote');
  assert.equal(h.calls.quote.length,1);const q=h.calls.quote[0];assert.equal(q.questionIds[0],'native');
  assert.deepEqual([...q.questionIds].sort(),['native','other1','other2']);assert.equal(q.durationSeconds,2400);
  assert.match(h.runner.render(),/다른 연계교재 <strong>2문항/);assert.match(h.runner.render(),/사용할 포인트 300P/);
  h.failStart();await h.action('start');const start=h.calls.start[0];assert.deepEqual(start.questionIds,q.questionIds);assert.deepEqual(start.selectionScope,q.selectionScope);assert.equal(start.expectedCharge,300);assert.equal(start.durationSeconds,2400);
  assert.match(h.runner.render(),/다시 확인/);
});

test('guest confirmation starts no timer and issues the previewed versioned IDs on explicit start',async()=>{
  const h=harness({member:false});await h.chooseBook();const id=h.runner._test.unitOptions().find(u=>u.label==='함수').id;
  await h.chapter(id);await h.field('preset',3);await h.field('minutes',40);
  await h.action('quote');assert.equal(h.calls.draw.length,0);assert.equal(h.calls.quote.length,0);assert(!h.storage.has('ds-fixed-final-v1-1'));
  assert.match(h.runner.render(),/온라인 풀이 시작/);assert.match(h.runner.render(),/공개 온라인 풀이 · 0P/);
  await h.action('start-public');
  assert.equal(h.calls.draw.length,1);assert.equal(h.calls.draw[0].questionIds[0],'native');
  assert.equal(h.calls.draw[0].purpose,'timed');const trial=JSON.parse(h.storage.get('ds-fixed-final-v1-1'));assert.equal(trial.durationSeconds,2400);assert.deepEqual(trial.questionIds,h.calls.draw[0].questionIds);
});

test('guest mismatched issue and member changed quote cannot open a new exam',async()=>{
  for(const member of [false,true]){
    const h=harness({member});await h.chooseBook();await h.field('preset',1);h.setVersion('changed');await h.action('quote');
    if(!member)await h.action('start-public');
    assert.equal(h.calls.start.length,0);assert(!h.storage.has('ds-fixed-final-v1-1'));assert(!h.runner.render().includes('data-time-action="start"'));
  }
});

test('changing range, empty range, switching book, and authentication never reuse an old scope',async()=>{
  const h=harness({member:false});await h.chooseBook();
  const [a,b]=h.runner._test.unitOptions();await h.chapter(a.id);await h.change({timeRangeUnit:b.id},'',true);
  assert.deepEqual(clone(h.runner._test.criteria().unitIds).sort(),['U1','U2']);
  await h.field('minutes',40);await h.field('preset',2);await h.signIn();assert.match(h.runner.render(),/직접 지정한 40분 유지/);assert.equal(h.calls.catalog.at(-1).purpose,'timeattack');
  await h.change({timeRangeUnit:a.id},'',false);await h.change({timeRangeUnit:b.id},'',false);await h.action('quote');assert.equal(h.calls.quote.length,0);
  await h.change({timeRangeMode:''},'single');assert.deepEqual(clone(h.runner._test.criteria().unitIds),[]);await h.action('quote');assert.equal(h.calls.quote.length,1);
  await h.field('book','OTHER');assert(!h.runner.render().includes('data-time-action="start"'));await h.action('start');assert.equal(h.calls.start.length,0);
});

test('source scope after a shortage refresh preserves the requested paper size',async()=>{
  const h=harness();await h.chooseBook();await h.field('preset',2);h.setAllowed([rows[0]]);await h.action('catalog');
  assert.match(h.runner.render(),/출제 가능 1문항 · 요청 2문항/);await h.action('quote');assert.equal(h.calls.quote.length,0);
});

test('a successful member start displays the issued exam and recent conditions can be reapplied',async()=>{
  const h=harness();await h.chooseBook();await h.field('preset',2);await h.field('minutes',35);
  await h.action('quote');await h.action('start');
  assert.match(h.runner.render(),/시험 중/);assert.equal(h.calls.start.length,1);
  assert.equal(JSON.parse(h.storage.get('ds-timed-settings-v1')).minutes,35);
  h.runner._test.accountChanged();await h.action('open-settings');await h.action('restore-settings');
  assert.equal(h.runner._test.criteria().bookId,'B');assert.match(h.runner.render(),/직접 지정한 35분 유지/);
});

test('a late catalog response cannot replace the latest availability',async()=>{
  const h=harness();let resolveFirst;
  h.window.DSStudentServices.catalog=()=>new Promise(resolve=>{resolveFirst=resolve;});
  await h.chooseBook();assert.match(h.runner.render(),/문항 수 확인 중/);
  h.window.DSStudentServices.catalog=async()=>({questions:[]});await h.field('book','OTHER');
  resolveFirst({questions:rows});await pause();
  assert.match(h.runner.render(),/출제 가능 0문항/);assert.equal(h.runner._test.criteria().bookId,'OTHER');
});

test('CSAT quote uses its own 15/30 sizes, timer and server selection without workbook scope',async()=>{
  for(const count of [15,30]){
    const h=harness(),exam=h.window.DSCSATTimed;
    const questions=Array.from({length:count},(_,i)=>({id:'csat-'+i,version:'edition-'+i}));
    h.window.DSCSATStudent.mockSelection=async()=>questions;
    let priced,issued;
    h.window.DSStudentServices.quote=async(args)=>{priced=clone(args);return {questions,chargePoints:0,catalogVersion:'a'.repeat(64)};};
    h.window.DSStudentServices.start=async(args)=>{issued=clone(args);throw Error('fixture stopped');};
    assert.equal(exam._test.unitOptions().length,4);
    await exam._test.action('quote');assert.match(exam.render(),/수능 모의고사/);
    await exam._test.action('start');assert.equal(issued.durationSeconds,count===15?3000:6000);
    assert.deepEqual(issued.questionIds,priced.questionIds);assert.equal(issued.selectionScope,undefined);
    assert.deepEqual(h.calls.catalog,[]);
  }
});

test('received source keeps its original presets, receipt path and separate controls',async()=>{
  const h=harness();h.runner._test.setReceived();const html=h.runner.render();
  assert.match(html,/10문항 · 20분/);assert.match(html,/20문항 · 40분/);assert.match(html,/25문항 · 50분/);
  assert.match(html,/data-time-action="leave-received"/);assert.doesNotMatch(html,/data-time-method|dst-setup-layout|data-time-supplement/);
  assert.equal(h.runner.canOpenReceived({fileId:'NS-CM2-07.pdf',receiptId:'ticket'}),true);
  assert.equal(h.runner.canOpenReceived({fileId:'NS-CM2-07.pdf',receiptId:'ticket',redownloadable:false}),false);
});

test('first visit shows a static exam example, then a deliberate entry into preserved settings',async()=>{
  const h=harness({member:false,preview:true});h.runner.mount();const landing=h.runner.render();
  assert.match(landing,/시험 화면 예시/);assert.match(landing,/16:40/);assert.match(landing,/답안표/);assert.match(landing,/data-time-action="open-settings"/);
  assert.doesNotMatch(landing,/data-time-clock|data-time-method|data-time-action="quote"|몸풀기/);
  assert.equal(h.calls.catalog.length,0);assert.equal(h.calls.draw.length,0);assert.equal(h.calls.start.length,0);
  await h.action('open-settings');await h.chooseBook();await h.field('minutes',40);await h.field('preset',2);
  await h.action('view-preview');assert.match(h.runner.render(),/시험 화면 예시/);assert(!h.runner.render().includes('data-time-field'));
  await h.action('open-settings');assert.match(h.runner.render(),/직접 지정한 40분 유지/);assert.match(h.runner.render(),/요청 2문항/);
});
