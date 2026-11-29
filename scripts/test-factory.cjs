/* Synthetic renderer checks. No production bodies, item keys, or credentials. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = { window: {}, URLSearchParams };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../work/factory.js'), 'utf8'), context);
const render = context.window.DSFactory.render;
const at = new Date().toISOString();
const headers = ['공정','등록단위','등록수','확인문항수','문항수미기록행','처리기록수','처리단위','현재담당행','설명'];
const recordHeaders = ['기록시각','작업자','공정','처리축','작업문항','정상문항','보완문항','근거'];
function fixture() {
  return {
    기준시각: at, 범위: { 자료시각: at },
    묶음: [{ 묶음:'private-bundle-key', 제목:'C3 관리행 private-key', 공정:'C3', 담당:'작업자 가', 문항:null, 끝:null, 상태:'진행' }],
    작업자: [{ 작업자:'작업자 가', 상태:'진행', 꾸러미:1, 문항:null, 끝_문항:0 }],
    표: [
      { 제목:'원장 기반 생산현황', 머리:headers, 줄:['C1','C2','C3','C4','등재','C5','C9'].map(id => [id,'원장 행',id==='C5'?0:12,id==='C5'?0:'미기록',id==='C5'?0:2,id==='C5'?0:null,'검토반환 문항',3,'공정별 근거']) },
      { 제목:'실제 생산담당자 직접 반환 기록', 머리:recordHeaders, 줄:[[at,'작업자 가','C3','직접검토',null,7,null,'직접 근거']] },
      { 제목:'실제 생산담당자 처리 기록', 머리:recordHeaders, 줄:[[at,'작업자 가','C3','중앙검토',null,5,null,'중앙 근거'],['미기록','작업자 나','C4','중앙시안',10,8,2,'중앙 근거']] },
    ],
  };
}
const draw = (b=fixture(), query='', compact=false) => render(b,b.표,new URLSearchParams(query),v=>String(v),compact);

test('six-stage line precedes a separate C9 branch without overall completion rates', () => {
  const html=draw();
  const line=html.match(/<div class="fx-line"[^>]*>(.*?)<div class="fx-return-branch">/s)[1];
  assert.equal((line.match(/class="fx-station(?: is-final)?"/g)||[]).length,6);
  assert(!line.includes('C9'));
  assert(html.includes('반송 · 보완'));
  assert(!/\d\s*%/.test(html.replace(/<[^>]+>/g,'')));
});
test('unknown stays unknown, confirmed zero stays zero, owner rows stay rows', () => {
  const html=draw();
  assert(html.includes('<dd>미기록</dd>'));
  assert(html.includes('<dd>0<small> 문항</small></dd>'));
  assert(html.includes('<span>현재 담당 연결</span><b>3행</b>'));
  assert(!html.includes('3명'));
  assert(html.includes('수량 미기록'));
});
test('direct returns do not hide any central record, including overlapping axes', () => {
  const b=fixture();
  b.표[2].줄.push([at,'작업자 가','C3','직접검토',null,99,null,'별도 관찰 기록']);
  const html=draw(b);
  assert(html.includes('직접검토'));
  assert(html.includes('중앙검토'));
  assert(html.includes('중앙시안'));
  assert(html.includes('별도 관찰 기록'));
  assert(html.includes('중앙원장 처리 기록'));
  assert(html.includes('>3행</b>'));
});
test('stage and worker drilldowns filter each source independently', () => {
  const html=draw(fixture(),'s=C3');
  assert(html.includes('중앙검토'));
  assert(!html.includes('중앙시안'));
  const worker=draw(fixture(),'w='+encodeURIComponent('작업자 나'));
  assert(worker.includes('중앙시안'));
  assert(!worker.includes('중앙검토'));
});
test('bundle identifiers are never shown and all display text is escaped', () => {
  const b=fixture();
  b.표[1].줄[0][3]='<img src=x onerror=alert(1)>';
  const html=draw(b,'s=C3');
  assert(!html.includes('private-bundle-key'));
  assert(!html.includes('private-key'));
  assert(!html.includes('<img'));
  assert(html.includes('&lt;img'));
});
test('compact overview still contains workers, actual returns and all central records', () => {
  const html=draw(fixture(),'',true);
  for(const label of ['작업자 현황','최근 실제 반환','직접검토','중앙검토','중앙시안'])assert(html.includes(label));
});
test('all missing source cells remain unrecorded rather than producing undefined or NaN', () => {
  const b=fixture(); b.표[0].줄=[];
  const html=draw(b);
  assert(!html.includes('NaN'));
  assert(!html.includes('undefined'));
  assert(html.includes('등록단위 미기록'));
});
function withFirst(){
  const b=fixture();
  b.표.push({제목:'첫 작업자 인수·제작 기록',머리:['기록시각','작업자','구분','제작문항','보류문항','다음공정','근거'],줄:[
    [at,'승열dot','C2 착수',null,null,'C3','명시 착수'],
    ['미기록','승열GPT','인수·착수 기록',0,null,'미기록','명시 인수'],
  ]});
  return b;
}
test('first-worker evidence adds workers without inferring a current state or production total',()=>{
  const html=draw(withFirst());
  for(const name of ['승열dot','승열GPT']){
    const row=[...html.matchAll(/<tr>(.*?)<\/tr>/gs)].find(m=>m[1].includes('>'+name+'</a>'))?.[1];
    assert(row);
    assert(row.includes('인수·제작 기록 연결'));
    assert(row.includes('상태 미기록'));
    assert(row.includes('현재 공정 미기록'));
    assert(!row.includes('<td>0</td>'));
  }
  const section=html.match(/<h2>최근 인수·제작<\/h2>(.*?)<section class="fx-recent">/s)[1];
  assert(section.includes('<dt>제작 문항</dt><dd>미기록</dd>'));
  assert(section.includes('<dt>제작 문항</dt><dd>0</dd>'));
  assert(section.includes('<dt>보류 문항</dt><dd>미기록</dd>'));
  assert(html.includes('직접검토')&&html.includes('중앙검토'));
});
test('first-worker records appear in both early-stage details and independently filtered worker detail',()=>{
  const b=withFirst();
  for(const s of ['C1','C2']){
    const html=draw(b,'s='+s);
    assert(html.includes('첫 작업자 인수·제작 기록'));
    assert(html.includes('C2 착수')&&html.includes('인수·착수 기록'));
  }
  assert(!draw(b,'s=C3').includes('첫 작업자 인수·제작 기록'));
  const worker=draw(b,'w='+encodeURIComponent('승열GPT'));
  assert(worker.includes('명시 인수'));
  assert(!worker.includes('명시 착수'));
  assert(!worker.includes('중앙검토'));
});
test('first-worker overview shows six newest records and full history retains all records',()=>{
  const b=withFirst(), table=b.표.at(-1);
  table.줄=Array.from({length:8},(_,i)=>[new Date(Date.parse(at)+i*1000).toISOString(),'승열GPT','경과기록 '+i,null,null,'미기록','고정 근거']);
  for(const compact of [false,true]){
    const html=draw(b,'',compact);
    const recent=html.match(/<h2>최근 인수·제작<\/h2>(.*?)<section class="fx-recent">/s)[1];
    assert.equal((recent.match(/<li>/g)||[]).length,6);
    assert(recent.indexOf('경과기록 7')<recent.indexOf('경과기록 6'));
    assert(!recent.includes('경과기록 0')&&!recent.includes('경과기록 1'));
  }
  const all=draw(b,'view=hour');
  assert(all.includes('경과기록 0')&&all.includes('경과기록 7'));
});
test('new table absent preserves existing overview, and first-worker values are escaped',()=>{
  assert(!draw().includes('최근 인수·제작'));
  assert(!draw().includes('인수·제작 기록 연결'));
  const b=withFirst();b.표.at(-1).줄[0][2]='<img src=x>';
  const html=draw(b);
  assert(!html.includes('<img'));
  assert(html.includes('&lt;img'));
});
