(() => {
'use strict';
const api=(['localhost','127.0.0.1'].includes(location.hostname)?'':'https://cvlrphtupjmaefahodgz.supabase.co')+'/functions/v1/item-judge-round4';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const params=new URLSearchParams(location.search),dataset='gojaengi-review-20261205-v1';
const meta=r=>r.review||r.source_ref?.review||{};
const withdrawal={item_id:'dot1-N1-고쟁이미적1-726',version_id:'aca2ad01-9029-5782-b4e0-c5004613a318',label:'폐기·배부 제외(정답 비유일)'};
const isWithdrawn=r=>r?.version_id===withdrawal.version_id&&meta(r).item_id===withdrawal.item_id;
const withdrawalNotice='정답이 유일하지 않아 폐기·배부 제외된 문항입니다. 통과(사용가능) 판정은 입력할 수 없습니다. 기존 기록은 보존됩니다. 이 표시는 관리자 화면의 안내이며, 학생 서비스 차단 완료를 뜻하지 않습니다.';
const labels={usable:'통과',revise:'수정'};let rows=[],sample='',current=null,seq=0,busy=false;const drafts=new Map();let canPass=false;
function lock(v){busy=v;for(const n of document.querySelectorAll('button,input,textarea,select'))n.disabled=v;if(!v){const pass=document.querySelector('[name=decision][value=usable]');if(pass)pass.disabled=!canPass;syncNavigation();}}
async function call(action,body={}){let s;try{s=JSON.parse(localStorage.getItem('dsj.token'));}catch{}if(!s?.token||s.exp<=Date.now())throw Error('로그인이 필요합니다. 관리자 첫 화면에서 로그인하세요.');
 const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);try{const r=await fetch(api,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify({action,...body}),signal:c.signal});if(!r.ok)throw Error(r.status===401?'로그인이 만료되었습니다. 입력은 유지됩니다.':r.status===409?'판본 또는 저장 요청이 바뀌었습니다. 목록을 새로 확인하세요.':'요청 결과를 확인하지 못했습니다. 입력을 유지합니다.');return await r.json();}finally{clearTimeout(t);}}
function filtered(){const q=$('r4-search').value.trim(),f=$('r4-filter').value;return rows.filter(r=>(!$('g-unit').value||meta(r).unit===$('g-unit').value)&&(!$('g-stage').value||String(meta(r).stage)===$('g-stage').value)&&(!$('g-revision').value||meta(r).revision===$('g-revision').value)&&(!q||String(r.ordinal).includes(q)||r.title?.includes(q))&&(f==='all'||(f==='pending'?!r.verdict:!!r.verdict)));}
function syncNavigation(){const group=filtered(),i=group.findIndex(r=>r.version_id===current?.version_id);if($('r4-prev'))$('r4-prev').disabled=busy||i<=0;if($('r4-next'))$('r4-next').disabled=busy||i<0||i>=group.length-1;}
function renderList(){syncNavigation();const shown=filtered();$('r4-count').textContent=`고쟁이 검토 ${rows.length}문항 · 판정 ${rows.filter(r=>r.verdict).length} · 표시 ${shown.length}`;
 $('r4-list').innerHTML=shown.map(r=>`<li><button type="button" data-id="${esc(r.version_id)}" ${current?.version_id===r.version_id?'aria-current="true"':''}><strong>${r.ordinal}. ${esc(r.title||'변형문항')}</strong><small>${esc(meta(r).unit)} · ${meta(r).stage===null?'단계 확인 중':esc(meta(r).stage)+'단계'} · ${esc(meta(r).revision)}</small><span class="rp-badge">${isWithdrawn(r)?withdrawal.label:labels[r.verdict?.decision]||'미판정'}</span></button></li>`).join('')||'<li class="rp-empty">검색 결과가 없습니다. 검색어나 검토 목록을 바꿔 주세요.</li>';
 for(const b of $('r4-list').querySelectorAll('button'))b.onclick=()=>select(rows.find(r=>r.version_id===b.dataset.id));}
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
 const leftover=text.replace(math,'');if(/\\[()\[\]]|\$/.test(leftover))ok=false;
 return ok;
}
function rawBody(node,body){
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
 if(body.question_mmd&&/∫|\w\/\w/.test(plainSolution)){sol.textContent='원문 해설의 수식 형식 확인이 필요합니다. 고쟁이 검토 문항의 해설은 오른쪽에서 확인할 수 있습니다.';ok=false;}
 else if(!solution){sol.textContent='해설 자료 확인이 필요합니다.';ok=false;}else if(!rawText(sol,solution))ok=false;
 if(!window.DSJudgeAnswer.render(node.querySelector('[data-answer]'),String(body.answer??''))?.ok)ok=false;
 if(Array.isArray(body.figure_files)&&body.figure_files.length){const warning=document.createElement('p');warning.textContent='원문 그림 '+body.figure_files.length+'개의 연결 확인이 필요합니다.';sol.append(warning);ok=false;}
 return ok;
}
async function fill(node,body){
 if(!body?.question_html)return rawBody(node,body);
 let ok=true;for(const key of ['question','solution']){const box=node.querySelector('[data-'+key+']');try{if(!body?.[key+'_html']?.trim())throw Error();box.replaceChildren(window.DSFigureBodyV1.clean(body[key+'_html'],key));}catch{ok=false;box.textContent='본문을 표시하지 못했습니다. 판정 전에 확인이 필요합니다.';}}
 try{const failures=window.WebMathRendererV23.failures().length;if(!window.DSJudgeAnswer.render(node.querySelector('[data-answer]'),body?.answer)?.ok)ok=false;window.WebMathRendererV23.typeset(node);window.DSNeqPresentationV1?.mark?.(node);const visible=node.cloneNode(true);visible.querySelectorAll('annotation,.katex-mathml').forEach(n=>n.remove());if(window.WebMathRendererV23.failures().length>failures||/\\[()\[\]]/.test(visible.textContent))ok=false;}catch{ok=false;}
 if([...node.querySelectorAll('math')].some(m=>!m.closest('.katex'))||node.querySelector('.math-unavailable,.katex-error'))ok=false;
 try{await Promise.all([...node.querySelectorAll('img')].map(img=>Promise.race([img.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('image timeout')),10000))])));}catch{ok=false;}return ok;
}
function saved(v){return v?`${labels[v.decision]} · ${v.reason||'사유 없음'} · ${new Date(v.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})}`:'저장된 고쟁이 판정 없음';}
async function select(row){if(busy||!row)return;const ticket=++seq;current=row;renderList();$('r4-detail').innerHTML='<p class="rp-empty">문제와 해설을 불러오고 있습니다.</p>';
 try{const x=await call('item',{version_id:row.version_id});if(ticket!==seq)return;if(x.version_id!==row.version_id||x.version_sha!==row.version_sha||x.original_sha!==row.original_sha||x.sample_set!==sample||meta(x).revision_sha!==x.version_sha)throw Error('판본이 바뀌었습니다. 목록을 다시 확인하세요.');current=x;row.verdict=x.verdict;renderList();await show(x);}catch(e){if(ticket===seq)$('r4-detail').textContent=e.message;}}
async function show(x){const k=[sample,x.version_id,x.version_sha,x.original_sha].join(':'),d=drafts.get(k)||{decision:x.verdict?.decision||'',reason:x.verdict?.reason||''};drafts.set(k,d);
 $('r4-detail').innerHTML=`<div class="rp-item-head"><h2>${x.ordinal}. ${esc(x.title)}</h2>${isWithdrawn(x)?`<p class="r4-readiness needs-review" data-source-withdrawal role="status">${esc(withdrawal.label)}</p>`:''}<p>${esc(meta(x).unit)} · ${meta(x).stage===null?'단계 확인 중':esc(meta(x).stage)+'단계'} · ${esc(meta(x).revision)}</p><a class="r4-judge-link" href="#r4-form">판정 입력으로</a></div><div class="r4-navigation"><button id="r4-prev">이전 문항</button><button id="r4-next">다음 문항</button></div><p id="r4-readiness" class="r4-readiness" role="status"></p><div class="rp-papers">${paper(x.source_ref?.comparison_label||'원문','original')}${paper('고쟁이 검토 변형문항','revised')}</div><details class="rp-review-meta"><summary>원문·연결 출처와 판본</summary><pre id="r4-source" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre></details><form id="r4-form" class="rp-form"><h3>이 문항의 고쟁이 판정</h3><fieldset disabled><legend>판정</legend><div class="rp-options">${Object.entries(labels).map(([v,l])=>`<label><input type="radio" name="decision" value="${v}" ${d.decision===v?'checked':''} required>${l}</label>`).join('')}</div><label class="rp-reason-label" for="r4-reason">수정 내용</label><textarea id="r4-reason" maxlength="4000" rows="4">${esc(d.reason)}</textarea><div class="rp-form-foot"><button class="rp-submit" type="submit">판정 저장</button></div></fieldset><p id="r4-message" role="status"></p></form><section class="rp-saved"><h3>저장된 고쟁이 기록</h3><p id="r4-saved"></p></section>`;
 $('r4-source').textContent=JSON.stringify({source:x.source_ref,connection:x.link_evidence,version_id:x.version_id,version_sha:x.version_sha,original_sha:x.original_sha,manifest_sha:x.manifest_sha},null,2);$('r4-saved').textContent=saved(x.verdict);
 const form=$('r4-form'),originalNode=document.querySelector('[data-paper=original]'),revisedNode=document.querySelector('[data-paper=revised]');
 const [originalReady,revisedReady]=await Promise.all([fill(originalNode,x.original),fill(revisedNode,x.revised)]);if(current!==x||!form.isConnected)return;
 watchChoices();canPass=revisedReady&&!isWithdrawn(x);form.querySelector('fieldset').disabled=false;form.querySelector('[value=usable]').disabled=!canPass;if(!canPass&&d.decision==='usable'){d.decision='';form.querySelector('[value=usable]').checked=false;}
 const warnings=x.review_warnings||[];
 const sourceNotice=(!originalReady||warnings.length)?(warnings.join(' ')||'원문 표시 확인이 필요합니다.')+' 원문 보완 사항이며, 검토 문항의 고쟁이 판정은 저장할 수 있습니다.':'';
 $('r4-message').textContent=isWithdrawn(x)?withdrawalNotice:canPass?'':'검토 문항의 문제·해설·정답 표시를 확인하지 못했습니다. 수정 내용을 기록해 주세요.';
 const group=filtered(),position=group.findIndex(r=>r.version_id===x.version_id);$('r4-prev').disabled=position<=0;$('r4-next').disabled=position<0||position>=group.length-1;const move=delta=>{const visible=filtered(),i=visible.findIndex(r=>r.version_id===x.version_id);if(i>=0)select(visible[i+delta]);};
 $('r4-readiness').textContent=canPass?(sourceNotice||'검토 문항을 확인하고 통과 또는 수정 판정을 저장하세요.'):$('r4-message').textContent;$('r4-readiness').classList.toggle('needs-review',!canPass||!!sourceNotice);$('r4-prev').onclick=()=>move(-1);$('r4-next').onclick=()=>move(1);
 const capture=()=>{drafts.set(k,d);d.decision=form.querySelector('[name=decision]:checked')?.value||'';d.reason=$('r4-reason').value;};form.oninput=capture;
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;capture();if(d.decision==='usable'&&isWithdrawn(x)){$('r4-message').textContent=withdrawalNotice;return;}if(d.decision==='usable'&&!canPass)return;if(!labels[d.decision]||(d.decision==='revise'&&!d.reason.trim())){$('r4-message').textContent='수정할 내용을 입력하세요.';return;}
 const reason=d.decision==='usable'?'':d.reason.trim(),fingerprint=JSON.stringify([d.decision,reason]);if(d.fingerprint!==fingerprint){d.client_id=crypto.randomUUID();d.fingerprint=fingerprint;}
 let savedOK=false;const before=filtered(),beforeIndex=before.findIndex(r=>r.version_id===x.version_id);
 lock(true);$('r4-message').textContent='저장 후 서버 기록을 다시 확인하고 있습니다.';
 try{const out=await call('verdict',{sample_set:sample,version_id:x.version_id,version_sha:x.version_sha,original_sha:x.original_sha,decision:d.decision,reason,client_id:d.client_id});if(out.saved!==true)throw Error('저장 응답을 확인하지 못했습니다.');
 const read=await call('item',{version_id:x.version_id});if(read.sample_set!==x.sample_set||read.version_id!==x.version_id||read.version_sha!==x.version_sha||read.original_sha!==x.original_sha||read.verdict?.decision!==d.decision||read.verdict?.reason!==reason)throw Error('저장 후 재조회가 일치하지 않습니다. 새로 확인하세요.');x.verdict=read.verdict;rows.find(r=>r.version_id===x.version_id).verdict=read.verdict;drafts.delete(k);$('r4-saved').textContent=saved(read.verdict);$('r4-message').textContent='서버 저장·재조회 일치 확인';savedOK=true;renderList();
 }catch(e){$('r4-message').textContent=e.message;}finally{lock(false);}
 if(savedOK){$('r4-status').textContent=`${x.ordinal}번 ${labels[d.decision]} 저장 완료 · 판정 완료 목록에서 확인할 수 있습니다.`;if($('r4-filter').value==='pending'){const remaining=filtered();if(remaining.length){await select(remaining[Math.min(beforeIndex,remaining.length-1)]);$('r4-detail').scrollIntoView({block:'start'});}else{current=null;canPass=false;$('r4-detail').innerHTML='<p class="rp-empty">현재 검색 조건의 미판정 문항이 없습니다. 판정 완료 목록에서 저장한 내용을 확인할 수 있습니다.</p>';renderList();}}}
 };
}
async function load(){if(busy)return;if(params.has('sample')&&params.get('sample')!==dataset){$('r4-status').textContent='허용되지 않은 검수판입니다.';return;}++seq;current=null;lock(true);$('r4-status').textContent='고쟁이 검토 문항 확인 중';try{const data=await call('list',{sample_set:dataset});if(!Array.isArray(data.items)||data.total!==data.items.length||new Set(data.items.map(r=>r.version_id)).size!==data.total)throw Error('목록 중복 또는 개수를 확인하지 못했습니다.');if(data.sample_set!==dataset||data.items.some(r=>!meta(r).unit||!(meta(r).stage===null||[1,2,3,4].includes(meta(r).stage))||!meta(r).revision||meta(r).revision_sha!==r.version_sha||(meta(r).stage===null&&(r.approval_ready!==false||!r.review_warnings?.length))))throw Error('고쟁이 판본 메타데이터를 확인하지 못했습니다.');rows=data.items;sample=data.sample_set;for(const [id,key] of [['g-unit','unit'],['g-stage','stage'],['g-revision','revision']]){const select=$(id),values=[...new Set(rows.map(r=>String(meta(r)[key])))].sort();select.replaceChildren(new Option('전체',''),...values.map(v=>new Option(key==='stage'?(v==='null'?'단계 확인 중':v+'단계'):v,v)));const wanted=params.get(key);if(wanted&&values.includes(wanted))select.value=wanted;else if(wanted)throw Error('요청한 단원·단계·수정판이 없습니다.');}$('r4-edition').textContent='고쟁이 별도 검수판 · 단원·단계·수정판을 확인하세요. 이전 4차 판정은 보존됩니다. 눈판정 통과는 정식 등재나 운영 승인이 아닙니다.';renderList();$('r4-detail').innerHTML=rows.length?'<p class="rp-empty">목록에서 문항을 선택하세요.</p>':'<p class="rp-empty">확정된 신규 연결 표본을 기다리고 있습니다. 기존 문항으로 채우지 않습니다.</p>';$('r4-status').textContent=`고쟁이 검토 ${rows.length}문항 · 관리자 검수용`;const wanted=params.get('version');if(wanted){$('r4-filter').value='all';renderList();const row=filtered().find(r=>r.version_id===wanted);if(row){lock(false);await select(row);}else throw Error('요청한 문항은 현재 필터에 없습니다.');}}catch(e){$('r4-status').textContent=e.message;}finally{lock(false);}}
for(const id of ['g-unit','g-stage','g-revision'])$(id).onchange=()=>{if(busy)return;++seq;current=null;canPass=false;$('r4-detail').textContent='필터에 맞는 문항을 선택하세요.';renderList();};$('r4-filter').onchange=renderList;$('r4-search').oninput=renderList;$('r4-refresh').onclick=load;load();
})();
