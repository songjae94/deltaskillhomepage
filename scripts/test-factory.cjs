/* Synthetic renderer checks. No production bodies, item keys, or credentials. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const context={window:{},URLSearchParams};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../work/factory.js'),'utf8'),context);
const render=context.window.DSFactory.render;
const at=new Date().toISOString();
const headers=['공정','등록단위','등록수','확인문항수','문항수미기록행','처리기록수','처리단위','현재담당행','설명'];
const recordHeaders=['기록시각','작업자','공정','처리축','작업문항','정상문항','보완문항','근거'];
function fixture(){return {
  기준시각:at,범위:{자료시각:at},
  묶음:[{묶음:'private-bundle-key',제목:'C3 private-key',공정:'C3',담당:'작업자 가',문항:null,끝:0,상태:'미확인'}],
  작업자:[{작업자:'작업자 가',상태:'진행',꾸러미:1,문항:null,끝_문항:0}],
  표:[
    {제목:'원장 기반 생산현황',머리:headers,줄:[['C2','원장 행',12,null,2,null,'미수집',3,'미수집'],['C3','원장 행',12,25,2,0,'검토반환 문항',3,'원장 근거'],['C5','원장 행',0,0,0,0,'문항',0,'확인'],['C9','미수집',null,null,null,null,null,null,'미수집']]},
    {제목:'실제 생산담당자 직접 반환 기록',머리:recordHeaders,줄:[[at,'작업자 가','C3','직접검토',null,7,null,'직접 근거']]},
    {제목:'실제 생산담당자 처리 기록',머리:recordHeaders,줄:[[at,'작업자 가','C3','중앙검토',null,5,null,'중앙 근거'],['미기록','작업자 나','C4','중앙시안',10,8,2,'중앙 근거']]},
    {제목:'첫 작업자 인수·제작 기록',머리:['기록시각','작업자','구분','제작문항','보류문항','다음공정','근거'],줄:[[at,'승열dot','제작 보고',19,1,'C3','제출'],[at,'승열GPT','인수·착수 기록',null,null,'미기록','명시 인수']]},
    {제목:'공정별 확인 수량',머리:['공정','처리','미확인'],줄:[['C3',0,'미기록'],['C4',null,'미집계']]},
    {제목:'집계 범위와 미확인',머리:['범위','상태'],줄:[['C2','미확인'],['C3','원장 기준']]},
  ],
};}
const draw=(b=fixture(),query='',compact=false)=>render(b,b.표,new URLSearchParams(query),v=>String(v),compact);
const card=(html,id)=>html.match(new RegExp('aria-label="'+id+' [^"]+ 상세">(.*?)</a>','s'))?.[1];
const workerCard=(html,name)=>html.match(new RegExp('<li><div class="fx-return-meta"><a [^>]+>'+name+'</a>(.*?)</li>','s'))?.[1];
function noEmpty(html){
  assert(!/<(?:td|dd)>\s*<\/(?:td|dd)>/.test(html));
  assert(!/<(?:td|dd)>\s*(?:미기록|미집계|미확인|미수집|null|undefined)\s*<\/(?:td|dd)>/.test(html));
  assert(!html.includes('NaN')&&!html.includes('undefined'));
}
test('cards show explicit question subtotals, registered rows and valid zero separately',()=>{
  const html=draw(),c=card(html,'C3');
  assert(c.includes('<span>확인 문항 소계</span><strong>25</strong>'));
  assert(c.includes('<dt>등록 관리행</dt><dd>12</dd>'));
  assert(c.includes('<dt>수량 없는 원장 행</dt><dd>2</dd>'));
  assert(c.includes('<dt>확인 처리</dt><dd>0</dd>'));
  assert(card(html,'C5').includes('<strong>0</strong>'));
  assert(!/\d\s*%/.test(html.replace(/<[^>]+>/g,'')));
});
test('C2 fallback is a latest single report, not a fabricated ledger total or a sum',()=>{
  const b=fixture();b.표[3].줄.push(['2025-01-01T00:00:00Z','승열dot','과거 보고',20,0,'C3','과거']);
  const c=card(draw(b),'C2');
  assert(c.includes('<span>최근 제작 보고</span><strong>19</strong>'));
  assert(c.includes('최근 제작 보고 19문항 / 보류 1문항'));
  assert(c.includes('최신 1회 보고 · 누적합 아님'));
  assert(!c.includes('39문항')&&!c.includes('미기록'));
});
test('unknown numeric fields disappear, while known zero survives',()=>{
  const b=fixture(),r=b.표[0].줄.find(r=>r[0]==='C3');r[2]=null;r[4]='미기록';r[7]=undefined;
  const c=card(draw(b),'C3');
  assert(!c.includes('등록 관리행')&&!c.includes('수량 없는 원장 행')&&!c.includes('현재 담당 연결'));
  assert(c.includes('<dt>확인 처리</dt><dd>0</dd>'));
});
test('unsupported stages and empty C9 branch are absent, explicit C9 zero remains',()=>{
  const b=fixture();
  assert(!card(draw(b),'C1'));
  assert(!card(draw(b),'C9'));
  assert(!draw(b).includes('fx-return-branch'));
  b.표[0].줄.find(r=>r[0]==='C9')[3]=0;
  assert(card(draw(b),'C9').includes('<strong>0</strong>'));
  assert(draw(b).includes('fx-return-branch'));
});
test('worker sparse cards preserve latest progress without empty quantity fields',()=>{
  const row=workerCard(draw(),'승열GPT');
  assert(row.includes('인수·착수 기록'));
  assert(!row.includes('작업 문항')&&!row.includes('보류 문항')&&!row.includes('담당 장부 문항'));
  assert(!row.includes('상태 미기록')&&!row.includes('현재 공정 미기록'));
  assert(!draw().includes('fx-worker-table'));
});
test('worker observed quantities stay separate from historical owner totals',()=>{
  const b=fixture();b.표[1].줄.push([at,'승열dot','C2','직접제출',19,18,1,'직접']);
  const row=workerCard(draw(b),'승열dot');
  for(const label of ['인수·제작','직접 반환','작업 문항','정상 문항','보완 문항'])assert(row.includes(label));
  assert(!row.includes('담당 장부 문항'));
  assert(!row.includes('38'));
});
test('same-time quantities, including zero, win over empty progress within each source',()=>{
  const b=fixture();b.표[3].줄=[[at,'승열GPT','동시각 경과',null,null,null,null],[at,'승열GPT','동시각 제출',20,0,null,null]];
  b.표[1].줄=[[at,'승열GPT','C2','반환 경과',null,null,null,null],[at,'승열GPT','C2','반환 수량',0,0,0,null]];
  const row=workerCard(draw(b),'승열GPT');
  assert(row.includes('동시각 제출')&&!row.includes('동시각 경과'));
  assert(row.includes('반환 수량')&&!row.includes('반환 경과'));
  assert(row.includes('<dt>작업 문항</dt><dd>0</dd>'));
});
test('newer progress is not replaced by older quantities',()=>{
  const b=fixture();b.표[3].줄=[[at,'승열GPT','과거 수량',20,0,null,null],[new Date(Date.parse(at)+1000).toISOString(),'승열GPT','최신 경과',null,null,null,null]];
  const row=workerCard(draw(b),'승열GPT');
  assert(row.includes('최신 경과')&&!row.includes('과거 수량'));
  assert(!row.includes('작업 문항'));
});
test('sparse details preserve partial rows, source overlap, explicit zero and long history',()=>{
  const b=fixture();b.표[1].줄.push([at,'작업자 가','C3','직접검토',null,99,null,'별도 관찰 기록']);
  b.표[3].줄.push(...Array.from({length:8},(_,i)=>[at,'승열GPT','경과 '+i,null,null,null,'경과 근거']));
  const html=draw(b,'view=hour');
  for(const text of ['직접검토','중앙검토','중앙시안','별도 관찰 기록','경과 0','경과 7','명시 인수'])assert(html.includes(text));
  noEmpty(html);
});
test('stage and worker filters apply independently to every source and worker card',()=>{
  const b=fixture();b.표[1].줄.push([at,'직접 담당','C4','C4 반환',0,null,0,'직접 근거']);
  const c3=draw(b,'s=C3');
  assert(c3.includes('직접검토')&&!c3.includes('중앙시안')&&!c3.includes('C4 반환')&&!c3.includes('인수·착수 기록'));
  assert(workerCard(draw(b,'s=C4'),'직접 담당').includes('C4 반환'));
  const worker=draw(b,'w='+encodeURIComponent('승열GPT'));
  assert(worker.includes('명시 인수')&&!worker.includes('제작 보고')&&!worker.includes('중앙검토'));
});
test('all verified routes and compact overview omit sentinel values and empty cells',()=>{
  const b=fixture();
  for(const query of ['','view=workers','view=hour','view=stock','s=C1','s=C2','s=C3','s=C9','w='+encodeURIComponent('승열GPT')]){
    for(const compact of [false,true]){
      const html=draw(b,query,compact);noEmpty(html);
      assert(!html.includes('>미기록<')&&!html.includes('>미집계<')&&!html.includes('>미확인<')&&!html.includes('>미수집<'));
    }
  }
  assert(draw(b,'view=stock').includes('공정별 수량'));
  assert(!draw(b,'view=stock').includes('누적 통계'));
});
test('empty evidence removes unsupported sections without changing source data',()=>{
  const b={표:[{제목:'원장 기반 생산현황',머리:headers,줄:[]}]};
  const before=JSON.stringify(b),html=draw(b);
  assert(!html.includes('fx-production-board')&&!html.includes('작업자 현황')&&!html.includes('최근 실제 반환')&&!html.includes('<dd>'));
  assert.equal(JSON.stringify(b),before);
});
test('six newest first records in overview, all records in history',()=>{
  const b=fixture();b.표[3].줄=Array.from({length:8},(_,i)=>[new Date(Date.parse(at)+i*1000).toISOString(),'승열GPT','경과기록 '+i,null,null,null,null]);
  for(const compact of [false,true]){
    const html=draw(b,'',compact),recent=html.match(/<h2>최근 인수·제작<\/h2>(.*?)<\/section>/s)[1];
    assert.equal((recent.match(/<li>/g)||[]).length,6);
    assert(recent.indexOf('경과기록 7')<recent.indexOf('경과기록 6'));
    assert(!recent.includes('경과기록 0'));
  }
  assert(draw(b,'view=hour').includes('경과기록 0'));
});
test('keys stay hidden and all source-controlled text stays escaped',()=>{
  const b=fixture();b.표[3].줄[0][2]='<img src=x onerror=alert(1)>';
  b.표[1].줄[0][3]='<script>unsafe</script>';
  const html=draw(b),detail=draw(b,'s=C3');
  assert(!html.includes('<img')&&!html.includes('<script>'));
  assert(html.includes('&lt;img')&&html.includes('&lt;script&gt;'));
  assert(!detail.includes('private-bundle-key')&&!detail.includes('private-key'));
});

test('an unsupported stage never inherits workers from other stages',()=>{
  const html=draw(fixture(),'s=C9');
  assert(!html.includes('작업자 가')&&!html.includes('승열dot')&&!html.includes('작업자 현황'));
  assert(html.includes('현재 표시할 수량 기록이 없습니다.'));
});
test('long central, first and bundle histories preserve collapsed disclosure',()=>{
  const overview=draw();
  assert(overview.includes('<details class="fx-record-details"><summary><span>중앙원장 처리 기록</span>'));
  assert(draw(fixture(),'view=hour').includes('<details class="fx-record-details"><summary><span>첫 작업자 인수·제작 기록</span>'));
  assert(draw(fixture(),'s=C3').includes('<details class="fx-record-details"><summary><span>연결 장부 상세</span>'));
  assert(draw(fixture(),'s=C3').includes('<details class="fx-record-details" open><summary><span>중앙원장 처리 기록</span>'));
});

test('auto handoff table appears in overview, C4 and worker routes without affecting counters',()=>{
  const b=fixture(),before=JSON.stringify(b),baseCard=card(draw(b),'C3');
  assert(!draw(b).includes('C3→C4 자동 인계'));
  b.표.push({제목:'C3→C4 자동 인계',머리:['운영행','자동 인계 담당','작업종류','인계 상태','부족자료'],줄:[['C4 인계 1','dot1','정식 C4 검수','과거 반환 연결','정식 PDF · 쪽 대응표'],['C4 인계 2','dot2','C4 준비','자동 배정','추가 부족자료 기록 없음']]});
  const snapshot=JSON.stringify(b);
  for(const query of ['','s=C4','view=workers','w=dot1']){
    const html=draw(b,query);
    assert(html.includes('C3→C4 자동 인계')&&html.includes('<th scope="col">부족자료</th>'));
    assert(html.includes('공식 C4 승인이 아닙니다.'));
    assert(html.includes('과거 반환 연결'));
  }
  assert(!draw(b,'w=dot1').includes('C4 인계 2'));
  assert(!draw(b,'s=C3').includes('C3→C4 자동 인계'));
  assert.equal(card(draw(b),'C3'),baseCard);
  assert.equal(JSON.stringify(b),snapshot);
  b.표.pop();assert.equal(JSON.stringify(b),before);
});

test('worker cards prioritize automatic return evidence and separate preparation counts',()=>{
 const b=fixture();b.표.push({제목:'자동 인계 작업자 최신 기록',머리:['기록시각','작업자','공정','작업 상태','작업종류','준비 문항','구분'],줄:[17,15,15,15].map(n=>[at,'dot4','C4','반환 보고','정상부분 지면준비',n,'준비 작업 · 공식 C4 승인 아님'])});
 const html=draw(b,'w=dot4');assert(html.includes('자동 인계 최신 작업'));assert(html.includes('<dt>준비 반환 문항</dt><dd>62</dd>'));assert(html.includes('공식 C4 승인 아님'));assert(!draw(b,'s=C3').includes('준비 반환 문항'));
 const c=fixture();c.작업자[0].상태='진행';assert(draw(c).includes('착수 기록 있음 · 현재 활동 별도 확인'));assert(!draw(c).includes('<dd>진행</dd>'));
});
