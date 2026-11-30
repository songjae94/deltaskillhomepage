/* 본부 쪽(읽기만) · 이 파일에는 자료 · 사람 이름 · 통로 번호가 없다.
   자료는 서버 함수가 등급을 확인한 뒤 준 것만 그린다(글은 모두 글로만). 이 PC 에서 열 때는 data.js 의 값을 쓴다. */
(() => {
'use strict';
const FN = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? '/functions/v1/' : 'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/';
const main = document.getElementById('main'), sync = document.getElementById('sync');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => Number(n).toLocaleString('ko-KR');
const H = 3600e3, DAY = 24 * H;
const OPEN = Date.parse('2026-12-28T00:00:00+09:00');
const badge = (t, c) => '<span class="b ' + c + '">' + esc(t) + '</span>';
const KST = t => { const d = new Date(Date.parse(t) + 9 * H); return isNaN(d) ? '' : (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const now = () => Date.now();
const today = () => Math.floor((now() + 9 * H) / DAY);
// 기한 MM-DD → 날 번호(1~6월은 이듬해). 해가 자료에 없어 오픈 앞뒤 반 년만 다룬다.
const dayNo = v => { const m = /^(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return null; return Math.floor(Date.UTC(+m[1] < 7 ? 2027 : 2026, +m[1] - 1, +m[2]) / DAY); };
function due(v) {
  const d = dayNo(v); if (d === null) return {n: 1e9, html: '<span class="mut">날 없음</span>', cls: ''};
  const g = d - today();
  if (g < 0) return {n: d, late: true, html: esc(v) + ' ' + badge(-g + '일 지남', 'stop'), cls: 'hot'};
  if (g === 0) return {n: d, html: esc(v) + ' ' + badge('오늘', 'late'), cls: 'warm'};
  if (g <= 2) return {n: d, html: esc(v) + ' ' + badge(g + '일 뒤', 'late'), cls: 'warm'};
  return {n: d, html: esc(v), cls: ''};
}
function ago(t) {
  const x = Date.parse(t); if (isNaN(x)) return '<span class="mut">미확인</span>';
  const h = (now() - x) / H; return esc(KST(t)) + ' <span class="mut">' + (h < 1 ? Math.max(0, Math.round(h * 60)) + '분 전' : h < 48 ? Math.round(h) + '시간 전' : Math.round(h / 24) + '일 전') + '</span>';
}
// 묵음은 「안 적은 것」이지 「선 것」이 아니다 — 멈춤이라 쓰지 않는다.
function workerState(w) {
  const base = Date.parse(w['기준시각']), last = Date.parse(w['마지막산출']), lim = Number(w['멈춤잣대시간']) || 12;
  if (isNaN(base) || !w['상태']) return ['미확인', 'unk', 5];
  if (now() - base > DAY) return ['묵음(모름)', 'unk', 4];
  if (w['상태'] === '멈춤') return ['멈춤', 'stop', 0];
  if (w['상태'] === '돎') return isNaN(last) ? ['돎 · 산출 때 미확인', 'run', 6] : now() - last > lim * H ? ['멈춤 의심', 'stop', 1] : ['돎', 'run', 7];
  if (w['상태'] === '대기') return now() - base > 4 * H ? ['일감 없음', 'late', 2] : ['대기', 'late', 3];
  return ['미확인', 'unk', 5];
}
const TASK = {'막힘': 'stop', '늦음': 'stop', '진행': 'run', '운영': 'run', '끝': 'done', '준비': '', '멈춤': 'unk', '미정': 'unk'};
// ---- 통계 — 발행기가 지은 값을 고치지 않고 보여 준다(빈칸 = 미확인 · 어림 칸 = 흐리게 · 합 안 맞음 = 그대로).
const UNK = '<span class="mut">미확인</span>';
const isNum = v => /^-?\d+(\.\d+)?$/.test(v || '');
const numT = v => isNum(v) ? num(v) : esc(v);
const mins = v => !isNum(v) ? esc(v) : +v >= 1440 ? (v / 1440).toFixed(1) + '일' : +v >= 60 ? Math.floor(v / 60) + '시간 ' + Math.round(v % 60) + '분' : num(v) + '분';
const estOf = (r, k) => { const L = (r['어림칸'] || '').split(/[·,;|/\s]+/); return L.includes(k) || L.includes('예') || L.includes('모두'); };
const cell = (r, k, f, cls) => '<td class="d' + (cls ? ' ' + cls : '') + '">' + val(r, k, f) + '</td>';
function val(r, k, f) { const v = r[k] || ''; return v === '' ? UNK : estOf(r, k) ? '<span class="est" title="어림">' + (f || numT)(v) + ' <i>어림</i></span>' : (f || numT)(v); }
const offSum = r => { const v = r['합안맞음'] || ''; return !v || ['아니오', '맞음', '0', '없음'].includes(v) ? '' : badge('합 안 맞음', 'stop') + (v === '예' ? '' : '<br><span class="why">' + esc(v) + '</span>'); };
const made = t => !t ? UNK : ago(t) + (now() - Date.parse(t) > H ? ' ' + badge('묵음', 'unk') : '');
const ISO = n => new Date(n * DAY).toISOString().slice(0, 10);
const FIVE = ['대조 통과', '눈검 통과', '등재', '연결', '멈춘 작업자'];
const ORDER = ['제작', '가림', '문제지면', '대조', '보호답', '해설지면', '눈검', '수정', '등재 접수', '등재접수', '등재', '연결'];
const rank = v => { const i = ORDER.findIndex(k => String(v || '').startsWith(k)); return i < 0 ? 99 : i; };
function statDays(S) { return [...new Set(['단계', '작업자', '하루'].flatMap(k => (S[k] || []).map(r => r['날짜'])).concat(ISO(today())))].sort().reverse(); }
function statDraw(S, day, live) {
  const on = k => (S[k] || []).filter(r => r['날짜'] === day), isToday = day === ISO(today()), label = isToday ? '오늘' : day.slice(5);
  const chk = S['합검사'] || {}, rowOk = '<span class="mut">' + (chk['결과'] === '맞음' ? '맞음' : chk['결과'] === '안 맞음' ? '아래 글 참고' : '검사 안 함') + '</span>';
  const capAll = isNum(String(S['문턱'] ?? '')) ? +S['문턱'] : 0;
  const five = FIVE.map(k => {
    const r = on('하루').find(x => x['항목'] === k) || {}, unit = r['단위'] || (k === FIVE[4] ? '명' : '문항');
    let v = r['값'] ? (estOf(r, '값') ? '<span class="est">' + numT(r['값']) + '</span>' : numT(r['값'])) + '<small> ' + esc(unit) + (estOf(r, '값') ? ' 어림' : '') + '</small>' : UNK, sub;
    if (k === FIVE[4]) {
      if (isToday && live && live.n) { v = num(live.stop) + '<small> 명</small>'; sub = '작업자 ' + live.n + '명 가운데 · 대기 · 일감 없음 ' + live.idle + ' · 모름 ' + live.unk; }
      else sub = r['값'] ? '그날 발행기 표가 본 작업자 가운데' : '그날 값이 남아 있지 않음';
    } else {
      const cap = isNum(r['문턱']) && +r['문턱'] > 0 ? +r['문턱'] : capAll, same = unit === '문항';
      sub = '누적 ' + val(r, '누적') + (r['누적'] && !same ? ' ' + esc(unit) : '') + (cap ? (same ? ' / 문턱 ' + num(cap) : ' · 문턱 ' + num(cap) + ' 문항(문항 수 미확인)') : '') +
        (cap ? '<span class="meter"><i class="' + (estOf(r, '누적') ? 'est' : '') + '" style="width:' + (same && isNum(r['누적']) ? Math.min(100, 100 * r['누적'] / cap).toFixed(1) : 0) + '%"></i></span>' : '');
    }
    return '<div class="card"><p class="k">' + esc(k) + ' <span class="mut">' + esc(label) + '</span></p><p class="big">' + v + '</p><p class="t">' + sub + '</p>' + offSum(r) + '</div>';
  }).join('');
  const none = '<p class="note">' + esc(label) + ' 값이 없음(미확인)</p>';
  const A = on('단계').sort((x, y) => rank(x['단계']) - rank(y['단계'])), B = on('작업자').sort((x, y) => rank(x['단계']) - rank(y['단계']) || String(x['작업자']).localeCompare(String(y['작업자'])));
  const stopped = r => /^멈춤/.test(r['지금'] || '');
  document.getElementById('st-five').innerHTML = five;
  document.getElementById('st-a').innerHTML = '<h2>단계별 통계 <small>' + esc(label) + '</small></h2>' + (A.length ? '<div class="scroll"><table><thead><tr><th>단계</th><th class="r">앞쌓임</th><th class="r">들어옴</th><th class="r">끝남</th><th class="r">쌓임</th><th class="r">걸린 시간(가운데)</th><th class="r">보류</th><th class="r">보완</th><th>합</th><th>지은 때</th></tr></thead><tbody>' +
    A.map(r => '<tr class="' + (offSum(r) ? 'hot' : '') + '"><td class="d"><b>' + esc(r['단계']) + '</b>' + (r['단위'] ? ' <span class="mut">' + esc(r['단위']) + '</span>' : '') + '</td>' + ['앞쌓임', '들어옴', '끝남', '쌓임'].map(k => cell(r, k, null, 'r')).join('') + cell(r, '걸린가운데분', mins, 'r') + cell(r, '보류', null, 'r') + cell(r, '보완', null, 'r') + '<td>' + (offSum(r) || rowOk) + '</td><td class="d">' + made(r['지은때']) + '</td></tr>').join('') + '</tbody></table></div>' : none);
  document.getElementById('st-b').innerHTML = '<h2>작업자별 통계 <small>' + esc(label) + '</small></h2>' + (B.length ? '<div class="scroll"><table><thead><tr><th>작업자</th><th>지금 상태</th><th class="r">끝낸 묶음</th><th class="r">끝낸 문항</th><th class="r">수율</th><th class="r">묶음당 시간</th><th class="r">끝 → 다음 인수</th><th class="r">가장 긴 멈춤</th><th>합</th><th>지은 때</th></tr></thead><tbody>' +
    B.map(r => '<tr class="' + (stopped(r) || offSum(r) ? 'hot' : '') + '"><td class="d"><b>' + esc(r['작업자']) + '</b>' + (r['단계'] ? '<br><span class="mut">' + esc(r['단계']) + '</span>' : '') + '</td><td>' + (r['지금'] ? badge(r['지금'], stopped(r) ? 'stop' : /^(작업|돎)/.test(r['지금']) ? 'run' : 'late') : isToday ? UNK : '<span class="mut">지난 날</span>') + '</td>' + cell(r, '끝낸묶음', null, 'r') + cell(r, '끝낸문항', null, 'r') + cell(r, '수율', null, 'r') + cell(r, '묶음당분', mins, 'r') + cell(r, '다음인수틈분', mins, 'r') + cell(r, '긴멈춤분', mins, 'r') + '<td>' + (offSum(r) || rowOk) + '</td><td class="d">' + made(r['지은때']) + '</td></tr>').join('') + '</tbody></table></div>' : none);
}
function statMount(S, live) {
  const days = statDays(S), sel = document.getElementById('st-day'), last = days.find(d => ['단계', '작업자'].some(k => (S[k] || []).some(r => r['날짜'] === d)));
  const chk = S['합검사'] || {}, res = chk['결과'];
  sel.innerHTML = days.map(d => '<option value="' + esc(d) + '">' + esc(d.slice(5)) + (d === ISO(today()) ? ' 오늘' : '') + '</option>').join('');
  sel.value = days[0]; sel.onchange = () => statDraw(S, sel.value, live);
  document.getElementById('st-made').innerHTML = '지은 때 ' + made(S['지은때']) + (last && last !== days[0] ? ' · 맨 끝 값 ' + esc(last.slice(5)) : '') +
    ' · ' + badge(res === '맞음' ? '합 맞음' : res === '안 맞음' ? '합 안 맞음' : '합 검사 안 함', res === '맞음' ? 'done' : res === '안 맞음' ? 'stop' : 'unk') + ' <span class="' + (res === '안 맞음' ? 'why' : 'mut') + '">' + esc(chk['글'] || '') + '</span>' +
    (S['주'] ? '<br>' + esc(S['주']) : '') + '<br>흐린 수 = 어림 · 「미확인」 = 발행기 표에 아직 없는 값(0 이 아님)';
  statDraw(S, days[0], live);
}
function draw(rows, hq, at) {
  const card = {}; for (const c of hq['진척'] || []) { const p = card[c.id]; card[c.id] = {...c, '끝꼴': c['끝꼴'] || p?.['끝꼴'] || ''}; }
  const open = rows.filter(r => r['상태'] !== '끝');
  const me = open.filter(r => r['임자'] === '형').map(r => ({r, d: due(r['기한'])})).sort((a, b) => a.d.n - b.d.n);
  const dated = me.filter(x => x.d.n < 1e9), undated = me.filter(x => x.d.n >= 1e9);
  const stateOf = r => card[r.id]?.['멈춤'] === '예' ? '막힘' : due(r['기한']).late ? '늦음' : r['상태'];
  const others = open.filter(r => r['임자'] !== '형');
  const stuck = others.filter(r => stateOf(r) === '막힘'), late = others.filter(r => stateOf(r) === '늦음');
  const W = (hq['작업자'] || []).map(w => ({w, s: workerState(w)})).sort((a, b) => a.s[2] - b.s[2]);
  const cnt = k => W.filter(x => k.includes(x.s[0])).length;
  const prog = id => {
    const c = card[id]; if (!c || c['한수'] === '') return c && c['전체수'] !== '' ? '<span class="mut">미확인</span> / ' + num(c['전체수']) + ' ' + esc(c['단위']) : '<span class="mut">미확인</span>';
    const est = c['어림'] === '예', all = c['전체수'] !== '';
    return '<b>' + num(c['한수']) + '</b>' + (all ? ' / ' + (est ? '약 ' : '') + num(c['전체수']) : '') + ' ' + esc(c['단위']) + (est ? ' <span class="mut">어림</span>' : '') +
      (all && +c['전체수'] ? '<span class="meter"><i class="' + (est ? 'est' : '') + '" style="width:' + Math.min(100, 100 * c['한수'] / c['전체수']).toFixed(1) + '%"></i></span>' : '');
  };
  const meRow = x => '<tr class="' + x.d.cls + '"><td class="d">' + x.d.html + '</td><td><b>' + esc(x.r['할일']) + '</b></td><td>' + esc(x.r['다음걸음']) + '</td><td class="src">' + esc(x.r.id) + '<br>' + esc(x.r['근거']) + '</td></tr>';
  const meTable = L => '<div class="scroll"><table><thead><tr><th>날</th><th>할 일</th><th>다음</th><th>근거</th></tr></thead><tbody>' + L.map(meRow).join('') + '</tbody></table></div>';
  const days = (hq['날짜줄'] || []).map(d => {
    const a = dayNo(d['부터']), b = dayNo(d['까지']), t = today(), on = a <= t && t <= b, past = b < t;
    return '<tr class="' + (on ? 'warm' : '') + '"><td class="d">' + esc(d['부터'] === d['까지'] ? d['부터'] : d['부터'] + '~' + d['까지']) + ' ' + (on ? badge('지금', 'late') : past ? badge('지난 날', 'unk') : '') + '</td><td>' + esc(d['닿아야 하는 것']) + '</td><td class="mut d">' + esc(d['갈래']) + '</td></tr>';
  }).join('');
  const evs = [...(hq['오늘'] || [])].sort((a, b) => String(b['시각']).localeCompare(String(a['시각'])));
  const owners = [...new Set(others.filter(r => card[r.id] || r['기한']).map(r => r['임자']))];
  const ownBox = o => {
    const L = others.filter(r => r['임자'] === o && (card[r.id] || r['기한'])).map(r => ({r, s: stateOf(r), d: due(r['기한'])}))
      .sort((a, b) => (a.s === '막힘' ? 0 : a.s === '늦음' ? 1 : 2) - (b.s === '막힘' ? 0 : b.s === '늦음' ? 1 : 2) || a.d.n - b.d.n);
    const bad = L.filter(x => x.s === '막힘' || x.s === '늦음').length;
    return '<details><summary><b>' + esc(o) + '</b> ' + L.length + '줄' + (bad ? ' · 막힘 · 늦음 ' + bad : '') + '</summary><div class="scroll"><table><thead><tr><th>상태</th><th>날</th><th>할 일</th><th>얼마나</th><th>지금 · 걸림</th><th>근거</th></tr></thead><tbody>' +
      L.map(x => { const c = card[x.r.id]; return '<tr class="' + (x.s === '막힘' || x.s === '늦음' ? 'hot' : x.d.cls) + '"><td>' + badge(x.s, TASK[x.s] ?? 'unk') + '</td><td class="d">' + x.d.html + '</td><td>' + esc(x.r['할일']) + '<br><span class="mut">다음 ' + esc(x.r['다음걸음']) + '</span></td><td>' + prog(x.r.id) + '</td><td>' + esc(c?.['지금'] || '') + (c?.['걸림'] ? '<br><span class="why">' + esc(c['걸림']) + '</span>' + (c['누구손'] ? ' <span class="mut">(' + esc(c['누구손']) + ')</span>' : '') : '') + '</td><td class="src">' + esc(x.r.id) + '<br>' + esc(c?.['근거'] || x.r['근거']) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  };
  const stale = now() - Date.parse(hq['기준시각']) > 12 * H;
  const dLeft = Math.floor((OPEN + 9 * H) / DAY) - today();
  sync.textContent = '자료 ' + KST(hq['기준시각']) + (at ? ' · 올림 ' + KST(at) : ' · 이 PC 판') + (stale ? ' · 묵음(12시간 넘음)' : '');
  const S = hq['통계'], live = {n: W.length, stop: cnt(['멈춤', '멈춤 의심']), idle: cnt(['대기', '일감 없음']), unk: cnt(['미확인', '묵음(모름)'])};
  const sm = t => ' <small>' + t + '</small>';
  main.innerHTML = '<div><h1>본부</h1><p class="note">읽기만 · 값이 없으면 「미확인」 · 유료 정식 오픈 12-28 까지 <b>' + num(Math.max(0, dLeft)) + '일</b> · 총괄 ' + num(rows.length) + '줄</p></div>' +
    '<section class="card" id="me"><h2>형이 확인 · 지시할 것' + sm(num(me.length) + '줄 · 기한 지남 ' + dated.filter(x => x.d.late).length + ' · 이틀 안 ' + dated.filter(x => !x.d.late && x.d.n - today() <= 2).length) + '</h2>' +
      (dated.length ? meTable(dated) : '<p class="note">날이 적힌 줄 없음</p>') + (undated.length ? '<details><summary>날이 없는 것 ' + undated.length + '줄</summary>' + meTable(undated) + '</details>' : '') + '</section>' +
    '<section class="stat" id="stat"><div class="st-head"><h2>하루 수 다섯</h2>' + (S ? '<label>날짜 <select id="st-day"></select></label><p class="note" id="st-made"></p></div><div class="top" id="st-five"></div>' : '<p class="note">통계 자료가 아직 올라오지 않음(미확인)</p></div>') + '</section>' +
    '<section class="card" id="goals">' + goalHtml(hq['목표']) + '</section>' +
    '<section class="card" id="workers"><h2>작업자별 지금 상태' + sm('돎 ' + cnt(['돎', '돎 · 산출 때 미확인']) + ' · 대기 ' + live.idle + ' · 멈춤 ' + live.stop + ' · 모름 ' + live.unk) + '</h2>' + (W.length ? '<p class="note">' + esc(hq['작업자주'] || '') + '</p><div class="scroll"><table><thead><tr><th>작업자</th><th>상태</th><th>지금 묶음</th><th>마지막 산출</th><th>막힘</th><th>임자</th><th>다음</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
      W.map(({w, s}) => '<tr class="' + (s[1] === 'stop' ? 'hot' : '') + '"><td><b>' + esc(w['작업자']) + '</b><br><span class="mut">' + esc(w['줄기']) + '</span></td><td>' + badge(s[0], s[1]) + '</td><td>' + (esc(w['지금묶음']) || '<span class="mut">미확인</span>') + '</td><td class="d">' + ago(w['마지막산출']) + '</td><td class="why">' + esc(w['막힘']) + '</td><td class="d">' + esc(w['임자']) + '</td><td>' + esc(w['다음']) + '</td><td class="src">' + esc(w['산출근거']) + '<br>' + esc(w['적은이']) + ' ' + esc(KST(w['기준시각'])) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="note">자료 없음</p>') + '</section>' +
    (S ? '<section class="card" id="st-a"></section><section class="card" id="st-b"></section>' : '') +
    '<section class="two"><div class="card"><h2>12-28 까지 날짜 줄</h2><div class="scroll"><table><tbody>' + days + '</tbody></table></div></div>' +
    '<div class="card"><h2>오늘 일어난 일</h2><div class="scroll"><table><tbody>' + evs.map(e => '<tr><td class="d">' + esc(KST(e['시각'])) + '</td><td class="d"><b>' + esc(e['누가']) + '</b></td><td>' + esc(e['무엇']) + '</td><td class="src">' + esc(e['근거']) + '</td></tr>').join('') + '</tbody></table></div></div></section>' +
    '<section class="card"><h2>임자별 할 일과 진척' + sm('막힘 ' + stuck.length + ' · 늦음 ' + late.length) + '</h2>' + owners.map(ownBox).join('') + '</section>';
  if (S) statMount(S, live);
}
// 목표와 달성 — 모으개가 센 값을 그대로 보인다(「안 잼」은 숫자 대신 그 글자 · 0 으로 그리지 않음 · 목표 없는 흐름 줄은 달성율 「—」).
function goalHtml(G) {
  const head = '<h2>목표와 달성(누계 · 오늘 · 달성율)</h2>', dash = '<span class="mut">—</span>';
  if (!Array.isArray(G) || !G.length) return head + '<p class="note">목표 자료가 아직 올라오지 않음</p>';
  const val = (g, k) => g[k] === '' || g[k] === undefined ? dash : isNum(g[k]) ? num(g[k]) : esc(g[k]);
  const rows = G.map(g => {
    const unit = esc(g['단위']), skip = g['어림'] === '안 잼' || g['누계'] === '안 잼', hand = g['어림'] === '손', has = isNum(g['목표수']) && +g['목표수'] > 0;
    const cum = skip ? '<span class="mut">안 잼</span>' : hand ? '<span class="est">' + num(g['누계']) + ' <i>손</i></span>' : val(g, '누계');
    const pct = !has ? dash : skip ? '<span class="mut">안 잼</span>' : '<span class="meter"><i style="width:' + Math.min(100, Math.max(0, +g['달성율'] || 0)) + '%"></i></span>' + esc(g['달성율']) + '%';
    const dn = dayNo(g['기한']), left = dn === null ? null : dn - today();
    return '<tr class="' + (skip && has ? 'warm' : left !== null && left < 0 && has && +g['달성율'] < 100 ? 'hot' : '') + '"><td class="d">' + esc(g['줄기']) + '</td><td>' + esc(g['이름']) + '<br><span class="src">' + esc(g['목표id']) + '</span></td>' +
      '<td class="d r">' + (has ? num(g['목표수']) + '<small> ' + unit + '</small>' : dash) + '</td><td class="d r">' + cum + '</td><td class="d r">' + val(g, '오늘') + '</td><td class="d r">' + val(g, '쌓임') + '</td>' +
      '<td class="d">' + pct + '</td><td class="d">' + (g['기한'] ? due(g['기한']).html : dash) + '</td><td class="d r">' + (left === null ? dash : left < 0 ? '지남' : num(left) + '일') + '</td>' +
      '<td class="d r">' + (g['필요하루'] === '' ? dash : num(g['필요하루']) + '<small> ' + unit + '</small>') + '</td><td class="d">' + (g['기준시각'] ? esc(KST(g['기준시각'])) : dash) + '</td></tr>';
  }).join('');
  return head + '<div class="scroll"><table><thead><tr><th>줄기</th><th>이름</th><th class="r">목표</th><th class="r">누계</th><th class="r">오늘</th><th class="r">쌓임</th><th>달성율</th><th>기한</th><th class="r">남은 날</th><th class="r">하루 필요</th><th>기준 때</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
    '<p class="note">누계 = 발행기 통계나 작업 장부에서 센 값 · 「손」 = 본부가 손으로 적은 값 · 「안 잼」 = 아직 셀 곳이 없음 · 하루 필요 = 남은 수 ÷ 남은 날(올림)</p>';
}
const say = (t, bad) => { main.innerHTML = '<p class="note' + (bad ? ' bad' : '') + '">' + t + '</p>'; };
async function call(action, token) {
  const r = await fetch(FN + 'work-board', {method: 'POST', credentials: 'omit', cache: 'no-store', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + token}, body: JSON.stringify({action})});
  if (!r.ok) throw Object.assign(Error('http'), {status: r.status});
  return r.json();
}
async function start() {
  if (window.HQ_DATA) return draw(window.HQ_DATA.rows, window.HQ_DATA.hq, null);
  let token = ''; try { token = (window.DSAuth ? window.DSAuth.get() : localStorage.getItem('ds_tk')) || ''; } catch {}
  if (!token) return say('<a href="/auth/?next=' + encodeURIComponent(location.pathname) + '">홈페이지 회원으로 로그인</a>');
  try {
    const me = await call('me', token);
    if (!(me.level >= 3)) return say('이 쪽을 볼 등급이 아닙니다', true);
    const c = (await call('company', token)).company;
    if (!c?.body?.['본부쪽']) return say('본부 쪽 자료가 아직 올라오지 않았습니다(총괄만 올라온 판일 수 있음)', true);
    draw(c.body.rows, c.body['본부쪽'], c.at);
  } catch (e) {
    say(e.status === 401 ? '<a href="/auth/?next=' + encodeURIComponent(location.pathname) + '">다시 로그인</a>' : e.status === 403 ? '이 쪽을 볼 등급이 아닙니다' : e.status === 429 ? '잠시 막혔습니다 · 15분 뒤 다시' : '지금 읽을 수 없습니다 · 잠시 뒤 다시', e.status !== 401);
  }
}
start();
})();
