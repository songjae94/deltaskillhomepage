/* Dated review in the existing administrator area. Bodies and roster are returned only by the administrator API.
 * Rendering functions below are reused from work/judge/round4.js without changing content. */
(() => {
'use strict';
const API='https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/item-judge';
const workBoard='https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/work-board';
const officialView=new URLSearchParams(location.search).get('sample')==='official';
const rounds={
 ledger:{
  id:'a632626a-9e3d-552d-99ce-dbbf0d742558',
  sha:'d7e33e06f0971766f9e36ece44bac8bf8cea65751295653c97c00e64a1d9d5a8',
  snapshotSha:'e85ff791fafe5dc8b1654f58b79b98e7c67c3e5827341b5e62a1955770b65952',
  timestampBasis:'ledger_items.created_at',
  label:'원장 신규 입력',
  itemLabel:'최근 원장 문항',
  description:'12월 6일 00:00부터 기준시각까지 원장에 입력된 문항 중 200개를 추린 검토용 표본입니다.',
  count:200,
 },
 official:{
  id:'e1544e69-e46c-50df-9600-88851a5309de',
  sha:'2a36621249ec23d9a014287c4d41f1efe63940ac6c8893ad98348b1c077dc3b0',
  timestampBasis:'internal.customer_approval_metadata_registry.registered_at',
  label:'정식 신규 등재',
  itemLabel:'정식 등재 문항',
  description:'12월 6일 00:00부터 기준시각까지 정식 등재 기록을 확인한 회차입니다.',
  count:0,
 },
};
const round=officialView?rounds.official:rounds.ledger;
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const actions=Object.freeze({list:'round1208_list',item:'round1208_item',verdict:'round1208_verdict'});
const labels={usable:'통과',revise:'수정',held:'보류'};
let rows=[],manifest=null,current=null,seq=0,busy=false,canPass=false;
const drafts=new Map();
let draftPrefix='dsj.round-1208.';
const time=v=>new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false});
function draftKey(x){return draftPrefix+[manifest.manifest_sha,x.version_id,x.version_sha,x.original_sha].join('.');}
function remember(x,d){drafts.set(draftKey(x),d);try{sessionStorage.setItem(draftKey(x),JSON.stringify(d));}catch{}}
function forgetDraft(x){drafts.delete(draftKey(x));try{sessionStorage.removeItem(draftKey(x));}catch{}}
function draftFor(x){
 const key=draftKey(x);
 let d=drafts.get(key);
 if(!d)try{d=JSON.parse(sessionStorage.getItem(key));}catch{}
 if(d?.requestId&&d.requestId===x.verdict?.request_id){forgetDraft(x);d=null;}
 return d&&typeof d.reason==='string'&&(!d.decision||Object.hasOwn(labels,d.decision))?d:{decision:'',reason:x.verdict?.reason||'',expectedRevision:x.verdict?.revision??0};
}
function validVerdict(v){return v===null||v&&Object.hasOwn(labels,v.decision)&&typeof v.reason==='string'&&v.reason.length<=2000&&Number.isFinite(Date.parse(v.created_at))&&Number.isSafeInteger(v.revision)&&v.revision>0&&typeof v.request_id==='string';}
function validRow(r){return r&&typeof r.item_ho==='string'&&typeof r.origin_ho==='string'&&typeof r.unit_key==='string'&&Number.isInteger(r.position)&&typeof r.version_id==='string'&&/^[a-f0-9]{64}$/.test(r.version_sha)&&/^[a-f0-9]{64}$/.test(r.original_sha)&&Number.isFinite(Date.parse(r.registered_at))&&validVerdict(r.verdict);}
function validateList(data){
 const m=data?.manifest,items=data?.items;
 const start=Date.parse(m?.window_start),end=Date.parse(m?.window_end),extracted=Date.parse(m?.extracted_at);
 const pinned=m?.run_id===round.id&&m.manifest_sha===round.sha&&m.timestamp_basis===round.timestampBasis&&typeof m.seed==='string'&&m.seed.length>0&&
  (officialView||(data.snapshot_sha??m.snapshot_sha)===round.snapshotSha);
 const period=start===Date.parse('2026-12-06T00:00:00+09:00')&&end>=start&&end<=extracted&&end<Date.parse('2026-12-09T00:00:00+09:00');
 const count=Number.isInteger(m?.eligible_count)&&Number.isInteger(m.deduplicated_count)&&m.deduplicated_count>=0&&m.eligible_count>=m.deduplicated_count&&Array.isArray(items)&&m.selected_count===round.count&&items.length===round.count&&items.length===Math.min(200,m.deduplicated_count);
 const unique=['version_id','item_ho','origin_ho','position'];
 const validItems=count&&items.every(r=>validRow(r)&&Date.parse(r.registered_at)>=start&&Date.parse(r.registered_at)<=end)&&unique.every(k=>new Set(items.map(r=>r[k])).size===items.length);
 if(!pinned||!period||!validItems||(officialView&&(m.basis!=='official_product_registration'||m.shortfall_reason!=='no_registry_events_in_window'))){
  throw Error('표본의 기간·중복·개수·판본 정보를 확인하지 못했습니다.');
 }
 if(manifest&&manifest.manifest_sha!==m.manifest_sha)throw Error('고정 표본이 변경되었습니다. 이전 목록으로 판정하지 않습니다.');
 return data;
}
function matches(x,row){return x?.run_id===manifest.run_id&&x.manifest_sha===manifest.manifest_sha&&
 (officialView||x.snapshot_sha===round.snapshotSha)&&['version_id','version_sha','original_sha','item_ho','position'].every(k=>x[k]===row[k]);}
function judgeToken(){try{const s=JSON.parse(localStorage.getItem('dsj.token'));return typeof s?.token==='string'&&Number.isFinite(s.exp)&&s.exp>Date.now()?s.token:null;}catch{return null;}}
// Same member-session source as the existing work/app-core.js entrance.
function memberToken(){try{return window.DSAuth?.get()||localStorage.getItem('ds_tk')||null;}catch{return null;}}
const getToken=officialView?judgeToken:memberToken;
function loginRequired(){return Object.assign(Error('관리자 계정으로 로그인한 뒤 이 회차를 다시 열어 주세요.'),{status:401});}
async function issueJudgeToken(member){
 if(!member)throw loginRequired();
 const response=await fetch(workBoard,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+member},body:JSON.stringify({action:'me'}),signal:AbortSignal.timeout(15000)});
 if(response.status===401)throw loginRequired();
 if(response.status===403)throw Error('이 계정에는 눈판정 관리자 권한이 없습니다.');
 if(!response.ok)throw Error('관리자 권한을 다시 확인하지 못했습니다. 잠시 뒤 목록을 새로고침해 주세요.');
 const data=await response.json();
 const judge=data?.judge;
 if(memberToken()!==member)throw loginRequired();
 if(!Array.isArray(data.pages)||!data.pages.some(p=>p?.page==='judge')||typeof judge?.token!=='string'||!Number.isFinite(judge.hours)||judge.hours<=0){
  throw Error('이 계정에는 눈판정 관리자 권한이 없습니다.');
 }
 try{localStorage.setItem('dsj.token',JSON.stringify({token:judge.token,reviewer:data.label,exp:Date.now()+judge.hours*3600_000-60_000}));}
 catch{throw Error('브라우저에서 관리자 세션을 저장할 수 없습니다.');}
}
async function call(action,body={}){
 const token=getToken(),judge=judgeToken();
 if(!token||!judge)throw loginRequired();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),25000);
 try{
  const headers={'Content-Type':'application/json',Authorization:'Bearer '+token};
  const pin=officialView?{}:{manifest_sha:round.sha,snapshot_sha:round.snapshotSha};
  if(!officialView)headers['X-DS-Judge-Token']=judge;
  const r=await fetch(API,{method:'POST',credentials:'omit',cache:'no-store',headers,body:JSON.stringify({...body,...pin,action:actions[action],run_id:round.id}),signal:controller.signal});
  if(r.status===401){
   const error=await r.json().catch(()=>null);
   throw Object.assign(loginRequired(),{judgeExpired:['token','judge_token_required'].includes(error?.error)});
  }
  if(!r.ok)throw Error(r.status===403?'이 계정에는 눈판정 관리자 권한이 없습니다.':r.status===409?'표본·판본 또는 저장 기록이 바뀌었습니다. 다시 확인하세요.':'요청을 확인하지 못했습니다. 입력은 유지됩니다.');
  const result=await r.json();
  if(getToken()!==token||judgeToken()!==judge)throw Error('로그인 정보가 바뀌었습니다. 관리자 첫 화면에서 다시 열어 주세요.');
  return result;
 }finally{clearTimeout(timer);}
}
function filtered(){const q=$('r4-search').value.trim().toLowerCase(),f=$('r4-filter').value,u=$('round-unit').value;return rows.filter(r=>(!q||[r.position,r.item_ho,r.title,r.source_exam_code].join(' ').toLowerCase().includes(q))&&(!u||unit(r)===u)&&(f==='all'||f==='pending'&&!r.verdict||f==='held'&&r.verdict?.decision==='held'||f==='reviewed'&&!!r.verdict&&r.verdict.decision!=='held'));}
function unit(r){return [r.subject,r.unit_key,r.track].filter(Boolean).join(' · ');}
function lock(v){busy=v;for(const n of document.querySelectorAll('button,input,textarea,select'))n.disabled=v;if(!v){const pass=document.querySelector('[name=decision][value=usable]');if(pass)pass.disabled=!canPass;syncNavigation();}}
function syncNavigation(){const a=filtered(),i=a.findIndex(r=>r.version_id===current?.version_id);if($('r4-prev'))$('r4-prev').disabled=busy||i<=0;if($('r4-next'))$('r4-next').disabled=busy||i<0||i>=a.length-1;}
function renderList(){
 if(!manifest)return;
 const shown=filtered();$('r4-count').textContent=`고정 표본 ${rows.length}문항 · 판정 ${rows.filter(r=>r.verdict&&r.verdict.decision!=='held').length} · 보류 ${rows.filter(r=>r.verdict?.decision==='held').length} · 표시 ${shown.length}`;
 $('r4-list').innerHTML=shown.map(r=>`<li><button type="button" data-id="${esc(r.version_id)}" ${current?.version_id===r.version_id?'aria-current="true"':''}><strong>${r.position}. ${esc(r.title||r.item_ho)}</strong><span>${esc(unit(r))}</span><span class="rp-badge">${labels[r.verdict?.decision]||'미판정'}</span></button></li>`).join('')||'<li class="rp-empty">현재 조건에 해당하는 문항이 없습니다.</li>';
 for(const b of $('r4-list').querySelectorAll('button'))b.onclick=()=>select(rows.find(r=>r.version_id===b.dataset.id));syncNavigation();
}
function paper(label,key){return `<section class="rp-paper ${key==='revised'?'is-revised':''}" data-paper="${key}"><header class="rp-paper-header"><h2>${esc(label)}</h2></header><div class="rp-paper-body"><h3>문제</h3><div class="rp-question" data-question></div><p class="rp-answer">정답 <b data-answer></b></p><h3>해설</h3><div class="rp-solution" data-solution></div></div></section>`;}
// Measure fully typeset choices at their natural size. Never shrink math to force a row.
let choiceObserver;
function wrapLongMath(){
 for(const math of document.querySelectorAll('.rp-paper .katex')){
  const html=math.querySelector(':scope > .katex-html');if(!html)continue;
  for(const base of html.querySelectorAll(':scope > .base')){
   for(const op of [...base.children])if((op.classList.contains('mrel')||op.classList.contains('mbin'))&&!op.previousElementSibling?.classList.contains('r4-math-break')){
    const br=document.createElement('wbr');br.className='r4-math-break';op.before(br);
   }
  }
 }
}
function layoutChoices(){
 wrapLongMath();
 for(const grid of document.querySelectorAll('.rp-choices,.dq59-choices')){
  const items=[...grid.children],available=grid.clientWidth,gap=16;
  if(!available||items.length!==5)continue;
  grid.style.gridTemplateColumns='repeat(5,max-content)';
  const widths=items.map(n=>Math.ceil(n.getBoundingClientRect().width));
  let columns=1,sizes=[Math.max(...widths)];
  for(const count of [5,3]){
   const candidate=Array.from({length:count},(_,i)=>Math.max(...widths.filter((_,j)=>j%count===i)));
   if(candidate.reduce((a,b)=>a+b,0)+gap*(count-1)<=available){columns=count;sizes=candidate;break;}
  }
  const spare=Math.max(0,available-sizes.reduce((a,b)=>a+b,0)-gap*(columns-1));
  grid.style.gridTemplateColumns=columns===1?'minmax(0,1fr)':sizes.map(w=>`${w+spare/columns}px`).join(' ');
  grid.dataset.columns=String(columns);
 }
}
function watchChoices(){
 choiceObserver?.disconnect();
 let width=-1,queued=false;
 choiceObserver=new ResizeObserver(entries=>{const next=entries[0]?.contentRect.width;if(next===width)return;width=next;if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;layoutChoices();});}});
 const detail=$('r4-detail');choiceObserver.observe(detail);layoutChoices();
 document.fonts?.ready.then(layoutChoices);
}
document.fonts?.addEventListener('loadingdone',layoutChoices);
function rawText(parent,value,choice=false){
 if(value===null||value===undefined||value==='')return true;
 if(Array.isArray(value))return value.map(v=>rawText(parent,v,choice)).every(Boolean);
 if(typeof value==='object')return Object.entries(value).map(([k,v])=>{const line=document.createElement('div');line.append(document.createTextNode(k+' '));parent.append(line);return rawText(line,v,choice);}).every(Boolean);
 let text=String(value).replace(/⟦상자머리:([^⟧]*)⟧/g,'$1'),ok=true;
 const block=/⟦(BOX|BOGI)⟧([\s\S]*?)⟦\/\1⟧/g;let blockEnd=0,hasBlock=false;
 for(const m of text.matchAll(block)){hasBlock=true;if(!rawText(parent,text.slice(blockEnd,m.index),choice))ok=false;const box=document.createElement('div');box.style.cssText='border:1px solid #999;padding:12px;margin:12px 0';parent.append(box);if(!rawText(box,m[2],choice))ok=false;blockEnd=m.index+m[0].length;}
 if(hasBlock){if(!rawText(parent,text.slice(blockEnd),choice))ok=false;return ok;}
 text=text.replace(/⟦빈칸:([^⟧]+)⟧/g,'[($1)]');
 // Image references remain visible as missing material, never guessed public URLs.
 text=text.replace(/!\[[^\]]*\]\([^)]*\)/g,()=>{ok=false;return '［그림 파일 표시 확인 필요］';});
 if(choice&&!/\$|\\[([]/.test(text)&&/\\[a-zA-Z]+|[_^]/.test(text))text='\\('+text+'\\)';
 const line=document.createElement('div');line.style.whiteSpace='pre-wrap';parent.append(line);
 const math=/(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?:\\.|[^$])*\$)/g;
 let end=0;for(const match of text.matchAll(math)){const plain=text.slice(end,match.index);line.append(document.createTextNode(plain));const span=document.createElement('span');line.append(span);if(!window.DSJudgeAnswer.render(span,match[0])?.ok)ok=false;end=match.index+match[0].length;}line.append(document.createTextNode(text.slice(end)));
 const leftover=text.replace(math,'');if(/\\[a-zA-Z]+|\\[()\[\]]|\$|[A-Za-z0-9)]\s*\/\s*[A-Za-z0-9(]|[A-Za-z0-9)][_^][{A-Za-z0-9]/.test(leftover))ok=false;
 return ok;
}
async function appendFigures(body,question,solution){
 const files=Array.isArray(body.figure_files)?body.figure_files:[];
 const figures=Array.isArray(body.figures)?body.figures:[];
 let missing=0;
 for(const [i,file] of files.entries()){
  const ref=typeof file==='string'?file:file?.path;
  const image=figures[i];
  const validImage=ref&&image?.ref===ref&&/^image\/(?:png|jpeg|webp|gif|svg\+xml)$/.test(image.mime)&&
   typeof image.data_base64==='string'&&image.data_base64.length<=4_000_000&&/^[A-Za-z0-9+/]+=*$/.test(image.data_base64);
  if(!validImage){missing++;continue;}
  const img=document.createElement('img');
  img.alt=typeof image.alt==='string'&&image.alt.trim()?image.alt:`연결 그림 ${i+1}`;
  img.src=`data:${image.mime};base64,${image.data_base64}`;
  const frame=document.createElement('figure');frame.append(img);
  (image.role==='solution'||file?.role==='solution'?solution:question).append(frame);
  try{await img.decode();}catch{frame.remove();missing++;}
 }
 if(missing){
  const warning=document.createElement('p');
  warning.textContent=`그림 ${missing}개의 연결을 확인하지 못했습니다.`;
  question.append(warning);
 }
 return missing===0;
}
async function rawBody(node,body){
 if(!body){node.querySelector('.rp-answer').hidden=true;node.querySelector('[data-question]').textContent='연결된 원문이 없습니다.';node.querySelector('[data-solution]').textContent='원문 연결 확인이 필요합니다.';return false;}
 let ok=true;const q=node.querySelector('[data-question]'),sol=node.querySelector('[data-solution]');
 q.replaceChildren();sol.replaceChildren();
 const stem=body.stem||body.question_mmd,solution=body.solution||body.solution_mmd||body['덧칸']?.solution;
 if(!stem){q.textContent='문제 본문 확인이 필요합니다.';ok=false;}else if(!rawText(q,String(stem).replace('⟦BOX자리⟧',body.box?'⟦BOX⟧'+body.box+'⟦/BOX⟧':'조건 상자 확인 필요')))ok=false;
 if(body.box&&!String(stem).includes('⟦BOX자리⟧')){const box=document.createElement('div');box.className='rp-condition';box.style.cssText='border:1px solid #999;padding:12px;margin:12px 0';q.append(box);if(!rawText(box,body.box))ok=false;}
 const extra=body['덧칸']||{};
 for(const value of [extra['공통'],...(String(stem).includes('⟦BOGI⟧')?[]:[body.bogi,extra.bogi,body.original?.bogi]),body.table,extra.table])if(value&&!rawText(q,value))ok=false;
 if(Array.isArray(body.choices)&&body.choices.length){const choices=document.createElement('div');choices.className='rp-choices';q.append(choices);body.choices.forEach((v,i)=>{const row=document.createElement('div');row.className='r4-choice';const label=document.createElement('span');label.textContent=['①','②','③','④','⑤'][i]||String(i+1);row.append(label);choices.append(row);if(!rawText(row,v,true))ok=false;});}
 const plainSolution=String(solution||'').replace(/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$[^$]*\$/g,'');
 if(body.question_mmd&&/∫|\w\/\w/.test(plainSolution)){sol.textContent='원문 해설의 수식 형식 확인이 필요합니다. 검토 문항의 해설은 오른쪽에서 확인할 수 있습니다.';ok=false;}
 else if(!solution){sol.textContent='해설 자료 확인이 필요합니다.';ok=false;}else if(!rawText(sol,solution))ok=false;
 if(!window.DSJudgeAnswer.render(node.querySelector('[data-answer]'),String(body.answer??''))?.ok)ok=false;
 if(!await appendFigures(body,q,sol))ok=false;
 return ok;
}
async function fill(node,body){
 if(body&&Object.hasOwn(body,'rawBody')){
  const raw=body.rawBody;
  body={
   ...(raw||{stem:body.problem,solution:body.steps}),
   answer:raw?.answer??body.ans??body.ans_value,
   figures:body.figures,
  };
 }
 if(!body?.question_html)return rawBody(node,body);
 let ok=true;for(const key of ['question','solution']){const box=node.querySelector('[data-'+key+']');try{if(!body?.[key+'_html']?.trim())throw Error();box.replaceChildren(window.DSFigureBodyV1.clean(body[key+'_html'],key));}catch{ok=false;box.textContent='본문을 표시하지 못했습니다. 판정 전에 확인이 필요합니다.';}}
 try{const failures=window.WebMathRendererV23.failures().length;if(!window.DSJudgeAnswer.render(node.querySelector('[data-answer]'),body?.answer)?.ok)ok=false;window.WebMathRendererV23.typeset(node);window.DSNeqPresentationV1?.mark?.(node);const visible=node.cloneNode(true);visible.querySelectorAll('annotation,.katex-mathml').forEach(n=>n.remove());if(window.WebMathRendererV23.failures().length>failures||/\\[()\[\]]/.test(visible.textContent))ok=false;}catch{ok=false;}
 if([...node.querySelectorAll('math')].some(m=>!m.closest('.katex'))||node.querySelector('.math-unavailable,.katex-error'))ok=false;
 try{await Promise.all([...node.querySelectorAll('img')].map(img=>Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('image timeout')),10000))])));}catch{ok=false;}return ok;
}
function saved(v){return v?`${labels[v.decision]||'미확인'} · ${v.reason||'메모 없음'} · ${time(v.created_at)}`:'저장된 판정 없음';}
async function select(row){
 if(busy||!row)return;const ticket=++seq;current=row;canPass=false;renderList();$('r4-detail').innerHTML='<p class="rp-empty">문제와 해설을 불러오고 있습니다.</p>';
 try{const x=await call('item',{manifest_sha:manifest.manifest_sha,version_id:row.version_id,position:row.position});if(ticket!==seq)return;if(!matches(x,row)||!validVerdict(x.verdict))throw Error('고정 표본과 조회한 판본이 일치하지 않습니다.');current=x;row.verdict=x.verdict;renderList();await show(x);}catch(e){if(ticket===seq)$('r4-detail').textContent=e.message;}
}
async function show(x){
 const d=draftFor(x);
 $('r4-detail').innerHTML=`<div class="rp-item-head"><h2>${x.position}. ${esc(x.title||x.item_ho)}</h2><a class="r4-judge-link" href="#r4-form">판정 입력으로</a></div><div class="r4-navigation"><button id="r4-prev">이전 문항</button><button id="r4-next">다음 문항</button></div><p id="r4-readiness" class="r4-readiness" role="status"></p><div class="rp-papers">${paper(x.source_ref?.comparison_label||'원문','original')}${paper(round.itemLabel,'revised')}</div><details class="rp-review-meta"><summary>원장 입력시각·출처·공개 상태·고정 판본</summary><pre id="r4-source" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details><form id="r4-form" class="rp-form"><h3>이 문항의 눈판정</h3><fieldset disabled><legend>직접 검토한 판정</legend><div class="rp-options">${Object.entries(labels).map(([v,l])=>`<label><input type="radio" name="decision" value="${v}" ${d.decision===v?'checked':''} required>${l}</label>`).join('')}</div><label class="rp-reason-label" for="r4-reason">메모 · 수정 또는 보류 사유</label><textarea id="r4-reason" maxlength="2000" rows="4">${esc(d.reason)}</textarea><div class="rp-form-foot"><button class="rp-submit" type="submit">판정·메모 저장</button></div></fieldset><p id="r4-message" role="status"></p></form><section class="rp-saved"><h3>저장된 기록</h3><p id="r4-saved"></p></section>`;
 $('r4-source').textContent=JSON.stringify({item_ho:x.item_ho,origin_ho:x.origin_ho,[officialView?'정식 등재 시각':'원장 입력 시각']:time(x.registered_at),unit:unit(x),source:x.source_ref,source_exam_code:x.source_exam_code,readiness:x.readiness,publication:x.publication,attachments:x.attachments,version_id:x.version_id,version_sha:x.version_sha,original_sha:x.original_sha,manifest_sha:x.manifest_sha},null,2);
 $('r4-saved').textContent=saved(x.verdict);
 const form=$('r4-form');const [originalReady,revisedReady]=await Promise.all([fill(document.querySelector('[data-paper=original]'),x.original),fill(document.querySelector('[data-paper=revised]'),x.revised)]);
 if(current!==x||!form.isConnected)return;
 watchChoices();canPass=originalReady&&revisedReady&&x.approval_ready===true;form.querySelector('fieldset').disabled=false;form.querySelector('[value=usable]').disabled=!canPass;
 if(!canPass&&d.decision==='usable'){d.decision='';form.querySelector('[value=usable]').checked=false;}
 const warnings=x.review_warnings??x.warnings;
 const notices=[...(Array.isArray(warnings)?warnings:[]),...(!originalReady?['원문 표시를 확인하지 못했습니다.']:[]),...(!canPass?['문항의 표시·검토 준비가 확인되지 않아 통과를 저장할 수 없습니다. 수정 또는 보류 사유를 남겨 주세요.']:[])];
 $('r4-readiness').textContent=notices.join(' ')||'문제·해설을 직접 확인하고 판정과 메모를 저장하세요. 눈판정은 고객 공개 승인이 아닙니다.';
 $('r4-readiness').classList.toggle('needs-review',notices.length>0);
 const move=delta=>{const a=filtered(),i=a.findIndex(r=>r.version_id===x.version_id);if(i>=0)select(a[i+delta]);};$('r4-prev').onclick=()=>move(-1);$('r4-next').onclick=()=>move(1);syncNavigation();
 const capture=()=>{d.decision=form.querySelector('[name=decision]:checked')?.value||'';d.reason=$('r4-reason').value;remember(x,d);};
 form.oninput=()=>{d.expectedRevision=x.verdict?.revision??0;capture();};
 form.onsubmit=async e=>{
  e.preventDefault();if(busy)return;capture();
  if(!Object.hasOwn(labels,d.decision)||d.decision==='usable'&&!canPass)return;
  if(d.decision!=='usable'&&!d.reason.trim()){$('r4-message').textContent='수정 또는 보류 사유를 입력하세요.';return;}
  const revision=x.verdict?.revision??0;
  if(d.expectedRevision!==revision){$('r4-message').textContent='다른 판정이 저장되었습니다. 저장된 기록을 확인하고 판정이나 메모를 다시 편집해 주세요.';return;}
  const reason=d.reason.trim(),fingerprint=JSON.stringify([d.decision,reason,revision]);
  if(d.fingerprint!==fingerprint){d.requestId=crypto.randomUUID();d.fingerprint=fingerprint;}
  remember(x,d);
  lock(true);$('r4-message').textContent='서버에 저장한 뒤 다시 조회하고 있습니다.';
  try{
   const out=await call('verdict',{manifest_sha:manifest.manifest_sha,position:x.position,version_id:x.version_id,version_sha:x.version_sha,original_sha:x.original_sha,decision:d.decision,reason,expectedRevision:revision,requestId:d.requestId});if(out.saved!==true)throw Error('저장 응답을 확인하지 못했습니다. 입력은 유지됩니다.');
   const read=await call('item',{manifest_sha:manifest.manifest_sha,version_id:x.version_id,position:x.position});
   if(!matches(read,x)||!validVerdict(read.verdict)||read.verdict?.decision!==d.decision||read.verdict?.reason!==reason||read.verdict?.request_id!==d.requestId||read.verdict?.revision!==revision+1)throw Error('저장 후 재조회가 일치하지 않습니다. 입력은 유지됩니다.');
   x.verdict=read.verdict;rows.find(r=>r.version_id===x.version_id).verdict=read.verdict;forgetDraft(x);
   d.expectedRevision=read.verdict.revision;
   $('r4-saved').textContent=saved(read.verdict);$('r4-message').textContent='서버 저장·재조회 일치 확인';renderList();
  }catch(e){$('r4-message').textContent=e.message;}finally{lock(false);}
 };
}
async function load(){
 const selectedId=current?.version_id;
 if(busy)return;++seq;current=null;canPass=false;rows=[];manifest=null;
 $('round-login').hidden=true;
 $('r4-edition').textContent='관리자 권한과 고정 표본을 확인하고 있습니다.';
 $('r4-count').textContent='';$('r4-list').replaceChildren();$('round-manifest').textContent='';
 $('r4-detail').innerHTML='<p class="rp-empty">관리자 권한과 표본을 확인하는 중입니다.</p>';lock(true);
 try{
  const member=memberToken();
  if(!judgeToken())await issueJudgeToken(member);
  let response;
  try{response=await call('list');}
  catch(e){if(!e.judgeExpired||!member)throw e;await issueJudgeToken(member);response=await call('list');}
  const data=validateList(response);manifest=data.manifest;rows=[...data.items].sort((a,b)=>a.position-b.position);
  $('round-unit').replaceChildren(new Option('전체',''),...[...new Set(rows.map(unit))].sort().map(v=>new Option(v,v)));
  const summary=`한국시간 ${time(manifest.window_start)} ~ ${time(manifest.window_end)} · ${round.label} ${manifest.eligible_count}개 · 중복 제거 후 ${manifest.deduplicated_count}개 · 고정 표본 ${rows.length}개`;
  $('r4-edition').textContent=summary+(officialView?' · 해당 기간 정식 등재 없음.':` · ${manifest.strata_sampled}개 층에서 추출. 새로고침해도 표본은 유지됩니다.`);
  $('round-manifest').textContent=JSON.stringify(manifest,null,2);renderList();$('r4-detail').innerHTML=rows.length?'<p class="rp-empty">목록에서 문항을 선택하세요. 저장된 기록은 판정 완료·보류 목록에서 볼 수 있습니다.</p>':'<p class="rp-empty">해당 기간 정식 등재된 문항이 없습니다. 이번 회차의 검토 대상은 0개입니다.</p>';
  $('r4-status').textContent=`2026-12-08 눈판정 · 고정 ${rows.length}문항`;
 }catch(e){
  rows=[];manifest=null;
  $('r4-status').textContent=e.message;
  $('r4-edition').textContent='검토 목록을 아직 불러오지 못했습니다.';
  $('r4-detail').textContent='관리자 권한을 확인한 뒤 검토 문항이 표시됩니다.';
  if(e.status===401){
   $('round-login-link').href='/auth/?mode=reauth&next='+encodeURIComponent(location.pathname+location.search);
   $('round-login').hidden=false;
  }
 }finally{lock(false);}
 if(selectedId){
  const selected=rows.find(r=>r.version_id===selectedId);
  if(selected)await select(selected);
 }
}
$('round-description').textContent=round.description;
$('round-list-title').textContent=round.itemLabel;
$(officialView?'round-official':'round-ledger').setAttribute('aria-current','page');
async function start(){
 const token=memberToken();
 if(token){
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('eye-review-draft:'+token));
  draftPrefix+=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')+'.';
 }
 const checkSession=()=>{if(memberToken()!==token)location.replace('/work/');};
 window.addEventListener('storage',event=>{if(event.key===null||event.key==='ds_tk')checkSession();});
 window.addEventListener('pageshow',checkSession);
 $('r4-filter').onchange=renderList;$('round-unit').onchange=renderList;$('r4-search').oninput=renderList;$('r4-refresh').onclick=load;
 load();
}
start();
})();
