(()=>{
'use strict';
// Pure scope state: draft edits never replace the applied server scope.
function createTimedUnitRange(){
 let appliedMode='single',applied=[],draftMode='single',draft=[];
 const unique=xs=>[...new Set(xs.filter(x=>typeof x==='string'&&x))];
 return {
  reset(){appliedMode='single';applied=[];draftMode='single';draft=[];},
  single(id){appliedMode='single';applied=id?[id]:[];draftMode='single';draft=[...applied];},
  begin(mode,singleId=''){if(!['single','multiple','final'].includes(mode))return false;draftMode=mode;draft=applied.length?[...applied]:singleId?[singleId]:[];return true;},
  toggle(id,checked){draft=checked?unique([...draft,id]):draft.filter(x=>x!==id);},
  apply(validIds){const valid=new Set(validIds),next=unique(draft).filter(id=>valid.has(id));if(draftMode==='single'||!next.length)return false;appliedMode=draftMode;applied=next;draft=[...next];return true;},
  ids(singleId=''){return appliedMode==='single'?(singleId?[singleId]:[]):[...applied];},
  snapshot(){return {appliedMode,applied:[...applied],draftMode,draft:[...draft]};}
 };
}
function constrainTimedCount(wanted,available){if(!Number.isSafeInteger(available))return wanted;if(available<=0)return 0;return Math.min(25,available,Number.isSafeInteger(wanted)&&wanted>0?wanted:10);}
function timedCountOptions(available){return Array.from({length:Math.max(0,Math.min(25,Number.isSafeInteger(available)?available:25))},(_,i)=>i+1);}
// End pure scope state.
function createRunner(csat){
const bank=window.DSFinalPracticeBank;
const byId=new Map(bank.map(q=>[q.id,q]));
const gradeNames=['','공통수학2','미적분Ⅰ','기하','확률과 통계'];
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// v66: shared preprocessor · R5 marks · counted failures (math-typeset-v66.js), same as every other surface.
const math=s=>window.DSMathTypeset?window.DSMathTypeset.dollars(s,escape):String(s).split('$').map((part,i)=>i%2?katex.renderToString(part,{throwOnError:false,trust:false,output:'htmlAndMathml'}):escape(part)).join('');
const signed=()=>Boolean(window.DSService?.session());
const service=()=>window.DSStudentServices;
// Only the already public final-practice and DeltaSkill original workbook collections enter this inventory.
const publicBooks=new Map((window.DSStudentStudyPaths?.books||[]).map(b=>[b.id,b.title]));
const finalUnits=new Map([
 ['집합과 명제',['집합의 연산','명제와 조건']], ['합성함수와 역함수',['합성함수','역함수']],
 ['유리함수',['유리함수의 점근선','유리함수와 교점']], ['무리함수',['무리함수의 치역','무리방정식','무리함수의 정의역']],
 ['함수의 극한',['함수의 극한']], ['미분',['미분계수','접선의 방정식','극대와 극소']],
 ['적분',['부정적분','정적분과 넓이','속도와 이동 거리','정적분으로 정의된 함수','정적분','다항함수의 적분']]
].flatMap(([group,units])=>units.map(name=>[name,group])));
// Explicit matches to the current member menu; unknown public units retain their source label.
const menuUnits=new Map([
 ['집합의 연산','집합'],['명제와 조건','명제'],['합성함수','함수'],['역함수','함수'],
 ...['유리함수의 점근선','유리함수와 교점','무리함수의 치역','무리방정식','무리함수의 정의역','유리함수','무리함수','유리함수와 무리함수'].map(name=>[name,'유리함수와 무리함수']),
 ['미분계수','미분계수와 도함수'],['접선의 방정식','도함수의 활용'],['극대와 극소','도함수의 활용'],
 ...['부정적분','정적분','다항함수의 적분','정적분으로 정의된 함수'].map(name=>[name,'부정적분과 정적분']),
 ['정적분과 넓이','정적분의 활용'],['속도와 이동 거리','정적분의 활용']
]);
const publicBank=csat?[]:bank.map(q=>({...q,examUnit:menuUnits.get(q.unit)||q.unit,legacyExamUnit:finalUnits.get(q.unit)||q.unit,book:''}));
if(!csat)for(const q of window.DSStudentStudyPaths?.publicTimedOriginals?.()||[]){
 const g=gradeNames.indexOf(q.subject);
 if(g<=0||!publicBooks.has(q.book)||!Array.isArray(q.options)||!Number.isInteger(q.answer)||q.answer<0||q.answer>=q.options.length)continue;
 const row={...q,grade:g,examUnit:menuUnits.get(q.unit)||menuUnits.get(q.subunit)||q.unit,legacyExamUnit:q.subunit||({rational:'유리함수',radical:'무리함수'}[q.book])||q.unit,
  format:'sandbox-html',answerType:'choice',optionCount:q.options.length,
  questionHTML:'<article><p>'+q.prompt+'</p><ol>'+q.options.map(v=>'<li>'+v+'</li>').join('')+'</ol></article>',
  solutionHTML:'<article>'+q.solution.map(v=>'<p>'+v+'</p>').join('')+'</article>'};
 publicBank.push(row);byId.set(q.id,row);
}
const guestWorkbook=()=>!csat&&window.DSGuestWorkbook;
function guestCriteria(){const c=criteria();return {purpose:'timed',subject:c.subject,...(c.difficulty?{difficulty:c.difficulty}:{}),...(c.fixedSetId?{fixedSetId:c.fixedSetId,fixedSetRevision:c.fixedSetRevision}:{}),...(c.bookId?{bookId:c.bookId}:{}),unitIds:c.unitIds,typeIds:c.typeIds};}
function publicCandidates(g,b='',u=''){
 return publicBank.filter((q,i,rows)=>q.grade===g&&(!b||q.book===b)&&(!u||q.examUnit===u)&&rows.findIndex(row=>row.id===q.id)===i);
}
function guestSelection(){
 const rows=publicCandidates(grade,book,unit);
 if(!guestSizes(rows.length).includes(count))return [];
 const seen=new Set(existingSchoolTrial()?.questionIds||[]);
 const shuffle=items=>{for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}return items;};
 // Run only at a new start; the stored order is reused on refresh and resume.
 return [...shuffle(rows.filter(q=>!seen.has(q.id))),...shuffle(rows.filter(q=>seen.has(q.id)))].slice(0,count);
}
function guestSizes(n){return [...new Set([...[5,10,20,25].filter(k=>k<=n),Math.min(n,25)])].filter(Boolean).sort((a,b)=>a-b);}
function normalizeGuestCount(){const sizes=guestSizes(publicCandidates(grade,book,unit).length);if(!sizes.includes(count))count=sizes.filter(n=>n<=10).at(-1)||sizes[0]||0;minutes=count*2;}
const subjects=['공통수학2','미적분Ⅰ','기하','확률과 통계'];
const presets=[10,20,25];
let currentSubject=subjects[0],dialogMode='';
let settingsOpen=false,previewRequested=false;
const unitRange=createTimedUnitRange();let rangeError='',quotedSelectionScope=null;
let selectionMode='',difficulty='',fixedSetId='',manualTime=false,confirmedPlan=null;
const selector=()=>window.DSTimedQuestionSelection;
function usePlanner(){return !csat&&!receivedSource&&!fixedTimed()&&(signed()||guestWorkbook());}
function updateCount(value){count=value;if(!manualTime)minutes=count*2;}
function selectionReady(){return csat||receivedSource||(!signed()&&!guestWorkbook())||Boolean(selectionMode==='book'?book:selectionMode==='difficulty'&&difficulty);}
const fixedTimed=()=>!csat&&(window.DSTimedFixedSets||[]).find(s=>s.id===fixedSetId&&s.subject===currentSubject&&s.difficulty===difficulty)||null;
let grade=1,level='',unit='',book='',count=10,minutes=20,active=null,quote=null,selection=[],busy=false,notice='',epoch=0;
const space=csat?'csat':'school';
const guestLoginUrl=csat?'/auth/?next='+encodeURIComponent('/app/?csatMode=mock#csat'):'#login';
const scope='.ds-timed[data-timed-space="'+space+'"]';
const label=q=>gradeNames[q.grade]+' · '+q.unit;
const recentKey='ds-timed-settings-v1';
function settingsSnapshot(){
 const range=unitRange.snapshot();
 return {subject:currentSubject,selectionMode,book,difficulty,fixedSetId,type,level,manualTime,minutes,count,selected:range.applied,rangeMode:range.appliedMode};
}
function recentSettings(){try{return JSON.parse(sessionStorage.getItem(recentKey));}catch{return null;}}
function rememberSettings(){if(!csat&&!receivedSource)try{sessionStorage.setItem(recentKey,JSON.stringify(settingsSnapshot()));}catch{}}
function restoreSettings(saved){
 if(!saved||!subjects.includes(saved.subject)||!['book','difficulty'].includes(saved.selectionMode))return false;
 currentSubject=saved.subject;grade=gradeNames.indexOf(currentSubject);selectionMode=saved.selectionMode;
 const savedBook=window.DSTimedCurriculum.titleId(saved.book);
 book=selectionMode==='book'&&bookChoices().some(b=>b.id===savedBook)?savedBook:'';
 difficulty=selectionMode==='difficulty'&&['전체','어려움','보통','쉬움'].includes(saved.difficulty)?saved.difficulty:'';
 fixedSetId=saved.fixedSetId||'';if(!fixedTimed()||!signed()&&!fixedTimed()?.guestTimed)fixedSetId='';
 unit='';unitRange.reset();type='';
 if(saved.rangeMode==='multiple'){
  unitRange.begin('multiple');
  const choices=unitOptions().map(u=>u.id);
  for(const id of Array.isArray(saved.selected)?saved.selected:[])if(choices.includes(id))unitRange.toggle(id,true);
  unitRange.apply(choices);
 }
 if(saved.type&&typeOptions().some(t=>t.id===saved.type))type=saved.type;
 level=['1','2','3','4'].includes(saved.level)?saved.level:'';
 count=fixedTimed()?20:timedCountOptions(null).includes(saved.count)?saved.count:10;
 manualTime=saved.manualTime===true&&Number.isInteger(saved.minutes)&&saved.minutes>=1&&saved.minutes<=120;
 minutes=manualTime?saved.minutes:count*2;
 return true;
}
function accountChanged(){selectionMode='';manualTime=false;confirmedPlan=null;difficulty='';fixedSetId='';unitRange.reset();rangeError='';quotedSelectionScope=null;settingsOpen=false;previewRequested=false;currentSubject=subjects[0];grade=1;book='';unit='';type='';level='';count=10;minutes=20;exam.reset();dialogMode='';receivedSource=null;epoch++;seq++;remote=null;remoteStatus='';resources.clear();reviewLoads.clear();catalogById.clear();menuStocks.clear();subjectInventory.clear();active=null;quote=null;notice='';busy=false;selection=[];}
let previousMember=signed(),claiming=false;
const resultKey=csat?'ds-csat-timed-submit-v1':'ds-school-timed-submit-v1';
const trialHash=csat?'#csat':'#student';
const trialReturn=id=>'/app/?'+(csat?'csatMode=mock':'studentMode=timed')+'&trialResult='+encodeURIComponent(id)+trialHash;
let resultCache,gradeError=false;
const fixedStorage=()=>csat?localStorage:sessionStorage;
function logoutMarker(){
 try{return localStorage.getItem('ds_logout_epoch')||'';}catch{return '';}
}
function resultTicket(){
 if(resultCache!==undefined)return resultCache;
 try{return resultCache=JSON.parse(sessionStorage.getItem(resultKey));}catch{return resultCache=null;}
}
let submittingTicket=null;
function loginTicket(){
 if(location.hash!=='#login')return null;
 const ticket=resultTicket();
 return ticket?.id&&new URLSearchParams(location.search).get('trialLogin')===ticket.id?ticket:null;
}
if(loginTicket()&&!signed())window.DSLoginReturn=trialHash;
function replaceTrialQuery(key,value){
 const url=new URL(location.href);url.searchParams.delete('trialLogin');url.searchParams.delete('trialResult');
 if(key)url.searchParams.set(key,value);
 history.replaceState(history.state,'',url);
}
document.addEventListener('submit',event=>{
 if(event.target.id==='login-form')submittingTicket=loginTicket()?.id||null;
},true);
document.addEventListener('click',event=>{
 const ticket=loginTicket(),link=event.target.closest?.('a[href]');
 if(!ticket||!link)return;
 const url=new URL(link.href);
 if(url.origin!==location.origin||url.pathname!=='/auth/')return;
 url.searchParams.set('next',trialReturn(ticket.id));
 link.href=url.href;
},true);
window.addEventListener('hashchange',()=>{
 if(location.hash==='#login')return;
 submittingTicket=null;
 if(new URLSearchParams(location.search).get('trialLogin')===resultTicket()?.id)replaceTrialQuery();
});
function setTicket(ticket){
 gradeError=false;resultCache=ticket;
 try{if(ticket)sessionStorage.setItem(resultKey,JSON.stringify(ticket));else sessionStorage.removeItem(resultKey);}catch{}
}
function clearTrial(){
 setTicket(null);
 try{for(const g of [1,2,3,4])fixedStorage().removeItem(fixedKey(g));}catch{}
}
window.addEventListener('ds-session-change',()=>{
 if(signed()&&submittingTicket&&loginTicket()?.id===submittingTicket){
  replaceTrialQuery('trialResult',submittingTicket);submittingTicket=null;
 }
 const preserved=!csat&&!receivedSource&&!previousMember&&signed()&&selectionReady()?settingsSnapshot():null;
 if(previousMember&&!signed()){if(!csat)try{sessionStorage.removeItem(recentKey);}catch{}clearTrial();try{sessionStorage.removeItem('ds-member-timed-drafts-v1');}catch{}}
 previousMember=signed();accountChanged();if(preserved&&restoreSettings(preserved)&&!resultTicket()){settingsOpen=true;void loadCatalog();}
});
window.addEventListener('storage',event=>{
 if(event.key==='ds_tk'||event.key==='ds_logout_epoch'||event.key===null){
  clearTrial();
  if(active?.kind==='fixed'){accountChanged();paint();}
 }
});
function options(values,chosen){return values.map(([value,title,disabled])=>'<option value="'+escape(value)+'"'+(disabled?' disabled':'')+(String(chosen)===String(value)?' selected':'')+'>'+escape(title)+'</option>').join('');}
const fixedKey=g=>csat?'ds-fixed-csat-mini-v1':'ds-fixed-final-v1-'+g;
function fixedQuestions(g){
 if(!csat)return bank.filter(q=>q.grade===g);
 return (window.DSBasicExamV34?.questions||[]).slice(0,15);
}
function remembered(g){
 try{
  const prior=JSON.parse(fixedStorage().getItem(fixedKey(g))),ids=fixedQuestions(g).map(q=>q.id);
  if((prior?.logoutMarker||'')!==logoutMarker()||prior?.owner&&!signed())return null;
  if(prior?.kind!=='fixed'||prior.grade!==g||!Number.isFinite(prior.startedAt)||!Array.isArray(prior.questionIds))return null;
  if(!csat&&prior.guestWorkbook){
   const qs=prior.publicQuestions;
   if(typeof prior.publicTicket!=='string'||!Array.isArray(qs)||qs.length<1||qs.length>25||qs.length!==prior.questionIds.length||new Set(prior.questionIds).size!==qs.length||qs.some((q,i)=>q.id!==prior.questionIds[i]||typeof q.questionHTML!=='string'||!q.questionHTML.trim()||!['choice','integer'].includes(q.answerType)))return null;
   for(const q of qs)resources.set(q.id,{...q,format:'sandbox-html',...(prior.gradedResponses?.[q.id]?{answer:prior.gradedResponses[q.id].answer,solutionHTML:prior.gradedResponses[q.id].solutionHTML||''}:{})});
   return prior;
  }
  if(!csat&&prior.selection){
   const {book,unit,count}=prior.selection;
   if(typeof book!=='string'||typeof unit!=='string'||!Number.isInteger(count)||count<1||count>25)return null;
   const allowed=new Set(publicBank.filter(q=>q.grade===g&&(!book||q.book===book)&&(!unit||q.examUnit===unit||q.legacyExamUnit===unit)).map(q=>q.id));
   return prior.questionIds.length===count&&new Set(prior.questionIds).size===count&&prior.questionIds.every(id=>allowed.has(id))?prior:null;
  }
  const valid=(prior.questionIds.length===ids.length||!csat&&prior.questionIds.length===8)&&prior.questionIds.every((id,i)=>id===ids[i]);
  if(valid&&csat)for(const q of fixedQuestions(g))resources.set(q.id,{...fetchItem(q,q),version:q.version});
  return valid?prior:null;
 }catch{return null;}
}
function existingSchoolTrial(){
 if(csat)return null;
 return [1,2,3,4].map(remembered).filter(Boolean).sort((a,b)=>b.startedAt-a.startedAt)[0]||null;
}
function saveFixed(){if(active?.kind==='fixed')try{fixedStorage().setItem(fixedKey(active.grade),JSON.stringify(active));}catch{}}
function remaining(){return Math.max(0,Math.ceil((new Date(active.startedAt).getTime()+active.durationSeconds*1000-(Date.now()+(active.offset||0)))/1000));}
function clock(){const seconds=remaining();return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
function nextRequest(){return crypto.randomUUID();}
function verifiedFrame(q,solution){
 const publicQuestion=window.DSBasicExamV34?.questions.find(row=>row.id===q.id&&row.version===q.version);
 const path=publicQuestion?.[solution?'solutionFrame':'questionFrame'];
 if(!path)return '';
 const url=new URL(path,document.baseURI);
 return url.origin===location.origin&&url.pathname.includes('/assets/canonical-exam-v36/')?url.href:'';
}
function dictionaryReview(q,solution){return solution&&active?.kind==='custom'&&['finished','expired'].includes(active.status)&&q._reviewSet===active.setId&&q._reviewEpoch===epoch?window.DSDictionaryLinks?.render?.(q.metadata?.dictionaryLinks,{allowed:true,subject:q.subject,questionId:q.id,questionVersion:q.version})||'':'';}
function questionContent(q,solution=false,includeDictionary=true){
 if(solution&&active?.kind==='custom'&&['finished','expired'].includes(active.status)&&!verifiedFrame(q,true)){
  const item=active;const cached=known(q.id);
  if(cached?._reviewSet!==item.setId||cached?._reviewEpoch!==epoch){
   if(cached?._reviewError)return '<p role="status">해설을 불러오지 못했어요.</p><button type="button" data-time-review-retry="'+escape(q.id)+'">해설 다시 불러오기</button>';
   queueMicrotask(()=>reviewFor(item,q.id).catch(()=>{}));return '<p role="status">해설을 불러오고 있어요.</p>';
  }
  q=cached;
 }
 if(q.format==='sandbox-html'){
  const fragment=solution?q.solutionHTML:q.questionHTML;
  return (fragment?window.DSStudentFragment.render(fragment,(q.unit||'문항')+(solution?' 해설':' 문제'),{row:q,section:solution?'solution':'question'}):'')+(includeDictionary?dictionaryReview(q,solution):'');
 }
 const frame=verifiedFrame(q,solution);
 if(frame)return '<iframe class="dst-source-frame" title="'+escape(q.unit+(solution?' 해설':' 문제'))+'" src="'+escape(frame)+'"></iframe>';
 const content=math(q[solution?'solution':'prompt']||'');
 if(solution||!q.options?.length)return content;
 return content+'<ol>'+q.options.map(v=>'<li>'+math(String(v))+'</li>').join('')+'</ol>';
}
async function sizeFrame(frame){
 if(!frame.contentDocument?.body||frame.contentDocument.URL==='about:blank')await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('문항 로딩 지연')),9000);frame.addEventListener('load',()=>{clearTimeout(timer);ok();},{once:true});});
 const doc=frame.contentDocument;if(!doc?.body)return;await doc.fonts.ready;
 frame.style.height='1px';frame.style.height=Math.ceil(Math.max(doc.body.scrollHeight,doc.documentElement.scrollHeight))+'px';
}
document.addEventListener('load',event=>{const el=event.target;if(el?.matches?.('.dst-source-frame') && el.closest(scope))sizeFrame(el).catch(()=>{});},true);
function displayedAnswer(q,value){
 if(value==null||value==='')return '미응답';
 return q.answerType==='choice'?String(Number(value)+1)+'번':String(value);
}
function renderPaper(ids,solution=false){
 return ids.map((id,i)=>{const q=known(id);return '<article class="dst-question"><b>'+String(i+1).padStart(2,'0')+'</b><div><small>'+escape(q.unit)+'</small>'+(solution?'<p><strong>정답 '+escape(q.answer==null?'채점 결과 확인 중':displayedAnswer(q,q.answer))+'</strong></p><div class="solbody">'+questionContent(q,true)+'</div>':'<div>'+questionContent(q)+'</div>')+'</div></article>';}).join('');
}
let solutionLayoutRequest;
function loadSolutionLayout(){
 if(window.DSSolutionPrint?.prepare)return Promise.resolve(window.DSSolutionPrint.prepare);
 if(!solutionLayoutRequest){
  solutionLayoutRequest=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   const fail=()=>{clearTimeout(timeout);script.remove();reject(Error('solution_layout_unavailable'));};
   const timeout=setTimeout(fail,15000);
   script.onload=()=>{
    if(!window.DSSolutionPrint?.prepare){fail();return;}
    clearTimeout(timeout);
    resolve(window.DSSolutionPrint.prepare);
   };
   script.onerror=fail;
   script.src=new URL('solution-print-layout.js?v=797cea5c9678',document.baseURI).href;
   document.head.append(script);
  }).catch(error=>{solutionLayoutRequest=null;throw error;});
 }
 return solutionLayoutRequest;
}
async function gradedPrintRows(set,ids){
 const responses=ids.map(id=>({id,answer:set.responses[id]==null||set.responses[id]===''?null:Number(set.responses[id])}));
 const response=await guestWorkbook().grade({ticket:set.publicTicket,responses,includeSolutions:true});
 const rows=response.results;
 if(active!==set||!signed()||!Array.isArray(rows)||rows.length!==ids.length)throw Error('set_changed');
 return rows.map((row,i)=>{
  const q=known(ids[i]);
  if(!q||row.id!==q.id||row.version!==q.version||row.answer!==set.gradedResponses?.[q.id]?.answer||typeof row.solutionHTML!=='string'||!row.solutionHTML.trim())throw Error('solution_unavailable');
  return {...q,answer:row.answer,solutionHTML:row.solutionHTML};
 });
}
async function printPaper(ids,title,includeSolutions=true){
 const w=window.open('','_blank');if(!w){notice='인쇄 창을 허용해 주세요.';paint();return;}
 const doc=w.document;doc.open();doc.write('<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body><p role="status">문제지와 해설을 조판하고 있어요.</p></body></html>');doc.close();doc.title=title;
 try{
  if(active?.kind==='custom'){const item=active;await item.loadAllQuestions?.();if(includeSolutions){if(!['finished','expired'].includes(item.status))throw Error('not_graded');for(let i=0;i<ids.length;i+=2)await Promise.all(ids.slice(i,i+2).map(id=>reviewFor(item,id,false)));}if(active?.setId!==item.setId)throw Error('set_changed');}
  let gradedRows;
  if(includeSolutions&&active?.guestWorkbook){
   if(!['finished','expired'].includes(active.status)||!signed())throw Error('not_graded');
   gradedRows=await gradedPrintRows(active,ids);
  }
  const stylesRequest=Promise.all(['assets/vendor/katex-0.18.4/katex-embed.css','student-hub.css'].map(async name=>{const r=await fetch(new URL(name,document.baseURI));if(!r.ok)throw Error();return r.text();}));
  // The print popup can defer external font requests until after pagination.
  // Install an already loaded face so line and column measurements use the print font.
  const fontRequest=includeSolutions?fetch(new URL('assets/fonts/NotoSerifKR-Medium.woff2',document.baseURI)).then(async response=>{
   if(!response.ok)throw Error('print_font_unavailable');
   const face=new w.FontFace('DS Timed Print Serif',await response.arrayBuffer(),{weight:'500'});
   doc.fonts.add(await face.load());
  }):null;
  const [styles]=await Promise.all([stylesRequest,fontRequest]);
  if(w.closed)return;
  const style=doc.createElement('style');style.textContent=styles.join('\n');doc.head.append(style);
  const base=doc.createElement('base');base.href=document.baseURI;doc.head.prepend(base);
  const printStyle=doc.createElement('style');printStyle.textContent=`
   @page{size:A4;margin:15mm}html,body{margin:0;padding:0;background:white;color:black}
   .dst-paper .dst-solution-sheet{width:180mm;height:267mm;padding:0;break-after:page;overflow:visible}
   .dst-solution-sheet>header{box-sizing:border-box;height:26mm;padding:2mm 0 3mm;border-bottom:.35mm solid #333;margin:0 0 4mm}
   .dst-solution-sheet>header h1{font-size:16pt;margin:2mm 0;line-height:1.3}
   .dst-solution-sheet>header small,.dst-solution-sheet>header p{font-size:9pt;line-height:1.4;margin:0}
   .dst-solution-flow{height:228mm;column-count:2;column-gap:8mm;column-rule:.2mm solid #b9b9b9;column-fill:auto}
   .dst-solution-item{break-inside:avoid-column;margin:0 0 6mm;padding:0;border:0;overflow-wrap:break-word}
   .dst-solution-item>h2{font:700 11pt/1.5 'Apple SD Gothic Neo','Malgun Gothic',sans-serif;margin:0 0 2.5mm;padding:0 0 1.5mm;break-after:avoid}
   .dst-solution-item>h2 small{font-size:9pt;font-weight:400;margin-left:2mm}
   .dst-solution-item .solbody{font:500 10.5pt/1.85 'DS Timed Print Serif','Noto Serif KR','Batang',serif;color:black;word-break:keep-all;orphans:2;widows:2}
   .dst-solution-item .solbody p{margin:0 0 2.5mm;line-height:1.85}
   .dst-solution-item .solbody .katex{font-size:1em}.dst-solution-item .katex-display{text-align:left;margin:2.5mm 0}
   .dst-solution-item .katex-display>.katex{text-align:left}.dst-solution-item .solbody ol{padding-left:5mm}
   .dst-solution-footer{height:8mm;box-sizing:border-box;padding-top:2mm;font:8pt/1.4 sans-serif;text-align:right;color:#555}
   .dst-print-measure{position:absolute;left:-100000px;top:0;width:86mm;visibility:hidden}
   .dst-paper>.dst-sheet:last-child{break-after:auto}
  `;doc.head.append(printStyle);
  const main=doc.createElement('main');main.className='dst-paper';
  const groupSize=ids.some(id=>known(id).format==='sandbox-html'||verifiedFrame(known(id),false))?1:4;
  for(let i=0;i<ids.length;i+=groupSize){
   const chunk=ids.slice(i,i+groupSize),sheet=doc.createElement('section');sheet.className='dst-sheet';
   sheet.innerHTML='<header><small>DELTASKILL　·　학생용 문제지</small><h1>'+escape(title)+'</h1><p>델타스킬　·　'+(i+1)+'–'+(i+chunk.length)+'번</p></header>'+renderPaper(chunk,false);
   sheet.querySelectorAll('.dst-question>b').forEach((el,j)=>el.textContent=String(i+j+1).padStart(2,'0'));main.append(sheet);
  }
  doc.body.replaceChildren(main);
  await Promise.all([...main.querySelectorAll('iframe')].map(f=>f.matches('.ds-student-fragment')?window.DSStudentFragment.fit(f):sizeFrame(f)));
  if(includeSolutions){
   const prepare=await loadSolutionLayout();
   const measure=doc.createElement('div');measure.className='dst-print-measure';doc.body.append(measure);
   const entries=[];
   for(let index=0;index<ids.length;index++){
    const q=gradedRows?.[index]||known(ids[index]),entry=doc.createElement('article');entry.className='dst-solution-item';entry.dataset.questionNumber=String(index+1);
    entry.innerHTML='<h2>'+String(index+1).padStart(2,'0')+' <small>정답 '+escape(q.answer==null?'채점 결과 확인 중':displayedAnswer(q,q.answer))+'</small></h2><div class="solbody">'+questionContent(q,true,false)+'</div>';
    measure.append(entry);
    for(const frame of [...entry.querySelectorAll('iframe')]){
     if(frame.matches('.ds-student-fragment'))await window.DSStudentFragment.fit(frame);else await sizeFrame(frame);
     const source=frame.contentDocument;if(!source?.body)throw Error('solution_unavailable');await source.fonts.ready;
     const fragment=doc.createDocumentFragment();
     for(const node of source.body.childNodes)fragment.append(doc.importNode(node,true));
     fragment.querySelectorAll('script,style,link,meta,base,iframe,frame,frameset,object,embed,form,button,input,video,audio,foreignObject,animate,animateMotion,animateTransform,set').forEach(node=>node.remove());
     for(const element of fragment.querySelectorAll('*')){
      for(const attribute of [...element.attributes]){
       const key=attribute.name.toLowerCase(),value=attribute.value;
       if(key.startsWith('on')||['srcdoc','target','download','action','formaction','srcset','ping','autofocus','contenteditable'].includes(key)){element.removeAttribute(attribute.name);continue;}
       if(['href','xlink:href','src'].includes(key)){
        if(value.startsWith('#'))continue;
        const image=/^(?:img|image)$/i.test(element.localName),data=/^data:image\/(?:png|jpeg|gif|webp|svg\+xml)[;,]/i.test(value);
        let local='';try{const u=new URL(value,source.baseURI);if(u.origin===location.origin&&/^https?:$/.test(u.protocol))local=u.href;}catch{}
        if(image&&(data||local))element.setAttribute(attribute.name,data?value:local);else element.removeAttribute(attribute.name);
       }
      }
      for(const key of [...element.style]){
       const value=element.style.getPropertyValue(key),urls=[...value.matchAll(/url\s*\(([^)]*)\)/gi)];
       if(/expression\s*\(|@import|javascript:|-moz-binding|behavior/i.test(value)||urls.some(match=>!/^['"]?#[-\w:.]+['"]?$/.test(match[1].trim())))element.style.removeProperty(key);
      }
     }
     frame.replaceWith(fragment);
    }
    if(!entry.querySelector('.solbody').textContent.trim()&&!entry.querySelector('.solbody img,.solbody svg'))throw Error('solution_unavailable');
    entries.push(entry);entry.remove();
   }
   measure.remove();await doc.fonts.ready;
   let flow;const pages=[];
   const newPage=()=>{const sheet=doc.createElement('section');sheet.className='dst-sheet dst-solution-sheet';sheet.innerHTML='<header><small>DELTASKILL　·　정답과 해설</small><h1>'+escape(title)+'</h1><p>문제지의 문항 번호에 맞춰 확인하세요.</p></header><div class="dst-solution-flow"></div><footer class="dst-solution-footer"></footer>';main.append(sheet);pages.push(sheet);flow=sheet.querySelector('.dst-solution-flow');};
   const fits=()=>{prepare(flow);return flow.scrollWidth<=flow.clientWidth+2&&[...flow.querySelectorAll('.solbody img,.solbody table')].every(el=>el.getBoundingClientRect().right<=flow.getBoundingClientRect().right+2);};
   const blocks=body=>{const nodes=[...body.childNodes].filter(n=>n.nodeType===1||n.textContent.trim());if(nodes.length===1&&nodes[0].nodeType===1&&nodes[0].matches('div,article,section')&&nodes[0].children.length>1)return blocks(nodes[0]);return nodes;};
   newPage();
   for(const entry of entries){
    flow.append(entry);if(fits())continue;
    entry.remove();if(flow.children.length)newPage();flow.append(entry);if(fits())continue;
    entry.remove();const parts=blocks(entry.querySelector('.solbody'));if(parts.length<2)throw Error('solution_block_too_tall');
    let segment,body,continued=false;
    const nextSegment=()=>{segment=entry.cloneNode(false);const heading=entry.querySelector('h2').cloneNode(true);if(continued)heading.append(doc.createTextNode(' · 계속'));body=doc.createElement('div');body.className='solbody';segment.append(heading,body);flow.append(segment);continued=true;};
    nextSegment();
    for(const part of parts){body.append(part);if(fits())continue;part.remove();if(!body.childNodes.length)segment.remove();newPage();nextSegment();body.append(part);if(!fits())throw Error('solution_block_too_tall');}
   }
   const lastFlow=pages.at(-1).querySelector('.dst-solution-flow');lastFlow.style.columnFill='balance';prepare(lastFlow);
   pages.forEach((sheet,i)=>sheet.querySelector('footer').textContent='정답과 해설　'+(i+1)+' / '+pages.length);
  }
  await doc.fonts.ready;
  await new Promise(resolve=>{
   const timer=setTimeout(resolve,250);
   w.requestAnimationFrame(()=>w.requestAnimationFrame(()=>{clearTimeout(timer);resolve();}));
  });
  if(!w.closed)w.print();
 }catch{if(!w.closed)doc.body.textContent='문제지 조판을 불러오지 못했습니다. 창을 닫고 다시 인쇄해 주세요.';}
}
function title(){
 if(csat)return (active?.questionIds.length||count)===30?'수능 실전 모의고사':'수능 미니 모의고사';
 if(receivedSource)return receivedSource.title+' 타임어택';
 if(active?.kind==='fixed'&&active.selection)return [gradeNames[active.grade],publicBooks.get(active.selection.book)||window.DSWorkbookScope?.books.find(b=>b.id===active.selection.book)?.label,active.selection.unitLabel||active.selection.unit].filter(Boolean).join(' · ')+' 타임어택';
 return active?.kind==='custom'?(known(active.questionIds[0])?.subject||currentSubject)+' 맞춤 타임어택':'고'+grade+' '+gradeNames[grade]+' 기말 연습';
}
function paperQuestion(q,index,total,answerBox=''){
 return `<article class="quick-paper ta-question-v18 sl54-paper-preview dst-sheet" tabindex="-1">
 <div class="paper-heading"><span>${escape(q.unit||'타임어택')}</span><span>${index+1} / ${total}</span></div>
 <div class="quick-question"><b class="question-no">${String(index+1).padStart(2,'0')}</b><div class="dst-prompt question-stem">${questionContent(q)}</div></div>${answerBox}</article>`;
}
const exam=window.DSTimedExam.create({
 scope,getActive:()=>active,known,clock,remaining,title,paperQuestion,questionContent,displayedAnswer,
 recordAnswer,finish:()=>action('finish'),paint,escape,math,guestLoginUrl,signed
});
const menuStocks=new Map();
const catalogById=new Map(), resources=new Map(), subjectInventory=new Map(), reviewLoads=new Map();
function inventoryOption(id,label,available){
 if(!Number.isInteger(available))return [id,label];
 return [id,label+' · '+available+'문항',available<(!csat&&!receivedSource?1:presets[0])];
}
function rememberInventory(subject,rows){
 const counts=new Map();
 for(const q of rows){
  const books=new Set(['',q.bookId,...(q.bookIds||[])]);
  const units=new Set(['',q.unitId,q.subunitId,...(q.unitIds||[])]);
  for(const b of books)for(const u of units){
   if(b==null||u==null)continue;
   const key=JSON.stringify([b,u]);
   counts.set(key,(counts.get(key)||0)+1);
  }
 }
 subjectInventory.set(subject,{counts,at:Date.now()});
}
function inInventory(bookId,unitId,subject=currentSubject){
 const entry=subjectInventory.get(subject);
 if(entry&&Date.now()-entry.at<300000)return entry.counts.get(JSON.stringify([bookId,unitId]))||0;
}
let receivedSource=null;
let remote=null,remoteStatus='',seq=0,type='',scopeMode='specific';
function subjectBooks(){return (window.DSWorkbookScope?.books||[]).filter(b=>b.subject===currentSubject);}
function bookChoices(){return window.DSTimedCurriculum.titles(subjectBooks());}
function selectedBook(){return bookChoices().find(b=>b.id===book);}
function unitOptions(){
 if(!csat&&!receivedSource)return window.DSTimedCurriculum.units({books:subjectBooks(),subject:currentSubject,bookId:book||''});
 if(book)return selectedBook()?.units||[];
 return [...new Map(subjectBooks().flatMap(b=>b.units||[]).map(u=>[u.id,u])).values()];
}
function appliedUnitIds(){
 const ids=!csat&&!receivedSource?unitRange.ids(unit):(unit?[unit]:[]);
 const units=unitOptions();return [...new Set(ids.flatMap(id=>units.find(u=>u.id===id)?.ids||[id]))];
}
function typeOptions(){if(csat||receivedSource)return unitOptions().filter(u=>!unit||u.id===unit).flatMap(u=>u.types||[]);const ids=unitRange.ids(unit);return [...new Map(unitOptions().filter(u=>!ids.length||ids.includes(u.id)).flatMap(u=>u.types||[]).map(t=>[t.id,t])).values()];}
function criteria(){
 const t=typeOptions().find(t=>t.id===type);
 const typeIds=!type||scopeMode==='unit'?[]:scopeMode==='family'&&t?.familyId?typeOptions().filter(x=>x.familyId===t.familyId).map(x=>x.id):[type];
 const fixed=fixedTimed();if(fixed)return {purpose:'timeattack',sourceKind:'existing_print',subject:currentSubject,difficulty,fixedSetId:fixed.id,fixedSetRevision:signed()?fixed.revision:fixed.guestRevision,unitIds:[],typeIds:[]};
 return {purpose:'timeattack',sourceKind:'existing_print',subject:currentSubject,...(difficulty&&difficulty!=='전체'?{difficulty}:{}),...(book?{bookId:book}:{}),unitIds:appliedUnitIds(),typeIds:[...new Set(typeIds)]};
}
function pendingUnitRange(){if(csat||receivedSource)return false;const r=unitRange.snapshot();return r.draftMode!==r.appliedMode||r.draftMode!=='single'&&(r.draft.length!==r.applied.length||r.draft.some(id=>!r.applied.includes(id)));}
function currentSelectionScope(){if(csat||receivedSource)return undefined;const c=criteria();return {subject:c.subject,...(c.difficulty?{difficulty:c.difficulty}:{}),...(c.fixedSetId?{fixedSetId:c.fixedSetId,fixedSetRevision:c.fixedSetRevision}:{}),...(c.bookId?{bookId:c.bookId}:{}),unitIds:[...c.unitIds],typeIds:[...c.typeIds],...(level?{level:String(level)}:{})};}
const receivedSku='NS-CM2-07.pdf';
function canOpenReceived(row){
 return Boolean(row?.fileId===receivedSku&&row.receiptId&&row.redownloadable!==false);
}
async function questionPin(id,version){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+'|'+version));
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
function savedReceiptSet(receiptId){
 try{return localStorage.getItem('ds-received-timed:'+receiptId);}catch{return null;}
}
async function openReceived(row,delivery){
 const sessionEpoch=epoch;
 if(busy||!signed()||!canOpenReceived(row)||delivery?.receiptId!==row.receiptId||delivery.fileId!==row.fileId||delivery.charged!==0)throw Error('unverified_receipt');
 const file=delivery.files?.find(f=>f.fileId==='NS-CM2-07-L1.pdf');
 const safe=window.DSPointPdf?.safeUrl(file?.url);
 if(!safe)throw Error('unverified_edition');
 const path=new URL(safe).pathname.split('/');
 const edition=path.at(-2);
 if(path.at(-3)!==row.fileId||!(path.at(-1)===file.fileId+'.pdf'||path.at(-1)===file.fileId))throw Error('unverified_edition');
 const response=await fetch(new URL('public-data/received-timed-pins.json',document.baseURI));
 if(!response.ok)throw Error('missing_edition');
 const collection=await response.json(),pins=collection.groups[collection.editions[edition]];
 if(!Array.isArray(pins)||!pins.length)throw Error('unverified_edition');
 const tab=document.querySelector('[data-hub-tab="timed"]');
 if(active?.kind==='custom'&&active.dirty)await flushDraft(active);
 if(epoch!==sessionEpoch||!signed()||!tab?.isConnected)throw Error('session_changed');
 unitRange.reset();rangeError='';quotedSelectionScope=null;
 selectionMode='';difficulty='';fixedSetId='';manualTime=false;confirmedPlan=null;
 receivedSource={receiptId:row.receiptId,pins:new Set(pins),title:row.title||'유리함수와 무리함수',lastSet:savedReceiptSet(row.receiptId)};
 grade=1;currentSubject=subjects[0];book='OL-type-CM2';unit='';type='';level='';scopeMode='specific';count=10;minutes=20;
 active=null;remote=null;quote=null;req=null;selection=[];remoteStatus='';notice='';seq++;
 tab.click();
}
// A server-selected guest set has no predownloaded catalog. Validate its bounded,
// exact-version references and requested scope before storing the signed ticket.
function validGuestTimedQuestion(q,requested){
 if(!q||typeof q!=='object'||typeof q.id!=='string'||!q.id||q.id.length>220||typeof q.version!=='string'||!q.version||q.version.length>160||q.answerType!=='choice'||requested.difficulty&&q.difficulty!==requested.difficulty||typeof q.questionHTML!=='string'||!q.questionHTML.trim()||q.subject!==requested.subject)return false;
 if(['answer','solution','solutionHTML','solutionFrame','gradedResponses','correctAnswer','answerIndex','answerKey','explanation','correct'].some(k=>k in q))return false;
 if(requested.bookId&&q.bookId!==requested.bookId&&!q.bookIds?.includes(requested.bookId))return false;
 if(requested.unitIds?.length&&!requested.unitIds.includes(q.unitId)&&!requested.unitIds.includes(q.subunitId)&&!q.unitIds?.some(v=>requested.unitIds.includes(v)))return false;
 if(requested.typeIds?.length&&!requested.typeIds.includes(q.typeId)&&!q.typeIds?.some(v=>requested.typeIds.includes(v)))return false;
 if(requested.stage&&String(q.stage??q.level??'')!==requested.stage)return false;
 return true;
}
function cleanRemote(r){
 return (r.questions||[]).filter(q=>typeof q.id==='string'&&!byId.has(q.id)&&typeof q.version==='string'&&q.id.length<220).map(q=>({...q,level:q.stage??q.level??null}));
}
function preparedSelectionKey(){const selected=currentSelectionScope();return selected?JSON.stringify({...selected,unitIds:[...selected.unitIds].sort(),typeIds:[...(selected.typeIds||[])].sort(),epoch,member:signed()}):null;}
async function readMenuStock(subject){
 const existing=menuStocks.get(subject);
 if(existing&&Date.now()-existing.at<60000)return existing.task;
 const accountEpoch=epoch,member=signed(),entry={at:Date.now()};
 entry.task=selector().load({scope:{subject},member,books:(window.DSWorkbookScope?.books||[]).filter(b=>b.subject===subject)}).then(result=>{
  if(epoch===accountEpoch&&member===signed()&&menuStocks.get(subject)===entry)entry.value=result;
  return result;
 }).catch(error=>{if(menuStocks.get(subject)===entry)menuStocks.delete(subject);throw error;});
 menuStocks.set(subject,entry);return entry.task;
}
async function refreshMenuStock(){
 const subject=currentSubject,accountEpoch=epoch;
 try{
  const result=await readMenuStock(subject);
  if(!result.totalCount)await Promise.allSettled(subjects.filter(s=>s!==subject).map(readMenuStock));
 }catch{/* A failed inventory request leaves choices available for a direct retry. */}
 if(settingsOpen&&subject===currentSubject&&accountEpoch===epoch&&!active)paint();
}
async function loadCatalog({prepare=false}={}){
 const own=++seq,member=signed();quote=null;confirmedPlan=null;dialogMode='';remote=null;remoteStatus='';
 if(!csat&&!receivedSource&&(!selectionReady()||pendingUnitRange())){paint();if(settingsOpen&&selectionMode&&!pendingUnitRange())void refreshMenuStock();return;}
 remoteStatus='문항 수 확인 중…';paint();
 try{
 if(usePlanner()){
  const scope=currentSelectionScope();
  const selected=unitRange.ids(unit);
  const baseFilter=selected.length?window.DSTimedCurriculum.filterFor(unitOptions().filter(u=>selected.includes(u.id))):null;
  const result=await selector().load({scope,member,supplement:selectionMode==='book',books:subjectBooks(),baseFilter});
  if(own!==seq||signed()!==member)return;
  remote={rows:result.rows,planner:true,fullBooks:result.fullBooks};
  for(const q of result.rows)catalogById.set(q.id,q);
  remoteStatus='';return;
 }
 const requested=member?criteria():guestCriteria();
 if(!member&&!guestWorkbook()?.catalog)throw Error('unavailable');
 const compact=member&&!receivedSource&&typeof service().timedCatalog==='function',guestCompact=!member&&Boolean(guestWorkbook());
 const prepareKey=compact&&prepare?preparedSelectionKey():null;
 const prepareLimit=Math.max(1,Math.min(25,Number.isSafeInteger(count)&&count>0?count:10));
 const r=await (compact?service().timedCatalog({...requested,...(prepare?{selectionLimit:prepareLimit,...(level?{level:String(level)}:{})}:{})}):member?service().catalog(requested):guestWorkbook().catalog({...requested,summaryOnly:true}));if(own!==seq||signed()!==member)return;
 let rows=member?cleanRemote(r).filter(q=>q.sourceKind===requested.sourceKind&&q.subject===requested.subject&&(!requested.bookId||(q.bookId===requested.bookId||q.bookIds?.includes(requested.bookId)))&&(!requested.unitIds.length||requested.unitIds.includes(q.unitId)||requested.unitIds.includes(q.subunitId)||q.unitIds?.some(v=>requested.unitIds.includes(v)))&&(!requested.typeIds.length||requested.typeIds.includes(q.typeId)||q.typeIds?.some(v=>requested.typeIds.includes(v)))):
 (r.questions||[]).map(q=>({...q,level:q.stage??q.level??''}));
 if(requested.difficulty&&rows.some(q=>q.difficulty!==requested.difficulty))throw Error('difficulty_changed');
 const source=receivedSource;
 if(compact||guestCompact){const counts=new Map(r.inventory.map(v=>[JSON.stringify([v.bookId,v.unitId]),v.count]));subjectInventory.set(requested.subject,{counts,at:Date.now()});}
 else if(!source&&!requested.bookId&&!requested.unitIds.length&&!requested.typeIds.length)rememberInventory(requested.subject,rows);
 if(source){const pins=await Promise.all(rows.map(q=>questionPin(q.id,q.version)));if(own!==seq||!signed()||source!==receivedSource)return;rows=rows.filter((q,i)=>source.pins.has(pins[i]));}
 remote={rows,catalogVersion:r.catalogVersion,...(prepareKey?{preparedKey:prepareKey}:{}),...(compact||guestCompact?{compact:true,totalCount:r.totalCount,levelCounts:r.levelCounts}: {})};for(const q of rows)catalogById.set(q.id,q);remoteStatus='';
 }catch(e){if(own===seq)remoteStatus=(e.code==='rate_limited'?'문항 목록 요청이 많아요. 잠시 뒤 다시 확인해 주세요.':'문항 자료를 불러오지 못했어요. 다시 확인해 주세요.');}
 finally{if(own===seq)paint();}
}
function availableCount(){if(remote?.planner)return remote.rows.length;return remote?.compact?(level?(remote.levelCounts[level]||0):remote.totalCount):candidates().length;}
function candidates(){return (remote?.rows||[]).filter(q=>(!difficulty||q.difficulty===difficulty)&&(!level||String(q.level)===level));}
function field(key,name,values,value){
 return `<label>${name}<select data-time-field="${key}">${options(values,value)}</select></label>`;
}
function fixedStartLabel(){
 const set=remembered(grade);
 return !set?'시험 시작':set.status==='running'?'이어 풀기':csat?'채점 결과 보기':'로그인하고 채점하기';
}
function fixedSetup(){
 const prior=existingSchoolTrial();
 const details=prior?[gradeNames[prior.grade],publicBooks.get(prior.selection?.book),prior.selection?.unit,prior.questionIds.length+'문항 · '+prior.durationSeconds/60+'분'].filter(Boolean).join(' · '):'';
 const resume=prior?'<p>'+escape(details)+'</p><button class="dst-start" data-time-action="resume-public">'+(prior.status==='running'?'시험 이어 풀기':'로그인하고 이전 시험 채점하기')+'</button>':'';
 if(prior?.status==='running')return resume+'<p>선택한 문항과 답, 남은 시간이 이어집니다. 채점할 때 로그인해 주세요.</p>';
 if(guestWorkbook())return resume+customSetup()+'<p>문제는 로그인 없이 풀고, 제출 후 로그인하면 채점 결과를 확인할 수 있어요.</p>';
 normalizeGuestCount();
 const all=publicCandidates(grade),byBook=publicCandidates(grade,book),available=publicCandidates(grade,book,unit).length;
 const units=[...new Set(byBook.map(q=>q.examUnit))],bookIds=[...new Set(all.map(q=>q.book).filter(Boolean))];
 const fields=[
  field('subject','과목',subjects.map(name=>[name,name+' · '+publicCandidates(gradeNames.indexOf(name)).length+'문항']),currentSubject),
  field('book','연계 교재',[['','교재 없이 구성'],...bookIds.map(id=>[id,publicBooks.get(id)+' · '+all.filter(q=>q.book===id).length+'문항']),...subjectBooks().filter(b=>!bookIds.includes(b.id)).map(b=>[b.id,b.label+' · 공개 문항 준비 중',true])],book),
  field('unit','단원',[['','전체 단원 · '+byBook.length+'문항'],...units.map(name=>[name,name+' · '+publicCandidates(grade,book,name).length+'문항'])],unit),
  field('preset','시험 구성',guestSizes(available).map(n=>[n,n+'문항 · '+n*2+'분']),count)
 ].join('');
 return resume+'<div class="dst-fields">'+fields+'</div><p data-time-availability>선택 범위 '+available+'문항'+(available?'':' · 이 범위의 공개 문항을 준비하고 있어요. 다른 과목이나 범위를 골라 주세요.')+'</p><p>문제는 로그인 없이 풀고, 제출 후 로그인하면 채점 결과와 정답·해설을 확인할 수 있어요.</p>'+(prior?'<p>새 시험을 시작하면 이전 미채점 답안이 교체됩니다. 이전 답안을 보려면 먼저 로그인해 주세요.</p>':'')+'<button class="dst-start" data-time-action="quote"'+(!count?' disabled':'')+'>시험 시작</button>';
}
function rangeDescription(){
 const ids=unitRange.ids(unit);
 return ids.length?unitOptions().filter(item=>ids.includes(item.id)).map(item=>item.label||item.id).join(' · '):'전체 단원';
}
function sourceComposition(plan){
 if(!plan?.byBook?.length)return '';
 const titles=bookChoices(), totals=new Map();
 for(const row of plan.byBook){
  const id=window.DSTimedCurriculum.titleId(row.bookId);totals.set(id,(totals.get(id)||0)+row.count);
 }
 return '<details class="dst-sources"><summary>출제 교재 보기</summary><ul class="dst-composition">'+[...totals].map(([id,n])=>'<li>'+escape(titles.find(b=>b.id===id)?.label||id||'기타 출처')+' <strong>'+n+'문항</strong></li>').join('')+'</ul></details>';
}
function rangeControls(){
 if(csat||receivedSource)return '';
 const state=unitRange.snapshot(),multiple=state.draftMode!=='single',units=unitOptions();
 const list=multiple?'<div class="dst-unit-choices">'+units.map(u=>'<label><input type="checkbox" data-time-range-unit="'+escape(u.id)+'"'+(state.draft.includes(u.id)?' checked':'')+'>'+escape(u.label||u.id)+'</label>').join('')+'</div>':'';
 const selected=multiple&&state.draft.length?'<details class="dst-selected-units"><summary>선택한 '+state.draft.length+'개 단원</summary>'+units.filter(u=>state.draft.includes(u.id)).map(u=>'<button type="button" data-time-remove-unit="'+escape(u.id)+'" aria-label="'+escape(u.label)+' 선택 해제">'+escape(u.label)+' ×</button>').join('')+'</details>':'';
 return '<fieldset class="dst-range"><legend>'+(book?'교재 목차':'연결된 교과 단원')+'</legend><label>출제 범위<select data-time-range-mode>'+options([['single','전체 단원'],['multiple','단원 직접 선택 (복수 선택)',!units.length]],state.draftMode)+'</select></label>'+list+selected+(multiple&&!state.draft.length?'<p role="status">단원을 하나 이상 선택하세요.</p>':'')+'</fieldset>';
}
function recoveryBooks(available){
 const titles=bookChoices(), full=(remote?.fullBooks||[]).filter(row=>row.count>available && titles.some(b=>b.id===row.id));
 const choices=full.sort((a,b)=>Number(b.id===book)-Number(a.id===book)||b.count-a.count).slice(0,3);
 if(!choices.length)return '';
 return '<div class="dst-recovery"><p>전체 단원에서 다시 고르기</p>'+choices.map(row=>
  '<button type="button" data-time-recovery="'+escape(row.id)+'">'+escape(titles.find(b=>b.id===row.id).label)+' · '+row.count+'문항</button>').join('')+'</div>';
}
function fixedChoicesFor(d){
 return (window.DSTimedFixedSets||[]).some(set=>set.subject===currentSubject&&set.difficulty===d&&(signed()||set.guestTimed));
}
function customSetup(){
 if(receivedSource){
  const available=remote?availableCount():null,enough=available!==null&&count>0&&count<=available;
  const preset=field('preset','시험 구성',presets.map(n=>[n,n+'문항 · '+(n*2)+'분']),count);
  const availability=available===null?(remoteStatus||'문항 수를 확인하고 있어요.'):'선택 범위 '+available+'문항'+(enough?'':' · 문항 수를 줄이거나 범위를 넓혀 주세요.');
  const retry=!remote&&remoteStatus&&remoteStatus!=='문항 수 확인 중…'?'<button type="button" data-time-action="catalog">문항 수 다시 확인</button>':'';
  return '<div class="dst-fields">'+preset+'</div><p role="status" data-time-availability>'+escape(availability)+'</p>'+retry+'<button class="dst-start" data-time-action="quote"'+(busy||!enough?' disabled':'')+'>시험 시작</button>';
 }
 const fixed=fixedTimed(),choosing=!csat;
 const books=bookChoices(),types=typeOptions(),stock=menuStocks.get(currentSubject)?.value;
 const subject=field('subject','과목',subjects.map(x=>[x,x]),currentSubject);
 const method='<fieldset class="dst-difficulty"><legend>출제 기준</legend>'+[['difficulty','난이도 + 단원'],['book','연계교재 + 단원']].map(([id,label])=>'<button type="button" data-time-method="'+id+'" aria-pressed="'+(selectionMode===id)+'">'+label+'</button>').join('')+'</fieldset>';
 const difficult=selectionMode==='difficulty'?'<fieldset class="dst-difficulty"><legend>난이도</legend>'+[['전체','전체 난이도'],['어려움','높음'],['보통','보통'],['쉬움','쉬움']].map(([code,label])=>'<button type="button" data-time-difficulty="'+code+'"'+(stock&&code!=='전체'&&!stock.difficulties[code]&&!fixedChoicesFor(code)?' disabled':'')+' aria-pressed="'+(difficulty===code)+'">'+label+'</button>').join('')+'</fieldset>':'';
 const fixedChoices=(window.DSTimedFixedSets||[]).filter(s=>s.subject===currentSubject&&s.difficulty===difficulty&&(signed()||s.guestTimed===true));
 const fixedField=fixedChoices.length?field('fixedSet','고난도 세트',[['','단원으로 구성'],...fixedChoices.map(s=>[s.id,s.label+' · 20문항'])],fixedSetId):'';
 const bookField=selectionMode==='book'?field('book','연계교재',[['','교재를 선택하세요'],...books.map(b=>[b.id,b.label,!!stock&&!stock.eligibleTitles.includes(b.id)])],book):'';
 const recent=choosing&&recentSettings()?'<button type="button" data-time-action="restore-settings">최근 시험 조건 불러오기</button>':'';
 const controls=choosing?recent+'<div class="dst-fields">'+subject+'</div>'+method+difficult+'<div class="dst-fields">'+bookField+fixedField+'</div>':'';
 if(choosing&&stock&&!stock.totalCount&&!fixedChoicesFor(difficulty)){
  const others=subjects.filter(s=>menuStocks.get(s)?.value?.totalCount>0);
  const names=others.map(s=>escape(s)).join(' · ');
  return controls+'<p role="status">현재 이 과목에서 출제할 수 있는 문항이 없습니다.'+(names?' 과목에서 '+names+'을 선택해 주세요.':'')+'</p>';
 }
 if(choosing&&!selectionReady())return controls+'<p data-time-availability>'+(!selectionMode?'출제 기준을 선택해 주세요.':selectionMode==='book'?'연계교재를 선택해 주세요.':'난이도를 선택해 주세요.')+'</p>';
 const range=choosing&&!fixed?rangeControls():'';
 const extras=choosing&&!fixed?'<details class="dst-extra"'+(type||level?' open':'')+'><summary>유형·변형 단계 설정</summary><div class="dst-fields">'+field('type','유형',[['','전체 유형'],...types.map(t=>[t.id,t.label])],type)+field('level','변형 단계',[['','여러 단계 섞기'],...[1,2,3,4].map(n=>[n,n+'단계'])],level)+'</div></details>':'';
 const available=remote?availableCount():null;
 const counts=fixed?[20]:choosing?timedCountOptions(null):presets;
 const preset=field('preset','요청 문항 수',counts.map(n=>[n,n+'문항']),count);
 const time=choosing?'<label>제한 시간 (분)<input type="number" data-time-field="minutes" min="1" max="120" step="1" value="'+minutes+'"></label>':'<span>제한 시간 '+minutes+'분</span>';
 const enough=available!==null&&count>=1&&available>=count&&!pendingUnitRange();
 const message=pendingUnitRange()?'출제할 단원을 선택해 주세요.':available===null?(remoteStatus||'문항 수를 확인하고 있어요.'):
  '출제 가능 '+available+'문항 · 요청 '+count+'문항'+(available<count?' · '+(count-available)+'문항 부족합니다.':'');
 const retry=!remote&&remoteStatus&&remoteStatus!=='문항 수 확인 중…'?'<button type="button" data-time-action="catalog">문항 수 다시 확인</button>':'';
 const reduce=choosing&&!fixed&&available>0&&available<count?'<button type="button" data-time-action="reduce-count">'+available+'문항으로 변경</button>':'';
 const timeHint=choosing?'<p class="dst-time-hint">추천 시간 '+(2*count)+'분'+(manualTime?' · 직접 지정한 '+minutes+'분 유지':'')+'</p>':'';
 const alternatives=choosing&&!fixed&&available!==null&&available<count?recoveryBooks(available):'';
 const start='<p role="status" data-time-availability>'+escape(message)+'</p>'+retry+reduce+alternatives+'<button class="dst-start" data-time-action="quote"'+(busy||!enough?' disabled':'')+'>시험지 구성 확인</button>';
 return controls+range+extras+'<div class="dst-fields dst-exam-amount">'+preset+time+'</div>'+timeHint+start;
}
function startDialog(){
 if(!dialogMode)return '';
 let body='',button='';
 if(dialogMode==='guest-confirm'||dialogMode==='guest-replace'){
  const previous=dialogMode==='guest-replace';
  const details=[currentSubject,selectedBook()?.label,difficulty,rangeDescription()].filter(Boolean).join(' · ');
  const warning=previous?'<p>새 시험을 시작하면 이전 미채점 답안이 교체됩니다.</p>':'';
  return '<dialog class="dst-start-dialog" aria-labelledby="dst-confirm-title"><h2 id="dst-confirm-title">시험지 구성 확인</h2><p>'+escape(details)+'<br>'+count+'문항 · '+minutes+'분</p>'+sourceComposition(confirmedPlan)+'<strong>공개 온라인 풀이 · 0P</strong><p>답안을 제출한 후 로그인하면 채점 결과를 볼 수 있어요.</p>'+warning+'<div><button autofocus data-time-action="dismiss">돌아가기</button><button data-time-action="start-public">'+(previous?'이전 답안 교체하고 시작':'온라인 풀이 시작')+'</button></div></dialog>';
 }
 if(dialogMode==='member-login'){
  return '<dialog class="dst-start-dialog" aria-labelledby="dst-confirm-title"><h2 id="dst-confirm-title">로그인이 필요해요</h2><p>이 시험은 로그인 후 이용할 수 있어요.</p><div><button autofocus data-time-action="dismiss">돌아가기</button><a data-time-login href="'+guestLoginUrl+'">로그인</a></div></dialog>';
 }
 if(dialogMode==='member-mock'){
  return '<dialog class="dst-start-dialog" aria-labelledby="dst-confirm-title"><h2 id="dst-confirm-title">실전 모의고사</h2><p>30문항 · 100분 시험은 로그인 후 이용할 수 있어요.</p><div><button autofocus data-time-action="dismiss">돌아가기</button><a data-time-login href="'+guestLoginUrl+'">로그인</a></div></dialog>';
 }
 if(dialogMode==='quote'&&quote){
  const amount=quote.chargePoints;
  const title=csat?'수능 모의고사':receivedSource?.title||selectedBook()?.label||currentSubject;
  const unitName=csat||receivedSource?undefined:[difficulty,rangeDescription()].filter(Boolean).join(' · ');
  const price=Number(amount).toLocaleString()+'P';
  const balance=amount&&Number.isSafeInteger(quote.remaining)?'<p>보유 포인트 '+quote.remaining.toLocaleString()+'P</p>':'';
  body='<p>'+escape([title,unitName].filter(Boolean).join(' · '))+'<br>'+count+'문항 · '+minutes+'분</p>'+sourceComposition(confirmedPlan)+'<strong>'+(amount?'사용할 포인트 '+price:quote.firstFreeAvailable?'첫 시험 무료 · 0P':'무료 · 0P')+'</strong>'+balance;
  button='<button data-time-action="start">'+(amount?price+' 사용하고 시작':'무료로 시작')+'</button>';
 }else if(dialogMode==='short'){
  body='<p>이 범위에서 풀 수 있는 문항은 '+availableCount()+'개입니다. '+count+'문항을 채우려면 단원이나 교재 범위를 넓혀 주세요.</p>';
 }else{
  body='<p>'+escape(notice||'문항 목록을 확인할 수 없습니다. 다시 시도해 주세요.')+'</p>';
 }
 return '<dialog class="dst-start-dialog" aria-labelledby="dst-confirm-title"><h2 id="dst-confirm-title">'+(dialogMode==='quote'?'시험을 시작할까요?':'시험 조건 확인')+'</h2>'+body+'<div><button autofocus data-time-action="dismiss">'+(dialogMode==='quote'?'취소':'조건 다시 고르기')+'</button>'+button+'</div></dialog>';
}
function schoolLogin(){
 const ticket=resultTicket();if(!ticket?.id)return;
 if(window.DSService?.isLiveOrigin){
  const next=trialReturn(ticket.id);
  location.assign('/auth/?next='+encodeURIComponent(next));return;
 }
 replaceTrialQuery('trialLogin',ticket.id);
 window.DSLoginReturn=trialHash;
 const url=new URL(location.href);url.searchParams.set(csat?'csatMode':'studentMode',csat?'mock':'timed');
 history.replaceState(history.state,'',url);location.hash='#login';
}
function submitSchoolTrial(set){
 const left=remaining();
 set.submittedAt=Date.now();set.remainingAtSubmit=left;set.timedOut=left===0;set.status='submitted';
 saveFixed();setTicket({grade:set.grade,startedAt:set.startedAt,id:nextRequest()});
 active=null;exam.reset();
 if(location.hash===trialHash&&document.querySelector(scope))schoolLogin();
}
async function restoreSchoolResult(){
 if(!signed()||claiming||active)return;
 const ticket=resultTicket();if(!ticket)return;
 const set=remembered(ticket.grade);
 const claim=new URLSearchParams(location.search).get('trialResult');
 if(!ticket.owner&&(!ticket.id||claim!==ticket.id)){clearTrial();paint();return;}
 if(!set||set.startedAt!==ticket.startedAt||!['submitted','finished','expired'].includes(set.status)){setTicket(null);paint();return;}
 const token=window.DSAuth?.get(),generation=epoch;
 claiming=true;
 try{
  // Scope the tab's local result to this login without copying credentials into storage.
  let owner;
  if(token){
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(space+'-trial:'+token));
   owner=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  }else if(window.DSService?.memberPreview){owner=(await service().getProgress()).ownerKey;}
  if(!owner||epoch!==generation||!signed()||window.DSAuth?.get()!==token||ticket!==resultTicket())return;
  if((ticket.owner&&ticket.owner!==owner)||(set.owner&&set.owner!==owner)){clearTrial();paint();return;}
  if(location.hash!==trialHash||!document.querySelector(scope))return;
  if(set.guestWorkbook&&!set.gradedResponses){
   if(!guestWorkbook()?.grade)throw Error('grade_unavailable');
   const graded=await guestWorkbook().grade({ticket:set.publicTicket,responses:set.questionIds.map(id=>({id,answer:set.responses[id]==null||set.responses[id]===''?null:Number(set.responses[id])}))});
   if(epoch!==generation||!signed()||ticket!==resultTicket())return;
   if(!Array.isArray(graded.results)||graded.results.length!==set.questionIds.length||new Set(graded.results.map(r=>r.id)).size!==set.questionIds.length||graded.results.some(r=>!set.questionIds.includes(r.id)||typeof r.correct!=='boolean'||!Number.isFinite(r.answer)))throw Error('invalid_grade');
   set.gradedResponses=Object.fromEntries(graded.results.map(r=>[r.id,{correct:r.correct,answer:r.answer,solutionHTML:r.solutionHTML||''}]));
   set.correct=graded.results.filter(r=>r.correct).length;
   for(const r of graded.results)resources.set(r.id,{...known(r.id),answer:r.answer,solutionHTML:r.solutionHTML||''});
  }
  grade=set.grade;currentSubject=set.selection?.subject||gradeNames[grade];
  active=set;active.owner=owner;active.status=set.timedOut?'expired':'finished';
  setTicket({...ticket,owner});saveFixed();if(claim)replaceTrialQuery();exam.reset();paint();showExamStart();
 }finally{claiming=false;}
}
function examPreview(){
 const formula=window.DSMathTypeset?math('$f(x)=x^3-3x$'):'<var>f</var>(<var>x</var>) = <var>x</var><sup>3</sup> − 3<var>x</var>';
 const requested=window.DSMathTypeset?math("$f'(2)$"):'<var>f</var>′(2)';
 const choices=[3,6,9,12,15].map((n,i)=>'<li><span>'+'①②③④⑤'[i]+'</span> '+n+'</li>').join('');
 const answers=Array.from({length:10},(_,i)=>'<li'+(i<2?' class="dst-demo-answered"':i===2?' class="dst-demo-current"':'')+'>'+String(i+1).padStart(2,'0')+'</li>').join('');
 return `<div class="ta-layout-v18 dst-layout dst-preview-layout">
 <div class="dst-preview-paper">
  <div class="dst-preview-clock"><span>남은 시간</span><strong>16:40</strong></div>
  <article class="quick-paper dst-sheet dst-demo-sheet" aria-label="타임어택 예시 문항">
   <div class="paper-heading"><span>미적분Ⅰ · 미분계수와 도함수</span><span>3 / 10</span></div>
   <div class="dst-demo-question"><b>03</b><div>다항함수 ${formula}에 대하여 ${requested}의 값은?</div></div>
   <ol class="dst-demo-choices">${choices}</ol>
  </article>
 </div>
 <aside class="dst-preview-side"><div class="dst-preview-answer"><h2>답안표</h2><ol aria-label="답안 예시, 10문항 중 2문항 응답, 현재 3번">${answers}</ol></div>
 <div class="dst-preview-start"><p>과목과 범위를 골라 나만의 타임어택을 만드세요.</p><button type="button" class="dst-start" data-time-action="open-settings">시험지 만들기</button></div></aside></div>`;
}
function setup(){
 if(signed()&&resultTicket())return gradeError?'<p role="status">답안은 보관되어 있습니다. 채점을 다시 확인해 주세요.</p><button type="button" data-time-action="retry-grade">채점 다시 확인</button>':'<p role="status">제출한 답안을 채점하고 있어요.</p>';
 if(csat){
  const prior=remembered(grade);
  if(prior&&prior.status!=='running'&&!signed())return '<p>제출한 수능 모의고사 답안이 보관되어 있어요.</p><button class="dst-start" data-time-action="resume-public">로그인하고 채점 결과 확인</button>';
  const setup=window.DSCSATStudent?.mockSetup()||'';
  return prior?.status==='running'&&!signed()?setup.replace('data-time-action="quote"','data-time-action="resume-public"'):setup;
 }
 const member=signed();
 if(receivedSource)return `<div class="ta-top-v18"><h1>타임어택</h1><span>${escape(receivedSource.title)}</span></div>
 <div class="ta-layout-v18 dst-layout dst-settings-layout"><aside class="dst-panel sl54-unit-side dst-config"><h2>시험 조건</h2>${customSetup()}<button data-time-action="leave-received">전체 타임어택 보기</button></aside></div>`;
 const prior=member?null:existingSchoolTrial();
 const showPreview=!settingsOpen&&(!prior||previewRequested&&prior.status!=='running');
 const heading='<div class="ta-top-v18"><h1>타임어택</h1><span>'+(showPreview?'시험 화면 예시':'기말고사 연습')+'</span></div>';
 if(showPreview)return heading+examPreview();
 const back=prior?.status==='running'?'':'<button type="button" class="dst-preview-back" data-time-action="view-preview">예시 다시 보기</button>';
 return heading+'<div class="ta-layout-v18 dst-layout dst-settings-layout"><section class="dst-panel sl54-unit-side dst-config"><h2>시험 조건</h2>'+back+(member?customSetup():fixedSetup())+'</section></div>';
}
function html(){if(csat&&signed()&&resultTicket())requestAnimationFrame(mount);return '<section data-timed-space="'+space+'" class="ds-timed ta-work-v18 sl54-shell work-surface" data-sl-view="entry">'+(active?exam.render():setup()+startDialog())+'<p role="status">'+escape(notice)+'</p></section>';}
function showExamStart(){
 requestAnimationFrame(()=>{
  const clock=document.querySelector(scope+' .dte-clock');
  if(!clock)return;
  const top=document.querySelector('#header')?.getBoundingClientRect().bottom||0;
  const bounds=clock.getBoundingClientRect();
  if(bounds.top<top+2||bounds.bottom>window.innerHeight/2)clock.scrollIntoView({block:'start',behavior:'instant'});
 });
}
function paint(){
 const root=document.querySelector(scope);if(!root)return;
 const expanded=[...root.querySelectorAll('details[open]')].map(el=>el.className);
 const focused=document.activeElement;
 const focusKey=focused?.closest?.(scope)?['timeRangeUnit','timeRangeMode','timeField','timeMethod','timeDifficulty','timeSupplement','timeRemoveUnit'].find(key=>key in focused.dataset):null;
 const focusValue=focusKey?focused.dataset[focusKey]:null;
 root.outerHTML=html();
 for(const el of document.querySelectorAll(scope+' details'))if(expanded.includes(el.className))el.open=true;
 if(focusKey){const attr='data-'+focusKey.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());for(const node of document.querySelectorAll(scope+' ['+attr+']'))if(node.dataset[focusKey]===focusValue){node.focus({preventScroll:true});break;}}
 const dialog=document.querySelector(scope+' dialog');if(dialog&&!dialog.open)dialog.showModal();
}
document.addEventListener('cancel',e=>{if(e.target.matches('.dst-start-dialog') && e.target.closest(scope)){e.preventDefault();action('dismiss');}});

let req=null,lastId=null;
window.addEventListener('ds-session-change',()=>{req=null;lastId=null;});
function known(id){return resources.get(id)||byId.get(id);}
function fetchItem(publicQ,meta){
 return {...meta,grade:gradeNames.indexOf(meta.subject)>0?gradeNames.indexOf(meta.subject):grade,id:publicQ.id,unit:publicQ.unit,answer:publicQ.answer,prompt:'',solution:'',questionFrame:publicQ.questionFrame,solutionFrame:publicQ.solutionFrame,answerType:'choice'};
}
// Navigation may end the document before its debounced save starts.
// Retain only unacknowledged answers, scoped to a one-way auth hash in this tab.
const memberDraftKey='ds-member-timed-drafts-v1';
function readMemberDrafts(){try{const rows=JSON.parse(sessionStorage.getItem(memberDraftKey));return rows&&typeof rows==='object'&&!Array.isArray(rows)?rows:{};}catch{return {};}}
function writeMemberDrafts(rows){try{if(Object.keys(rows).length)sessionStorage.setItem(memberDraftKey,JSON.stringify(rows));else sessionStorage.removeItem(memberDraftKey);}catch{}}
function pendingMemberDraft(item){
 const d=readMemberDrafts()[item.setId];
 if(!item.draftOwner||!d||d.owner!==item.draftOwner||Date.parse(d.startedAt)!==Date.parse(item.startedAt)||!Array.isArray(d.ids)||!Array.isArray(d.versions)||d.ids.join('|')!==item.questionIds.join('|')||d.versions.join('|')!==(item.versions||[]).join('|')||!d.answers||Array.isArray(d.answers))return {};
 return Object.fromEntries(Object.entries(d.answers).filter(([id,v])=>item.questionIds.includes(id)&&(v===''||/^-?\d{1,9}$/.test(String(v)))));
}
function saveMemberDraft(item){
 if(item.kind!=='custom'||!item.draftOwner)return;
 const rows=readMemberDrafts(),answers={...pendingMemberDraft(item),...item.pendingAnswers};
 rows[item.setId]={owner:item.draftOwner,startedAt:item.startedAt,ids:item.questionIds,versions:item.versions,answers};writeMemberDrafts(rows);
}
function acknowledgeMemberDraft(item,ack){
 const rows=readMemberDrafts(),d=rows[item.setId];if(!d||d.owner!==item.draftOwner||!d.answers||typeof d.answers!=='object')return;
 for(const [id,value]of Object.entries(ack))if(String(d.answers[id])===String(value))delete d.answers[id];
 if(!Object.keys(d.answers).length)delete rows[item.setId];writeMemberDrafts(rows);
}
async function reviewFor(item,id,repaint=true){
 if(item.kind!=='custom'||!['finished','expired'].includes(item.status)||!item.questionIds.includes(id))throw Error('not_graded');
 const q=known(id),generation=epoch;if(!q)throw Error('missing_question');if(verifiedFrame(q,true))return q;
 if(q._reviewSet===item.setId&&q._reviewEpoch===generation)return q;
 const key=item.setId+'|'+id+'|'+q.version+'|'+generation;if(reviewLoads.has(key))return reviewLoads.get(key);
 const task=(async()=>{const done=window.DSWaitStatus?.begin('해설을 불러오고 있어요.');
 try{const response=await service().review({setId:item.setId,questionId:id,version:q.version});
  if(epoch!==generation||active?.setId!==item.setId)return;
  const review=response.question||response.review||response;if(review.version!==q.version)throw Error('review_version');
  const next={...known(id),answer:item.gradedResponses?.[id]?.answer??review.answer,solution:review.solution||'',solutionHTML:review.solutionHTML||'',metadata:{...(known(id)?.metadata||{}),...(review.metadata||{})},_reviewSet:item.setId,_reviewEpoch:generation,_reviewError:false};resources.set(id,next);
  if(repaint&&active?.setId===item.setId)paint();return next;
 }catch(e){if(epoch===generation){resources.set(id,{...known(id),_reviewError:true});if(repaint&&active?.setId===item.setId)paint();}throw e;
 }finally{done?.();reviewLoads.delete(key);}})();reviewLoads.set(key,task);return task;
}
async function accept(result){
 const s=result.set||result,ids=s.questionIds||s.questions?.map(q=>q.id);
 if(!Array.isArray(ids)||!ids.length||!s.setId||!Number.isFinite(new Date(s.startedAt).getTime())||!(s.durationSeconds>0))throw Error('세트 정보를 확인할 수 없어요.');
 const observedEpoch=epoch,receivedAt=Date.now(),token=window.DSAuth?.get();let draftOwner='';
 if(token&&crypto.subtle){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('timed-draft:'+token));draftOwner=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');}
 if(epoch!==observedEpoch||window.DSAuth?.get()!==token)return;
 const item={...s,kind:'custom',draftOwner,questionIds:ids,responses:{...(s.responses||{})}};
 const pending=s.status==='running'?pendingMemberDraft(item):{};item.responses={...item.responses,...pending};
 let prepared=s.preparedQuestions??result.preparedQuestions;
 if(prepared!==undefined){
  if(!Array.isArray(prepared)||prepared.length!==ids.length||prepared.some((q,i)=>!q||typeof q!=='object'||Array.isArray(q)||q.id!==ids[i]||q.version!==s.versions?.[i]||['answer','solution','solutionFrame','solutionHTML','gradedResponses','correctAnswer','answerIndex','answerKey','explanation'].some(k=>k in q)||!(q.format==='sandbox-html'?typeof q.questionHTML==='string'&&q.questionHTML.trim():q.format==='frame'?verifiedFrame(q,false):typeof q.prompt==='string'&&q.prompt.trim())))prepared=undefined;
  prepared?.forEach(q=>{const meta=catalogById.get(q.id)||s.questions?.find(row=>row.id===q.id)||{};resources.set(q.id,{...meta,...q,unit:q.unit||meta.unit||'',_setId:s.setId,_sessionEpoch:observedEpoch});});
 }
 const inFlight=new Map();
 function loadQuestion(id,i,background=false){
  if(inFlight.has(id))return inFlight.get(id);
  const task=(async()=>{
   if(epoch!==observedEpoch||byId.has(id))return;
   const version=s.versions?.[i],cached=resources.get(id),meta=catalogById.get(id)||s.questions?.find(q=>q.id===id)||{},pub=window.DSBasicExamV34?.questions.find(q=>q.id===id);
   if(pub?.version===version){resources.set(id,{...fetchItem(pub,meta),version,_setId:s.setId,_sessionEpoch:observedEpoch});return;}
   if(cached?.version===version&&cached._setId===s.setId&&cached._sessionEpoch===observedEpoch)return;
   const args={setId:s.setId,questionId:id,version};if(background)service().prefetch?.(args);
   const response=await service().open(args);if(epoch!==observedEpoch)return;
   if(background&&active?.setId!==s.setId)return;
   const q=response.question||response;if(q.version!==version||!(q.format==='sandbox-html'?q.questionHTML?.trim():q.prompt?.trim()))throw Error('question_version');
   resources.set(id,{...(cached?._setId===s.setId?known(id):{}),...meta,...q,id,unit:q.unit||meta.unit||'',_setId:s.setId,_sessionEpoch:observedEpoch});
   if(background&&active?.setId===s.setId&&document.querySelector(scope+' [data-exam-paper-id]')?.dataset.examPaperId===id)paint();
  })();inFlight.set(id,task);task.finally(()=>inFlight.delete(id)).catch(()=>{});return task;
 }
 const unanswered=s.status==='running'?ids.findIndex(id=>item.responses[id]==null||item.responses[id]===''):-1;
 const visibleId=active?.setId===s.setId?document.querySelector(scope+' [data-exam-paper-id]')?.dataset.examPaperId:null;
 const first=ids.includes(visibleId)?ids.indexOf(visibleId):unanswered<0?0:unanswered;await loadQuestion(ids[first],first);
 if(epoch!==observedEpoch)return;
 if(active?.setId!==s.setId)exam.reset();lastId=s.setId;const now=Date.parse(result.serverNow||s.serverNow);
 item.preparedQuestions=undefined;item.offset=Number.isFinite(now)?now-receivedAt:0;
 item.loadAllQuestions=async()=>{for(let i=0;i<ids.length;i+=2)await Promise.all(ids.slice(i,i+2).map((id,j)=>loadQuestion(id,i+j,true)));};
 active=item;
 if(s.status==='running'&&Object.keys(pending).length){active.pendingAnswers=pending;active.dirty=true;clearTimeout(draftTimer);draftTimer=setTimeout(()=>flushDraft(item).catch(()=>{}),0);}
 if(s.status!=='running'){const drafts=readMemberDrafts();if(drafts[s.setId]?.owner===draftOwner){delete drafts[s.setId];writeMemberDrafts(drafts);}}
 // The current question is ready. Fetch adjacent questions at low priority without
 // holding the first display or the server's grading summary for the whole set.
 void(async()=>{for(let i=0;i<ids.length;i+=2){if(epoch!==observedEpoch||active?.setId!==s.setId)return;await Promise.allSettled(ids.slice(i,i+2).map((id,j)=>loadQuestion(id,i+j,true)));}})();
}
let draftTimer=0,draftQueue=Promise.resolve();
function numericAnswers(values){
 const answers={};for(const [id,value] of Object.entries(values)){const v=String(value??'').trim();if(!v){answers[id]=null;continue;}if(!/^-?\d{1,9}$/.test(v))throw Error('정수로 입력해 주세요.');answers[id]=Number(v);}return answers;
}
function flushDraft(item){
 clearTimeout(draftTimer);if(item?.kind!=='custom'||!item.dirty)return draftQueue;
 const draft=Object.fromEntries(Object.entries(item.pendingAnswers||{}));if(!Object.keys(draft).length)return draftQueue;
 item.pendingAnswers={};item.dirty=false;const ownerEpoch=epoch;
 draftQueue=draftQueue.catch(()=>{}).then(async()=>{
  if(ownerEpoch!==epoch)return;
  try{const payload={setId:item.setId,responses:numericAnswers(item.responses),expectedVersion:item.version,requestId:nextRequest()};let saved;
   try{saved=await service().saveResponses(payload);}
   catch(err){if((err.status===409||err.code==='conflict'||err.code==='version_conflict')&&epoch===ownerEpoch){
    const latest=await service().read({setId:item.setId});const remote=latest.set||latest;
    if(remote.status!=='running')throw err;const merged={...remote.responses,...draft};
    saved=await service().saveResponses({...payload,responses:numericAnswers(merged),expectedVersion:remote.version,requestId:nextRequest()});
    if(epoch===ownerEpoch)item.responses={...merged,...item.pendingAnswers};
   }else throw err;}
   if(epoch===ownerEpoch){item.version=(saved.set||saved).version;acknowledgeMemberDraft(item,draft);}
  }catch(err){if(ownerEpoch===epoch){item.pendingAnswers={...draft,...item.pendingAnswers};item.dirty=true;const msg=document.querySelector(scope+'>[role=status]');if(msg)msg.textContent='답 저장을 확인하지 못했어요. 세트를 닫기 전에 다시 시도해 주세요.';}throw err;}
 });return draftQueue;
}
async function action(command){if(busy)return;if(['quote','start-public','start'].includes(command)&&!selectionReady()){notice=selectionMode==='book'?'연계교재를 먼저 선택해 주세요.':'난이도를 먼저 선택해 주세요.';paint();return;}if(['quote','start-public','start'].includes(command)&&pendingUnitRange()){notice='선택한 시험 범위를 먼저 적용해 주세요.';paint();return;}const sessionEpoch=epoch;notice='';
 if(!csat&&!receivedSource&&!active&&['open-settings','view-preview'].includes(command)){
  settingsOpen=command==='open-settings';previewRequested=!settingsOpen;dialogMode='';quote=null;confirmedPlan=null;paint();
  if(settingsOpen&&selectionMode)void refreshMenuStock();
  const target=settingsOpen?'[data-time-field="subject"]':'[data-time-action="open-settings"]';
  document.querySelector(scope+' '+target)?.focus({preventScroll:true});
  return;
 }
 if(command==='retry-grade'){gradeError=false;paint();void loadSubmittedResult();return;}
 if(command==='dismiss'){dialogMode='';quote=null;confirmedPlan=null;notice='';paint();document.querySelector(scope+' [data-time-action="quote"]')?.focus();return;}
 if(command==='restore-settings'){
  if(!csat&&!receivedSource&&restoreSettings(recentSettings()))await loadCatalog({prepare:true});return;
 }
 if(command==='reduce-count'){
  const available=availableCount();if(!usePlanner()||!remote||available<1||available>=count)return;
  updateCount(available);dialogMode='';quote=null;confirmedPlan=null;paint();return;
 }
 if(command==='apply-range'){if(csat||receivedSource)return;if(!unitRange.apply(unitOptions().map(u=>u.id))){rangeError='단원을 하나 이상 선택해 주세요.';paint();return;}unit='';type='';scopeMode='specific';quote=null;quotedSelectionScope=null;rangeError='';await loadCatalog({prepare:true});return;}
 if(command==='leave-received'){unitRange.reset();rangeError='';receivedSource=null;book='';remoteStatus='';seq++;await loadCatalog();return;}
 if(command==='back'){if(!csat&&signed()&&active?.kind==='fixed'){
  setTicket(null);try{sessionStorage.removeItem(fixedKey(active.grade));}catch{}
 }if(active?.kind==='custom'){busy=true;try{await flushDraft(active);}catch{busy=false;return;}busy=false;}active=null;exam.reset();dialogMode='';quote=null;paint();return;}
 if(command==='resume-public'){
  if(signed())return;
  const prior=csat?remembered(grade):existingSchoolTrial();if(!prior)return;
  grade=prior.grade;currentSubject=gradeNames[grade];
  if(prior.status!=='running'){if(resultTicket()?.startedAt!==prior.startedAt)setTicket({grade,startedAt:prior.startedAt,id:nextRequest()});schoolLogin();return;}
  active=prior;exam.reset();paint();showExamStart();return;
 }
 const confirmedReplacement=command==='start-public';
 if(confirmedReplacement)command='quote';
 if(command==='quote'&&!signed()){
  if(csat&&document.querySelector(scope+' [data-csat-mock-size]')?.value==='30'){
   notice='공개 미니 모의고사는 15문항입니다. 30문항 실전의 공개 문항은 준비하고 있어요. 15문항 구성을 선택해 주세요.';paint();return;
  }
  const previous=csat?remembered(grade):existingSchoolTrial();
  if(!csat&&previous?.status==='running'){active=previous;grade=previous.grade;exam.reset();paint();showExamStart();return;}
  if(!csat&&guestWorkbook()){
   if(!confirmedReplacement){
    if(!remote||count<1||availableCount()<count){notice='선택 범위의 문항이 부족해요. 범위를 다시 확인해 주세요.';paint();return;}
    confirmedPlan=remote.planner?selector().plan({scope:currentSelectionScope(),rows:remote.rows,count}):null;
    if(confirmedPlan?.shortfall){notice='문항 수가 바뀌었어요. 다시 확인해 주세요.';paint();return;}
    dialogMode=previous?'guest-replace':'guest-confirm';paint();return;
   }
   if(!['guest-confirm','guest-replace'].includes(dialogMode)||usePlanner()&&!confirmedPlan)return;
   if(!remote||count<1||availableCount()<count){notice='선택 범위의 문항이 부족해요. 범위를 다시 확인해 주세요.';paint();return;}
   const finishWait=window.DSWaitStatus?.begin('문항을 만들고 있습니다');
   busy=true;paint();const slow=setTimeout(()=>{if(epoch===sessionEpoch&&busy){notice='문항을 만들고 있습니다';paint();}},1000);
   try{
    const {level:chosenLevel,...scoped}=confirmedPlan?.selectionScope||{};
    const requested={...(confirmedPlan?{...scoped,purpose:'timed'}:guestCriteria()),...(level?{stage:String(chosenLevel||level)}:{})},selectionSeq=seq;
    const result=await guestWorkbook().draw({...requested,count,...(confirmedPlan?{questionIds:confirmedPlan.questionIds}:{})});
    if(epoch!==sessionEpoch||selectionSeq!==seq||signed())return;
    const qs=result.questions;
    if(typeof result.ticket!=='string'||!result.ticket||!Array.isArray(qs)||qs.length!==count||new Set(qs.map(q=>q?.id)).size!==count||qs.some(q=>!validGuestTimedQuestion(q,requested))||confirmedPlan&&!selector().matches(confirmedPlan,qs,{guest:true}))throw Error('invalid_questions');
    const publicQuestions=qs.map(q=>({...q,format:'sandbox-html'}));
    const set={kind:'fixed',grade,guestWorkbook:true,publicTicket:result.ticket,publicQuestions,questionIds:qs.map(q=>q.id),startedAt:Date.now(),durationSeconds:minutes*60,status:'running',responses:{},trialVersion:3,trialId:nextRequest(),selection:{subject:currentSubject,book,unit,unitIds:appliedUnitIds(),unitLabel:rangeDescription(),rangeMode:unitRange.snapshot().appliedMode,count},logoutMarker:logoutMarker()};
    sessionStorage.setItem(fixedKey(grade),JSON.stringify(set));rememberSettings();for(const g of [1,2,3,4])if(g!==grade)sessionStorage.removeItem(fixedKey(g));
    for(const q of publicQuestions)resources.set(q.id,q);setTicket(null);replaceTrialQuery();active=set;exam.reset();dialogMode='';notice='';
   }catch(e){if(epoch===sessionEpoch){dialogMode='';confirmedPlan=null;remote=null;remoteStatus='선택한 문항 정보를 다시 확인해 주세요.';}if(epoch===sessionEpoch)notice=['rate_limited','trial_exhausted'].includes(e.code)?'공개 문항 이용 한도에 도달했어요. 안내된 시간 뒤에 다시 시도해 주세요.':e.code==='insufficient_items'?'선택 범위의 문항 수가 바뀌었어요. 단원을 유지한 채 문항 수를 다시 확인해 주세요.':'시험 문항을 불러오지 못했어요. 같은 조건으로 다시 시도해 주세요.';}
   finally{clearTimeout(slow);finishWait?.();if(epoch===sessionEpoch){busy=false;paint();if(active)showExamStart();}}
   return;
  }
  const rows=csat?fixedQuestions(grade):guestSelection();
  if(!csat&&rows.length!==count){notice='선택 범위의 문항이 부족해요. 문항 수나 단원을 다시 선택해 주세요.';paint();return;}
  if(!csat&&previous&&!confirmedReplacement){dialogMode='guest-replace';paint();return;}
  if(csat){
   if(rows.length!==15||rows.some(q=>!verifiedFrame(q,false)||!verifiedFrame(q,true))){notice='공개 모의고사를 준비하고 있어요.';paint();return;}
   for(const q of rows)resources.set(q.id,{...fetchItem(q,q),version:q.version});
  }
  if(csat&&previous){grade=previous.grade;currentSubject=gradeNames[grade];}
  const newSet=previous&&csat?previous:{kind:'fixed',grade,questionIds:rows.map(q=>q.id),startedAt:Date.now(),durationSeconds:csat?3000:count*120,status:'running',responses:{},logoutMarker:logoutMarker(),...(!csat?{trialVersion:2,trialId:nextRequest(),selection:{book,unit,count},logoutMarker:logoutMarker()}:{})};
  if(!csat){
   // Save the complete local set before showing it; starting does not require authentication.
   let previousRaw;
   try{previousRaw=sessionStorage.getItem(fixedKey(grade));sessionStorage.setItem(fixedKey(grade),JSON.stringify(newSet));}
   catch{try{if(previousRaw===undefined){}else if(previousRaw===null)sessionStorage.removeItem(fixedKey(grade));else sessionStorage.setItem(fixedKey(grade),previousRaw);}catch{}notice='체험 기록을 저장할 수 없어요. 브라우저 저장 공간을 확인한 뒤 다시 시작해 주세요.';paint();return;}
   for(const g of [1,2,3,4])if(g!==grade)try{sessionStorage.removeItem(fixedKey(g));}catch{}
   setTicket(null);replaceTrialQuery();
  }
  exam.reset();active=newSet;dialogMode='';
  saveFixed();paint();showExamStart();return;
 }
 if(command==='catalog'){await loadCatalog();return;}
 if(command==='print'){printPaper(active.questionIds,title(),['finished','expired'].includes(active.status));return;}
 if(command==='finish'&&active?.kind==='fixed'){if(!signed()){submitSchoolTrial(active);return;}active.timedOut=remaining()===0;active.status=active.timedOut?'expired':'finished';saveFixed();paint();return;}
 if(!signed()){dialogMode='';quote=null;if(!csat&&window.DSGuestFirstUse?.prompt){paint();window.DSGuestFirstUse.prompt('timed',{need:true});return;}if(csat){dialogMode='member-login';paint();return;}notice='로그인하고 이어서 이용해 주세요.';paint();return;}if(!service()){notice='로그인과 계정 연결을 확인해 주세요.';paint();return;}
 const waitLabel={quote:'시험 조건을 확인하고 있어요.',start:'문항을 만들고 있습니다',resume:'시험을 이어 여는 중이에요.',finish:'답안을 채점하고 있어요.'}[command];
 const finishWait=waitLabel?window.DSWaitStatus?.begin(waitLabel):null;
 busy=true;try{
 if(command==='quote'){
  if(!csat){notice='선택한 시험 문항과 포인트를 확인하고 있어요.';paint();}
  if(csat){
   const rows=await window.DSCSATStudent.mockSelection();
   if(sessionEpoch!==epoch)return;
   if(!rows || ![15,30].includes(rows.length))throw Error('unavailable');
   count=rows.length;minutes=count===15?50:100;
   for(const q of rows)catalogById.set(q.id,q);
   selection=rows.map(q=>q.id);const r=await service().quote({questionIds:selection,durationSeconds:minutes*60});
   if(sessionEpoch!==epoch)return;
   if(r.questions.length!==rows.length||r.questions.some((q,i)=>q.id!==rows[i].id||q.version!==rows[i].version))throw Error('version_changed');
   quote=r;dialogMode='quote';req=nextRequest();return;
  }
  if(!remote)await loadCatalog();
  if(sessionEpoch!==epoch)return;
  if(!remote||count<1||availableCount()<count){notice=remote?'':remoteStatus;dialogMode=remote?'short':'error';return;}
  if(remote.compact&&(remote.preparedKey!==preparedSelectionKey()||candidates().length<count)){const selectionSeq=seq;const chosen=await service().timedCatalog({...criteria(),selectionLimit:count,...(level?{level}: {})});if(sessionEpoch!==epoch||selectionSeq!==seq)return;remote={...remote,rows:cleanRemote(chosen),totalCount:chosen.totalCount,levelCounts:chosen.levelCounts,preparedKey:preparedSelectionKey()};const actual=constrainTimedCount(count,Math.min(availableCount(),remote.rows.length));if(actual<count){quote=null;selection=[];remote=null;remoteStatus='문항 목록이 바뀌었습니다. 문항 수를 다시 확인해 주세요.';dialogMode='error';notice='요청한 '+count+'문항을 확인하지 못했습니다. 문항 수는 유지했습니다.';return;}for(const q of remote.rows)catalogById.set(q.id,q);}
  if(remote.planner){
   confirmedPlan=selector().plan({scope:currentSelectionScope(),rows:remote.rows,count});
   if(confirmedPlan.shortfall){dialogMode='short';return;}
   selection=confirmedPlan.questionIds;quotedSelectionScope=confirmedPlan.selectionScope;
  }else{
  selection=candidates().map(q=>q.id);for(let i=fixedTimed()?0:selection.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[selection[i],selection[j]]=[selection[j],selection[i]];}selection=[...selection.filter(id=>catalogById.get(id)?.sourceKind==='existing_print'),...selection.filter(id=>catalogById.get(id)?.sourceKind!=='existing_print')].slice(0,count);if(selection.length!==count)throw Error('조건에 맞는 문항이 없어요.');quotedSelectionScope=currentSelectionScope();
  }
  const r=await service().quote({questionIds:selection,durationSeconds:minutes*60,...(quotedSelectionScope?{selectionScope:quotedSelectionScope}:{})});if(sessionEpoch!==epoch)return;if(!Number.isSafeInteger(r.chargePoints)||r.chargePoints<0)throw Error('문항별 포인트를 확인할 수 없어요.');if(confirmedPlan&&!selector().matches(confirmedPlan,r.questions)||!Array.isArray(r.questions)||r.questions.length!==selection.length||r.questions.some((q,i)=>q.id!==selection[i]||q.version!==catalogById.get(q.id)?.version)){
   remote=null;quote=null;notice='';remoteStatus='문항 목록이 바뀌었어요. 선택한 교재와 단원을 다시 확인해 주세요.';return;
  }
  quote=r;notice='';dialogMode='quote';req=nextRequest();}
 if(command==='start'&&quote&&dialogMode==='quote'){
  const button=document.querySelector(scope+' [data-time-action=start]');
  if(button){button.disabled=true;button.textContent='시험 여는 중…';}
  const result=await service().start({questionIds:selection,durationSeconds:minutes*60,catalogVersion:quote.catalogVersion,expectedCharge:quote.chargePoints,requestId:req,...(quotedSelectionScope?{selectionScope:quotedSelectionScope}:{})});if(sessionEpoch!==epoch)return;
  if(confirmedPlan){const started=result.set||result;if(!Array.isArray(started.questionIds)||!Array.isArray(started.versions)||!selector().matches(confirmedPlan,started.questionIds.map((id,i)=>({id,version:started.versions[i]}))))throw Error('version_changed');}
  if(receivedSource){
    const set=(result.set||result);receivedSource.lastSet=set.setId;try{localStorage.setItem('ds-received-timed:'+receivedSource.receiptId,set.setId);}catch{}
  }
  await accept(result);rememberSettings();quote=null;dialogMode='';}
 if(command==='resume'){const setId=receivedSource?receivedSource.lastSet:lastId;if(receivedSource&&!setId)throw Error();const result=await service().read(setId?{setId}:{});if(sessionEpoch!==epoch)return;if(result.set===null){notice='아직 시작한 맞춤 세트가 없어요.';}else{
    if(csat && !window.DSCSATStudent?.isMockSet(result.set||result))throw Error('wrong_set');
    if(receivedSource){const source=receivedSource;const set=result.set||result;const pins=await Promise.all(set.questionIds.map((id,i)=>questionPin(id,set.versions[i])));if(sessionEpoch!==epoch||source!==receivedSource||!pins.every(pin=>source.pins.has(pin)))throw Error();}
    await accept(result);}}
 if(command==='finish'&&active){
   const item=active;
   if(remaining()>0)await flushDraft(item);
   else{clearTimeout(draftTimer);await draftQueue.catch(()=>{});}
   item.finishId ||= nextRequest();
   const seconds=remaining();
   try{
     const result=await service().finish({setId:item.setId,responses:seconds?numericAnswers(item.responses):{},expectedVersion:item.version,elapsedSeconds:Math.max(0,item.durationSeconds-seconds),requestId:item.finishId});
     if(sessionEpoch===epoch)await accept(result);
   }catch(error){
     if(sessionEpoch!==epoch)return;
     if(error.set&&['finished','expired'].includes(error.set.status)){await accept(error.set);}
     else if(error.code==='version_conflict'){const result=await service().read({setId:item.setId});await accept(result);notice='다른 창에서 저장한 답을 불러왔어요. 확인한 뒤 채점해 주세요.';}
     else throw error;
   }
 }
 }catch(e){if(sessionEpoch===epoch&&['quote','start'].includes(command)&&remote?.compact)remote.preparedKey=null;if(sessionEpoch===epoch&&['quote','start'].includes(command)&&remote?.planner){remote=null;confirmedPlan=null;quote=null;remoteStatus='선택한 문항 정보를 다시 확인해 주세요.';}
 if(sessionEpoch===epoch&&command==='start')dialogMode='error';if(sessionEpoch===epoch&&command==='start'&&['quote_changed','price_changed'].includes(e.code||e.message)){quote=null;notice='조건이 달라졌어요. 시작 전에 포인트를 다시 확인해 주세요.';}else if(sessionEpoch===epoch)notice=command==='resume'?'최근 세트를 불러오지 못했어요. 계정의 시작 기록을 확인해 주세요.':e.code==='insufficient_items'?'선택 범위의 문항 수가 바뀌었어요. 범위를 유지한 채 문항 수를 다시 확인해 주세요.':['selection_outside_scope','duplicate_logical_item'].includes(e.code)?'선택한 범위와 문항이 맞지 않아요. 같은 범위를 다시 확인해 주세요.':e.code==='no_points'||e.code==='insufficient_points'?'포인트가 부족해요. 문항 수를 줄인 뒤 다시 확인해 주세요.':e.code==='bad_answer'||e.message==='정수로 입력해 주세요.'?'답은 정수로 입력해 주세요.':['source_unavailable','source_changed','not_ready','not_permitted'].includes(e.code||e.message)?'선택한 시험 문항의 원본을 확인하지 못했어요. 같은 범위에서 문항을 다시 골라 주세요.':(e.code||e.message)==='timeout'?'시험 문항 확인이 지연되고 있어요. 같은 조건으로 다시 시도해 주세요.':'계정에서 요청을 확인하지 못했어요. 같은 조건으로 다시 확인해 주세요.';}finally{finishWait?.();if(sessionEpoch===epoch){busy=false;paint();if(active&&['start','resume'].includes(command))showExamStart();}}}
document.addEventListener('click',e=>{if(!csat&&e.target.closest(scope+' [data-time-login]'))window.DSLoginReturn='#student';const b=e.target.closest(scope+' button');if(!b||busy)return;if(b.dataset.timeReviewRetry&&active?.kind==='custom'){const id=b.dataset.timeReviewRetry;const q=known(id);if(q){q._reviewError=false;void reviewFor(active,id).catch(()=>{});}return;}if(active&&exam.click(b))return;if(b.dataset.timeAction)action(b.dataset.timeAction);});
document.addEventListener('change',e=>{
 if(csat||receivedSource||active||busy||!e.target.closest(scope))return;
 if(e.target.hasAttribute('data-time-range-mode')){quote=null;quotedSelectionScope=null;rangeError='';type='';if(e.target.value==='single'){unit='';unitRange.single('');loadCatalog({prepare:true});}else if(unitRange.begin('multiple',unit))void loadCatalog();return;}
 if(e.target.hasAttribute('data-time-range-unit')){
  const id=e.target.dataset.timeRangeUnit;if(!unitOptions().some(u=>u.id===id))return;
  unitRange.toggle(id,e.target.checked);quote=null;quotedSelectionScope=null;rangeError='';
  if(unitRange.snapshot().draft.length)void action('apply-range');else void loadCatalog();
 }

});
document.addEventListener('click',e=>{
 const remove=e.target.closest?.('[data-time-remove-unit]');
 if(remove&&!csat&&!active&&!busy&&remove.closest(scope)){
  const id=remove.dataset.timeRemoveUnit;unitRange.toggle(id,false);
  if(unitRange.snapshot().draft.length)void action('apply-range');else void loadCatalog();
  const checkbox=Array.from(document.querySelectorAll(scope+' [data-time-range-unit]')).find(n=>n.dataset.timeRangeUnit===id);
  checkbox?.focus({preventScroll:true});return;
 }
 const button=e.target.closest?.('[data-time-method]');
 if(!button||csat||receivedSource||active||busy||!button.closest(scope))return;
 const next=button.dataset.timeMethod;if(!['difficulty','book'].includes(next)||next===selectionMode)return;
 selectionMode=next;difficulty='';book='';unit='';type='';level='';fixedSetId='';unitRange.reset();rangeError='';scopeMode='specific';
 quote=null;quotedSelectionScope=null;selection=[];subjectInventory.clear();notice='';loadCatalog();
});
document.addEventListener('click',e=>{
 const button=e.target.closest?.('[data-time-recovery]');if(!button||active||busy||csat||receivedSource||!button.closest(scope))return;
 const id=button.dataset.timeRecovery;if(!remote?.fullBooks?.some(row=>row.id===id&&row.count>0))return;
 selectionMode='book';book=id;unit='';type='';level='';difficulty='';fixedSetId='';unitRange.reset();rangeError='';scopeMode='specific';
 notice='';void loadCatalog();
});
document.addEventListener('click',e=>{const button=e.target.closest?.('[data-time-difficulty]');if(!button||csat||receivedSource||active||busy||selectionMode!=='difficulty'||!button.closest(scope))return;const next=button.dataset.timeDifficulty;if(!['전체','어려움','보통','쉬움'].includes(next))return;difficulty=next;fixedSetId='';quote=null;quotedSelectionScope=null;selection=[];subjectInventory.clear();notice='';loadCatalog({prepare:!csat&&!receivedSource});});
document.addEventListener('change',e=>{const key=e.target.dataset.timeField;if(!key||busy||!e.target.closest(scope))return;const v=e.target.value;const previousCount=count;
 if(!signed()&&!guestWorkbook()){
  if(csat||existingSchoolTrial()?.status==='running')return;
  if(key==='subject'&&subjects.includes(v)){grade=gradeNames.indexOf(v);currentSubject=v;book='';unit='';count=10;}
  else if(key==='book'&&(!v||publicCandidates(grade,v).length)){book=v;unit='';}
  else if(key==='unit'&&(!v||publicCandidates(grade,book,v).length))unit=v;
  else if(key==='preset'&&guestSizes(publicCandidates(grade,book,unit).length).includes(Number(v)))count=Number(v);
  else return;
  normalizeGuestCount();notice='';paint();document.querySelector(scope+' [data-time-field="'+key+'"]')?.focus({preventScroll:true});
  return;
 }
 if(key==='subject'){if(!subjects.includes(v))return;difficulty='';fixedSetId='';unitRange.reset();rangeError='';currentSubject=v;if(gradeNames.includes(v))grade=gradeNames.indexOf(v);book='';unit='';type='';level='';scopeMode='specific';}
 if(key==='unit'){if(v==='__range')return;if(v&&!unitOptions().some(u=>u.id===v))return;unit=v;unitRange.single(v);rangeError='';type='';scopeMode='specific';}if(key==='type'){type=v;scopeMode='specific';}
 if(key==='fixedSet'){const s=(window.DSTimedFixedSets||[]).find(s=>s.id===v&&s.subject===currentSubject&&s.difficulty===difficulty);if(v&&!s)return;fixedSetId=v;book='';unit='';type='';level='';unitRange.reset();if(s)updateCount(20);}
 if(key==='minutes'){
  const value=Number(v);
  if(!Number.isInteger(value)||value<1||value>120){notice='제한 시간은 1분부터 120분까지 입력해 주세요.';paint();return;}
  manualTime=true;minutes=value;quote=null;confirmedPlan=null;dialogMode='';
  const hint=document.querySelector(scope+' .dst-time-hint');
  if(hint)hint.textContent='추천 시간 '+(2*count)+'분 · 직접 지정한 '+minutes+'분 유지';
  return;
 }
 if(key==='level')level=v;if(key==='preset'){if(!(csat||receivedSource?presets:timedCountOptions(null)).includes(Number(v)))return;updateCount(Number(v));}if(key==='book'){if(v&&!bookChoices().some(b=>b.id===v))return;book=v;unitRange.reset();rangeError='';unit='';type='';scopeMode='specific';}
 quote=null;confirmedPlan=null;dialogMode='';quotedSelectionScope=null;notice='';const needsLargerSelection=!remote?.planner&&key==='preset'&&count>previousCount&&!csat&&!receivedSource&&!(remote?.preparedKey===preparedSelectionKey()&&candidates().length>=count);if(['subject','book','unit','type','fixedSet'].includes(key)||key==='level'&&!csat&&!receivedSource||needsLargerSelection)loadCatalog({prepare:!csat&&!receivedSource});else paint();});
function recordAnswer(id,value){
 const item=active;
 if(!item?.questionIds.includes(id)||item.status!=='running'||remaining()===0)return;
 item.responses[id]=String(value);
 if(item.kind==='fixed'){saveFixed();return;}
 item.pendingAnswers||={};item.pendingAnswers[id]=item.responses[id];item.dirty=true;saveMemberDraft(item);
 clearTimeout(draftTimer);draftTimer=setTimeout(()=>flushDraft(item).catch(()=>{}),500);
}
document.addEventListener('input',e=>{if(active&&!busy&&e.target.closest(scope))exam.input(e.target);});
setInterval(()=>{if(!busy)exam.tick();},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)exam.tick();});
async function loadSubmittedResult(){
 if(claiming)return;
 const finishWait=window.DSWaitStatus?.begin('제출한 답안을 채점하고 있어요.');
 try{await restoreSchoolResult();}catch{gradeError=true;notice='제출한 답안을 채점하지 못했어요. 답안은 보관되어 있습니다. 다시 확인해 주세요.';paint();}finally{finishWait?.();}
}
const mount=()=>{
 if(active)return;
 if(!signed()){if(guestWorkbook()&&selectionReady()&&!pendingUnitRange()&&!remote&&!remoteStatus)loadCatalog();return;}
 if(resultTicket()){if(!gradeError)void loadSubmittedResult();return;}
 if(!csat&&selectionReady()&&!pendingUnitRange()&&!remote&&!remoteStatus)loadCatalog();
};
async function openSaved(id){
 if(!signed()||busy)return;
 if(active?.kind==='custom'&&active.dirty){try{await flushDraft(active);}catch{return;}}
 receivedSource=null;lastId=id;await action('resume');
}
return {render:html,fixedStartLabel,printPaper,renderPaper,mount,openSaved,openReceived,canOpenReceived,refresh:paint};
}
window.DSStudentTimed=createRunner(false);
window.DSCSATTimed=createRunner(true);
})();
