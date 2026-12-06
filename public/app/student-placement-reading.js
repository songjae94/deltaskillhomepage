// Placement collections are paper-based reading paths. They never submit or grade answers.
(() => {
  'use strict';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const title=group=>group==='basic'?'기초 모음':'서술형 모음';
  function create({api=()=>window.DSGuestWorkbook,subjects,renderFrame,mathStyle,redraw,owner,live,onClose,onPrint}) {
    let active=false,group='basic',subject='',serial=0,rows=[],at=-1,question=null,ticket='',prompt='',solution='',busy=false,message='',retry='catalog';
    const scope=()=>({purpose:'print',placementGroup:group,subject,formats:group==='basic'?['choice','short','written']:['written'],...(group==='basic'?{difficulty:'쉬움'}:{})});
    const valid=row=>{
      const placement=row?.metadata?.placement,format=row?.answerFormat||placement?.answerFormat;
      return typeof row?.id==='string'&&row.id.length>0&&typeof row.version==='string'&&row.version.length>0&&row.subject===subject&&
        (group==='basic'?placement?.basic===true&&placement.difficulty==='쉬움'&&['choice','short','written'].includes(format):format==='written');
    };
    const current=()=>[serial,owner()];
    const fresh=stamp=>active&&live()&&stamp[0]===serial&&stamp[1]===owner();
    function clearBody(){question=null;ticket='';prompt='';solution='';}
    function cancel(){serial++;active=false;busy=false;rows=[];at=-1;clearBody();message='';}
    async function catalog(){
      const stamp=current();busy=true;rows=[];at=-1;clearBody();message='';retry='catalog';redraw();
      try{
        const data=await api().catalog(scope(),{force:true});
        if(!fresh(stamp))return;
        if(!Array.isArray(data?.questions))throw Error('invalid_catalog');
        rows=data.questions.filter(valid);message=rows.length?'문항을 선택해 종이에 풀어 보세요.':'이 과목에는 지금 제공할 수 있는 문항이 없어요.';
      }catch{if(fresh(stamp))message='목록을 불러오지 못했어요. 다시 확인해 주세요.';}
      finally{if(fresh(stamp)){busy=false;redraw();}}
    }
    function start(nextGroup,nextSubject){
      cancel();active=true;group=nextGroup==='written'?'written':'basic';
      const choices=subjects();subject=choices.includes(nextSubject)?nextSubject:choices[0]||'';
      if(subject)return catalog();message='선택할 수 있는 과목을 준비하고 있어요.';redraw();
    }
    async function open(index){
      const row=rows[index];if(!row)return;
      serial++;const stamp=current();at=index;busy=true;clearBody();message='문항을 확인하고 있어요.';retry='open';redraw();
      try{
        const [data,style]=await Promise.all([api().draw({...scope(),questionIds:[row.id],count:1,includeSolutions:false}),mathStyle()]);
        if(!fresh(stamp))return;
        const q=data?.questions?.[0];
        if(data?.questions?.length!==1||!valid(q)||q.id!==row.id||q.version!==row.version||typeof q.questionHTML!=='string'||!q.questionHTML.trim()||typeof data.ticket!=='string'||!data.ticket)throw Error('source_changed');
        question=q;ticket=data.ticket;prompt=renderFrame(style+q.questionHTML,title(group)+' 문제',{row:q,section:'question'});message='종이에 풀고 해설을 확인하세요. 이 모음에서는 자동 채점하지 않아요.';
      }catch{if(fresh(stamp)){clearBody();message='문항의 이용 상태가 바뀌었거나 연결하지 못했어요. 다시 확인하거나 목록을 새로 불러와 주세요.';}}
      finally{if(fresh(stamp)){busy=false;redraw();}}
    }
    async function reveal(){
      if(!question||!ticket||busy)return;
      const stamp=current(),q=question;busy=true;solution='';message='해설을 확인하고 있어요.';retry='open';redraw();
      try{
        const [data,style]=await Promise.all([api().previewSolutions({ticket}),mathStyle()]);
        if(!fresh(stamp))return;
        const row=data?.questions?.[0];
        if(data?.questions?.length!==1||row?.id!==q.id||row?.version!==q.version||typeof row.solutionHTML!=='string'||!row.solutionHTML.trim())throw Error('source_changed');
        solution=renderFrame(style+row.solutionHTML,title(group)+' 해설',{row,section:'solution'});message='종이에 쓴 풀이와 해설을 비교해 보세요.';
      }catch{if(fresh(stamp)){clearBody();message='문항과 해설의 현재 제공 상태를 확인하지 못했어요. 문항을 다시 열어 주세요.';}}
      finally{if(fresh(stamp)){busy=false;redraw();}}
    }
    function html(){
      return `<article class="ssp-paper ssp-placement-reading"><h2 tabindex="-1">${title(group)}</h2><p>종이에 풀고 해설 확인 · 자동 채점과 풀이 기록 저장 없이 공부해요.</p><label>과목<select data-placement-subject ${busy?'disabled':''}>${subjects().map(s=>`<option ${s===subject?'selected':''}>${esc(s)}</option>`).join('')}</select></label><div class="ssp-actions"><button data-placement-action="back">공부로 돌아가기</button><button data-placement-action="reload" ${busy?'disabled':''}>목록 새로 확인</button><button data-placement-action="print" ${busy||!rows.length?'disabled':''}>이 모음으로 프린트 만들기</button></div><p role="status" aria-live="polite">${esc(message)}</p>${!busy&&message&&(!rows.length||at>=0&&!question)?'<button data-placement-action="retry">다시 시도</button>':''}<label>문항<select data-placement-index ${busy||!rows.length?'disabled':''}><option value="">문항 선택 (${rows.length}개)</option>${rows.map((q,i)=>`<option value="${i}" ${at===i?'selected':''}>${i+1}번 · ${esc(q.bookLabel||q.bookTitle||q.unitLabel||q.subject)} · ${q.answerFormat==='written'?'서술형':q.answerFormat==='short'?'주관식':'객관식'}</option>`).join('')}</select></label>${prompt?`<section class="ssp-prompt">${prompt}</section><div class="ssp-actions"><button data-placement-action="solution" ${busy?'disabled':''}>해설 확인</button></div>`:''}${solution?`<section class="ssp-solution"><h3>해설</h3>${solution}</section>`:''}<div class="ssp-actions"><button data-placement-action="previous" ${busy||at<=0?'disabled':''}>이전 문항</button><button data-placement-action="next" ${busy||!rows.length||at>=rows.length-1?'disabled':''}>다음 문항</button></div></article>`;
    }
    function click(button){
      const action=button.dataset?.placementAction;if(!action)return false;
      if(action==='back'){cancel();onClose();return true;}
      if(busy)return true;
      if(action==='reload'){serial++;void catalog();}
      else if(action==='retry'){if(retry==='open')void open(at);else{serial++;void catalog();}}
      else if(action==='solution')void reveal();
      else if(action==='previous')void open(at-1);
      else if(action==='next')void open(at+1);
      else if(action==='print'){
        if(typeof onPrint==='function')onPrint({...scope()});
        else{message='프린트 연결을 준비하고 있어요. 잠시 후 다시 확인해 주세요.';redraw();}
      }
      return true;
    }
    function change(target){
      if(target.matches('[data-placement-subject]')){void start(group,target.value);return true;}
      if(target.matches('[data-placement-index]')){if(target.value!=='')void open(Number(target.value));return true;}return false;
    }
    return {start,cancel,active:()=>active,html,click,change};
  }
  window.DSPlacementReading=Object.freeze({create});
})();
