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
