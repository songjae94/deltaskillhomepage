/* Internal revision comparison. No automatic verdicts, queue, or retry timer. */
(() => {
'use strict';
const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const api=local?'/functions/v1/item-judge':'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/item-judge';
const params=new URLSearchParams(location.search);
const requestedRound=params.get('round');
const sampleSetId='round3-sample2-20261130';
const requestedSet=params.get('sample_set');
const reviewRound=requestedRound==='1'?1:requestedRound==='2'?2:3;
const namedSampleMode=reviewRound===3&&requestedSet===sampleSetId;
const invalidSampleSet=params.has('sample_set')&&(!namedSampleMode||params.has('sample')||params.has('date'));
const sampleMode=!params.has('sample_set')&&reviewRound===3&&params.get('sample')==='1';
const sampleToday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const requestedSampleDate=new URLSearchParams(location.search).get('date');
let sampleDate=/^\d{4}-\d{2}-\d{2}$/.test(requestedSampleDate||'')?requestedSampleDate:sampleToday;
const roundClosed=reviewRound<3;
const roundTitle=namedSampleMode?'3차 샘플2':sampleMode?'3차 샘플 판정':reviewRound+(roundClosed?'차 판정 기록 · 마감':'차 수정 검토');
document.getElementById('rp-title').textContent=roundTitle;document.title=roundTitle+' · 델타스킬 관리자';
if(reviewRound===3)document.querySelector('.rp-heading > div > p').textContent=namedSampleMode?'이번에 별도로 검토할 50문항입니다. 기존 샘플과 판정 기록은 유지되며, 같은 수정판의 판정은 전체 목록과 공유합니다.':sampleMode?'추가 수신마다 단원별로 고르게 50~100문항을 무작위 선정합니다. 한국시간 하루 최대 200문항이며, 전체 목록과 같은 판정 기록을 공유합니다.':'전체 3차 수정본 목록입니다. 옆의 샘플 판정에서 단원별 무작위 표본을 하루 최대 200문항까지 검토할 수 있습니다.';
document.querySelectorAll('[data-round]').forEach(a=>{if(Number(a.dataset.round)===reviewRound&&a.hasAttribute('data-sample')===sampleMode&&a.hasAttribute('data-sample-set')===namedSampleMode)a.setAttribute('aria-current','page');});
const choices={usable:'통과',revise:'수정'};
const labels={...choices,problem:'수정'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list=document.getElementById('rp-list'), detail=document.getElementById('rp-detail');
const status=document.getElementById('rp-status'), listStatus=document.getElementById('rp-list-status');
const refresh=document.getElementById('rp-refresh'),filter=document.getElementById('rp-filter');
const sampleDateInput=document.getElementById('rp-sample-date');
if(sampleMode){document.getElementById('rp-sample-day').hidden=false;sampleDateInput.value=sampleDate;sampleDateInput.max=sampleToday;}
filter.value=roundClosed?'all':'pending';
if(sampleMode||namedSampleMode)filter.querySelector('[value="all"]').textContent='전체 표본';
const drafts=new Map();let versions=[],current=null,loading=0,saving=false,listLoading=false;
const binding=v=>JSON.stringify([v.version_id,v.version_sha,v.original_sha]);
const bound=(a,b)=>a.version_id===b.version_id&&a.version_sha===b.version_sha&&a.original_sha===b.original_sha;
const validBinding=v=>v&&typeof v.version_id==='string'&&v.version_id.length>0&&/^[a-f0-9]{64}$/.test(v.version_sha??'')&&/^[a-f0-9]{64}$/.test(v.original_sha??'');
const validVerdict=v=>v===null||v&&typeof v==='object'&&Object.hasOwn(labels,v.decision)&&typeof v.reason==='string'&&(v.decision==='usable'||v.reason.trim().length>0)&&v.reason.length<=4000&&typeof v.created_at==='string'&&Number.isFinite(Date.parse(v.created_at));
const validNotes=v=>v===undefined||Array.isArray(v)&&v.every(note=>typeof note==='string');
const validVersion=v=>validBinding(v)&&Object.hasOwn(v,'verdict')&&validVerdict(v.verdict)&&validNotes(v.review_notes)&&(v.review_round===reviewRound||(reviewRound===1&&v.review_round===undefined));
const holdReasons={figure_missing:'수정 그림이 없어 비교할 수 없습니다.',revised_missing:'수정본 본문을 확인하지 못했습니다.',source_unverified:'비교할 원문 판본을 확인하지 못했습니다.',supplier_unchanged:'추가 수정 없이 유지된 자료입니다. 기존 판정과 정확한 판본의 대조가 필요합니다.',supplier_discarded:'공급자가 폐기로 분류한 자료입니다. 새 제공 대상으로 연결하지 않습니다.'};
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}):'시각 미기록';
const decision=v=>Object.hasOwn(labels,v)?labels[v]:'미판정';
function session(){try{const s=JSON.parse(localStorage.getItem('dsj.token'));return s&&s.token&&s.exp>Date.now()?s:null;}catch{return null;}}
function message(text,error=false){status.textContent=text;status.classList.toggle('is-error',error);}
async function call(action,body={}){
 const s=session();if(!s)throw Object.assign(Error('auth_required'),{status:401});
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),25000);
 try{
  const response=await fetch(api,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify({action,...body}),signal:abort.signal});
  let data;try{data=await response.json();}catch{throw Error('invalid_response');}
  if(!response.ok)throw Object.assign(Error('request_failed'),{status:response.status});
  return data;
 }finally{clearTimeout(timer);}
}
function badge(verdict){const code=verdict?.decision;return '<span class="rp-badge'+(Object.hasOwn(labels,code)?' is-'+code:'')+'">'+esc(decision(code))+'</span>';}
function deliverySummary(value){
 if(value?.status==='connected'){
  const connected=[['study','공부하기'],['time_attack','타임어택'],['draw','프린트 만들기']].filter(([key])=>value.services?.[key]===true).map(([,label])=>label);
  return connected.length?'연결 완료 · '+connected.join(' · '):'서비스 연결 재확인 필요';
 }
 return ({pending:'서비스 연결 대기',held:'연결 보류',unbound:'정확한 판본 재확인 필요',revoked:'서비스 연결 해제됨'})[value?.status]||'서비스 연결 상태 미확인';
}
function deliveryMarkup(value){
 const services=[['study','공부하기'],['time_attack','타임어택'],['draw','프린트 만들기']];
 return '<section class="rp-delivery" aria-label="서비스 연결 상태"><h3>'+esc(deliverySummary(value))+'</h3><ul>'+services.map(([key,label])=>'<li>'+label+' <b>'+(value?.services?.[key]===true?'연결':value?.services?.[key]===false?'미연결':'미확인')+'</b></li>').join('')+'</ul>'+(typeof value?.reason==='string'&&value.reason?'<p>'+esc(value.reason)+'</p>':'')+'</section>';
}
function notesMarkup(notes){return Array.isArray(notes)&&notes.length?'<section class="rp-review-notes" aria-label="검토 전 확인사항"><h3>검토 전 확인사항</h3><ul>'+notes.map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul></section>':'';}
function holdDescription(row){
 if(row.title?.startsWith('화면 표시 보류'))return '비교 화면의 그림·수식 표시 검증이 남아 있습니다.';
 if(row.title?.startsWith('원천 대조 보류'))return '원판 구성 또는 부가 본문 대조가 남아 있습니다.';
 return holdReasons[row.reason_code];
}
function renderHolds(rows){
 const box=document.getElementById('rp-holds');box.hidden=false;
 box.innerHTML='<h2>보류 자료'+(Array.isArray(rows)?' '+rows.length.toLocaleString('ko-KR')+'개':'')+'</h2>'+(rows===null?'<p>보류 자료는 아직 확인되지 않았습니다.</p>':rows.length?'<details><summary>공급 안내·수신 보류 '+rows.length.toLocaleString('ko-KR')+'개 보기</summary><p>아래 자료는 검토 대기 목록과 구분됩니다. 표시된 사유를 해소한 뒤 판정할 수 있습니다.</p><ul>'+rows.map(row=>'<li><strong>'+esc(row.title||'보류 자료')+'</strong><p>'+esc(holdDescription(row))+'</p><button type="button" disabled>승인 불가</button></li>').join('')+'</ul></details>':'<p>현재 응답에 보류 자료가 없습니다.</p>');
}
const visibleVersions=()=>versions.filter(v=>filter.value==='all'||(filter.value==='pending'?v.verdict===null:v.verdict!==null));
function renderList(){
 list.innerHTML=visibleVersions().map(v=>{const i=versions.indexOf(v);return '<li><button type="button" data-index="'+i+'"'+(current&&bound(v,current)?' aria-current="true"':'')+(saving?' disabled':'')+'><strong>'+esc(v.title||'수정 완료 문항')+'</strong><small>'+esc(v.version_label||'수정본')+' · '+esc(date(v.completed_at))+'</small>'+badge(v.verdict)+(v.review_notes||[]).map(note=>'<small class="rp-review-note">'+esc(note)+'</small>').join('')+'</button></li>';}).join('');
 list.querySelectorAll('button').forEach(button=>button.onclick=()=>select(versions[Number(button.dataset.index)]));
}
function setSaving(value){saving=value;if(sampleMode)sampleDateInput.disabled=value||listLoading;refresh.disabled=value||listLoading;filter.disabled=value;const blocked=detail.querySelector('form')?.dataset.answerReady!=='true';detail.querySelector('fieldset')?.toggleAttribute('disabled',value||blocked);const submit=detail.querySelector('[type=submit]');if(submit){submit.disabled=value||blocked;submit.textContent=value?'저장 중…':'수정 저장';}list.querySelectorAll('button').forEach(b=>b.disabled=value);}
function updateQueueStatus(){
 const shown=visibleVersions();
 if(namedSampleMode&&!versions.length){loading++;current=null;listStatus.textContent='3차 샘플2 준비 중';detail.innerHTML='<div class="rp-empty" data-sample-set-pending><h2>3차 샘플2 준비 중입니다.</h2><p>확인된 수정판 50문항이 연결되면 여기에서 판정할 수 있습니다. 기존 샘플과 판정 기록은 그대로 유지됩니다.</p></div>';return;}
 listStatus.textContent=filter.value==='pending'?'현재 수신분 미판정 '+shown.length.toLocaleString('ko-KR')+'개'+(!shown.length?' · 추가 수신 대기':''):shown.length?'수정 완료 판본 '+shown.length.toLocaleString('ko-KR')+'개':'아직 완료된 수정본이 없습니다.';
 if(reviewRound===3&&!versions.length){loading++;current=null;listStatus.textContent='3차 수정본 수신 대기';detail.innerHTML=sampleMode?'<div class="rp-empty" data-round-waiting="3"><h2>3차 표본 준비 중입니다.</h2><p>선택한 날짜에 배정된 표본이 없습니다. 하루 최대 200문항을 배정하며 전체 목록과 이전 판정은 보존됩니다.</p></div>':'<div class="rp-empty" data-round-waiting="3"><h2>3차 수정본 수신 대기</h2><p>정확한 수정판을 수신하면 이 목록에 표시합니다.</p></div>';return;}
 if(!shown.length){loading++;current=null;detail.innerHTML='<div class="rp-empty" data-queue-empty><h2>'+(filter.value==='pending'?'현재 수신분에 미판정 항목이 없습니다.':'이 목록에 표시할 수정본이 없습니다.')+'</h2><p>이후 도착한 수정본은 새로고침해 확인할 수 있습니다. 전체 공급 자료의 수신 완료를 뜻하지 않습니다.</p></div>';}
 else if(detail.querySelector('[data-queue-empty],[data-round-waiting]'))detail.innerHTML='<p class="rp-empty">왼쪽 목록에서 비교할 수정본을 선택하세요.</p>';
}
async function loadList(){
 if(invalidSampleSet){listStatus.textContent='표본 주소를 확인하지 못했습니다. 3차 샘플2 탭으로 다시 이동하세요.';return;}
 if(saving||listLoading)return;listLoading=true;if(sampleMode)sampleDateInput.disabled=true;refresh.disabled=true;listStatus.textContent='목록을 불러오고 있습니다.';
 try{
  const limit=namedSampleMode?50:200,maxTotal=100000,rows=[],seen=new Set();
  let offset=0,total=null,complete=false,holds=null;
  for(let page=0;page<Math.ceil(maxTotal/limit);page++){
   const data=await call('repair_list',{offset,limit,review_round:reviewRound,...(namedSampleMode?{sample_set:sampleSetId}:sampleMode?{sample:true,sample_date:sampleDate}:{})});
   if(namedSampleMode&&(data?.sample_set!==sampleSetId||!['pending','ready'].includes(data.sample_set_status)||data.total!==(data.sample_set_status==='pending'?0:50)||data.sample===true))throw Error('invalid_sample_set');
   if(sampleMode&&(data?.sample!==true||data.sample_date!==sampleDate||data.total>200))throw Error('invalid_sample_list');
   if(page===0&&Object.hasOwn(data??{},'holds')){
    if(!Array.isArray(data.holds)||!data.holds.every(row=>row&&typeof row.title==='string'&&Object.hasOwn(holdReasons,row.reason_code)))throw Error('invalid_holds');
    holds=data.holds;
   }
   if(!Array.isArray(data?.versions)||!data.versions.every(validVersion)||
      !Number.isSafeInteger(data.total)||data.total<0||data.total>maxTotal||
      data.offset!==offset||data.limit!==limit||(data.review_round!==reviewRound&&!(reviewRound===1&&data.review_round===undefined)))throw Error('invalid_list');
   if(total!==null&&total!==data.total)throw Error('list_changed');
   total=data.total;
   if(data.versions.length!==Math.min(limit,total-offset))throw Error('list_changed');
   for(const row of data.versions){if(seen.has(row.version_id))throw Error('list_changed');seen.add(row.version_id);rows.push(row);}
   if(rows.length===total){complete=true;break;}
   offset=rows.length;
   listStatus.textContent='전체 목록 확인 중 '+offset.toLocaleString('ko-KR')+' / '+total.toLocaleString('ko-KR');
  }
  if(!complete||rows.length!==total||seen.size!==total)throw Error('invalid_list');
  // Publish the list only after every page and the announced total agree.
  versions=rows;renderList();renderHolds(holds);
  updateQueueStatus();
  // A new version never inherits an earlier version's draft or verdict.
  if(current&&!versions.some(v=>bound(v,current))){loading++;current=null;detail.innerHTML='<p class="rp-empty">목록이 바뀌었습니다. 비교할 수정본을 다시 선택하세요.</p>';}
 }catch(e){listStatus.textContent=e.status===401?'관리자 첫 화면에서 다시 로그인해 주세요.':e.message==='list_changed'?'조회 중 목록이 바뀌었거나 중복·누락이 발견되어 전체를 확인하지 못했습니다. 목록 새로고침으로 다시 확인하세요.':'전체 목록을 확인하지 못했습니다. 목록 새로고침으로 다시 확인하세요.';}
 finally{listLoading=false;refresh.disabled=saving;if(sampleMode)sampleDateInput.disabled=saving;}
}
function paper(title,subtitle,kind){return '<section class="rp-paper'+(kind==='revised'?' is-revised':'')+'" data-paper="'+kind+'"><header class="rp-paper-header"><h3>'+esc(title)+'</h3><p>'+esc(subtitle)+'</p></header><div class="rp-paper-body"><h4>문제</h4><div class="rp-question" data-question></div><p class="rp-answer">정답 <b data-answer></b></p><h4>해설</h4><div class="rp-solution" data-solution></div></div></section>';}
function fill(paper,body){
 for(const [selector,value,fn] of [['[data-question]',body?.question_html,'question'],['[data-solution]',body?.solution_html,'solution']]){
  const box=paper.querySelector(selector);
  if(typeof value!=='string'||!value.trim()){box.textContent=fn==='question'?'문제 본문이 없습니다.':'해설 본문이 없습니다.';box.classList.add('rp-missing');continue;}
  try{box.replaceChildren(window.DSJudgeRender[fn](value));}
  catch{box.textContent='안전한 형식으로 표시할 수 없습니다. 렌더 상태를 확인하세요.';box.classList.add('rp-missing');box.dataset.rejected='true';}
 }
 const answer=paper.querySelector('[data-answer]');
 const result=window.DSJudgeAnswer?.render?.(answer,body?.answer);
 if(!result){answer.textContent='정답 표시 모듈을 불러오지 못했습니다.';answer.dataset.answerState='invalid';}
 try{window.WebMathRendererV23?.typeset?.(paper);window.DSNeqPresentationV1?.mark?.(paper);}catch{message('수식 표시를 완료하지 못했습니다. 표시 상태를 확인하세요.',true);}
 return result?.ok===true;
}
function publicationMarkup(item){
 const p=item.publication;
 if(!p||!['published','candidate','excluded'].includes(p.status))return '<section class="rp-publication"><strong>제공 대상 판 확인 대기</strong></section>';
 let note=p.status==='published'?'이 판이 승인된 제공 대상입니다.':p.status==='excluded'?'이 판은 현재 제공 대상에서 제외되어 있습니다.':'새 검토 후보입니다.';
 if(p.published_version_id&&p.published_version_id!==item.version_id)note+=' 현재 제공 대상: '+(p.published_version_label||'이전 승인판')+'.';
 else if(p.status==='candidate'&&!p.published_version_id)note+=' 아직 제공 대상으로 선택된 판이 없습니다.';
 return '<section class="rp-publication"><strong>'+esc(note)+'</strong><p>실제 서비스 연결 결과는 아래 연결 상태에서 확인하세요.</p></section>';
}
function savedMarkup(verdict){return '<section class="rp-saved"><h3>이 수정본의 저장된 판정 '+badge(verdict)+'</h3><p>'+esc(verdict ? (verdict.reason||'사유 입력 없음') : '아직 저장된 판정이 없습니다.')+'</p>'+(verdict?.created_at?'<small>'+esc(date(verdict.created_at))+'</small>':'')+'</section>';}
function showItem(item){
 const key=binding(item),draft=drafts.get(key)||{decision:'',reason:'',client_id:null,fingerprint:null};drafts.set(key,draft);
 detail.innerHTML='<div class="rp-item-head"><div><h2>'+esc(item.title||'수정 완료 문항')+'</h2><p>'+esc(item.version_label||'수정본')+' · 판정 대상: 수정판</p></div>'+badge(item.verdict)+'</div><div class="rp-papers">'+paper('원문','수정 전 판본','original')+paper('수정본',(item.version_label||'현재 수정 판본')+' · 판정 대상','revised')+'</div><form class="rp-form" id="rp-form"><h3>이 수정본 판정</h3><fieldset><legend>판정 선택</legend><div class="rp-options">'+Object.entries(choices).map(([value,label])=>'<label><input type="radio" name="decision" value="'+value+'"'+(draft.decision===value?' checked':'')+' required>'+esc(label)+'</label>').join('')+'</div><label class="rp-reason-label" for="rp-reason">수정 내용 <small>수정할 내용을 적어 주세요</small></label><textarea id="rp-reason" name="reason" rows="4" maxlength="4000" required>'+esc(draft.reason)+'</textarea></fieldset><div class="rp-form-foot"><p>통과를 선택하면 저장 후 다음 문항으로 이동합니다. 수정은 내용을 적고 저장하세요.</p><button type="submit" class="rp-submit">수정 저장</button></div><p class="rp-form-message" id="rp-form-message" role="status" aria-live="polite"></p></form><details class="rp-review-meta"><summary>판정 기록·판본·서비스 연결 정보</summary><div id="rp-saved">'+savedMarkup(item.verdict)+'</div>'+notesMarkup(item.review_notes)+publicationMarkup(item)+deliveryMarkup(item.delivery)+'</details>';
 const originalAnswerReady=fill(detail.querySelector('[data-paper=original]'),item.original),revisedAnswerReady=fill(detail.querySelector('[data-paper=revised]'),item.revised);
 const answerReady=originalAnswerReady&&revisedAnswerReady;
 const form=document.getElementById('rp-form');
 if(roundClosed){form.replaceWith(Object.assign(document.createElement('p'),{className:'rp-empty',textContent:reviewRound+'차 판정은 마감되었습니다. 기존 기록만 열람할 수 있습니다.'}));return;}
 form.dataset.answerReady=String(answerReady);
 if(!answerReady){form.querySelector('fieldset').disabled=true;form.querySelector('[type=submit]').disabled=true;document.getElementById('rp-form-message').textContent='정답 표시 형식을 확인해야 판정을 제출할 수 있습니다.';}
 const capture=()=>{
  draft.decision=form.querySelector('[name=decision]:checked')?.value||'';draft.reason=form.querySelector('[name=reason]').value;
  const revise=draft.decision==='revise',reasonInput=form.querySelector('[name=reason]');reasonInput.required=revise;reasonInput.hidden=!revise;
  form.querySelector('.rp-reason-label').hidden=!revise;form.querySelector('[type=submit]').hidden=!revise;
 };
 capture();
 form.addEventListener('input',capture);
 form.addEventListener('click',event=>{if(event.detail>1&&event.target.closest('label,input[name=decision]')){event.preventDefault();event.stopImmediatePropagation();}},true);
 form.addEventListener('change',capture);
 form.addEventListener('click',event=>{if(event.target.matches('[name=decision][value=usable]')&&!saving){capture();form.requestSubmit();}});
 form.onsubmit=async event=>{
  event.preventDefault();if(saving||roundClosed)return;capture();const msg=document.getElementById('rp-form-message');
  if(!answerReady){msg.textContent='정답 표시 형식을 확인해야 판정을 제출할 수 있습니다.';return;}
  if(listLoading){msg.textContent='목록을 확인하고 있습니다. 확인이 끝난 뒤 저장해 주세요.';return;}
  if(!Object.hasOwn(choices,draft.decision)){msg.textContent='판정을 하나 선택해 주세요.';return;}
  const reason=draft.decision==='usable'?'':draft.reason.trim();if((draft.decision==='revise'&&!reason)||reason.length>4000){msg.textContent='판정 이유를 1~4,000자로 적어 주세요.';form.querySelector('textarea').focus();return;}
  const fingerprint=JSON.stringify([draft.decision,reason]);if(draft.fingerprint!==fingerprint||!draft.client_id){draft.client_id=crypto.randomUUID();draft.fingerprint=fingerprint;}
  const payload={version_id:item.version_id,version_sha:item.version_sha,original_sha:item.original_sha,decision:draft.decision,reason,client_id:draft.client_id};
  const requestSequence=loading;let advance=null,acknowledged=false;
  setSaving(true);msg.textContent='';message('판정을 저장하고 있습니다.');
  try{
   const out=await call('repair_verdict',payload);
   if(out?.saved!==true||!out.verdict||!validVerdict(out.verdict)||out.verdict.decision!==payload.decision)throw Error('invalid_receipt');
   acknowledged=true;item.verdict=out.verdict;item.delivery=out.delivery;item.publication=out.publication??null;const row=versions.find(v=>bound(v,item));if(row)row.verdict=out.verdict;
   drafts.delete(key);showItem(item);renderList();message('판정 저장됨 · '+deliverySummary(out.delivery));
   if(current&&bound(current,item)&&loading===requestSequence){
    const index=versions.findIndex(v=>bound(v,item));
    advance=[...versions.slice(index+1),...versions.slice(0,index)].find(v=>v.verdict===null)||null;
   }
  }catch(e){msg.textContent=e.status===401?'로그인이 필요합니다. 입력은 유지됩니다. 관리자 첫 화면에서 다시 로그인해 주세요.':e.status===409?'판본이 바뀌어 저장하지 못했습니다. 입력은 유지됩니다. 목록에서 최신 수정본을 확인하세요.':'전송 결과를 확인하지 못했습니다. 입력은 유지됩니다. 직접 다시 저장하면 같은 요청으로 확인합니다.';message('저장 완료를 확인하지 못했습니다.',true);}
  finally{setSaving(false);}
  if(!acknowledged)return;
  if(advance&&current&&bound(current,item)&&loading===requestSequence){
   updateQueueStatus();await select(advance);
   message('이전 문항 '+labels[payload.decision]+' 저장됨 · 서비스 연결 상태는 해당 문항에서 확인하세요.');
  }else if(current&&bound(current,item)&&loading===requestSequence){
   current=null;loading++;renderList();updateQueueStatus();
   detail.innerHTML='<div class="rp-empty" data-queue-empty><h2>현재 수신분의 미판정 검토가 끝났습니다.</h2><p>검토완료 또는 전체 목록에서 저장된 판정을 확인할 수 있습니다. 전체 공급 자료의 수신 완료를 뜻하지 않습니다.</p></div>';
   message('판정 저장됨 · '+labels[payload.decision]+' · '+deliverySummary(item.delivery));
  }
 };
}
async function select(row){
 if(saving||!row)return;const sequence=++loading;current=row;renderList();message('');detail.innerHTML='<p class="rp-empty">원문과 수정본을 불러오고 있습니다.</p>';
 try{
  const item=await call('repair_item',{version_id:row.version_id});if(sequence!==loading)return;
  if(!validBinding(item)||!bound(row,item))throw Object.assign(Error('version_changed'),{status:409});
  if(!validVersion(item))throw Error('invalid_verdict_state');
  if(!item.original||!item.revised)throw Error('missing_comparison');current=item;row.verdict=item.verdict??null;renderList();showItem(item);
 }catch(e){if(sequence!==loading)return;detail.innerHTML='<div class="rp-error">'+esc(e.status===401?'관리자 첫 화면에서 다시 로그인해 주세요.':e.status===409?'판본이 바뀌었습니다. 목록 새로고침 후 다시 선택하세요.':'비교할 내용을 불러오지 못했습니다. 목록에서 같은 수정본을 다시 선택하세요.')+'</div>';}
}
filter.onchange=()=>{if(saving)return;loading++;current=null;renderList();updateQueueStatus();};
refresh.onclick=loadList;
if(sampleMode)sampleDateInput.onchange=()=>{if(saving||listLoading||!sampleDateInput.value||!sampleDateInput.checkValidity())return;sampleDate=sampleDateInput.value;const url=new URL(location.href);url.searchParams.set('date',sampleDate);history.replaceState(null,'',url);loading++;current=null;detail.innerHTML='<p class="rp-empty">선택한 날짜의 표본을 불러오고 있습니다.</p>';void loadList();};
addEventListener('focus',()=>{if(reviewRound===3&&filter.value==='pending'&&!saving&&!listLoading&&!visibleVersions().length)void loadList();});
loadList();
})();
