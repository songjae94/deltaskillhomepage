/* Dictionary names/codes are shown only after the existing answer/analysis gate. */
(()=>{'use strict';
 const layers=[['deltamap','관문'],['basicType','기본유형'],['basic','기본사전']];let seq=0;const contexts=new Map(),queries=new Map();
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n&&!/[\u0000-\u001f<>]/.test(x)&&!/(?:https?:\/\/|\/Users\/|\/tmp\/|r2:)/i.test(x);
 function normalize(value){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||Object.keys(value).some(k=>!layers.some(([key])=>key===k)))return null;const out={};
  for(const [key]of layers){const rows=value[key];if(!Array.isArray(rows)||rows.length>200)return null;const seen=new Set();out[key]=[];
   for(const r of rows){if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==4||Object.keys(r).some(k=>!['code','label','version','status'].includes(k))||!text(r.code,100)||!/^[A-Za-z0-9_.:\uac00-\ud7a3-]+$/.test(r.code)||!text(r.label,180)||!text(r.version,128)||!text(r.status,80)||seen.has(r.code))return null;seen.add(r.code);out[key].push({code:r.code,label:r.label,version:r.version,status:r.status});}
  }return out;
 }
 function ensureStyles(){if(!document.head||document.getElementById('ds-dictionary-links-style'))return;const s=document.createElement('style');s.id='ds-dictionary-links-style';s.textContent='.dictionary-links{min-inline-size:0}.dictionary-links small{display:block;max-inline-size:100%;overflow-wrap:anywhere}.dictionary-links [data-dictionary-search],.dictionary-links [data-dictionary-open]{max-inline-size:100%;white-space:normal;overflow-wrap:anywhere;text-align:start}.dictionary-links li{margin-block:.5em}';document.head.append(s);}
 function render(value,context={}){
  if(context.allowed!==true||!text(context.subject,40)||!text(context.questionId,220)||!text(context.questionVersion,160))return '';const dto=normalize(value);if(!dto)return '';ensureStyles();
  const key='dc'+(++seq);contexts.set(key,{...context,dto});if(contexts.size>200)contexts.delete(contexts.keys().next().value);
  return '<details class="dictionary-links" data-dictionary-panel="'+key+'"><summary>사전 연결</summary>'+layers.map(([layer,label])=>'<section><h4>'+label+'</h4>'+(dto[layer].length?'<ul>'+dto[layer].map(r=>'<li><button type="button" data-dictionary-search="'+esc(r.code)+'" data-dictionary-context="'+key+'">'+esc(r.label)+' · '+esc(r.code)+'</button> <small>'+esc(r.version)+' · '+esc(r.status)+'</small></li>').join('')+'</ul>':'<p>확인된 코드가 없습니다. 연결 검토 중입니다.</p>')+'</section>').join('')+'<div data-dictionary-results aria-live="polite"></div></details>';
 }
 function searchRequest(code,context){if(!context?.allowed||!context.dto||!layers.some(([k])=>context.dto[k].some(r=>r.code===code)))throw Error('dictionary_scope');return{purpose:'study_free',subject:context.subject,typeIds:[code]};}
 const noAnswers=q=>!['answer','answerIndex','correctAnswer','solution','solutionHTML','solutionFrame','explanation'].some(k=>k in q);
 async function search(code,context,service){const request=searchRequest(code,context);if(typeof service?.catalog!=='function')throw Error('catalog_unavailable');const response=await service.catalog(request);if(!Array.isArray(response?.questions)||typeof response.catalogVersion!=='string'||response.questions.some(q=>!text(q.id||q.questionId,220)||!text(q.version,160)||!noAnswers(q)))throw Error('catalog_changed');return response;}
 async function openPreview(q,service){if(typeof service?.open!=='function')throw Error('open_unavailable');const id=q.id||q.questionId;const r=await service.open({questionId:id,version:q.version,purpose:'study_free'});const x=r?.question;if(!x||(x.id||x.questionId)!==id||x.version!==q.version||!noAnswers(x)||x.format!=='sandbox-html'||typeof x.questionHTML!=='string')throw Error('question_changed');return x;}
 document.addEventListener('click',async e=>{
  const button=e.target.closest?.('[data-dictionary-search],[data-dictionary-more],[data-dictionary-open]');if(!button)return;const panel=button.closest('[data-dictionary-panel]'),key=panel?.dataset.dictionaryPanel,context=contexts.get(key),host=panel?.querySelector('[data-dictionary-results]');if(!panel||!host||!context)return;
  const show=()=>{const state=queries.get(key);if(!state)return;const rows=state.rows.slice(0,state.limit);host.innerHTML='<p>현재 허용된 자료 '+state.rows.length+'문항 · 표시 '+rows.length+'문항</p><ol>'+rows.map((q,i)=>'<li><button type="button" data-dictionary-open="'+i+'">'+esc(q.title||q.unit||'문항')+'</button></li>').join('')+'</ol>'+(rows.length<state.rows.length?'<button type="button" data-dictionary-more>20문항 더 보기</button>':'')+'<div data-dictionary-preview></div>';};
  if(button.hasAttribute('data-dictionary-more')){const state=queries.get(key);if(state){state.limit+=20;show();}return;}
  if(button.hasAttribute('data-dictionary-open')){const state=queries.get(key),q=state?.rows[Number(button.dataset.dictionaryOpen)],box=host.querySelector('[data-dictionary-preview]');if(!q||!box)return;const ticket=++seq;state.openTicket=ticket;box.textContent='문항을 불러오고 있어요.';try{const row=await openPreview(q,window.DSStudentServices);if(!panel.isConnected||queries.get(key)!==state||state.openTicket!==ticket)return;box.innerHTML=window.DSStudentFragment?.render?.(row.questionHTML,'사전으로 찾은 문항',{row,section:'question'})||'';}catch{if(panel.isConnected&&queries.get(key)===state&&state.openTicket===ticket)box.textContent='현재 이 문항을 열 수 없습니다.';}return;}
  const ticket=++seq;queries.set(key,{ticket,rows:[],limit:20});host.textContent='문항을 찾고 있어요.';
  try{const data=await search(button.dataset.dictionarySearch,context,window.DSStudentServices);if(!panel.isConnected||queries.get(key)?.ticket!==ticket)return;queries.set(key,{ticket,rows:data.questions,limit:20});show();}catch{if(panel.isConnected&&queries.get(key)?.ticket===ticket)host.textContent='현재 허용된 문항 목록을 확인하지 못했습니다.';}
 });
 window.addEventListener('ds-session-change',()=>{contexts.clear();queries.clear();});
 window.DSDictionaryLinks=Object.freeze({normalize,render,searchRequest,search,openPreview});
})();
