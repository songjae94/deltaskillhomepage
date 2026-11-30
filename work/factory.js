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
    const direct=tables.get('실제 생산담당자 직접 반환 기록');
    const central=tables.get('실제 생산담당자 처리 기록');
    const first=tables.get('첫 작업자 인수·제작 기록');
    const bundles=b.묶음||[], workers=b.작업자||[];
    const fmt=v=>numeric(v)?number(v):'미기록';
    const when=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?stamp(v):'시각 미기록';
    const filtered=table=>(table?.줄||[]).filter(r=>(!worker||r[1]===worker)&&(!stage||r[2]===stage));
    const sorted=rows=>[...rows].sort((a,b)=>(Number.isFinite(Date.parse(b[0]))?Date.parse(b[0]):-Infinity)-(Number.isFinite(Date.parse(a[0]))?Date.parse(a[0]):-Infinity));
    const display=rows=>sorted(rows).map(r=>r.map((v,i)=>i===0?when(v):v??'미기록'));
    const directRows=filtered(direct), centralRows=filtered(central);
    // This table describes handoffs/production, not the worker's current stage.
    const firstRows=(first?.줄||[]).filter(r=>(!worker||r[1]===worker)&&(!stage||stage==='C1'||stage==='C2'));
    const stale=Number.isFinite(Date.parse(b.기준시각))&&Date.now()-Date.parse(b.기준시각)>20*60*1000;
    const header='<div class="fx-heading"><div><h1>변형문항 생산관리</h1><p class="fx-lead">공정의 현재 물량과 작업자, 실제 반환을 확인합니다.</p></div><div class="fx-stamp'+(stale?' is-old':'')+'"><span>게시 기준 <b>'+escape(when(b.기준시각))+'</b></span><span>원자료 <b>'+escape(when(b.범위?.자료시각))+'</b></span>'+(stale?'<strong>게시 기준 20분 경과</strong>':'')+'</div></div>';
    const tabs='<nav class="fx-nav" aria-label="생산관리 보기">'+nav.map(([key,label])=>'<a href="'+escape(url(key?'view':'',key))+'"'+(!worker&&!stage&&view===key?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>';
    const stageRows=new Map((source.줄||[]).map(r=>[r[0],r]));
    const line=['C1','C2','C3','C4','등재','C5'];
    const stageCard=id=>{
      const recorded=stageRows.get(id);
      const r=recorded||[id,'등록단위 미기록',null,null,null,null,'처리단위 미기록',null];
      const uncollected=!recorded||[r[1],r[3],r[6],r[8]].some(v=>typeof v==='string'&&v.includes('미수집'));
      const latestProduction=id==='C2'?sorted(firstRows.filter(row=>numeric(row[3])))[0]:null;
      const productionReport=latestProduction?'<p class="fx-station-basis">최근 제작 보고 '+fmt(latestProduction[3])+'문항 / 보류 '+fmt(latestProduction[4])+'문항<br>'+escape(when(latestProduction[0]))+' · '+escape(latestProduction[1]||'작업자 미기록')+'<br>최신 1회 보고 · 누적합 아님</p>':'';
      const missingReason=uncollected?'미수집 · 공정 원자료 수집 여부 확인 필요':!numeric(r[3])||!numeric(r[4])||r[4]>0?'원장 수량 미기록 · 문항 소계에 포함되지 않은 범위 있음':'원장 수량 기록 확인';
      return '<a class="fx-station'+(id==='C5'?' is-final':id==='C9'?' is-return':'')+'" href="'+escape(url('s',id))+'" aria-label="'+escape(id+' '+stages.get(id)+' 상세')+'"><div class="fx-station-title"><span>'+escape(id)+'</span><h3>'+escape(stages.get(id)||id)+'</h3></div><div class="fx-station-quantity"><span>확인 문항 소계</span><strong>'+fmt(r[3])+'</strong><small>문항 · 기록된 수량만</small></div><dl class="fx-station-values"><div><dt>등록 관리행</dt><dd>'+fmt(r[2])+'<small> '+escape(r[1])+'</small></dd></div><div class="fx-confirmed"><dt>확인 처리</dt><dd>'+fmt(r[5])+'</dd></div><div class="fx-missing"><dt>수량 미기록</dt><dd>'+fmt(r[4])+(numeric(r[4])?'<small> 행</small>':'')+'</dd></div></dl><p class="fx-station-basis">'+escape(r[6])+'<br>'+escape(missingReason)+'</p>'+productionReport+'<footer><span>현재 담당 연결</span><b>'+fmt(r[7])+(numeric(r[7])?'행':'')+'</b></footer></a>';
    };
    const board='<section class="fx-production-board" aria-labelledby="fx-flow-title"><div class="fx-section-head"><h2 id="fx-flow-title">공정별 현황</h2><span class="fx-caption">공정 칸에서 상세 확인</span></div><div class="fx-line" aria-label="C1부터 C5까지 생산 공정">'+line.map(stageCard).join('')+'</div><div class="fx-return-branch"><div><h3>반송 · 보완</h3><p>반송 기록은 이 분기에서 확인합니다.</p></div>'+stageCard('C9')+'</div><p class="fx-note">등록 관리행은 문항수가 아닙니다. 확인 문항 소계는 수량이 기록된 범위만 포함합니다. 수량 미기록 행과 미수집 범위를 구분하며, 현재 담당 연결도 사람 수가 아닌 장부 행 수입니다.</p></section>';
    const selectedBundles=bundles.filter(r=>(!stage||r.공정===stage)&&(!worker||r.담당===worker));
    const workerNames=[...new Set([...workers.map(w=>w.작업자),...bundles.map(r=>r.담당),...(direct?.줄||[]).map(r=>r[1]),...(central?.줄||[]).map(r=>r[1]),...(first?.줄||[]).map(r=>r[1])])].filter(w=>w&&w!=='미기록').sort((a,b)=>a.localeCompare(b,'ko'));
    function latestWorkerEvidence(name){
      const records=[
        ...firstRows.filter(r=>r[1]===name).map(r=>({at:r[0],source:'인수·제작',kind:r[2],work:r[3],normal:null,revise:r[4],hold:true})),
        ...directRows.filter(r=>r[1]===name).map(r=>({at:r[0],source:'직접 반환',kind:r[3],work:r[4],normal:r[5],revise:r[6]})),
      ];
      // One latest observation per source; observations can overlap and are never summed.
      return ['인수·제작','직접 반환'].map(source=>records.filter(r=>r.source===source).sort((a,b)=>{
        const ta=Date.parse(a.at), tb=Date.parse(b.at);
        if(Number.isFinite(ta)&&ta===tb){
          const hasQuantity=r=>[r.work,r.normal,r.revise].some(numeric);
          return Number(hasQuantity(b))-Number(hasQuantity(a));
        }
        return (Number.isFinite(tb)?tb:-Infinity)-(Number.isFinite(ta)?ta:-Infinity);
      })[0]).filter(Boolean).map(r=>'<div><small>'+escape(r.source)+' · '+escape(when(r.at))+'</small><br>'+escape(r.kind??'구분 미기록')+'<br>작업 문항 '+fmt(r.work)+' · 정상 '+fmt(r.normal)+' · '+(r.hold?'보류':'보완')+' '+fmt(r.revise)+'</div>').join('')||'<span class="fx-muted">최근 실적 미기록</span>';
    }
    function workerPanel(names=workerNames){
      if(!names.length)return '<p class="fx-empty">현재 담당자가 연결되지 않았습니다. 상세 장부에서 담당 기록을 확인하세요.</p>';
      return '<div class="fx-scroll fx-worker-scroll"><table class="fx-table fx-worker-table"><thead><tr><th scope="col">작업자</th><th scope="col">현재 기록 상태</th><th scope="col">연결 공정</th><th scope="col">담당 관리행</th><th scope="col">담당 장부 문항</th><th scope="col">담당 장부 처리 문항</th><th scope="col">최근 실제 기록 · 합산 안 함</th></tr></thead><tbody>'+names.map(name=>{
        const w=workers.find(r=>r.작업자===name), owned=bundles.filter(r=>r.담당===name);
        const assigned=[...new Set(owned.map(r=>r.공정))].filter(id=>stages.has(id));
        const state=w?.상태||'상태 미기록';
        const firstEvidence=(first?.줄||[]).some(r=>r[1]===name);
        return '<tr><th scope="row">'+link('w',name,name)+(firstEvidence?'<br><small class="fx-muted">인수·제작 기록 연결</small>':'')+'</th><td><span class="fx-state'+(state==='진행'?' is-running':state==='막힘'||state==='반송'?' is-blocked':'')+'">'+escape(state)+'</span></td><td>'+(assigned.length?assigned.map(id=>link('s',id,id)).join(' '):'<span class="fx-muted">현재 공정 미기록</span>')+'</td><td>'+fmt(w?.꾸러미??(owned.length?owned.length:null))+'</td><td>'+fmt(w?.문항)+'</td><td>'+fmt(w?.끝_문항)+'</td><td>'+latestWorkerEvidence(name)+'</td></tr>';
      }).join('')+'</tbody></table></div>';
    }
    function recent(rows,title,description){
      return '<section class="fx-recent"><div class="fx-section-head"><h2>'+escape(title)+'</h2>'+link('view','hour','기록 전체 보기')+'</div><p class="fx-caption">'+escape(description)+'</p>'+(rows.length?'<ol class="fx-return-list">'+sorted(rows).slice(0,compact?3:6).map(r=>'<li><div class="fx-return-meta"><time>'+escape(when(r[0]))+'</time><span class="fx-record-stage">'+escape(r[2])+'</span>'+link('w',r[1],r[1]||'작업자 미기록')+'</div><h3>'+escape(r[3])+'</h3><dl><div><dt>작업 범위</dt><dd>'+fmt(r[4])+'</dd></div><div><dt>정상·처리</dt><dd>'+fmt(r[5])+'</dd></div><div><dt>보완</dt><dd>'+fmt(r[6])+'</dd></div></dl></li>').join('')+'</ol>':'<p class="fx-empty">직접 반환 기록이 아직 연결되지 않았습니다. 아래 원장 처리 기록을 확인하세요.</p>')+'</section>';
    }
    function centralDetails(rows,open=false){
      return '<details class="fx-record-details"'+(open?' open':'')+'><summary><span>중앙원장 처리 기록</span><b>'+number(rows.length)+'행</b><small>직접 반환과 별도 근거</small></summary><p class="fx-note">직접 반환과 겹치는 기록도 보존합니다. 처리 축과 관찰 시점이 달라 수량을 합산하지 않습니다.</p>'+grid(central?.머리||[],display(rows),'이 범위의 중앙원장 처리 기록은 없습니다.')+'</details>';
    }
    function firstDetails(){
      return first&&(!stage||stage==='C1'||stage==='C2')?'<section class="fx-recent"><h2>첫 작업자 인수·제작 기록</h2><p class="fx-note">인수·제작 당시의 기록입니다. 다음 공정은 현재 담당 공정을 뜻하지 않으며, 현재 상태·완료율은 이 기록으로 추정하지 않습니다.</p>'+grid(first.머리,display(firstRows),'이 범위의 인수·제작 기록은 아직 연결되지 않았습니다.')+'</section>':'';
    }
    function recentFirst(){
      if(!first)return '';
      return '<section class="fx-recent"><div class="fx-section-head"><h2>최근 인수·제작</h2>'+link('view','hour','인수·제작 기록 전체')+'</div><p class="fx-caption">첫 작업자의 실제 기록 6행을 최근순으로 표시합니다. 제작·보류 수량과 다음 공정을 구분합니다.</p>'+(firstRows.length?'<ol class="fx-return-list">'+sorted(firstRows).slice(0,6).map(r=>'<li><div class="fx-return-meta"><time>'+escape(when(r[0]))+'</time>'+link('w',r[1],r[1]||'작업자 미기록')+'</div><h3>'+escape(r[2])+'</h3><dl><div><dt>제작 문항</dt><dd>'+fmt(r[3])+'</dd></div><div><dt>보류 문항</dt><dd>'+fmt(r[4])+'</dd></div><div><dt>다음 공정</dt><dd>'+escape(r[5]??'미기록')+'</dd></div></dl></li>').join('')+'</ol>':'<p class="fx-empty">첫 작업자의 인수·제작 기록이 아직 연결되지 않았습니다.</p>')+'</section>';
    }
    function bundleDetail(){
      return '<details class="fx-record-details"><summary>연결 장부 상세 <b>'+number(selectedBundles.length)+'행</b></summary>'+grid(['관리 묶음','공정','현재 담당','등록 문항','확인 처리 문항','기록 상태'],selectedBundles.map((r,i)=>[/^(?:SD\d{1,4}|sg\d{1,4}|GPT_\d{2}(?:_\d{4}-\d{4})?)(?:_r\d{2})?$/.test(r.제목||'')?r.제목:(r.공정+' 관리행 '+(i+1)),r.공정,r.담당||'담당 미기록',r.문항??'미기록',r.끝??'미기록',r.상태||'미확인']),'연결된 상세 장부가 없습니다.')+'</details>';
    }
    let body='';
    if(stage||worker){
      body='<div class="fx-section-head"><h2>'+escape(stage?stage+' '+(stages.get(stage)||'공정'):worker)+' 상세</h2>'+link('','','공정 현황으로')+'</div>';
      if(stage&&stages.has(stage)){body+='<div class="fx-stage-focus">'+stageCard(stage)+'</div>';const row=stageRows.get(stage);if(row?.[8])body+='<p class="fx-note">'+escape(row[8])+'</p>';}
      body+=workerPanel(worker?[worker]:workerNames.filter(name=>selectedBundles.some(r=>r.담당===name)||firstRows.some(r=>r[1]===name)||directRows.some(r=>r[1]===name)));
      body+=firstDetails()+'<h2>직접 반환 기록</h2>'+grid(direct?.머리||[],display(directRows),'이 범위의 직접 반환 기록은 아직 연결되지 않았습니다.')+centralDetails(centralRows,true)+bundleDetail();
    } else if(view==='workers'){
      body='<h2>작업자 현황</h2><p class="fx-note">담당 장부 집계와 최근 실제 기록을 별도로 표시합니다. 인수·제작과 직접 반환은 서로 겹칠 수 있어 합산하지 않습니다.</p>'+workerPanel()+firstDetails()+centralDetails(centralRows);
    } else if(view==='hour'){
      body=firstDetails()+'<h2>실제 반환 기록</h2><p class="fx-note">기록된 실제 시각의 내림차순입니다. 시각이 없는 기록은 마지막에 표시합니다.</p>'+grid(direct?.머리||[],display(directRows),'직접 반환 기록이 아직 연결되지 않았습니다.')+centralDetails(centralRows,true);
    } else if(view==='stock'){
      body='<h2>공정별 확인 수량</h2>'+section(source)+'<p class="fx-note">서로 다른 공정·검수 축은 같은 문항을 포함할 수 있으므로 고유 생산량으로 합산하지 않습니다.</p>';
      for(const t of tables.values())if(t.제목==='공정별 확인 수량'||t.제목==='집계 범위와 미확인')body+='<h2>'+escape(t.제목)+'</h2>'+section(t);
    } else {
      body=board+'<section class="fx-workers"><div class="fx-section-head"><h2>작업자 현황</h2>'+link('view','workers','작업자 상세')+'</div>'+workerPanel()+'</section>'+recentFirst()+recent(directRows,'최근 실제 반환','작업자가 직접 남긴 반환 기록입니다. 정상·처리와 보완 수량은 각각 표시합니다.')+centralDetails(centralRows);
    }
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
