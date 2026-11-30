/* Production dashboard for the authenticated work-board projection. */
(() => {
  'use strict';
  const stages = new Map([['C1','재료 대기'],['C2','변형 제작'],['C3','독립 검토'],['C4','해설·지면 검수'],['등재','등재 검토'],['C5','등재 완료'],['C9','반송']]);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const number = value => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('ko-KR') : '미집계';
  const numeric = v => Number.isInteger(v) && v >= 0;
  const url = (key, value) => '/work/prod/' + (key ? '#' + new URLSearchParams([[key,value]]).toString() : '');
  const link = (key, value, label) => '<a href="' + escape(url(key,value)) + '">' + escape(label) + '</a>';
  const rowsOf = (tables, title) => tables.get(title)?.['줄'] || [];
  const nav = [['','공정 현황'],['hour','시간별 실적'],['workers','작업자'],['stock','누적 통계']];
  function grid(headers, rows, caption) {
    if (!rows.length) return '<p class="fx-empty">' + escape(caption || '연결된 기록이 없습니다.') + '</p>';
    return '<div class="fx-scroll"><table class="fx-table"><thead><tr>' + headers.map(h=>'<th scope="col">'+escape(h)+'</th>').join('') + '</tr></thead><tbody>' +
      rows.map(row=>'<tr>'+row.map(v=>'<td>'+escape(typeof v==='number'?number(v):v??'미집계')+'</td>').join('')+'</tr>').join('') + '</tbody></table></div>';
  }
  function section(t, empty) { return t ? grid(t.머리,t.줄,empty) : '<p class="fx-empty">'+escape(empty)+'</p>'; }
  function metric(label, value, unit) {
    return '<div class="fx-metric"><span>'+escape(label)+'</span><strong>'+number(value)+'</strong><small>'+escape(unit)+'</small></div>';
  }
  function summarize(b, tables) {
    const coverage = new Map(rowsOf(tables,'공정별 문항 처리 집계').map(row=>[row[0],row]));
    const records = rowsOf(tables,'등록 누계·처리·작업 중·미처리 잔량');
    const sums = new Map(records.map(row=>[row[0],row]));
    const ledgerRows = rowsOf(tables,'폴더별 등록 문항과 처리 기록');
    const bundles = b.묶음 || [];
    return [...stages].map(([id,title])=>{
      const data = sums.get(id), rows = bundles.filter(r=>r.공정===id), cov=coverage.get(id);
      // The summary and the detail can classify previously returned folders differently.
      // Only use detail-based waiting counts when they cover the same queue.
      const waiting = ledgerRows.filter(r=>r[0]===id && r[4]==='대기');
      const complete = !!data && waiting.length === data[4];
      const measured = waiting.filter(r=>numeric(r[2]));
      const amount = measured.reduce((n,r)=>n+Math.max(0,r[2]-(numeric(r[3])?r[3]:0)),0);
      const registeredFolders=data?.[1] ?? (b.공정 || []).find(record=>record.단계===id)?.꾸러미;
      return {id,title,rows,folders:registeredFolders,done:data?.[2],active:data?.[3],wait:data?.[4],
        items:cov?.[2],processed:cov?.[4],unknownDone:cov?.[5],unknown:data?.[6],
        waitItems:complete && (!waiting.length || measured.length) ? amount : null,
        partial:complete && measured.length<waiting.length};
    });
  }
  function flow(summary) {
    return '<section aria-label="공정별 대기량" class="fx-flow">'+summary.map(s=>
      '<a class="fx-stage" href="'+escape(url('s',s.id))+'"><div class="fx-stage-head"><span>'+escape(s.id)+'</span><b>'+escape(s.title)+'</b></div>'+
      '<strong>'+number(s.wait)+'<small> 대기 폴더</small></strong><div class="fx-items">'+number(s.waitItems)+(s.partial?' 이상':'')+' '+(s.id==='C1'?'제작 목표키':'대기 문항')+'</div>'+
      '<footer><span>등록 '+number(s.folders)+'</span><span>진행 '+number(s.active)+'</span><span>처리 '+number(s.done)+' 폴더</span></footer></a>').join('')+'</section>';
  }
  function history(tables, compact) {
    const t=tables.get('시간별 공정 실적');
    if (!t || !t.줄.length) return section(t,'첫 시간대 기록을 기다리고 있습니다.');
    const sorted=[...t.줄].sort((a,b)=>String(b[0]).localeCompare(String(a[0])));
    const rows=compact?sorted.filter(r=>r[0]===sorted[0][0]):sorted;
    return grid(t.머리,rows);
  }
  function overview(b,tables,summary) {
    const distinct=rowsOf(tables,'자동 집계 요약').find(r=>r[0]==='실물 폴더')?.[1];
    const produced=rowsOf(tables,'실제 생성 변형문항 누계')[0]?.[1];
    const registered=summary.find(s=>s.id==='C5');
    const completed=registered?.rows.filter(r=>r.상태==='끝') || [];
    const receipts=numeric(registered?.done) && completed.length===registered.done && completed.every(r=>numeric(r.끝))
      ? completed.reduce((n,r)=>n+r.끝,0) : null;
    const measured=summary.filter(s=>numeric(s.wait));
    const workload=measured.reduce((n,s)=>n+s.wait,0);
    return '<div class="fx-metrics">'+metric('연결된 고유 폴더',distinct,'폴더')+
      metric('확인된 공정 대기',measured.length?workload:null,'폴더·공정 건')+
      metric('확인된 고유 제작문항',produced,'문항')+metric('영수증 확인 등재',receipts,'문항')+'</div>'+flow(summary)+
      '<p class="fx-note">대기 문항은 대기 폴더의 등록량에서 기록된 처리량을 뺀 수입니다. 보완 대기도 포함합니다. 같은 폴더가 두 공정에 있으면 공정별로 한 번씩 표시합니다.</p>';
  }
  function renderVerified(b, tables, params, stamp, compact) {
    const source=tables.get('원장 기반 생산현황');
    const stage=params.get('s'), worker=params.get('w'), view=params.get('view')||'';
    const valid=v=>numeric(v)||(typeof v==='string'&&v.trim()&&!/^(?:[-—–]|미기록|미집계|미확인|미수집|미상|없음|N\/A|null|undefined)$/i.test(v.trim())&&!/^(?:상태|현재 공정|시각|담당|수량|등록단위|처리단위) (?:미기록|미확인|미집계)$/.test(v.trim()));
    const when=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?stamp(v):null;
    const quantity=(label,value)=>numeric(value)?'<div><dt>'+escape(label)+'</dt><dd>'+number(value)+'</dd></div>':'';
    const fields=pairs=>pairs.filter(([label,value])=>valid(value)).map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(numeric(value)?number(value):value)+'</dd></div>').join('');
    const sorted=rows=>[...rows].sort((a,b)=>{
      const ta=Date.parse(a[0]),tb=Date.parse(b[0]);
      if(Number.isFinite(ta)&&ta===tb)return Number(b.slice(3,7).some(numeric))-Number(a.slice(3,7).some(numeric));
      return (Number.isFinite(tb)?tb:-Infinity)-(Number.isFinite(ta)?ta:-Infinity);
    });
    const filtered=t=>(t?.줄||[]).filter(r=>(!worker||r[1]===worker)&&(!stage||r[2]===stage));
    const direct=tables.get('실제 생산담당자 직접 반환 기록'),central=tables.get('실제 생산담당자 처리 기록'),first=tables.get('첫 작업자 인수·제작 기록');
    const directRows=filtered(direct),centralRows=filtered(central),handoffEvents=filtered(tables.get('자동 인계 작업자 최신 기록'));
    const firstRows=(first?.줄||[]).filter(r=>(!worker||r[1]===worker)&&(!stage||stage==='C1'||stage==='C2'));
    const bundles=(b.묶음||[]).filter(r=>(!stage||r.공정===stage)&&(!worker||r.담당===worker));
    const workers=(b.작업자||[]).filter(r=>(!worker||r.작업자===worker)&&(!stage||bundles.some(row=>row.담당===r.작업자)));
    const handoff=tables.get('C3→C4 자동 인계');
    const handoffRows=(handoff?.줄||[]).filter(r=>(!stage||stage==='C4')&&(!worker||r[1]===worker));
    const handoffPanel=()=>handoffRows.length?'<section class="fx-recent"><div class="fx-section-head"><h2>C3→C4 자동 인계</h2></div><p class="fx-note">자동 인계 운영 기록입니다. 인수 확인·반환 보고·과거 반환 연결은 공식 C4 승인이 아닙니다. 현재 담당과 실제 착수 집계는 별도입니다.</p>'+grid(handoff.머리,handoffRows)+'</section>':'';
    const stageRows=new Map((source.줄||[]).map(r=>[r[0],r]));
    // Sparse records preserve every meaningful observation without manufacturing empty cells.
    function records(title,headers,rows,note='',limit=Infinity){
      const cards=sorted(rows).map(r=>fields(headers.map((h,i)=>[h,i===0&&/시각/.test(h)?when(r[i]):r[i]]))).filter(Boolean).slice(0,limit);
      return cards.length?'<section class="fx-recent"><div class="fx-section-head"><h2>'+escape(title)+'</h2></div>'+(note?'<p class="fx-note">'+escape(note)+'</p>':'')+'<ol class="fx-return-list">'+cards.map(c=>'<li><dl>'+c+'</dl></li>').join('')+'</ol></section>':'';
    }
    function stageCard(id){
      const r=stageRows.get(id)||[];
      const latest=id==='C2'?sorted(firstRows.filter(row=>numeric(row[3])))[0]:null;
      if(!numeric(r[3])&&!latest)return '';
      const reported=!numeric(r[3]);
      const details=quantity('등록 관리행',r[2])+quantity('확인 처리',r[5])+quantity('수량 없는 원장 행',r[4])+quantity('현재 담당 연결 행',r[7]);
      const report=latest?'<p class="fx-station-basis">최근 제작 보고 '+number(latest[3])+'문항'+(numeric(latest[4])?' / 보류 '+number(latest[4])+'문항':'')+(when(latest[0])?'<br>'+escape(when(latest[0])):'')+'<br>최신 1회 보고 · 누적합 아님</p>':'';
      return '<a class="fx-station'+(id==='C5'?' is-final':id==='C9'?' is-return':'')+'" href="'+escape(url('s',id))+'" aria-label="'+escape(id+' '+stages.get(id)+' 상세')+'"><div class="fx-station-title"><span>'+escape(id)+'</span><h3>'+escape(stages.get(id))+'</h3></div><div class="fx-station-quantity"><span>'+(reported?'최근 제작 보고':'확인 문항 소계')+'</span><strong>'+number(reported?latest[3]:r[3])+'</strong><small>'+(reported?'문항 · 최신 1회':'문항 · 기록된 수량만')+'</small></div>'+(details?'<dl class="fx-station-values">'+details+'</dl>':'')+report+'</a>';
    }
    const line=['C1','C2','C3','C4','등재','C5'].map(stageCard).join(''),returned=stageCard('C9');
    const board=line||returned?'<section class="fx-production-board"><div class="fx-section-head"><h2>공정별 현황</h2></div>'+(line?'<div class="fx-line">'+line+'</div>':'')+(returned?'<div class="fx-return-branch"><div><h3>반송 · 보완</h3></div>'+returned+'</div>':'')+'<p class="fx-note">등록 관리행은 문항수가 아닙니다. 서로 겹칠 수 있는 공정 수량과 보고는 합산하지 않습니다.</p></section>':'';
    function latestEvidence(name){
      const snippets=[];
      const latest=sorted(handoffEvents.filter(r=>r[1]===name))[0];
      if(latest){
        const returned=handoffEvents.filter(r=>r[1]===name&&r[3]==='반환 보고'&&numeric(r[5]));
        const info=fields([['기록시각',when(latest[0])],['작업 상태',latest[3]],['작업종류',latest[4]],['구분',latest[6]]])+quantity('이번 준비 문항',latest[5])+(returned.length?quantity('준비 반환 묶음',returned.length)+quantity('준비 반환 문항',returned.reduce((sum,r)=>sum+r[5],0)):'');
        snippets.push('<div><h3>자동 인계 최신 작업</h3><dl>'+info+'</dl></div>');
      }
      for(const [label,rows,isFirst] of [['인수·제작',firstRows,true],['직접 반환',directRows,false]]){
        const r=sorted(rows.filter(r=>r[1]===name))[0];
        if(!r)continue;
        const info=fields([['기록시각',when(r[0])],['구분',r[isFirst?2:3]]])+quantity('작업 문항',r[isFirst?3:4])+(!isFirst?quantity('정상 문항',r[5]):'')+quantity(isFirst?'보류 문항':'보완 문항',r[isFirst?4:6]);
        if(info)snippets.push('<div><h3>'+label+'</h3><dl>'+info+'</dl></div>');
      }
      return snippets.join('');
    }
    function workerPanel(){
      const names=[...new Set([...workers.map(w=>w.작업자),...bundles.map(r=>r.담당),...firstRows.map(r=>r[1]),...directRows.map(r=>r[1]),...centralRows.map(r=>r[1]),...handoffEvents.map(r=>r[1])])].filter(valid).sort((a,b)=>a.localeCompare(b,'ko'));
      const cards=names.map(name=>{
        const w=workers.find(r=>r.작업자===name),owned=bundles.filter(r=>r.담당===name);
        const assigned=[...new Set(owned.map(r=>r.공정))].filter(id=>stages.has(id));
        const info=fields([['담당 장부 상태',w?.상태==='진행'?'착수 기록 있음 · 현재 활동 별도 확인':w?.상태]])+quantity('담당 관리행',w?.꾸러미??(owned.length?owned.length:null))+quantity('담당 장부 문항',w?.문항)+quantity('담당 장부 처리 문항',w?.끝_문항);
        const evidence=latestEvidence(name);
        if(!info&&!assigned.length&&!evidence)return '';
        return '<li><div class="fx-return-meta">'+link('w',name,name)+'</div>'+(assigned.length?'<p>'+assigned.map(id=>link('s',id,id)).join(' ')+'</p>':'')+(info?'<dl>'+info+'</dl>':'')+evidence+'</li>';
      }).filter(Boolean);
      return cards.length?'<section class="fx-workers"><div class="fx-section-head"><h2>작업자 현황</h2></div><p class="fx-note">담당 장부의 착수 기록은 현재 활동을 뜻하지 않습니다. 준비 반환은 공식 C4 실적과 구분합니다.</p><ol class="fx-return-list">'+cards.join('')+'</ol></section>':'';
    }
    const firstHeaders=['기록시각','작업자','구분','제작 문항','보류 문항','다음 공정','근거'];
    const directHeaders=['기록시각','작업자','공정','처리축','작업 문항','정상 문항','보완 문항','근거'];
    const recordNote='행 간·출처 간 수량은 겹칠 수 있어 합산하지 않습니다.';
    const folded=(title,content,count,open=false)=>content?'<details class="fx-record-details"'+(open?' open':'')+'><summary><span>'+escape(title)+'</span><b>'+number(count)+'행</b></summary>'+content+'</details>':'';
    const firstDetails=()=>folded('첫 작업자 인수·제작 기록',records('인수·제작 이력',firstHeaders,firstRows,recordNote),firstRows.length);
    const directDetails=()=>records('직접 반환 기록',directHeaders,directRows,recordNote);
    const centralDetails=()=>folded('중앙원장 처리 기록',records('중앙원장 이력',directHeaders,centralRows,recordNote),centralRows.length,Boolean(stage||worker));
    function bundleDetails(){
      return folded('연결 장부 상세',records('담당 장부 이력',['관리 묶음','공정','현재 담당','등록 문항','확인 처리 문항','기록 상태'],bundles.map((r,i)=>[/^(?:SD\d{1,4}|sg\d{1,4}|GPT_\d{2}(?:_\d{4}-\d{4})?)(?:_r\d{2})?$/.test(r.제목||'')?r.제목:(stages.has(r.공정)?r.공정+' 관리행 '+(i+1):'관리행 '+(i+1)),r.공정,r.담당,r.문항,r.끝,r.상태])),bundles.length);
    }
    const stale=Number.isFinite(Date.parse(b.기준시각))&&Date.now()-Date.parse(b.기준시각)>20*60*1000;
    const stamps=fields([['게시 기준',when(b.기준시각)],['원자료',when(b.범위?.자료시각)]]);
    const header='<div class="fx-heading"><div><h1>변형문항 생산관리</h1><p class="fx-lead">기록된 공정 수량과 작업 실적을 확인합니다.</p></div>'+(stamps?'<div class="fx-stamp'+(stale?' is-old':'')+'"><dl>'+stamps+'</dl>'+(stale?'<strong>게시 기준 20분 경과</strong>':'')+'</div>':'')+'</div>';
    const tabs='<nav class="fx-nav" aria-label="생산관리 보기">'+nav.map(([key,label])=>'<a href="'+escape(url(key?'view':'',key))+'"'+(!worker&&!stage&&view===key?' aria-current="page"':'')+'>'+escape(key==='stock'?'공정별 수량':label)+'</a>').join('')+'</nav>';
    let body='';
    if(stage||worker){
      body='<div class="fx-section-head"><h2>'+escape(stage?stage+' '+(stages.get(stage)||'공정'):worker)+' 상세</h2>'+link('','','공정 현황으로')+'</div>';
      const card=stages.has(stage)?stageCard(stage):'';
      const content=(card?'<div class="fx-stage-focus">'+card+'</div>':'')+workerPanel()+firstDetails()+directDetails()+centralDetails()+bundleDetails()+handoffPanel();
      body+=content||'<p class="fx-note">현재 표시할 수량 기록이 없습니다.</p>';
    }else if(view==='workers')body=workerPanel()+handoffPanel()+firstDetails()+directDetails()+centralDetails();
    else if(view==='hour')body=firstDetails()+directDetails()+centralDetails();
    else if(view==='stock'){
      body=board;
      for(const title of ['공정별 확인 수량','집계 범위와 미확인']){
        const t=tables.get(title);
        if(t)body+=records(title==='집계 범위와 미확인'?'집계 범위':title,t.머리,t.줄);
      }
    }else body=board+handoffPanel()+workerPanel()+records('최근 인수·제작',firstHeaders,firstRows,recordNote,6)+records('최근 실제 반환',directHeaders,directRows,recordNote,compact?3:6)+centralDetails();
    return '<section class="fx-dashboard fx-verified'+(compact?' is-compact':'')+'">'+header+tabs+body+'</section>';
  }
  function render(b, array, params, stamp, compact=false) {
    const tables=new Map(array.map(t=>[t.제목,t]));
    if (tables.has('원장 기반 생산현황')) return renderVerified(b,tables,params,stamp,compact);
    if (!tables.has('등록 누계·처리·작업 중·미처리 잔량')) return '';
    const summary=summarize(b,tables), fs=params.get('s'), fw=params.get('w');
    const tab=fs?'stage':fw?'workers':params.get('view')||'';
    const heading=({stage:'공정 상세',workers:'작업자별 진행',hour:'시간별 작업량과 대기량',stock:'변형문항 누적 통계'})[tab]||'변형문항 생산 현황';
    const at=b.기준시각, stale=Date.now()-Date.parse(at)>20*60*1000;
    const header='<div class="fx-heading"><div><p class="jb-kicker">s2gpt 생산센터</p><h1>'+escape(compact?'변형문항 생산 현황':heading)+'</h1></div><div class="fx-stamp'+(stale?' is-old':'')+'">게시 기준 '+stamp(at)+' KST'+(stale?' · 20분 경과':'')+'</div></div>';
    const tabs='<nav class="fx-nav" aria-label="생산관리 보기">'+nav.map(([k,label])=>'<a href="'+escape(url(k?'view':'',k))+'"'+(tab===k?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
    let html;
    if (tab==='stage' && stages.has(fs)) {
      const s=summary.find(v=>v.id===fs);
      const reported=rowsOf(tables,'처리 기록의 공정별 기준').find(r=>r[0]===fs);
      html='<h2>'+escape(fs+' · '+s.title)+'</h2><div class="fx-metrics">'+metric('등록',s.folders,'폴더')+metric('대기',s.wait,'폴더')+metric('처리 기록',s.done,'폴더')+'</div>'+
        '<p class="fx-note">'+escape(reported?.[1] || '해당 공정의 장부 기준')+'</p>'+
        (fs==='C4' && tables.has('C4 잔량과 지금 가져갈 수 있는 폴더') ? '<h2>인수 후보</h2>'+
          grid(['등록 폴더','검수 반환','미처리','장부상 인수 후보','인수 조건 미충족'],rowsOf(tables,'C4 잔량과 지금 가져갈 수 있는 폴더').map(r=>r.slice(0,5)))+
          '<p class="fx-note">실제 인수 전에는 현재 판과 선점을 확인합니다.</p>' : '')+
        (fs==='C9' && tables.has('C9 반송 근거') ? section(tables.get('C9 반송 근거')) : '')+
        grid(['폴더','담당','상태','등록 문항','처리 확인 문항'],s.rows.map(r=>[r.묶음,r.담당||'공용',r.상태,r.문항,r.끝]),'해당 공정에 연결된 상세 행이 없습니다.');
    } else if (tab==='workers') {
      const workers=b.작업자||[];
      html='<div class="fx-filters">'+link('view','workers','전체')+workers.map(w=>link('w',w.작업자,w.작업자)).join('')+'</div>';
      if(fw) {
        const w=workers.find(r=>r.작업자===fw);
        const rows=(b.묶음||[]).filter(r=>r.담당===fw);
        html+='<h2>'+escape(fw)+'</h2><p>'+escape(w?.지금_꾸러미||'최근 작업 확인 대기')+'</p>'+grid(['공정','폴더','기록 상태','등록 문항','처리 확인 문항'],rows.map(r=>[r.공정,r.묶음,r.상태,r.문항,r.끝]));
      } else {
        html+=section(tables.get('작업자별 연결된 작업 기록'),'작업자 장부 연결 대기')+'<h2>최근 작업 기록</h2>'+section(tables.get('문항별 실제 작업 · 통로 기록'),'최근 인수 기록 대기');
      }
    } else if (tab==='hour') {
      html=history(tables,false)+'<p class="fx-note">한국시간 기준입니다. 첫 부분 시간대와 관측 공백은 집계 범위에 표시합니다.</p>';
      for (const title of ['시간별 부분 작업','시간별 기존 재고 연결']) {
        if (tables.has(title)) html+='<h2>'+escape(title)+'</h2>'+section(tables.get(title));
      }
    } else if (tab==='stock') {
      html='<h2>고유 제작문항 누계</h2>'+section(tables.get('실제 생성 변형문항 누계'),'생산을 확인한 제작키를 연결하는 중입니다.')+
        '<div class="fx-split"><section><h2>단원별</h2>'+section(tables.get('단원별 생성 누계'),'단원 연결 대기')+'</section><section><h2>교재별</h2>'+section(tables.get('교재별 생성 누계'),'교재 연결 대기')+'</section></div>'+
        '<p class="fx-note">같은 제작키의 수정판은 한 문항으로 셉니다. 단원별 합계와 교재별 합계는 각각 전체 누계와 대조합니다.</p>'+
        '<h2>누적 기록</h2>'+section(tables.get('생성 누계 시간 이력'),'첫 누계 관측을 기다리고 있습니다.');
    } else {
      html=overview(b,tables,summary);
      if(!compact) {
        html+='<div class="fx-section-head"><h2>최근 시간대</h2>'+link('view','hour','시간별 실적 전체 →')+'</div>'+history(tables,true);
        const partial=tables.get('시간별 부분 작업');
        if (partial?.줄?.length) {
          const newest=partial.줄.map(r=>String(r[0])).sort().at(-1);
          html+='<h2>최근 부분 검수 반환</h2>'+grid(partial.머리,partial.줄.filter(r=>String(r[0])===newest));
        }
      }
    }
    return '<section class="fx-dashboard">'+header+tabs+html+'</section>';
  }
  window.DSFactory = { render };
})();
