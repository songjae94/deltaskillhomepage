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
const ORDER = ['제작', '수거', '가림', '둘째눈', '문제지면', '눈검', '대조', '보호답', '정식C3', 'C3', '정식C4', 'C4', '해설지면', '수정', '등재 접수', '등재접수', '등재', '연결', '샘플눈판정'];
const rank = v => { const i = ORDER.findIndex(k => String(v || '').startsWith(k)); return i < 0 ? 99 : i; };
function statDays(S) { return [...new Set(['단계', '작업자', '하루'].flatMap(k => (S[k] || []).map(r => r['날짜'])).concat(ISO(today())))].sort().reverse(); }
// 1202 하루통계 — 하루 다섯 밖의 하루 항목(대기 물량 · 단계별 쌓임)을 단계별 통계 위 표 하나로
const waitTbl = (L, label) => { const X = L.filter(r => !FIVE.includes(r['항목'])); return X.length ? '<h2>대기 물량 <small>' + esc(label) + '</small></h2><div class="scroll"><table><thead><tr><th>항목</th><th class="r">값</th><th>단위</th><th class="r">전체</th><th>잰 때</th></tr></thead><tbody>' +
  X.map(r => '<tr><td class="d"><b>' + esc(r['항목']) + '</b></td>' + cell(r, '값', null, 'r') + '<td class="d">' + esc(r['단위'] || '') + '</td>' + (r['누적'] ? cell(r, '누적', null, 'r') : '<td class="d r"></td>') + '<td class="d">' + made(r['지은때']) + '</td></tr>').join('') +
  '</tbody></table></div><p class="note">남은 지을 수 = 끝 아닌 폴더의 지을 수 합 · 전체 = 대기줄 모든 폴더 · C4 배정 남음 = 통로 배정 글 수 − 그 뒤 반환 글(흐린 수 = 어림)</p>' : ''; };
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
  document.getElementById('st-a').innerHTML = waitTbl(on('하루'), label) + '<h2>단계별 통계 <small>' + esc(label) + '</small></h2>' + (A.length ? '<div class="scroll"><table><thead><tr><th>단계</th><th class="r">앞쌓임</th><th class="r">들어옴</th><th class="r">끝남</th><th class="r">쌓임</th><th class="r">걸린 시간(가운데)</th><th class="r">보류</th><th class="r">보완</th><th>합</th><th>지은 때</th></tr></thead><tbody>' +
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
// ---- 12-01 덧: 작업자 계획 · 점검 기록 · 과목 생산 계획(payload 의 새 칸 「계획」 「점검」 「생산」) · 쪽은 주소 뒤 # 로 가름.
const SUBJ = ['대수', '공통수학1', '미적분Ⅱ', '확률과 통계'], KIND = ['기초', '유형', '내신기출', '모의고사', '모의4점'];
const PST = {'예정': '', '돎': 'run', '끝': 'done', '늦음': 'late', '멈춤': 'stop', '미확인': 'unk'};
const JST = {'맞음': 'done', '앞섬': 'run', '늦음': 'late', '멈춤': 'stop', '미확인': 'unk'};
const stB = s => badge(s || '미확인', PST[s || '미확인'] ?? 'unk');
const jB = s => badge(s || '미확인', JST[s || '미확인'] ?? 'unk');
const DASH = '<span class="mut">—</span>';
const href = (k, v) => '#' + k + (v === undefined ? '' : '=' + encodeURIComponent(v));
const lnk = (k, v, t) => '<a href="' + esc(href(k, v)) + '">' + esc(t === undefined ? v : t) + '</a>';
const arr = (hq, k) => Array.isArray(hq[k]) ? hq[k] : [];
const EMPTY = hq => '<p class="note">아직 적은 줄이 없습니다' + (hq && ['계획', '점검', '생산', '공정', '마무리'].some(k => !Array.isArray(hq[k])) ? ' (이 판 자료에는 이 칸이 아직 없음)' : '') + '</p>';
const safeDec = s => { try { return decodeURIComponent(s); } catch { return s; } };
const span = p => { const a = dayNo(p['부터']), b = dayNo(p['까지']), t = today(); return a === null || b === null ? 'unk' : b < t ? 'past' : a > t ? 'next' : 'now'; };
const pDate = p => esc(p['부터'] === p['까지'] ? p['부터'] : p['부터'] + '~' + p['까지']);
const byDay = (a, b) => (dayNo(a['부터']) ?? 1e9) - (dayNo(b['부터']) ?? 1e9) || String(a['작업자']).localeCompare(String(b['작업자']));
const logKey = l => (/^\d{2}-\d{2}$/.test(l['날짜']) ? '2026-' + l['날짜'] : l['날짜']) + ' ' + (l['시각'] || '00:00');
const logDate = l => /^\d{2}-\d{2}$/.test(l['날짜']) ? '2026-' + l['날짜'] : l['날짜'];
const byNew = (a, b) => logKey(b).localeCompare(logKey(a));
function mk(rows, hq) {
  const card = {}; for (const c of hq['진척'] || []) { const p = card[c.id]; card[c.id] = {...c, '끝꼴': c['끝꼴'] || p?.['끝꼴'] || ''}; }
  const stateOf = r => card[r.id]?.['멈춤'] === '예' ? '막힘' : due(r['기한']).late ? '늦음' : r['상태'];
  const prog = id => {
    const c = card[id]; if (!c || c['한수'] === '') return c && c['전체수'] !== '' ? '<span class="mut">미확인</span> / ' + num(c['전체수']) + ' ' + esc(c['단위']) : '<span class="mut">미확인</span>';
    const est = c['어림'] === '예', all = c['전체수'] !== '';
    return '<b>' + num(c['한수']) + '</b>' + (all ? ' / ' + (est ? '약 ' : '') + num(c['전체수']) : '') + ' ' + esc(c['단위']) + (est ? ' <span class="mut">어림</span>' : '') +
      (all && +c['전체수'] ? '<span class="meter"><i class="' + (est ? 'est' : '') + '" style="width:' + Math.min(100, 100 * c['한수'] / c['전체수']).toFixed(1) + '%"></i></span>' : '');
  };
  return {card, stateOf, prog};
}
// 실제수 대 계획수 — 실제수가 비면 「미확인」(0 이 아님)
function actHtml(p) {
  const a = p['실제수'], n = p['계획수'];
  return (a === '' ? UNK : '<b>' + numT(a) + '</b>') + ' / ' + (n === '' ? UNK : numT(n)) + (p['단위'] ? ' <small class="mut">' + esc(p['단위']) + '</small>' : '') +
    (isNum(a) && isNum(n) && +n > 0 ? '<span class="meter"><i style="width:' + Math.min(100, 100 * a / n).toFixed(1) + '%"></i></span>' : '');
}
function planTable(L, who) {
  if (!L.length) return '<p class="note">이 칸에 걸린 줄이 없습니다</p>';
  return '<div class="scroll"><table><thead><tr>' + (who ? '<th>작업자</th>' : '') + '<th>날</th><th>과목 · 갈래</th><th>무엇</th><th class="r">실제 / 계획</th><th>상태</th><th>막힘 · 다음</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
    L.map(p => { const sp = span(p), bad = ['늦음', '멈춤'].includes(p['상태']);
      return '<tr class="' + (bad ? 'hot' : sp === 'now' ? 'warm' : '') + '">' + (who ? '<td class="d"><b>' + lnk('w', p['작업자']) + '</b></td>' : '') +
        '<td class="d">' + pDate(p) + ' ' + (sp === 'now' ? badge('지금', 'late') : sp === 'past' ? badge('지난 날', 'unk') : '') + '</td>' +
        '<td class="d">' + (p['과목'] ? esc(p['과목']) : DASH) + ' · ' + (p['갈래'] ? esc(p['갈래']) : DASH) + '</td><td>' + (esc(p['무엇']) || UNK) + '</td><td class="d r">' + actHtml(p) + '</td><td>' + stB(p['상태']) + '</td>' +
        '<td>' + (p['막힘'] ? '<span class="why">' + esc(p['막힘']) + '</span>' : '') + (p['다음'] ? (p['막힘'] ? '<br>' : '') + '<span class="mut">다음 ' + esc(p['다음']) + '</span>' : '') + (p['막힘'] || p['다음'] ? '' : DASH) + '</td>' +
        '<td class="src">' + (esc(p['실제근거']) || '실제 근거 미확인') + '<br>' + (p['기준시각'] ? esc(KST(p['기준시각'])) : '적은 때 미확인') + '</td></tr>'; }).join('') + '</tbody></table></div>';
}
function logTable(L, who) {
  if (!L.length) return '<p class="note">아직 적은 줄이 없습니다</p>';
  return '<div class="scroll"><table><thead><tr><th>시각</th>' + (who ? '<th>작업자</th>' : '') + '<th>본 것</th><th>계획</th><th>실제</th><th>판정</th><th>조치</th><th>점검자</th><th>근거</th></tr></thead><tbody>' +
    L.map(l => '<tr class="' + (['늦음', '멈춤'].includes(l['판정']) ? 'hot' : '') + '"><td class="d">' + (esc(l['시각']) || UNK) + (who ? '' : ' <span class="mut">' + esc(logDate(l).slice(5)) + '</span>') + '</td>' + (who ? '<td class="d"><b>' + lnk('w', l['작업자']) + '</b></td>' : '') +
      '<td>' + (esc(l['본것']) || UNK) + '</td><td>' + (esc(l['계획']) || UNK) + '</td><td>' + (esc(l['실제']) || UNK) + '</td><td>' + jB(l['판정']) + '</td><td>' + (esc(l['조치']) || DASH) + '</td><td class="d">' + (esc(l['점검자']) || UNK) + '</td><td class="src">' + (esc(l['근거']) || '근거 미확인') + '</td></tr>').join('') + '</tbody></table></div>';
}
// 첫 쪽 맨 위 — 12월 3주 완성판 격자(과목 넷 × 갈래 다섯)
function gridHtml(hq) {
  const P = arr(hq, '생산');
  const cellOf = (s, g) => {
    const L = P.filter(r => r['과목'] === s && r['갈래'] === g), r = L[0];
    if (!r) return '<td class="gc"><a class="gcell g-unk" href="' + esc(href('s', s)) + '"><span class="mut">미확인</span></a></td>';
    const t = r['목표수'], n = r['지금수'], gap = r['모자람'] !== '' ? r['모자람'] : isNum(t) && isNum(n) ? String(Math.max(0, t - n)) : '';
    const odd = r['모자람'] !== '' && (!isNum(t) || +r['모자람'] !== Math.max(0, t - (isNum(n) ? n : 0)));
    const st = r['상태'] || '미확인', c = {'돎': 'run', '끝': 'done', '늦음': 'late', '멈춤': 'stop', '예정': 'plan'}[st] || 'unk';
    return '<td class="gc"><a class="gcell g-' + c + '" href="' + esc(href('s', s)) + '"><span class="gl">목표 <b>' + (t === '' ? '미확인' : numT(t)) + '</b></span><span class="gl">지금 <b>' + (n === '' ? '미확인' : numT(n)) + '</b></span><span class="gl">모자람 <b>' + (gap === '' ? '미확인' : numT(gap)) + '</b>' + (odd ? '<i class="odd">＊</i>' : '') + '</span>' +
      stB(st) + (L.length > 1 ? ' <span class="mut">외 ' + (L.length - 1) + '줄</span>' : '') + '</a></td>';
  };
  return '<h2>12월 3주 완성판 <small>과목 넷 × 갈래 다섯 · 칸을 누르면 그 과목 상세</small></h2>' + (P.length ? '' : EMPTY(hq)) +
    '<div class="scroll"><table class="grid"><thead><tr><th>과목</th>' + KIND.map(g => '<th>' + esc(g) + '</th>').join('') + '</tr></thead><tbody>' +
    SUBJ.map(s => '<tr><th class="d">' + lnk('s', s) + '</th>' + KIND.map(g => cellOf(s, g)).join('') + '</tr>').join('') + '</tbody></table></div><p class="note">＊ = 적힌 모자람이 「목표 − 지금」과 다르거나 목표가 빈 칸(본부가 적은 값 그대로 · 까닭은 과목 상세의 근거)</p>';
}
// 첫 쪽 — 작업자 오늘(작업자마다 한 줄)
function workerToday(hq) {
  const plans = arr(hq, '계획'), logs = arr(hq, '점검'), WS = {}; for (const w of hq['작업자'] || []) WS[w['작업자']] = w;
  const names = [...new Set([...Object.keys(WS), ...plans.map(p => p['작업자']), ...logs.map(l => l['작업자'])])];
  const rowsW = names.map(n => {
    const mine = plans.filter(p => p['작업자'] === n), tod = mine.filter(p => span(p) === 'now').sort(byDay), last = logs.filter(l => l['작업자'] === n).sort(byNew)[0], s = WS[n] ? workerState(WS[n]) : null;
    const sts = tod.map(p => p['상태'] || '미확인');
    const score = sts.some(x => ['늦음', '멈춤'].includes(x)) || (s && s[1] === 'stop') ? 0 : sts.includes('미확인') || (last && ['늦음', '멈춤'].includes(last['판정'])) ? 1 : !tod.length ? 2 : 3;
    return {n, tod, last, s, score};
  }).sort((a, b) => a.score - b.score || a.n.localeCompare(b.n));
  const todLines = x => x.tod.length ? x.tod.map(p => '<div class="pl">' + esc(p['무엇']) + ' · ' + actHtml(p).replace(/<span class="meter">.*?<\/span>/, '') + ' ' + stB(p['상태']) + (p['막힘'] ? ' <span class="why">' + esc(p['막힘']) + '</span>' : '') + '</div>').join('') : '<span class="mut">계획 없음</span>';
  const tbl = R => '<div class="scroll"><table><thead><tr><th>작업자</th><th>오늘 계획 · 실제</th><th>지금 상태</th><th>마지막 점검</th><th></th></tr></thead><tbody>' +
    R.map(x => '<tr class="' + (x.score === 0 ? 'hot' : '') + '"><td class="d"><b>' + esc(x.n) + '</b></td><td>' + todLines(x) + '</td><td>' + (x.s ? badge(x.s[0], x.s[1]) + (WS[x.n]['지금묶음'] ? '<br><span class="src">' + esc(WS[x.n]['지금묶음']) + '</span>' : '') : qOf(hq, x.n).length ? qBadges(qOf(hq, x.n)) : '<span class="mut">상태 줄 없음(미확인)</span>') + '</td><td class="d">' +
      (x.last ? jB(x.last['판정']) + ' <span class="mut">' + esc(logDate(x.last).slice(5)) + ' ' + esc(x.last['시각']) + '</span>' : '<span class="mut">점검 기록 없음</span>') + '</td><td class="d">' + lnk('w', x.n, '상세') + '</td></tr>').join('') + '</tbody></table></div>';
  const on = rowsW.filter(x => x.score !== 2), off = rowsW.filter(x => x.score === 2 || !x.tod.length && x.score === 1 && !(x.s && x.s[1] === 'stop')), offN = new Set(off.map(x => x.n));
  const main1 = on.filter(x => !offN.has(x.n));
  return rowsW.length ? (main1.length ? tbl(main1) : '') + (off.length ? '<details><summary>오늘 계획 없는 작업자 ' + off.length + '명(멈춤이 아닌 것)</summary>' + tbl(off) + '</details>' : '') : EMPTY(hq);
}
// 어제(11-30) 정한 쪽 열 — 진척 표의 페이지 코드
const PAGES = [['hq', '본부'], ['plan', '전략기획실'], ['prod', '변형문항 생산'], ['item', '문항 품질 · 수정'], ['teach', '강사용 교재 자동 생산'], ['book', '판매용 교재 제작'], ['site', '홈페이지 기술 구현'], ['judge', '눈판정'], ['care', '서비스 운영'], ['video', '영상 제작']];
const PNAME = Object.fromEntries(PAGES);
function topLine(hq) {
  const plans = arr(hq, '계획'), pa = plans.filter(p => span(p) !== 'next'), n = k => pa.filter(p => (p['상태'] || '미확인') === k).length;
  const names = new Set([...(hq['작업자'] || []).map(w => w['작업자']), ...plans.map(p => p['작업자'])]);
  const noPlan = [...names].filter(w => !plans.some(p => p['작업자'] === w && span(p) === 'now')).length;
  const pages = {}; for (const c of hq['진척'] || []) pages[c['페이지']] = (pages[c['페이지']] || 0) + 1;
  return '<p class="alert"><b>늦음 ' + n('늦음') + ' · 멈춤 ' + n('멈춤') + ' · 미확인 ' + n('미확인') + '</b> <span class="mut">(지난 날과 오늘 계획 ' + pa.length + '줄 가운데) · 오늘 계획 없는 작업자 ' + noPlan + '명 · </span>' + lnk('log', undefined, '점검 기록 전체') + '</p>' +
    (() => { const o = procOverview(hq); return '<p class="alert"><b>마무리 남은 ' + o.left + '줄 · 기한 지난 ' + o.over + ' · 자동 아닌 걸음 ' + o.notAuto + '</b> <span class="mut">· </span>' + lnk('f', undefined, '공정 쪽(타임테이블 · 마무리할 것)') + '</p>'; })() +
    (() => { const T = arr(hq, '참여').filter(r => r['날짜'] === ISO(today())), K = arr(hq, '한도'); return '<p class="alert"><b>오늘 일한 작업자 ' + new Set(T.map(r => r['작업자'])).size + '명 · 끝낸 묶음 ' + num(sumK(T, '끝낸묶음')) + '</b> <span class="mut">(걸음마다 셈 · 같은 묶음이 걸음마다 한 번씩) · </span>' + lnk('g', undefined, '작업 기록') + ' · ' + lnk('e', undefined, '참여 · 효율') + ' <span class="mut">· 한도 대책 이어받는 이 빔 ' + K.filter(r => !r['이어받는이']).length + ' / ' + K.length + ' · </span>' + lnk('d', undefined, '담당 · 한도') + '</p>'; })() +
    '<p class="pages">' + PAGES.map(x => '<a href="' + esc(href('p', x[0])) + '"><b>' + esc(x[1]) + '</b> <span class="mut">' + (pages[x[0]] ? pages[x[0]] + '줄' : '줄 없음') + '</span></a>').join('') + '</p>';
}
// 대기줄 — payload 칸 「대기줄」(폴더마다 한 줄 · 상태는 본부가 드라이브를 보고 적은 값)
const QST = {'대기': '', '잡음': 'run', '넘김': 'late', '끝': 'done', '미확인': 'unk'};
const qOf = (hq, n) => arr(hq, '대기줄').filter(q => q['대기줄'] === n);
const qCnt = (L, k) => L.filter(q => (q['상태'] || '미확인') === k).length;
const qBadges = L => Object.keys(QST).filter(k => k !== '미확인' || qCnt(L, k)).map(k => badge(k + ' ' + qCnt(L, k), qCnt(L, k) ? QST[k] || 'plan' : 'unk')).join(' ');
function qSum(L) {
  const u = (L[0] || {})['단위'] || '', all = L.filter(q => isNum(q['지을수'])).reduce((a, q) => a + +q['지을수'], 0), done = L.filter(q => isNum(q['끝수'])), dn = done.reduce((a, q) => a + +q['끝수'], 0), unkAll = L.filter(q => !isNum(q['지을수'])).length, unkDone = L.length - done.length;
  return '끝난 ' + (done.length ? '<b>' + num(dn) + '</b>' : UNK) + ' / 지을 <b>' + num(all) + '</b> ' + esc(u) + (unkAll ? ' <span class="mut">(지을 수 미확인 ' + unkAll + '폴더는 안 셈)</span>' : '') + (done.length && unkDone ? ' <span class="mut">(끝난 수 미확인 ' + unkDone + '폴더는 안 셈)</span>' : '') +
    (done.length && all ? '<span class="meter"><i style="width:' + Math.min(100, 100 * dn / all).toFixed(1) + '%"></i></span>' : '');
}
const qNames = hq => [...new Set(arr(hq, '대기줄').map(q => q['대기줄']))];
const qHead = L => '폴더 ' + L.length + ' · 판 ' + esc([...new Set(L.map(q => q['판']))].join(' · '));
const QNONE = hq => '<p class="note">아직 적은 대기줄이 없습니다' + (Array.isArray(hq['대기줄']) ? '' : ' (이 판 자료에는 이 칸이 아직 없음)') + '</p>';
function qTable(L, who) {
  const rk = q => ['잡음', '넘김', '대기', '미확인', '끝'].indexOf(q['상태'] || '미확인');
  const S = L.slice().sort((a, b) => (who ? String(a['대기줄']).localeCompare(String(b['대기줄'])) : 0) || rk(a) - rk(b) || (+a['차례'] || 0) - (+b['차례'] || 0));
  return '<div class="scroll"><table><thead><tr>' + (who ? '<th>대기줄</th>' : '') + '<th>차례</th><th>폴더</th><th>과목 · 갈래</th><th class="r">끝난 / 지을</th><th class="r">묶음</th><th>상태</th><th>잡은 창 · 때</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
    S.map(q => '<tr class="' + (q['상태'] === '잡음' ? 'warm' : '') + '">' + (who ? '<td class="d"><b>' + lnk('w', q['대기줄']) + '</b></td>' : '') + '<td class="d">' + (esc(q['차례']) || UNK) + '</td><td class="fold">' + esc(q['폴더']) + (q['비고'] ? '<br><span class="src">' + esc(q['비고']) + '</span>' : '') + '</td><td>' + (esc(q['과목']) || DASH) + ' · ' + (esc(q['갈래']) || DASH) + '</td><td class="d r">' + (q['끝수'] === '' ? UNK : '<b>' + numT(q['끝수']) + '</b>') + ' / ' + (q['지을수'] === '' ? UNK : numT(q['지을수'])) + ' <small class="mut">' + esc(q['단위']) + '</small>' + (isNum(q['끝수']) && +q['지을수'] > 0 ? '<span class="meter"><i style="width:' + Math.min(100, 100 * q['끝수'] / q['지을수']).toFixed(1) + '%"></i></span>' : '') + '</td><td class="d r">' + (q['묶음'] === '' ? DASH : numT(q['묶음'])) + '</td><td>' + badge(q['상태'] || '미확인', QST[q['상태']] ?? 'unk') + '</td><td>' + (q['잡은창'] || q['잡은때'] ? esc(q['잡은창']) + (q['잡은때'] ? '<br><span class="d">' + ago(q['잡은때']) + '</span>' : '') : DASH) + '</td><td class="src">' + (esc(q['근거']) || '근거 미확인') + '<br>' + (q['기준시각'] ? esc(KST(q['기준시각'])) : '적은 때 미확인') + '</td></tr>').join('') + '</tbody></table></div>';
}
function queueCard(hq) {
  const N = qNames(hq);
  return '<h2>대기줄 <small>창이 스스로 폴더를 잡음 · ' + lnk('q', undefined, '폴더별 상세') + '</small></h2>' + (N.length ? '<div class="qcards">' + N.map(n => { const L = qOf(hq, n); return '<div class="qcard"><p><b>' + lnk('w', n) + '</b> <span class="mut">' + qHead(L) + '</span></p><p>' + qBadges(L) + '</p><p>' + qSum(L) + '</p></div>'; }).join('') + '</div>' : QNONE(hq));
}
function viewQueue(rows, hq, at) {
  const N = qNames(hq);
  shell(hq, at, '대기줄 <small>폴더별 대기 · 잡음 · 넘김 · 끝</small>', (N.length ? N.map(n => { const L = qOf(hq, n), groups = [...new Set(L.map(q => q['과목'] + ' · ' + q['갈래']))];
    return '<section class="card"><h2>' + lnk('w', n) + ' <small>' + qHead(L) + '</small></h2><p class="sumline">' + qBadges(L) + '<br>' + qSum(L) + '</p>' + qTable(L) +
      '<details><summary>과목 · 갈래로 모아 보기 ' + groups.length + '</summary><div class="scroll"><table><thead><tr><th>과목 · 갈래</th><th class="r">폴더</th><th>상태</th><th>끝난 / 지을</th></tr></thead><tbody>' + groups.map(g => { const G = L.filter(q => q['과목'] + ' · ' + q['갈래'] === g); return '<tr><td><b>' + esc(g) + '</b></td><td class="d r">' + G.length + '</td><td>' + qBadges(G) + '</td><td>' + qSum(G) + '</td></tr>'; }).join('') + '</tbody></table></div></details></section>'; }).join('') : '<section class="card">' + QNONE(hq) + '</section>') +
    '<p class="note">대기 = 빈 폴더 · 잡음 = 창이 짓는 중 · 넘김 = 짓다 멈춰 다른 창이 이어받을 것 · 끝 = 끝보고가 올라옴. 값은 본부가 드라이브를 보고 적은 때의 것이고 스스로 갈리지 않음(칸마다 적은 때).</p>');
}
// ---- 작업 기록 · 참여 · 효율 · 담당 · 한도(payload 칸 「기록」 「참여」 「기록주」 「담당」 「걸음담당」 「한도」) — 기록과 참여는 발행기 장부에서 기계가 짓고 나머지는 본부가 적는다.
const NOREC = '<span class="mut">기록 없음</span>';
const hm = v => v ? esc(String(v).slice(11, 16)) : '';
const sumK = (L, k) => L.reduce((a, r) => a + (isNum(r[k]) ? +r[k] : 0), 0), hasK = (L, k) => L.some(r => isNum(r[k]));
const recNote = hq => { const n = hq['기록주'] || {}; return '<p class="note">원천 = 발행기 장부(묶음흐름) · 지은 때 ' + made(n['지은때']) + ' · ' + badge(n['결과'] === '맞음' ? '통계와 맞음' : n['결과'] === '안 맞음' ? '통계와 안 맞음' : '맞댐 안 함', n['결과'] === '맞음' ? 'done' : n['결과'] === '안 맞음' ? 'stop' : 'unk') + ' ' + esc(n['글'] || '') + (n['전체'] > n['실은'] ? ' · 낱줄은 지난 사흘 ' + num(n['실은']) + '줄만 실음(전체 ' + num(n['전체']) + ')' : '') + (n['주'] ? '<br><span class="why">' + esc(n['주']) + '</span>' : '') + '</p>'; };
const NOREC2 = (hq, k) => '<p class="note">기록 없음' + (Array.isArray(hq[k]) ? '' : ' (이 판 자료에는 이 칸이 아직 없음)') + '</p>';
const passT = (a, b, c) => { const n = a + b + c; return n ? '<b>' + (100 * a / n).toFixed(1) + '%</b> <span class="mut">(' + num(a) + ' / ' + num(n) + ' · 떨어짐 ' + num(b + c) + ')</span>' : NOREC; };
function recTable(L, who, cap) {
  if (!L.length) return '<p class="note">기록 없음</p>';
  const S = L.slice(0, cap);
  return '<div class="scroll"><table><thead><tr><th>날</th><th>묶음</th><th>걸음</th>' + (who ? '<th>작업자</th>' : '') + '<th>잡은 때 → 끝난 때</th><th class="r">걸린 분</th><th class="r">줄 수</th><th>눈검 통과 · 보완 · 보류</th><th>상태</th></tr></thead><tbody>' +
    S.map(r => '<tr class="' + (r['상태'] === '잡음' ? 'warm' : '') + '"><td class="d">' + esc(r['날짜'].slice(5)) + '</td><td><b>' + esc(r['묶음']) + '</b>' + (r['과목'] ? '<br><span class="src">' + esc(r['과목']) + '</span>' : '') + '</td><td class="d">' + esc(r['걸음']) + (r['단계'] !== r['걸음'] ? '<br><span class="src">' + esc(r['단계']) + '</span>' : '') + '</td>' + (who ? '<td class="d">' + lnk('w', r['작업자']) + '</td>' : '') +
      '<td class="d">' + (hm(r['잡은때']) || NOREC) + ' → ' + (hm(r['끝때']) || NOREC) + '</td><td class="d r">' + (r['걸린분'] === '' ? NOREC : numT(r['걸린분'])) + '</td><td class="d r">' + (r['줄수'] === '' ? NOREC : numT(r['줄수']) + ' <small class="mut">' + esc(r['단위']) + '</small>') + '</td><td class="d">' + (r['통과'] === '' ? DASH : num(r['통과']) + ' · ' + (r['보완'] === '' ? '—' : num(r['보완'])) + ' · ' + (r['보류'] === '' ? '—' : num(r['보류'])) + ' <small class="mut">끝 글</small>') + '</td><td>' + badge(r['상태'], r['상태'] === '끝' ? 'done' : 'run') + '</td></tr>').join('') + '</tbody></table></div>' +
    (L.length > S.length ? '<p class="note">새것부터 ' + S.length + '줄 · 모두 ' + num(L.length) + '줄</p>' : '');
}
let FIL = {w: '', s: '', d: ''};
function viewWork(rows, hq, at) {
  const A = arr(hq, '기록'), Pt = arr(hq, '참여'), days = [...new Set(A.map(r => r['날짜']))].sort().reverse(), ws = [...new Set(A.map(r => r['작업자']))].sort(), ss = [...new Set(A.map(r => r['걸음']))].sort((a, b) => STEPNO(a) - STEPNO(b));
  const d0 = days[0] || ISO(today());
  const cards = FLOW.map((x, i) => { const L = Pt.filter(r => r['날짜'] === ISO(today()) && r['걸음'] === x[0]), q = i === 0 ? qNames(hq) : []; return '<tr><td class="d"><b>' + (i + 1) + ' ' + esc(x[0]) + '</b></td><td class="d r">' + (L.length ? num(sumK(L, '끝낸묶음')) : NOREC) + '</td><td class="d r">' + (hasK(L, '끝낸줄') ? num(sumK(L, '끝낸줄')) + (sumK(L, '줄모름묶음') ? ' <small class="mut">줄 모름 ' + num(sumK(L, '줄모름묶음')) + '묶음 빼고</small>' : '') : NOREC) + '</td><td class="d">' + (L.length ? [...new Set(L.map(r => r['작업자']))].map(w => lnk('w', w)).join(' · ') : NOREC) + '</td><td class="d">' + (L.length ? hm(L.map(r => r['첫때']).filter(Boolean).sort()[0]) + ' ~ ' + hm(L.map(r => r['마지막때']).filter(Boolean).sort().pop()) : NOREC) + '</td></tr>'; }).join('');
  shell(hq, at, '작업 기록 <small>묶음마다 누가 언제 잡고 언제 끝냈는지 · 12-01 부터</small>', '<section class="card"><h2>오늘 걸음마다 끝난 것 <small>' + esc(ISO(today()).slice(5)) + '</small></h2><div class="scroll"><table><thead><tr><th>걸음</th><th class="r">끝낸 묶음</th><th class="r">끝낸 줄(문항)</th><th>작업자</th><th>첫 때 ~ 마지막 때</th></tr></thead><tbody>' + cards + '</tbody></table></div>' + recNote(hq) + '</section>' +
    '<section class="card"><h2>낱줄 <small id="rec-n"></small></h2><div class="st-head"><label>날 <select id="f-d"><option value="">모두</option>' + days.map(d => '<option' + (d === FIL.d ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></label><label>작업자 <select id="f-w"><option value="">모두</option>' + ws.map(w => '<option' + (w === FIL.w ? ' selected' : '') + '>' + esc(w) + '</option>').join('') + '</select></label><label>걸음 <select id="f-s"><option value="">모두</option>' + ss.map(s => '<option' + (s === FIL.s ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></label></div><div id="rec"></div></section>' +
    '<section class="card"><h2>대기줄 폴더에서 잡은 것</h2>' + (arr(hq, '대기줄').some(q => q['상태'] !== '대기') ? qTable(arr(hq, '대기줄').filter(q => q['상태'] !== '대기'), true) : '<p class="note">기록 없음 — 대기줄 표에 잡음 · 넘김 · 끝으로 적힌 폴더가 없음(표의 적은 때는 ' + lnk('q', undefined, '대기줄 쪽') + ')</p>') + '</section>');
  const draw = () => { const L = A.filter(r => (!FIL.d || r['날짜'] === FIL.d) && (!FIL.w || r['작업자'] === FIL.w) && (!FIL.s || r['걸음'] === FIL.s)); document.getElementById('rec').innerHTML = recTable(L, true, 150); document.getElementById('rec-n').textContent = num(L.length) + '줄'; label(); };
  for (const [id, k] of [['f-d', 'd'], ['f-w', 'w'], ['f-s', 's']]) { const s = document.getElementById(id); if (![...s.options].some(o => o.value === FIL[k])) FIL[k] = ''; s.value = FIL[k]; s.onchange = () => { FIL[k] = s.value; draw(); }; }
  draw();
}
// 날짜 × 작업자 — 참여(시간대 24칸) 와 효율
const hourBar = h => { const S = new Set(String(h || '').split(' ').filter(Boolean)); return '<span class="hours" title="' + esc(h || '') + '시">' + Array.from({length: 24}, (_, i) => '<i class="' + (S.has(String(i).padStart(2, '0')) ? 'on' : '') + (i % 6 === 0 ? ' q' : '') + '"></i>').join('') + '</span>'; };
function perfRow(r) {
  const wall = r['첫때'] && r['마지막때'] ? (Date.parse(r['마지막때']) - Date.parse(r['첫때'])) / H : 0;
  return {hand: isNum(r['잰줄']) && +r['잰분'] > 0 ? 60 * r['잰줄'] / r['잰분'] : null, wall: isNum(r['끝낸줄']) && wall >= 0.5 ? r['끝낸줄'] / wall : null};
}
function partTable(L, who) {
  if (!L.length) return '<p class="note">기록 없음</p>';
  return '<div class="scroll"><table><thead><tr><th>날</th>' + (who ? '<th>작업자</th>' : '') + '<th>걸음</th><th>일한 시간대(0시 → 24시)</th><th>첫 때 ~ 마지막 때</th><th class="r">잡은 묶음</th><th class="r">끝낸 묶음</th><th class="r">끝낸 줄</th></tr></thead><tbody>' +
    L.map(r => '<tr><td class="d">' + esc(r['날짜'].slice(5)) + '</td>' + (who ? '<td class="d"><b>' + lnk('w', r['작업자']) + '</b></td>' : '') + '<td class="d">' + esc(r['걸음']) + (r['단계'] !== r['걸음'] ? '<br><span class="src">' + esc(r['단계']) + '</span>' : '') + '</td><td>' + (r['시간대'] ? hourBar(r['시간대']) : NOREC) + '</td><td class="d">' + (hm(r['첫때']) || NOREC) + ' ~ ' + (hm(r['마지막때']) || NOREC) + '</td><td class="d r">' + (+r['잡은묶음'] ? num(r['잡은묶음']) : NOREC) + '</td><td class="d r"><b>' + num(r['끝낸묶음']) + '</b></td><td class="d r">' + (r['끝낸줄'] === '' ? NOREC : num(r['끝낸줄'])) + (+r['줄모름묶음'] ? '<br><small class="mut">줄 모름 ' + num(r['줄모름묶음']) + '묶음 빼고</small>' : '') + '</td></tr>').join('') + '</tbody></table></div>';
}
function effTable(hq, L, who) {
  if (!L.length) return '<p class="note">기록 없음</p>';
  const plans = arr(hq, '계획');
  return '<div class="scroll"><table><thead><tr><th>날</th>' + (who ? '<th>작업자</th>' : '') + '<th>걸음</th><th class="r">시간당 줄(손댄 시간)</th><th class="r">시간당 줄(첫 때~마지막 때)</th><th>통과율 · 떨어짐</th><th>계획 대비</th></tr></thead><tbody>' +
    L.map(r => { const p = perfRow(r), v = k => isNum(r[k]) ? +r[k] : 0;
      const P = plans.filter(x => { const a = dayNo(x['부터']), b = dayNo(x['까지']), d = Date.parse(r['날짜'] + 'T00:00:00Z') / DAY; return x['작업자'] === r['작업자'] && a !== null && b !== null && a <= d && d <= b; });
      const pass = r['통과'] !== '' ? '<span class="mut">눈검한 문항 가운데 통과</span> ' + passT(v('통과'), v('보완'), v('보류')) : r['뒤눈검통과'] !== '' ? '<span class="mut">이 작업자가 지은 것의 눈검</span> ' + passT(v('뒤눈검통과'), v('뒤눈검보완'), v('뒤눈검보류')) : NOREC;
      return '<tr><td class="d">' + esc(r['날짜'].slice(5)) + '</td>' + (who ? '<td class="d"><b>' + lnk('w', r['작업자']) + '</b></td>' : '') + '<td class="d">' + esc(r['걸음']) + '</td><td class="d r">' + (p.hand === null ? NOREC : '<b>' + num(Math.round(p.hand)) + '</b><br><small class="mut">' + num(r['잰줄']) + '줄 ÷ ' + esc(r['잰분']) + '분 · ' + num(r['잰묶음']) + '묶음</small>') + '</td><td class="d r">' + (p.wall === null ? NOREC : '<b>' + num(Math.round(p.wall)) + '</b>') + '</td><td>' + pass + '</td><td>' + (P.length ? P.map(x => '<div class="pl">' + esc(x['무엇']) + ' · ' + actHtml(x).replace(/<span class="meter">.*?<\/span>/, '') + ' ' + stB(x['상태']) + '</div>').join('') : '<span class="mut">계획 줄 없음</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>';
}
function viewEff(rows, hq, at) {
  const L = arr(hq, '참여').slice().sort((a, b) => b['날짜'].localeCompare(a['날짜']) || rank(a['단계']) - rank(b['단계']) || a['작업자'].localeCompare(b['작업자'])), days = [...new Set(L.map(r => r['날짜']))];
  const names = new Set([...(hq['작업자'] || []).map(w => w['작업자']), ...arr(hq, '계획').map(p => p['작업자'])]), seen = new Set(L.filter(r => r['날짜'] === ISO(today())).map(r => r['작업자'])), none = [...names].filter(n => !seen.has(n));
  shell(hq, at, '작업자 참여 · 효율 <small>날마다 · 작업자 × 걸음</small>', (days.length ? days.map(d => { const D = L.filter(r => r['날짜'] === d); return '<section class="card"><h2>' + esc(d) + ' 참여 <small>' + new Set(D.map(r => r['작업자'])).size + '명</small></h2>' + partTable(D, true) + '</section><section class="card"><h2>' + esc(d) + ' 효율</h2>' + effTable(hq, D, true) + '</section>'; }).join('') : '<section class="card">' + NOREC2(hq, '참여') + '</section>') +
    '<section class="card"><h2>오늘 기록이 없는 작업자 <small>' + none.length + '</small></h2><p class="note">' + (none.length ? none.map(n => lnk('w', n)).join(' · ') + '<br>발행기 장부에 글이 남지 않는 작업자(창 · 통로만 쓰는 이)는 일을 했어도 여기에 듭니다 — 「일하지 않음」이 아닙니다.' : '없음') + '</p></section>' +
    '<section class="card"><h2>셈법</h2><ul class="how"><li><b>일한 시간대</b> = 그 작업자가 묶음을 잡거나 끝낸 글이 있는 시(時). 글 사이에 한 일은 안 보임.</li><li><b>시간당 줄(손댄 시간)</b> = 걸린 분과 줄 수를 다 아는 묶음만 골라 줄 합 ÷ (끝 때 − 잡은 때) 합 × 60. 줄 수를 모르는 묶음은 뺌.</li><li><b>시간당 줄(첫 때~마지막 때)</b> = 그날 끝낸 줄 ÷ 첫 글부터 마지막 글까지의 시간(30분 미만이면 안 셈 · 쉰 시간도 들어감).</li><li><b>통과율</b> = 눈검 끝 글에 적힌 수의 통과 ÷ (통과 + 보완 + 보류) — 끝 글에서 읽은 어림. 짓기 줄은 그 작업자가 지은 묶음이 그날 눈검에서 받은 수. 가림과 대조에서 떨어진 비율은 장부에 칸이 비어 있어 「기록 없음」.</li><li><b>계획 대비</b> = 본부가 적은 작업 계획의 실제 / 계획(단위가 달라 서로 더하지 않음).</li><li>값이 없으면 「기록 없음」 — 0 이 아님.</li></ul>' + recNote(hq) + '</section>');
}
// 담당 · 한도
function limTable(hq, L) {
  return '<div class="scroll"><table><thead><tr><th>작업자</th><th>한도</th><th>마지막 멈춤</th><th>멈추면 이어받는 이</th><th>이어받는 법</th><th>다시 여는 때</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
    L.map(r => '<tr><td class="d"><b>' + lnk('w', r['작업자']) + '</b></td><td>' + (esc(r['한도']) || UNK) + '</td><td>' + (r['마지막멈춤'] ? ago(r['마지막멈춤']) : NOREC) + (r['멈춤까닭'] ? '<br><span class="why">' + esc(r['멈춤까닭']) + '</span>' : '') + '</td><td>' + (esc(r['이어받는이']) || UNK) + '</td><td>' + (esc(r['이어받는법']) || UNK) + '</td><td>' + (esc(r['다시여는때']) || UNK) + '</td><td class="src">' + (esc(r['근거']) || '근거 미확인') + '<br>' + (r['기준시각'] ? esc(KST(r['기준시각'])) : '적은 때 미확인') + '</td></tr>').join('') + '</tbody></table></div>';
}
function viewDuty(rows, hq, at) {
  const D = arr(hq, '담당'), S = arr(hq, '걸음담당').slice().sort((a, b) => a['차례'] - b['차례']), K = arr(hq, '한도'), blank = K.filter(r => !r['이어받는이']).length;
  shell(hq, at, '담당 · 한도 대책 <small>누가 무엇을 맡고 · 멈추면 누가 잇는지</small>',
    '<section class="card"><h2>담당표 <small>' + D.length + '줄' + (D.length ? ' · ' + esc([...new Set(D.map(r => r['근거'] || ''))].filter(Boolean).join(' / ')) : '') + '</small></h2>' + (D.length ? '<div class="scroll"><table><thead><tr><th>누가</th><th>맡는 것</th><th>안 하는 것</th><th>넘기는 곳</th><th>한도로 멈추면</th><th>적은 때</th></tr></thead><tbody>' + D.map(r => '<tr><td><b>' + esc(r['누가']) + '</b></td><td>' + esc(r['맡는것']) + '</td><td class="mut">' + (esc(r['안하는것']) || DASH) + '</td><td>' + (esc(r['넘기는곳']) || UNK) + '</td><td>' + (esc(r['한도멈춤때']) || UNK) + '</td><td class="d src">' + (r['기준시각'] ? esc(KST(r['기준시각'])) : '미확인') + '</td></tr>').join('') + '</tbody></table></div>' : NOREC2(hq, '담당')) + '</section>' +
    '<section class="card"><h2>한 문항이 지나가는 길과 걸음별 임자 <small>' + S.length + '걸음</small></h2>' + (S.length ? '<div class="scroll"><table><thead><tr><th>걸음</th><th>임자</th><th>넘기는 신호</th><th>기록되는 곳</th></tr></thead><tbody>' + S.map(r => '<tr><td><b>' + esc(r['차례']) + ' ' + esc(r['걸음']) + '</b></td><td>' + (esc(r['임자']) || UNK) + '</td><td>' + (esc(r['넘기는신호']) || UNK) + '</td><td>' + (esc(r['기록되는곳']) || UNK) + '</td></tr>').join('') + '</tbody></table></div>' : NOREC2(hq, '걸음담당')) + '</section>' +
    '<section class="card"><h2>한도 멈춤 대책 <small>작업자 ' + K.length + ' · 이어받는 이 빔 ' + blank + '</small></h2>' + (K.length ? limTable(hq, K) : NOREC2(hq, '한도')) + '</section>');
}
// 작업 계획 전체 — 작업자 × 날(payload 칸 「계획」)
function viewPlan(rows, hq, at) {
  const P = arr(hq, '계획').slice().sort((a, b) => String(a['작업자']).localeCompare(String(b['작업자'])) || byDay(a, b)), t = today();
  const ends = P.flatMap(p => [dayNo(p['부터']), dayNo(p['까지'])]).filter(x => x !== null), from = Math.max(t - 3, Math.min(t, ...ends)), to = Math.min(t + 13, Math.max(t + 4, ...ends)), days = []; for (let d = from; d <= to; d++) days.push(d);
  const cnt = {}; for (const p of P) { const k = p['상태'] || '미확인'; cnt[k] = (cnt[k] || 0) + 1; }
  const names = [...new Set(P.map(p => p['작업자']))];
  const body = names.map(n => { const L = P.filter(p => p['작업자'] === n);
    return L.map((p, i) => { const a = dayNo(p['부터']), b = dayNo(p['까지']), c = {'돎': 'run', '끝': 'done', '늦음': 'late', '멈춤': 'stop', '예정': 'plan'}[p['상태']] || 'unk';
      return '<tr>' + (i === 0 ? '<td class="d who" rowspan="' + L.length + '"><b>' + lnk('w', n) + '</b><br><span class="mut">' + L.length + '줄</span></td>' : '') + '<td class="what">' + (esc(p['무엇']) || UNK) + '<br>' + actHtml(p).replace(/<span class="meter">.*?<\/span>/, '') + ' ' + stB(p['상태']) + (a === null || b === null ? ' ' + badge('날 미확인', 'unk') : '') + '</td>' +
        days.map(d => '<td class="gd' + (d === t ? ' today' : '') + '">' + (a !== null && b !== null && a <= d && d <= b ? '<span class="bar g-' + c + '" title="' + esc(pDate(p)) + '"></span>' : '') + '</td>').join('') + '</tr>'; }).join(''); }).join('');
  shell(hq, at, '작업 계획 전체 <small>작업자 ' + names.length + ' · 계획 ' + P.length + '줄</small>', '<section class="card"><p class="sumline">' + Object.keys(PST).map(k => badge(k + ' ' + (cnt[k] || 0), cnt[k] ? PST[k] || 'plan' : 'unk')).join(' ') + '</p>' +
    (P.length ? '<div class="scroll"><table class="tt gantt"><thead><tr><th>작업자</th><th>무엇 · 실제 / 계획 · 상태</th>' + days.map(d => '<th class="' + (d === t ? 'today' : '') + '">' + esc(ISO(d).slice(5)) + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table></div><p class="note">막대 빛깔 = 상태(파랑 돎 · 초록 끝 · 노랑 늦음 · 붉음 멈춤 · 남색 예정 · 회색 미확인) · 작업자를 누르면 그 작업자의 근거 · 막힘 · 다음 · 점검 기록</p>' : EMPTY(hq)) + '</section>');
}
// 맥 작업표 — 맥GPT · 맥Claude 의 계획 · 실행 · 달성(payload 칸 「맥」 · 12-01 자리 · 값은 맥 답 뒤 본부가 적음)
function viewMac(rows, hq, at) {
  const M = arr(hq, '맥'), cnt = {}; for (const r of M) { const k = r['상태'] || '미확인'; cnt[k] = (cnt[k] || 0) + 1; }
  const n = v => isNum(v) ? num(v) : UNK;
  shell(hq, at, '맥 작업 <small>맥GPT · 맥Claude 계획 · 실행 · 달성</small>',
    '<section class="card"><h2>맥 작업표 <small>' + M.length + '줄</small></h2>' + (M.length ? '<p class="sumline">' + Object.keys(cnt).map(k => stB(k) + ' ' + cnt[k]).join(' ') + '</p><div class="scroll"><table><thead><tr><th>작업자</th><th>무엇</th><th class="r">계획</th><th class="r">실행</th><th class="r">달성</th><th>상태</th><th>기한</th><th>막힘</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
      M.map(r => '<tr class="' + (r['상태'] === '멈춤' || r['상태'] === '늦음' ? 'hot' : '') + '"><td class="d"><b>' + lnk('w', r['작업자']) + '</b><br><span class="mut">' + esc(r['갈래']) + '</span></td><td>' + (esc(r['무엇']) || UNK) + '<br><span class="src">' + esc(r['id']) + '</span></td><td class="d r">' + n(r['계획수']) + '</td><td class="d r">' + n(r['실행수']) + '</td><td class="d r">' + n(r['달성수']) + (r['단위'] ? '<small> ' + esc(r['단위']) + '</small>' : '') + '</td><td>' + stB(r['상태']) + '</td><td class="d">' + (r['기한'] ? due(r['기한']).html : DASH) + '</td><td class="why">' + esc(r['막힘']) + '</td><td class="src">' + (esc(r['근거']) || '근거 미확인') + '<br>' + (r['기준시각'] ? esc(KST(r['기준시각'])) : '적은 때 미확인') + '</td></tr>').join('') + '</tbody></table></div>' : NOREC2(hq, '맥') + '<p class="note">값은 맥GPT · 맥Claude 답이 온 뒤 본부가 적음(미확인)</p>') + '</section>');
}
// ==== 1201f 쪽 일곱(구조_r0_1201) — 한 쪽은 한 물음에만 답한다 · 깊은 표는 「더 보기」 뒤 ====
const NAV = [['', '한눈에'], ['#mac', '맥Claude'], ['#line', '문항 만들기'], ['#ddal', '딸깍 교재'], ['#judge', '눈판정'], ['#jobs', '다른 작업'], ['#people', '작업자 이력']];
const NAV2 = [['#me', '내가 할 것'], ['#more', '더 보기']];
const UP = {'#hist': '#people', '#q': '#line', '#f': '#line', '#g': '#people', '#prod': '#line', '#e': '#people', '#t': '#people', '#wnow': '#people', '#m': '#mac', '#d': '#more', '#log': '#more', '#today': '#more', '#due': '#me'};
// 바깥 작업자 보기(?only=judge) — 다른 쪽을 감추기만 한다(잠금이 아님 · 자료를 막는 것은 서버 몫).
const ONLY = new URLSearchParams(location.search).get('only') === 'judge';
const hashNow = () => ONLY ? '#judge' : location.hash === '#' ? '' : location.hash;
const upOf = h => { const p = safeDec(h).slice(0, 3); return UP[h] ?? (p === '#w=' ? '#people' : p === '#s=' ? '#line' : p === '#a=' ? '#jobs' : p === '#p=' ? '#more' : p === '#h=' ? '#people' : null); };
const tabs = () => {
  const h = hashNow(), on = upOf(h) ?? h, A = (x, c) => '<a' + (c ? ' class="' + c + '"' : '') + ' href="' + (x[0] || '#') + '"' + (x[0] === on ? ' aria-current="page"' : '') + '>' + x[1] + '</a>';
  return '<nav class="nav" aria-label="관리자 쪽">' + (ONLY ? A(NAV[4]) : NAV.map(x => A(x)).join('') + '<span class="nav-r">' + NAV2.map(x => A(x, 'sub')).join('') + '</span>') + '</nav>';
};
const syncText = (hq, at) => { const stale = now() - Date.parse(hq['기준시각']) > 12 * H; sync.textContent = '자료 ' + KST(hq['기준시각']) + (at ? ' · 올림 ' + KST(at) : ' · 이 PC 판') + (stale ? ' · 묵음(12시간 넘음)' : ''); };
const foot = () => '<p class="foot">읽기만 · 「미확인」은 0 이 아님 · <button type="button" id="src-t">' + (document.body.classList.contains('show-src') ? '근거 감추기' : '근거 보기') + '</button></p>';
function paint(hq, at, html) {
  syncText(hq, at); main.innerHTML = tabs() + html + foot();
  const b = document.getElementById('src-t'); if (b) b.onclick = () => { b.textContent = document.body.classList.toggle('show-src') ? '근거 감추기' : '근거 보기'; };
  try { window.scrollTo(0, 0); } catch {}
}
function shell(hq, at, title, body) {
  const u = upOf(hashNow()), n = NAV.concat(NAV2).find(x => x[0] === u);
  paint(hq, at, '<div class="subhead">' + (n ? '<a class="back" href="' + n[0] + '">← ' + n[1] + '</a>' : '') + '<h1>' + title + '</h1></div>' + body);
}
const pageHead = (t, d, r) => '<header class="ph"><div><h1>' + t + '</h1><p>' + d + '</p></div>' + (r || '') + '</header>';
const more = L => '<p class="more"><b>자세히</b>' + L.map(x => '<a href="' + esc(x[0]) + '">' + esc(x[1]) + '</a>').join('') + '</p>';
// 화면 글에서 안쪽 말(판 번호 · 파일 자리 · 통로 번호 · 걸음 코드)을 쉬운 말로
const tidy = t => String(t ?? '').replace(/정식 ?C3/g, '답 맞추기').replace(/정식 ?C4|\bC4\b/g, '정식 해설').replace(/문제지면/g, '눈검').replace(/발행기/g, '자동 배정').replace(/\S+\.(md|csv|py|json|log)\b/g, '').replace(/(#\d+ )?\b7[23]\d{8}\b/g, '').replace(/ ?\br\d{1,2}\b/g, '').replace(/임무 장 (\S+ )?\d{4}-h\d+( · h\d+)*/g, '임무 장').replace(/작업_\d{6}_\d+( · \d+)*/g, '').replace(/\(\s*[·~ ]*\)/g, '').replace(/ {2,}/g, ' ').trim();
const T = t => esc(tidy(t));
// ---- 상태 넷(색) — 끝 · 예정은 회색 글
const SK = {'돎': 'run', '느림': 'slow', '늦음': 'slow', '멈춤': 'stop', '미확인': 'unk', '끝': 'fin', '예정': 'plan', '진행': 'run', '운영': 'run', '준비': 'plan', '막힘': 'stop', '미정': 'unk'};
const SN = {'늦음': '느림', '진행': '돎', '운영': '돎', '준비': '예정', '막힘': '멈춤', '미정': '미확인'};
const st4 = s => { s = s || '미확인'; return '<span class="st st-' + (SK[s] || 'unk') + '"><i></i>' + esc(SN[s] || s) + '</span>'; };
const dday = v => { const d = dayNo(v); if (d === null) return '<span class="dd unk">날 미정</span>'; const g = d - today(); return '<span class="dd' + (g < 0 ? ' over' : g <= 3 ? ' near' : '') + '">' + esc(v) + ' · ' + (g < 0 ? -g + '일 지남' : g === 0 ? '오늘' : g + '일 남음') + '</span>'; };
const who = w => w ? '<span class="who' + (w === '형' ? ' me' : '') + '">' + esc(w) + '</span>' : '';
const N = v => isNum(String(v ?? '')) ? +v : null;
// 막대 — 모르면 빗금과 「미확인」
function bar(n, all, u, label, src) {
  const pc = n !== null && all ? Math.min(100, 100 * n / all) : null;
  return '<div class="barw"><p><span>' + esc(label || '달성') + '</span><b>' + (n === null ? '<em>미확인</em>' : num(n)) + (all ? '<small> / ' + num(all) + (u ? ' ' + esc(u) : '') + '</small>' : u ? '<small> ' + esc(u) + '</small>' : '') + (pc === null ? '' : ' <strong>' + (pc > 0 && pc < 1 ? pc.toFixed(1) : Math.round(pc)) + '%</strong>') + '</b></p><span class="bar' + (pc === null ? ' none' : '') + '"><i style="width:' + (pc === null ? 0 : pc.toFixed(1)) + '%"></i></span>' + (src || '') + '</div>';
}
// 작업판 한 줄의 수 — 「원천」이 가리킨 표에서 스스로 따라온다
function jobNum(r, hq, card) {
  const m = /^(목표|진척|진척합|생산합|대기):(.+)$/.exec(r['원천'] || ''), all0 = N(r['전체수']), u = r['단위'];
  if (!m) return {n: N(r['지금수']), all: all0, u};
  const k = m[2].trim();
  if (m[1] === '목표') { const g = arr(hq, '목표').find(x => x['목표id'] === k) || {}; return {n: N(g['누계']), all: N(g['목표수']) ?? all0, u: g['단위'] || u, at: g['기준시각']}; }
  if (m[1] === '진척') { const c = card[k] || {}; return {n: N(c['한수']), all: N(c['전체수']) ?? all0, u: c['단위'] || u, at: c['기준시각']}; }
  if (m[1] === '진척합') { const L = k.split(' ').map(x => card[x]).filter(c => c && isNum(c['한수'])); return {n: L.length ? L.reduce((a, c) => a + +c['한수'], 0) : null, all: all0, u}; }
  if (m[1] === '생산합') { const L = arr(hq, '생산').filter(x => x['갈래'] === k), g = L.filter(x => isNum(x['지금수'])); return {n: g.length === L.length && L.length ? g.reduce((a, x) => a + +x['지금수'], 0) : null, all: L.reduce((a, x) => a + (N(x['목표수']) || 0), 0) || null, u}; }
  const Q = arr(hq, '대기줄').filter(q => String(q['대기줄']).includes(k)); return {n: Q.length && !Q.some(q => q['상태'] === '미확인') ? Q.filter(q => q['상태'] === '끝').length : null, all: Q.length || null, u};
}
const jobs = hq => arr(hq, '작업판');
const jobState = r => { const b = Date.parse(r['기준시각']); if (isNaN(b) || now() - b > 48 * H) return '미확인'; const s = r['상태'] || '미확인'; return s === '돎' && due(r['기한']).late ? '느림' : s; };
const todos = (r, rows) => [1, 2, 3].filter(i => r['할것' + i]).map(i => { const x = rows.find(q => q.id === r['줄' + i]); return {t: r['할것' + i], w: r['누가' + i], done: !!x && x['상태'] === '끝'}; });
const todoHtml = L => L.length ? '<ul class="todo">' + L.map(x => '<li class="' + (x.done ? 'done' : '') + '">' + who(x.w) + '<span>' + T(x.t) + (x.done ? ' <em>끝</em>' : '') + '</span></li>').join('') + '</ul>' : '<p class="empty">할 것 미확인</p>';
function jobCard(r, rows, hq, card, big) {
  const s = jobState(r), v = jobNum(r, hq, card);
  return '<a class="job j-' + (SK[s] || 'unk') + (big ? ' jbig' : '') + '" href="' + esc(r['쪽'] || '#a=' + r.id) + '"><div class="job-h"><b>' + esc(r['작업']) + '</b>' + st4(s) + '</div>' +
    '<p class="job-g">' + T(r['목표'] || '목표 미확인') + '</p>' + (v.all || v.n !== null ? bar(v.n, v.all, v.u, r['잰것']) : '<div class="barw"><p><span>달성</span><b><em>미확인</em></b></p><span class="bar none"></span></div>') +
    '<p class="job-d">' + dday(r['기한']) + (r['까닭'] ? '<span class="why2 w-' + (SK[s] || 'unk') + '">' + T(r['까닭']) + '</span>' : '') + '</p>' +
    (r['한것'] ? '<p class="did"><span>한 것</span>' + T(r['한것']) + '</p>' : '') + '<div class="do"><span>할 것</span>' + todoHtml(todos(r, rows)) + '</div></a>';
}
const meRows = rows => rows.filter(r => r['상태'] !== '끝' && r['임자'] === '형').map(r => ({r, d: due(r['기한'])})).sort((a, b) => a.d.n - b.d.n);
// ---- 1 한눈에
function home(rows, hq, at) {
  const {card} = mk(rows, hq), J = jobs(hq), real = J.filter(r => ['상품', '창고', '공정', '받침'].includes(r['층'])), M = J.filter(r => r['층'] === '이정표').sort((a, b) => dayNo(a['기한']) - dayNo(b['기한'])), wait = J.filter(r => r['층'] === '대기');
  const left = Math.max(0, Math.floor((OPEN + 9 * H) / DAY) - today()), cnt = {}; for (const r of real) { const s = jobState(r); cnt[s] = (cnt[s] || 0) + 1; }
  const me = meRows(rows), soon = me.filter(x => x.d.n - today() <= 2).length, next = M.find(x => dayNo(x['기한']) >= today());
  const layer = (n, t, cols) => { const L = real.filter(r => r['층'] === n); return L.length ? '<section class="layer"><h2>' + n + ' <small>' + t + '</small></h2><div class="jobs c' + cols + '">' + L.map(r => jobCard(r, rows, hq, card)).join('') + '</div></section>' : ''; };
  paint(hq, at, '<section class="top-v"><div class="hero-v"><p>유료 정식 오픈</p><b>' + num(left) + '<small>일 남음</small></b></div>' +
    '<ol class="ms">' + M.map(m => { const d = dayNo(m['기한']), p = d < today(); return '<li class="' + (p ? 'past' : m === next ? 'next' : '') + '"><i></i><b>' + esc(m['기한']) + '</b><span>' + esc(m['작업']) + '</span></li>'; }).join('') + '</ol>' +
    '<div class="sum-v">' + ['돎', '느림', '멈춤', '미확인'].map(k => '<span class="st-' + SK[k] + '"><b>' + (cnt[k] || 0) + '</b>' + k + '</span>').join('') + '<a href="#me"><b>' + num(soon) + '</b>내가 할 것(이틀 안)</a></div></section>' +
    (J.length ? layer('상품', '손님이 쓰는 것', 3) + layer('창고', '상품이 꺼내 쓰는 자산', 4) + '<div class="two-l">' + layer('공정', '문항이 만들어지는 길', 2) + layer('받침', '회사를 떠받치는 일', 3) + '</div>' +
      (wait.length ? '<p class="waits"><b>아직 안 도는 작업 · 진행되면 쪽이 생김</b>' + wait.map(r => '<span>' + esc(r['작업']) + '</span>').join('') + '</p>' : '') + homeHist(hq) : '<section class="card"><p class="note">작업판 자료가 아직 올라오지 않음(미확인)</p></section>'));
}
// ---- 세부 계획(날짜 막대) — 세부계획 표에서 그 쪽의 줄만 · 줄이 없으면 빈 틀
function planHtml(hq, page, title) {
  const L = arr(hq, '세부').filter(r => r['쪽'] === page && r['갈래'] !== '형 결정'), h = '<h2>' + (title || '세부 계획') + (L.length ? ' <small>' + L.filter(r => r['상태'] === '끝').length + ' / ' + L.length + ' 끝</small>' : '') + '</h2>';
  if (!L.length) return '<section class="card">' + h + '<p class="empty">담당자가 채울 자리 · 아직 적은 계획이 없습니다</p></section>';
  const ds = L.flatMap(r => [dayNo(r['부터']), dayNo(r['까지'])]).filter(d => d !== null), a = Math.min(...ds, today()), z = Math.max(...ds, today()), w = z - a + 1, pc = d => 100 * (d - a) / w;
  const ticks = []; for (let d = a; d <= z; d++) if (w <= 16 || (d - a) % 3 === 0) ticks.push(d);
  const groups = [...new Set(L.map(r => r['갈래'] || '그 밖'))];
  const late = r => r['상태'] !== '끝' && dayNo(r['까지']) !== null && dayNo(r['까지']) < today() ? '늦음' : r['상태'] || '미확인';
  return '<section class="card gantt">' + h + '<div class="g-row g-head" aria-hidden="true"><span></span><span class="g-t">' + ticks.map(d => '<i style="left:' + pc(d).toFixed(2) + '%">' + ISO(d).slice(5) + '</i>').join('') + '</span></div>' +
    groups.map(g => { const G = L.filter(r => (r['갈래'] || '그 밖') === g).sort((x, y) => (dayNo(x['부터']) ?? 1e9) - (dayNo(y['부터']) ?? 1e9) || (dayNo(x['까지']) ?? 1e9) - (dayNo(y['까지']) ?? 1e9)), f = G.filter(r => r['상태'] === '끝').length;
      return '<h3>' + esc(g) + ' <small>' + f + ' / ' + G.length + '</small></h3>' + G.map(r => { const s = late(r), b = dayNo(r['부터']) ?? dayNo(r['까지']), e = dayNo(r['까지']) ?? b;
        return '<div class="g-row"><span class="g-n"><b>' + T(r['무엇']) + '</b><small>' + who(r['누가']) + st4(s) + (r['부터'] || r['까지'] ? '<em>' + esc(r['부터'] === r['까지'] || !r['부터'] ? r['까지'] : r['부터'] + ' ~ ' + r['까지']) + '</em>' : '') + (isNum(r['목표수']) ? '<em>' + (isNum(r['실제수']) ? num(r['실제수']) : '미확인') + ' / ' + num(r['목표수']) + ' ' + esc(r['단위']) + '</em>' : '') + (r['막힘'] ? '<em class="stuck">' + T(r['막힘']) + '</em>' : '') + '</small></span><span class="g-t"><u style="left:' + pc(today()).toFixed(2) + '%;width:' + (100 / w).toFixed(2) + '%"></u>' + (b === null ? '' : '<s class="gb-' + (SK[s] || 'unk') + '" style="left:' + pc(b).toFixed(2) + '%;width:' + (100 * (e - b + 1) / w).toFixed(2) + '%"></s>') + '</span></div>'; }).join(''); }).join('') + '</section>';
}
// 작업 머리 카드(목표 · 달성 · 한 것 · 할 것)
function jobHead(r, rows, hq, card) { return '<section class="card headcard">' + jobCard(r, rows, hq, card, true).replace(/^<a /, '<div ').replace(/ href="[^"]*"/, '').replace(/<\/a>$/, '</div>') + '</section>'; }
// 딸린 줄 — 작업판 「세부」가 가리킨 총괄 · 진척 줄
function linked(r, rows) { const S = (r['세부'] || '').split('|').map(x => x.split('=')); return rows.filter(x => S.some(([k, v]) => k === 'id' ? x.id === v : k === '서비스' && x['서비스'] === v)); }
function linkedHtml(r, rows, hq) {
  const {card, stateOf, prog} = mk(rows, hq), L = linked(r, rows).map(x => ({x, s: stateOf(x), d: due(x['기한'])})).sort((a, b) => a.d.n - b.d.n), open = L.filter(o => o.x['상태'] !== '끝'), act = open.filter(o => o.s !== '멈춤' && o.s !== '미정'), idle = open.filter(o => o.s === '멈춤' || o.s === '미정');
  const li = o => '<li><span class="l-d">' + (o.x['기한'] ? o.d.html : '<span class="mut">날 미정</span>') + '</span><div><b>' + T(o.x['할일']) + '</b><small>' + who(o.x['임자']) + st4(o.s) + (o.x['다음걸음'] ? '<em>다음 ' + T(o.x['다음걸음']) + '</em>' : '') + (card[o.x.id]?.['걸림'] ? '<em class="stuck">' + T(card[o.x.id]['걸림']) + '</em>' : '') + '<span class="src">' + esc(o.x.id) + ' · ' + esc(o.x['근거']) + '</span></small></div><div class="l-p">' + (card[o.x.id] && (card[o.x.id]['한수'] !== '' || card[o.x.id]['전체수'] !== '') ? prog(o.x.id) : '') + '</div></li>';
  return '<section class="card"><h2>할 일 줄 <small>' + act.length + '줄</small></h2>' + (act.length ? '<ul class="lines">' + act.slice(0, 12).map(li).join('') + '</ul>' + (act.length > 12 ? '<details><summary>나머지 ' + (act.length - 12) + '줄</summary><ul class="lines">' + act.slice(12).map(li).join('') + '</ul></details>' : '') : '<p class="empty">딸린 줄이 없습니다 · 진행되면 저절로 채워집니다</p>') + (idle.length ? '<details><summary>멈추거나 정하지 않은 것 ' + idle.length + '줄</summary><ul class="lines">' + idle.map(li).join('') + '</ul></details>' : '') + '</section>';
}
// ---- 2 맥Claude
function viewMacPage(rows, hq, at) {
  const {card} = mk(rows, hq), r = jobs(hq).find(x => x.id === 'plan'), w = arr(hq, '작업자').find(x => x['작업자'] === '맥Claude'), G = rows.filter(x => /^plan-0[2-9]$/.test(x.id)), K = arr(hq, '맥').filter(x => x['작업자'] === '맥Claude'), lim = arr(hq, '한도').find(x => /맥 ?Claude/.test(x['작업자']));
  paint(hq, at, pageHead('맥Claude', '전략기획실 — 무엇을 언제까지 하고 어디까지 왔나', r ? st4(jobState(r)) : '') +
    (w ? '<p class="call c-stop"><b>지금</b>' + T(w['막힘'] || w['지금묶음'] || '미확인') + '<span>다음 · ' + T(w['다음'] || '미확인') + '</span></p>' : '') +
    '<section class="layer"><h2>갈래 다섯 <small>갈래마다 다음에 낼 것과 지금</small></h2><div class="jobs c3">' + G.map(x => { const c = card[x.id] || {};
      return '<div class="job j-' + (c['걸림'] ? 'stop' : 'run') + '"><div class="job-h"><b>' + T(x['할일']).replace('전략기획실 ', '') + '</b>' + st4(c['걸림'] ? '멈춤' : x['상태']) + '</div><p class="job-g">' + T(c['끝꼴'] || x['다음걸음'] || '목표 미확인') + '</p><p class="job-d">' + dday(x['기한']) + (c['걸림'] ? '<span class="why2 w-stop">' + T(c['걸림']) + '</span>' : '') + '</p><p class="did"><span>한 것</span>' + T(c['지금'] || '미확인') + '</p></div>'; }).join('') + (G.length ? '' : '<p class="empty">갈래 줄이 없습니다</p>') + '</div></section>' +
    '<section class="card"><h2>계획 · 실행 · 달성</h2>' + (K.length ? '<ul class="lines">' + K.map(k => '<li><span class="l-d">' + (k['기한'] ? due(k['기한']).html : '<span class="mut">날 미정</span>') + '</span><div><b>' + T(k['무엇']) + '</b><small>' + st4(k['상태']) + '<em>' + T(k['갈래']) + '</em>' + (k['막힘'] ? '<em class="stuck">' + T(k['막힘']) + '</em>' : '') + '</small></div><div class="l-p">' + bar(N(k['달성수']), N(k['계획수']), k['단위'], '달성') + '</div></li>').join('') + '</ul>' : '<p class="empty">맥Claude 가 채울 자리 · 아직 받은 줄이 없습니다</p>') + '</section>' +
    planHtml(hq, '맥') + histMini(hq, 'a:plan', '맥Claude 누적 기록') + (r ? linkedHtml(r, rows, hq) : '') + (lim ? '<section class="card"><h2>한도</h2><p class="job-g">' + T(lim['한도'] || '미확인') + '</p><p class="note">다시 여는 때 · ' + T(lim['다시여는때'] || '미확인') + ' · 이어받는 이 · ' + T(lim['이어받는이'] || '미확인') + '</p></section>' : '') + more([['#m', '맥 작업 표'], ['#p=plan', '전략 진척 줄'], ['#w=' + encodeURIComponent('맥Claude'), '맥Claude 이력']]));
}
// ---- 3 문항 만들기 — 공정 띠
const STEPS = [
  {n: '재료 고르기', k: /^재료/, d: '무슨 문항을 얼마나 지을지 정함'},
  {n: '꾸러미 짓기', k: /^꾸러미/, d: '원문항과 지시를 한 폴더로 묶어 올림'},
  {n: '문항 짓기', k: /^짓기/, s: ['제작'], q: true, d: '원문항을 바꿔 새 문항과 풀이를 지음'},
  {n: '거두고 검사', k: /^수거/, s: ['수거'], d: '지은 것을 거두어 빠짐과 꼴을 검사'},
  {n: '따로 풀어 보기', k: /^가림/, s: ['가림', '둘째눈'], d: '답을 가린 채 다른 이가 다시 풀어 봄'},
  {n: '눈으로 검사', k: /^눈검/, s: ['문제지면', '눈검'], d: '시험지 모양으로 보고 오류를 찾음'},
  {n: '답 맞추기', k: /^대조/, s: ['정식C3', '대조', '보호답'], d: '따로 푼 답과 처음 답이 같은지 맞춤'},
  {n: '정식 해설', k: /^정식 해설/, s: ['정식C4', '해설지면'], d: '학생에게 낼 해설을 짓고 검토'},
  {n: '등재', k: /^등재/, g: 't01', d: '통과한 문항을 문항 은행에 올림'},
  {n: '홈페이지 연결', k: /^홈페이지/, g: 't02', d: '올린 문항이 손님 화면에 보이게 이음'},
  {n: '형 눈판정', k: /^샘플/, d: '표본을 형이 눈으로 직접 봄'}];
const SIDE = [{n: '문제집 지도', k: /^문제집/, d: '시중 문제집의 유형 차례를 옮김', j: 'atlas'}, {n: '고침과 그림', k: /^수정/, d: '흠 있는 문항을 고치고 그림을 새로 그림', j: 'repair'}];
const shortWho = v => String(v || '').replace(/\(.*?\)/g, '').replace('s2 센터', 'S2 센터').trim();
function stepVal(x, hq) {
  const S = hq['통계'] || {}, d = ISO(today()), A = (S['단계'] || []).filter(r => r['날짜'] === d && (x.s || []).includes(r['단계'])), sum = (k, u) => { const L = A.filter(r => r['단위'] === u && isNum(r[k])); return L.length ? L.reduce((a, r) => a + +r[k], 0) : null; };
  const own = arr(hq, '걸음담당').find(r => x.k.test(r['걸음'])) || {}, v = {own: shortWho(own['임자']), done: sum('끝남', '묶음'), doneQ: sum('끝남', '문항'), wait: sum('쌓임', '묶음'), waitQ: sum('쌓임', '문항'), u: '묶음'};
  const old = !S['지은때'] || now() - Date.parse(S['지은때']) > 12 * H;
  if (x.q) { const Q = arr(hq, '대기줄').filter(q => q['상태'] === '대기'), n = Q.filter(q => isNum(q['지을수'])).reduce((a, q) => a + +q['지을수'], 0); if (Q.length) { v.waitT = num(Q.length) + '폴더'; v.waitS = num(n) + '줄'; } }
  v.s = x.s && !old && v.done !== null ? (v.done === 0 && v.wait > 0 ? '멈춤' : v.wait > v.done ? '느림' : v.done > 0 ? '돎' : '미확인') : x.s && !old && v.wait > 0 ? '멈춤' : '미확인';
  if (x.g) { const g = arr(hq, '목표').find(y => y['목표id'] === x.g) || {}, j = jobs(hq).find(y => y['원천'] === '목표:' + x.g); v.done = N(g['오늘']); v.u = '문항'; v.cum = N(g['누계']); v.cap = N(g['목표수']); v.s = j ? jobState(j) : '미확인'; }
  if (x.j) { const j = jobs(hq).find(y => y.id === x.j); v.s = j ? jobState(j) : '미확인'; }
  return v;
}
function stepCard(x, i, hq, worst) {
  const v = stepVal(x, hq), un = '<em>미확인</em>';
  return '<li class="step j-' + (SK[v.s] || 'unk') + (worst ? ' worst' : '') + '"><div class="step-h"><i>' + (i === null ? '＋' : i + 1) + '</i><b>' + esc(x.n) + '</b></div><p class="step-d">' + esc(x.d) + '</p><p class="step-o">' + (esc(v.own) || '맡은 이 미확인') + '</p>' +
    '<dl>' + (x.g ? '<div><dt>오늘 끝</dt><dd>' + (v.done === null ? un : num(v.done)) + '</dd></div><div><dt>지금까지</dt><dd>' + (v.cum === null ? un : num(v.cum)) + (v.cap ? '<small>/ ' + num(v.cap) + '</small>' : '') + '</dd></div>' :
      '<div><dt>오늘 끝</dt><dd>' + (v.done === null ? un : num(v.done) + '<small>' + v.u + '</small>') + '</dd></div><div><dt>기다림</dt><dd>' + (v.waitT ? v.waitT.replace('폴더', '<small>폴더</small>') : v.wait === null ? un : num(v.wait) + '<small>' + v.u + '</small>') + '</dd></div>') + '</dl>' + st4(v.s) + '</li>';
}
const PROD = /^(dot\d|승열|Grok|그록|상요|s2 센터|s1$|s2gpt)/;
function workerCards(hq, f) {
  const W = arr(hq, '작업자').filter(w => !f || f.test(w['작업자'])).map(w => ({w, s: workerState(w)})).sort((a, b) => a.s[2] - b.s[2]), q = {stop: '멈춤', run: '돎', late: '느림', unk: '미확인'};
  return W.length ? '<div class="wcs">' + W.map(({w, s}) => { const m = arr(hq, '참여').filter(r => r['작업자'] === w['작업자'] && r['날짜'] === ISO(today())), n = m.length ? sumK(m, '끝낸묶음') : null;
    return '<a class="wc j-' + (SK[q[s[1]]] || 'unk') + '" href="' + esc(href('w', w['작업자'])) + '"><div class="job-h"><b>' + esc(w['작업자']) + '</b>' + st4(q[s[1]] || '미확인') + '</div><p>' + T(w['줄기'] || '하는 일 미확인') + '</p><p class="mut2">오늘 끝 ' + (n === null ? '미확인' : num(n) + '묶음') + '</p></a>'; }).join('') + '</div>' : '<p class="empty">작업자 자료 없음</p>';
}
function queueBars(hq) {
  const Nq = qNames(hq); if (!Nq.length) return '<p class="empty">대기줄 자료 없음</p>';
  return '<div class="qb">' + Nq.map(n => { const L = qOf(hq, n), c = k => qCnt(L, k), seg = [['끝', 'fin'], ['잡음', 'run'], ['넘김', 'slow'], ['대기', 'plan'], ['미확인', 'unk']].filter(x => c(x[0]));
    return '<div><p><b>' + esc(n) + '</b><span>폴더 ' + L.length + '</span></p><span class="seg">' + seg.map(x => '<i class="gb-' + x[1] + '" style="flex:' + c(x[0]) + '" title="' + x[0] + ' ' + c(x[0]) + '"></i>').join('') + '</span><p class="mut2">' + seg.map(x => x[0] + ' ' + c(x[0])).join(' · ') + '</p></div>'; }).join('') + '</div>';
}
function flowDays(hq) {
  const A = (hq['통계'] || {})['단계'] || [], days = [...new Set(A.map(r => r['날짜']))].sort().slice(-3), S = STEPS.filter(x => x.s), val = (x, d) => { const L = A.filter(r => r['날짜'] === d && x.s.includes(r['단계']) && r['단위'] === '묶음' && isNum(r['끝남'])); return L.length ? L.reduce((a, r) => a + +r['끝남'], 0) : null; };
  const mx = Math.max(1, ...S.flatMap(x => days.map(d => val(x, d) || 0)));
  if (!days.length) return '<p class="empty">통계 자료 없음</p>';
  return '<div class="fd" style="--n:' + days.length + '"><span></span>' + days.map(d => '<b>' + esc(d.slice(5)) + (d === ISO(today()) ? ' 오늘' : '') + '</b>').join('') + S.map(x => '<span>' + esc(x.n) + '</span>' + days.map(d => { const v = val(x, d); return '<div><i style="width:' + (v === null ? 0 : (70 * v / mx).toFixed(1)) + '%"></i><small>' + (v === null ? '미확인' : num(v)) + '</small></div>'; }).join('')).join('') + '</div>';
}
function subjBars(hq) {
  return '<div class="subj">' + SUBJ.map(s => '<a href="' + esc(href('s', s)) + '"><b>' + esc(s) + '</b>' + KIND.map(g => { const L = arr(hq, '생산').filter(r => r['과목'] === s && r['갈래'] === g), r = L[0] || {}; const n = N(r['지금수']), t = N(r['목표수']); return '<div class="sb"><span>' + (g === '모의4점' ? '모의 4점' : esc(g)) + '</span><span class="bar' + (n === null || !t ? ' none' : '') + '"><i style="width:' + (n !== null && t ? Math.min(100, 100 * n / t) : 0) + '%"></i></span><small>' + (n === null ? '미확인' : num(n)) + ' / ' + (t === null ? '미정' : num(t)) + '</small></div>'; }).join('') + '</a>').join('') + '</div>';
}
function viewLine(rows, hq, at) {
  const V = STEPS.map(x => ({x, v: stepVal(x, hq)})), b = V.filter(o => o.x.s && o.v.wait > 0).sort((a, c) => c.v.wait - a.v.wait)[0], S = hq['통계'] || {}, r = jobs(hq).find(x => x.id === 'line'), {card} = mk(rows, hq);
  paint(hq, at, pageHead('문항 만들기', '원문항 하나가 손님 화면에 오르기까지 — 어떤 걸음으로 가고 지금 어디가 막혔나', '<span class="made">수를 센 때 ' + (S['지은때'] ? esc(KST(S['지은때'])) : '미확인') + (S['지은때'] && now() - Date.parse(S['지은때']) > H ? ' · 낡음' : '') + '</span>') +
    (b ? '<p class="call c-' + SK[b.v.s] + '"><b>지금 가장 많이 쌓인 걸음</b>' + esc(b.x.n) + ' — ' + num(b.v.wait) + '묶음' + (b.v.waitQ ? '(아는 것만 ' + num(b.v.waitQ) + '문항)' : '') + '이 기다림 · 오늘 끝 ' + (b.v.done === null ? '미확인' : num(b.v.done) + '묶음') + (r && r['할것1'] ? '<span>풀 일 · ' + who(r['누가1']) + T(r['할것1']) + '</span>' : '') + '</p>' : '') +
    '<section class="card"><h2>공정 <small>왼쪽에서 오른쪽으로 · 둘째 줄로 이어짐</small></h2><ol class="steps">' + STEPS.map((x, i) => stepCard(x, i, hq, b && b.x === x)).join('') + '</ol><h3 class="sideh">곁에서 도는 일</h3><ol class="steps side">' + SIDE.map(x => stepCard(x, null, hq)).join('') + '</ol></section>' +
    '<section class="card"><h2>과목마다 목표와 지금 <small>문항 수 · 빗금 = 미확인 · 누르면 그 과목</small></h2>' + subjBars(hq) + '</section>' + planHtml(hq, '문항', '세부 계획') +
    '<div class="two-l"><section class="card"><h2>걸음마다 끝낸 묶음 <small>지난 사흘</small></h2>' + flowDays(hq) + '</section><section class="card"><h2>대기줄 <small>다음에 지을 폴더</small></h2>' + queueBars(hq) + '</section></div>' +
    '<section class="card"><h2>작업자 오늘</h2>' + workerCards(hq, PROD) + '</section>' + histMini(hq, 'a:line', '문항 만들기 누적 기록') + (r ? linkedHtml(r, rows, hq) : '') + more([['#f', '날짜표와 마무리할 것'], ['#q', '대기줄 폴더'], ['#prod', '통계 표'], ['#p=prod', '생산 진척 줄'], ['#people', '작업자 이력 · 기록 · 참여']]));
}
// ---- 4 딸깍 교재
const hyHtml = L => { const D = L.filter(x => x['상태'] === '끝'), W = L.filter(x => x['상태'] !== '끝'); return L.length ? '<div class="two-l"><section class="card"><h2>형이 정한 것 <small>' + D.length + '</small></h2><ul class="todo">' + D.map(x => '<li>' + who('형') + '<span>' + T(x['무엇']) + '</span></li>').join('') + '</ul></section><section class="card"><h2>형 답을 기다리는 것 <small>' + W.length + '</small></h2><ul class="todo">' + W.map(x => '<li>' + who('형') + '<span>' + T(x['무엇']) + '</span></li>').join('') + '</ul></section></div>' : ''; };
const DDAL_USE = ['단원과 조건 고르기', '재료 찾기', '모자란 것 보고 고르기', '교재 조립', '미리 보기', 'PDF 받기'];
function viewDdal(rows, hq, at) {
  const {card} = mk(rows, hq), r = jobs(hq).find(x => x.id === 'ddal'), L = arr(hq, '세부').filter(x => x['쪽'] === '딸깍'), G = [...new Set(L.map(x => x['갈래']))], me = [];
  const gs = g => { const X = L.filter(x => x['갈래'] === g), late = X.some(x => x['상태'] !== '끝' && dayNo(x['까지']) !== null && dayNo(x['까지']) < today()); return X.some(x => x['상태'] === '멈춤') ? '멈춤' : late || X.some(x => x['상태'] === '늦음') ? '느림' : X.some(x => x['상태'] === '돎') ? '돎' : X.every(x => x['상태'] === '끝') ? '끝' : X.every(x => x['상태'] === '예정') ? '예정' : '미확인'; };
  paint(hq, at, pageHead('딸깍 교재', '선생님이 주문하면 교재를 자동으로 만들어 주는 서비스 — 12-15 유료까지 어느 걸음이 됐나', r ? dday(r['기한']) : '') +
    '<section class="card"><h2>선생님이 쓰는 차례</h2><ol class="use">' + DDAL_USE.map(x => '<li>' + x + '</li>').join('') + '</ol></section>' + (r ? jobHead(r, rows, hq, card) : '') +
    (() => { const X = L.filter(x => isNum(x['목표수']) || isNum(x['실제수'])); return X.length ? '<section class="layer"><h2>얼마나 왔나 <small>본부가 장부와 맞댄 값</small></h2><div class="jobs c3 slim">' + X.map(x => '<div class="job j-' + (SK[x['상태']] || 'unk') + '"><div class="job-h"><b>' + T(x['무엇']) + '</b>' + st4(x['상태']) + '</div>' + bar(N(x['실제수']), N(x['목표수']), x['단위'], '끝낸 수') + (x['막힘'] ? '<p class="job-d"><span class="why2 w-slow">' + T(x['막힘']) + '</span></p>' : '') + '</div>').join('') + '</div></section>' : ''; })() + hyHtml(L.filter(x => x['갈래'] === '형 결정')) + (G.filter(g => g !== '형 결정' && g !== '계획').length ? '<section class="layer"><h2>갈래마다 <small>끝낸 계획 줄</small></h2><div class="jobs c3 slim">' + G.filter(g => g !== '형 결정' && g !== '계획').map(g => { const X = L.filter(x => x['갈래'] === g), f = X.filter(x => x['상태'] === '끝').length, nx = X.filter(x => x['상태'] !== '끝').sort((a, b) => (dayNo(a['까지']) ?? 1e9) - (dayNo(b['까지']) ?? 1e9))[0]; return '<div class="job j-' + (SK[gs(g)] || 'unk') + '"><div class="job-h"><b>' + esc(g) + '</b>' + st4(gs(g)) + '</div>' + bar(f, X.length, '줄', '끝낸 계획') + (nx ? '<div class="do"><span>다음</span><ul class="todo"><li>' + who(nx['누가']) + '<span>' + T(nx['무엇']) + ' · ' + esc(nx['까지']) + '</span></li></ul></div>' : '') + '</div>'; }).join('') + '</div></section>' : '') +
    planHtml(hq, '딸깍', '세부 계획 12-01 ~ 12-15') + histMini(hq, 'a:ddal', '딸깍 교재 누적 기록') + (r ? linkedHtml(r, rows, hq) : '') + more([['#p=teach', '교재 진척 줄'], ['#p=book', '판매용 교재 줄'], ['#a=theory', '이론은행']]));
}
// ---- 5 눈판정
function viewJudge(rows, hq, at) {
  const L = arr(hq, '세부').filter(r => r['쪽'] === '눈판정'), see = L.filter(r => r['갈래'] === '볼 것'), x = rows.find(r => r.id === 'item-04'), c = ONLY ? null : mk(rows, hq).card['item-04'];
  paint(hq, at, pageHead('눈판정', '지금 눈으로 볼 것이 무엇이고 어디서 여나', '<a class="btn" href="/work/judge/">눈판정대 열기</a>') +
    (x && !ONLY ? '<p class="call c-unk"><b>보는 양</b>' + T(x['다음걸음'] || '미확인') + (c && c['지금'] ? '<span>' + T(c['지금']) + '</span>' : '') + '</p>' : '') +
    '<section class="layer"><h2>볼 것 <small>' + see.length + '</small></h2><div class="jobs c3 slim">' + (see.length ? see.map(r => '<div class="job j-' + (SK[r['상태']] || 'unk') + '"><div class="job-h"><b>' + T(r['무엇']) + '</b>' + st4(r['상태']) + '</div>' + (isNum(r['목표수']) ? bar(N(r['실제수']), N(r['목표수']), r['단위'], '본 수') : '') + '<p class="job-d">' + dday(r['까지']) + '</p><p class="did"><span>판정</span>' + (r['상태'] === '끝' ? '봄 · 결과는 눈판정대' : '아직 · 눈판정대에서') + '</p></div>').join('') : '<p class="empty">아직 올라온 볼 것이 없습니다</p>') + '</div></section>' +
    (ONLY ? '' : planHtml(hq, '눈판정', '눈판정 준비와 볼 것') + more([['#p=judge', '눈판정 진척 줄'], ['#log', '점검 기록']])));
}
// ---- 6 다른 작업
function viewJobs(rows, hq, at) {
  const {card} = mk(rows, hq), J = jobs(hq), own = ['#mac', '#line', '#ddal'], L = J.filter(r => ['상품', '창고', '공정', '받침'].includes(r['층']) && !own.includes(r['쪽'])), W = J.filter(r => r['층'] === '대기');
  paint(hq, at, pageHead('다른 작업', '담당자가 자기 작업의 계획과 한 것 · 할 것을 보는 곳 — 누르면 그 작업의 쪽') + '<div class="jobs c3">' + L.map(r => jobCard(r, rows, hq, card)).join('') + '</div>' +
    (W.length ? '<p class="waits"><b>아직 안 도는 작업 · 작업판에 층과 목표를 적으면 카드와 쪽이 생김</b>' + W.map(r => '<span>' + esc(r['작업']) + '</span>').join('') + '</p>' : ''));
}
function viewJob(rows, hq, at, id) {
  const r = jobs(hq).find(x => x.id === id), {card} = mk(rows, hq);
  if (!r) return shell(hq, at, '없는 작업', '<p class="empty">이 작업을 찾지 못했습니다(미확인)</p>');
  shell(hq, at, esc(r['작업']) + ' <small>' + T(r['무엇']) + '</small>', (r['층'] === '대기' ? '<p class="empty">아직 안 도는 작업 · 목표와 날이 정해지면 채워집니다</p>' : jobHead(r, rows, hq, card)) + planHtml(hq, id) + histMini(hq, 'a:' + id, '이 작업의 누적 기록') + linkedHtml(r, rows, hq));
}
// ---- 7 작업자 이력
function viewPeople(rows, hq, at) {
  const S = (hq['통계'] || {})['작업자'] || [], P = arr(hq, '참여'), W = arr(hq, '작업자').map(w => ({w, s: workerState(w)})), T0 = ISO(today()), days = [...new Set([...S.map(r => r['날짜']), ...P.map(r => r['날짜'])])].sort().slice(-7).reverse();
  const names = [...new Set([...W.map(o => o.w['작업자']), ...S.map(r => r['작업자']), ...P.map(r => r['작업자'])])].filter(n => n && n !== '미확인');
  const v = (n, d) => { const a = S.filter(r => r['작업자'] === n && r['날짜'] === d), p = P.filter(r => r['작업자'] === n && r['날짜'] === d), m = a.length ? sumK(a, '끝낸묶음') : p.length ? sumK(p, '끝낸묶음') : null, q = hasK(a, '끝낸문항') ? sumK(a, '끝낸문항') : hasK(p, '끝낸줄') ? sumK(p, '끝낸줄') : null; return {m, q}; };
  const mx = Math.max(1, ...names.flatMap(n => days.map(d => v(n, d).m || 0))), tot = n => days.reduce((a, d) => a + (v(n, d).m || 0), 0), c = k => W.filter(o => ({stop: '멈춤', run: '돎', late: '느림'}[o.s[1]] || '미확인') === k).length;
  const order = names.sort((a, b) => tot(b) - tot(a) || a.localeCompare(b)), known = order.filter(n => days.some(d => v(n, d).m !== null)), unk = order.filter(n => !known.includes(n));
  paint(hq, at, pageHead('작업자 이력', '누가 날마다 얼마나 했나 · 지금 누가 멈췄나 — 이름을 누르면 그 사람의 이력', '<div class="sum-v">' + ['돎', '느림', '멈춤', '미확인'].map(k => '<span class="st-' + SK[k] + '"><b>' + c(k) + '</b>' + k + '</span>').join('') + '</div>') +
    '<div class="two-l"><section class="card"><h2>누적 · 작업자와 창마다 <small>누르면 그 작업자의 날마다 기록</small></h2>' + rankBars(histRows(hq), '작업자', k => k, k => '#h=' + encodeURIComponent('w:' + k), null, 12) + '</section>' + histMini(hq, '', '작업 누적 기록') + '</div>' +
    '<section class="card"><h2>문항 생산 · 날마다 끝낸 양 <small>큰 수 = 묶음(걸음마다 셈) · 작은 수 = 문항</small></h2>' + (known.length ? '<div class="hm"><div class="hm-r hm-h" style="--n:' + days.length + '"><span></span>' + days.map(d => '<b>' + esc(d.slice(5)) + (d === T0 ? ' 오늘' : '') + '</b>').join('') + '</div>' + known.map(n => '<a class="hm-r" style="--n:' + days.length + '" href="' + esc(href('w', n)) + '"><span><b>' + esc(n) + '</b></span>' + days.map(d => { const x = v(n, d); return '<div' + (x.m === null ? ' class="none"' : '') + '><i style="width:' + (x.m ? Math.max(3, 100 * x.m / mx).toFixed(1) : 0) + '%"></i><b>' + (x.m === null ? '기록 없음' : num(x.m)) + '</b>' + (x.q === null ? '' : '<small>' + num(x.q) + '</small>') + '</div>'; }).join('') + '</a>').join('') + '</div>' : '<p class="empty">기록 없음</p>') + (unk.length ? '<p class="waits"><b>장부에 글이 없는 이(미확인)</b>' + unk.map(n => '<a href="' + esc(href('w', n)) + '">' + esc(n) + '</a>').join('') + '</p>' : '') + '</section>' +
    '<section class="card"><h2>오늘 일한 시간대 <small>0시 ~ 23시</small></h2>' + (() => { const L = [...new Set(P.filter(r => r['날짜'] === T0).map(r => r['작업자']))]; return L.length ? '<div class="hrs">' + L.map(n => { const on = new Set(P.filter(r => r['날짜'] === T0 && r['작업자'] === n).flatMap(r => String(r['시간대']).split(' '))); return '<a href="' + esc(href('w', n)) + '"><b>' + esc(n) + '</b><span>' + [...Array(24)].map((_, h) => '<i class="' + (on.has(String(h).padStart(2, '0')) ? 'on' : '') + '" title="' + h + '시"></i>').join('') + '</span></a>'; }).join('') + '<p aria-hidden="true"><b></b><span class="ax"><em>0시</em><em>6시</em><em>12시</em><em>18시</em><em>23시</em></span></p></div>' : '<p class="empty">오늘 기록 없음</p>'; })() + '</section>' +
    '<section class="card"><h2>지금 상태</h2>' + workerCards(hq) + '</section>' + more([['#hist', '누적 기록(11월부터 날마다)'], ['#wnow', '상태 표'], ['#g', '작업 기록(묶음마다)'], ['#e', '참여와 효율'], ['#t', '작업 계획'], ['#d', '담당과 한도']]));
}
// ==== 1202a 누적 기록(형 12-02 「12월 1일과 11월 포함해서 작업 누적 기록」) — 월 → 날 → 작업 · 작업자 ====
// 원천 = 누적기록짓기.py(ops 커밋 · 발행기 장부와 통계 · 본부 대장 · 진행 기록). 건 = 그 원천의 한 줄(커밋 하나 · 대장 한 줄 · 묶음 하나). 줄이 없는 날 = 「미확인」(0 이 아님).
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const LAYC = {'상품': 'c-prd', '창고': 'c-sto', '공정': 'c-pro', '받침': 'c-sup'};
const histRows = hq => arr(hq, '누적');
const histDays = hq => { const a = dayNo(String((hq['누적주'] || {})['부터'] || '2026-11-01').slice(5)) ?? dayNo('11-01'), L = []; for (let d = today(); d >= a; d--) L.push(ISO(d)); return L; };
const jobName = (hq, id) => (jobs(hq).find(x => x.id === id) || {})['작업'] || (id === 'admin' ? '관리와 지휘' : id);
const jobLay = (hq, id) => LAYC[(jobs(hq).find(x => x.id === id) || {})['층']] || 'c-sup';
const jobHref = (hq, id) => (jobs(hq).find(x => x.id === id) || {})['쪽'] || '#a=' + id;
const histF = f => { const m = /^([aw]):(.+)$/.exec(f || ''); return m ? {k: m[1], v: m[2], ok: r => (m[1] === 'a' ? r['작업'] : r['작업자']) === m[2]} : {k: '', v: '', ok: () => true}; };
const nK = (L, k) => L.reduce((a, r) => a + (isNum(r[k]) ? +r[k] : 0), 0);
// 달력 한 달 — 칸 = 하루 · 진하기 = 건수 · 빗금 = 원천 줄 없음(미확인)
function histCal(days, byDay, mx, link) {
  const months = [...new Set(days.map(d => d.slice(0, 7)))].sort().reverse();
  return '<div class="cal-w">' + months.map(mo => { const D = days.filter(d => d.slice(0, 7) === mo).sort(), first = new Date(D[0] + 'T00:00:00Z').getUTCDay(), lead = (first + 6) % 7;
    const cells = [...Array(lead)].map(() => '<i class="pad"></i>').concat(D.map(d => { const v = byDay[d] || 0, lv = v ? Math.min(4, 1 + Math.floor(3.999 * v / mx)) : 0, t = d.slice(5) + ' · ' + (v ? num(v) + '건' : '미확인');
      return '<a class="cd ' + (v ? 'lv' + lv : 'none') + (d === ISO(today()) ? ' now' : '') + '" href="' + esc(link(d)) + '" title="' + t + '"><span>' + (+d.slice(8)) + '</span></a>'; }));
    return '<div class="cal"><p><b>' + (+mo.slice(5)) + '월</b><small>' + D.filter(d => byDay[d]).length + ' / ' + D.length + '날 기록</small></p><div class="cal-h">' + ['월', '화', '수', '목', '금', '토', '일'].map(x => '<em>' + x + '</em>').join('') + '</div><div class="cal-g">' + cells.join('') + '</div></div>'; }).join('') + '</div><p class="cal-k"><span><i class="cd lv1"></i><i class="cd lv2"></i><i class="cd lv3"></i><i class="cd lv4"></i> 많을수록 진함</span><span><i class="cd none"></i> 원천 줄 없음 = 미확인</span></p>';
}
// 가로 막대 순위(작업마다 · 작업자마다)
const rankBars = (L, key, label, href, cls, max) => { const m = {}; for (const r of L) m[r[key]] = (m[r[key]] || 0) + (+r['건수'] || 0); const K = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, max || 12), mx = Math.max(1, ...K.map(k => m[k]));
  return K.length ? '<div class="rk">' + K.map(k => '<a href="' + esc(href(k)) + '"><span>' + esc(label(k)) + '</span><i class="' + (cls ? cls(k) : '') + '" style="width:' + Math.max(2, 100 * m[k] / mx).toFixed(1) + '%"></i><b>' + num(m[k]) + '</b></a>').join('') + '</div>' : '<p class="empty">기록 없음</p>'; };
// 작은 판(작업 쪽 · 작업자 쪽 · 작업자 이력 쪽에 붙음)
function histMini(hq, f, title) {
  const F = histF(f), L = histRows(hq).filter(F.ok), days = histDays(hq), by = {}; for (const r of L) by[r['날짜']] = (by[r['날짜']] || 0) + (+r['건수'] || 0);
  const mx = Math.max(1, ...Object.values(by)), has = days.filter(d => by[d]).length, go = '#h=' + encodeURIComponent(f || 'all');
  return '<section class="card hist-mini"><div class="hm-top"><h2>' + (title || '누적 기록') + ' <small>' + esc(days[days.length - 1].slice(5)) + ' ~ 오늘 · 기록 있는 날 ' + has + ' / ' + days.length + ' · ' + num(nK(L, '건수')) + '건</small></h2><a class="btn" href="' + esc(go) + '">날마다 펼쳐 보기 →</a></div>' +
    (L.length ? histCal(days, by, mx, d => '#h=' + encodeURIComponent((f || 'all') + '@' + d)) : '<p class="empty">아직 모은 기록이 없습니다(미확인)</p>') + '</section>';
}
// 하루 안: 작업마다 → 작업자마다
function histDay(hq, L) {
  const J = {}; for (const r of L) (J[r['작업']] = J[r['작업']] || []).push(r);
  return Object.keys(J).sort((a, b) => nK(J[b], '건수') - nK(J[a], '건수')).map(j => { const P = {}; for (const r of J[j]) { const o = P[r['작업자']] || (P[r['작업자']] = {'작업자': r['작업자'], '건수': 0, '수': '', '단위': '', 갈: [], 무: [], 원: []}); o['건수'] += +r['건수'] || 0; if (isNum(r['수'])) { o['수'] = String((+o['수'] || 0) + +r['수']); o['단위'] = r['단위']; } if (!o.갈.includes(r['갈래'])) o.갈.push(r['갈래']); if (r['무엇']) o.무.push(r['무엇']); o.원.push(r['원천']); }
    const R = Object.values(P).map(o => ({...o, '갈래': o.갈.join(' · '), '무엇': o.무.join(' · '), '원천': [...new Set(o.원)].join(' · ')})).sort((a, b) => b['건수'] - a['건수']);
    return '<div class="hd-j"><p class="hd-jh"><i class="dot ' + jobLay(hq, j) + '"></i><a href="' + esc(jobHref(hq, j)) + '"><b>' + esc(jobName(hq, j)) + '</b></a><small>' + num(nK(R, '건수')) + '건' + (hasK(R, '수') ? ' · ' + num(nK(R, '수')) + ' ' + esc(R.find(r => r['단위'])?.['단위'] || '') : '') + '</small></p><ul>' +
      R.map(r => '<li><a class="hw" href="' + esc(href('w', r['작업자'])) + '">' + esc(r['작업자']) + '</a><span class="hg">' + esc(r['갈래']) + '</span><b>' + num(r['건수']) + '건' + (isNum(r['수']) ? '<small> · ' + num(r['수']) + ' ' + esc(r['단위']) + '</small>' : '') + '</b><span class="hwhat">' + T(r['무엇']) + '</span><span class="src">' + esc(r['원천']) + '</span></li>').join('') + '</ul></div>'; }).join('');
}
function viewHist(rows, hq, at, arg) {
  const [f0, open] = String(arg || '').split('@'), f = f0 === 'all' ? '' : f0, F = histF(f), A = histRows(hq), L = A.filter(F.ok), days = histDays(hq), Z = hq['누적주'] || {};
  const by = {}; for (const r of L) (by[r['날짜']] = by[r['날짜']] || []).push(r);
  const tot = {}; for (const d in by) tot[d] = nK(by[d], '건수');
  const mx = Math.max(1, ...Object.values(tot)), has = days.filter(d => by[d]), ppl = new Set(L.map(r => r['작업자'])).size, jb = new Set(L.map(r => r['작업'])).size;
  const fl = F.k ? '<p class="fchip">' + (F.k === 'a' ? '작업 · ' + esc(jobName(hq, F.v)) : '작업자 · ' + esc(F.v)) + ' 만 보는 중 <a href="#h=all">✕ 모두 보기</a></p>' : '';
  const openDay = open || has[0];
  const months = [...new Set(days.map(d => d.slice(0, 7)))].sort().reverse();
  const srcs = Object.entries(Z['원천'] || {}).map(([k, v]) => '<span>' + esc(k) + ' <b>' + num(v['날수']) + '날</b><small> ' + esc(String(v['첫날']).slice(5)) + ' ~ ' + esc(String(v['끝날']).slice(5)) + '</small></span>').join('');
  shell(hq, at, '누적 기록 <small>11월부터 오늘까지 · 날마다 어떤 작업을 누가 했나</small>', fl +
    '<section class="kpi">' + [['기록 있는 날', has.length + '<small> / ' + days.length + '</small>'], ['미확인 날', String(days.length - has.length)], ['기록', num(nK(L, '건수')) + '<small>건</small>'], ['작업', jb + '<small>개</small>'], ['작업자 · 창', ppl + '<small>곳</small>']].map(x => '<div><span>' + x[0] + '</span><b>' + x[1] + '</b></div>').join('') + '</section>' +
    '<section class="card"><h2>달력 <small>날을 누르면 그날이 펼쳐짐</small></h2>' + histCal(days, tot, mx, d => '#h=' + encodeURIComponent((f || 'all') + '@' + d)) + '</section>' +
    '<div class="two-l"><section class="card"><h2>작업마다 쌓인 기록 <small>누르면 그 작업만</small></h2>' + rankBars(L, '작업', k => jobName(hq, k), k => '#h=' + encodeURIComponent('a:' + k), k => jobLay(hq, k), 16) + '</section>' +
    '<section class="card"><h2>작업자 · 창마다 <small>누르면 그 작업자만</small></h2>' + rankBars(L, '작업자', k => k, k => '#h=' + encodeURIComponent('w:' + k), null, 16) + '</section></div>' +
    months.map(mo => { const D = days.filter(d => d.slice(0, 7) === mo), n = D.reduce((a, d) => a + (tot[d] || 0), 0);
      return '<section class="card month"><details' + (mo === (openDay || '').slice(0, 7) ? ' open' : '') + '><summary><b>' + (+mo.slice(5)) + '월</b><span>기록 있는 날 ' + D.filter(d => by[d]).length + ' / ' + D.length + '</span><span>' + num(n) + '건</span></summary>' +
        D.map(d => { const R = by[d] || [], w = WD[new Date(d + 'T00:00:00Z').getUTCDay()];
          if (!R.length) return '<div class="hday none"><p><b>' + esc(d.slice(5)) + '</b><em>' + w + '</em><span class="mut">미확인 · 원천 줄 없음</span></p></div>';
          const J = {}; for (const r of R) J[r['작업']] = (J[r['작업']] || 0) + (+r['건수'] || 0); const JK = Object.keys(J).sort((a, b) => J[b] - J[a]);
          return '<details class="hday" id="d-' + d + '"' + (d === openDay ? ' open' : '') + '><summary><b>' + esc(d.slice(5)) + '</b><em>' + w + '</em><span class="seg">' + JK.map(j => '<i class="' + jobLay(hq, j) + '" style="flex:' + J[j] + '" title="' + esc(jobName(hq, j)) + ' ' + J[j] + '"></i>').join('') + '</span><strong>' + num(tot[d]) + '건</strong><small>' + JK.slice(0, 3).map(j => esc(jobName(hq, j))).join(' · ') + (JK.length > 3 ? ' 외 ' + (JK.length - 3) : '') + '</small></summary>' + histDay(hq, R) + '</details>'; }).join('') + '</details></section>'; }).join('') +
    '<details class="card srcbox"><summary>어디서 모았나 · 셈법</summary><p class="note">건 = 원천의 한 줄(올린 커밋 하나 · 본부 대장 한 줄 · 진행 기록 한 줄 · 문항 묶음 하나). 사람 이름 · 메일 · 학교 이름은 싣지 않음. 창 이름이 없는 커밋은 기계로만 가름(「다른 기계 창」은 미확인). 모은 때 ' + (Z['지은때'] ? esc(KST(Z['지은때'])) : '미확인') + '</p><p class="waits">' + (srcs || '<span>원천 미확인</span>') + '</p></details>');
  if (open) { const el = document.getElementById('d-' + open); if (el) { el.open = true; try { el.scrollIntoView({block: 'start'}); } catch {} } }
}
// 첫 쪽 맨 아래 한 줄 — 누적 기록으로 가는 문(지난 14일 막대)
function homeHist(hq) {
  const L = histRows(hq), days = histDays(hq), by = {}; for (const r of L) by[r['날짜']] = (by[r['날짜']] || 0) + (+r['건수'] || 0);
  const D = days.slice(0, 14).reverse(), mx = Math.max(1, ...D.map(d => by[d] || 0));
  return '<a class="card homehist" href="#hist"><div><b>작업 누적 기록</b><small>' + esc(days[days.length - 1].slice(5)) + ' ~ 오늘 · 기록 있는 날 ' + days.filter(d => by[d]).length + ' / ' + days.length + ' · ' + num(nK(L, '건수')) + '건</small></div><span class="spark">' + D.map(d => '<i class="' + (by[d] ? '' : 'none') + '" style="height:' + (by[d] ? Math.max(8, 100 * by[d] / mx).toFixed(0) : 100) + '%" title="' + d.slice(5) + ' ' + (by[d] ? by[d] + '건' : '미확인') + '"></i>').join('') + '</span><em>날마다 펼쳐 보기 →</em></a>';
}
// ---- 덧: 내가 할 것 · 더 보기
function viewMe(rows, hq, at) {
  const L = meRows(rows), t = today(), G = [['기한이 지났거나 오늘', x => x.d.n <= t], ['이틀 안', x => x.d.n > t && x.d.n <= t + 2], ['그 뒤', x => x.d.n > t + 2 && x.d.n < 1e9], ['날이 없는 것', x => x.d.n >= 1e9]];
  paint(hq, at, pageHead('내가 할 것', '내 답이나 손을 기다리는 것 — 급한 것부터', '<span class="made">' + L.length + '줄</span>') + G.map(([n, f]) => { const X = L.filter(f); return X.length ? '<section class="card"><h2>' + n + ' <small>' + X.length + '</small></h2><ul class="lines">' + X.map(x => '<li><span class="l-d">' + (x.r['기한'] ? x.d.html : '<span class="mut">날 미정</span>') + '</span><div><b>' + T(x.r['할일']) + '</b><small><em>' + T(x.r['다음걸음']) + '</em><span class="src">' + esc(x.r.id) + ' · ' + esc(x.r['근거']) + '</span></small></div></li>').join('') + '</ul></section>' : ''; }).join('') + more([['#due', '임자별 할 일과 날짜 줄']]));
}
const MORE = [['#hist', '누적 기록', '11월부터 날마다 · 작업마다 · 작업자마다'], ['#due', '일정과 임자별 할 일', '12-28 까지 날짜 줄 · 임자마다 할 일'], ['#today', '오늘 일어난 일', '오늘 한 일과 결정의 차례'], ['#log', '점검 기록', '날마다 본 것 · 판정 · 조치'], ['#d', '담당과 한도', '누가 무엇을 맡고 멈추면 누가 잇나'], ['#f', '공정 날짜표와 마무리', '걸음마다 날짜별 계획과 실제'], ['#q', '대기줄 폴더', '폴더마다 잡은 창과 끝난 수'], ['#prod', '생산 통계 표', '하루 수 · 단계별 · 작업자별'], ['#g', '작업 기록', '묶음마다 잡은 때와 끝난 때'], ['#e', '참여와 효율', '시간대 · 묶음당 시간'], ['#t', '작업 계획', '작업자마다 계획 대 실제'], ['#m', '맥 작업', '맥 쪽 계획 · 실행 · 달성']];
function viewMore(rows, hq, at) {
  paint(hq, at, pageHead('더 보기', '깊은 표와 기록을 찾을 때') + '<div class="jobs c3 slim">' + MORE.map(x => '<a class="job j-plan" href="' + x[0] + '"><div class="job-h"><b>' + x[1] + '</b></div><p class="job-g">' + x[2] + '</p></a>').join('') + '</div><p class="note">손 표 작업목표 = 옛 표 · 고치지 않음(첫 쪽은 작업판 하나가 정본)</p><section class="card"><h2>쪽마다 진척 줄</h2><p class="waits">' + PAGES.map(x => lnk('p', x[0], x[1])).join('') + '</p></section>');
}
// 바깥 작업자 길(?only=judge) — 안쪽 자료(company)를 부르지 않는다 · 서버가 외부 묶음만 주는 문(judge-view)은 맥GPT 몫
async function startJudge() {
  const show = J => { ST = {rows: [], hq: {'세부': Array.isArray(J['세부']) ? J['세부'] : [], '기준시각': J['기준시각'] || ''}, at: J.at || null}; route(); };
  if (window.HQ_JUDGE) return show(window.HQ_JUDGE);
  let token = ''; try { token = (window.DSAuth ? window.DSAuth.get() : localStorage.getItem('ds_tk')) || ''; } catch {}
  if (!token) return say('<a href="/auth/?next=' + encodeURIComponent(location.pathname + location.search) + '">홈페이지 회원으로 로그인</a>');
  try { const r = await call('judge-view', token); if (!r || !r.judge) return say('눈판정 자료가 아직 열리지 않았습니다', true); show({...r.judge, at: r.at}); }
  catch (e) { say(e.status === 403 ? '이 쪽을 볼 등급이 아닙니다' : '눈판정 쪽이 아직 열리지 않았습니다(서버 문 준비 중)', true); }
}
function viewWorker(rows, hq, at, name) {
  const plans = arr(hq, '계획').filter(p => p['작업자'] === name).sort(byDay), logs = arr(hq, '점검').filter(l => l['작업자'] === name).sort(byNew);
  const w = (hq['작업자'] || []).find(x => x['작업자'] === name), S = hq['통계'] || {}, st = (S['작업자'] || []).filter(r => r['작업자'] === name).sort((a, b) => String(b['날짜']).localeCompare(String(a['날짜'])) || rank(a['단계']) - rank(b['단계']));
  const part = k => plans.filter(p => span(p) === k);
  const units = {}; for (const p of plans) { const u = p['단위'] || '단위 미확인', o = units[u] || (units[u] = {plan: 0, act: 0, unk: 0}); o.plan += isNum(p['계획수']) ? +p['계획수'] : 0; if (isNum(p['실제수'])) o.act += +p['실제수']; else o.unk++; }
  const sum = Object.keys(units).map(u => '<b>' + esc(u) + '</b> 계획 ' + num(units[u].plan) + ' · 실제 ' + num(units[u].act) + (units[u].unk ? ' <span class="mut">(실제 미확인 ' + units[u].unk + '줄은 0 으로 안 셈)</span>' : '')).join('<br>');
  const ws = w ? (() => { const s = workerState(w); return '<div class="scroll"><table><thead><tr><th>상태</th><th>줄기</th><th>지금 묶음</th><th>마지막 산출</th><th>막힘</th><th>임자</th><th>다음</th><th>근거 · 적은 때</th></tr></thead><tbody><tr class="' + (s[1] === 'stop' ? 'hot' : '') + '"><td>' + badge(s[0], s[1]) + '</td><td>' + (esc(w['줄기']) || UNK) + '</td><td>' + (esc(w['지금묶음']) || UNK) + '</td><td class="d">' + ago(w['마지막산출']) + '</td><td class="why">' + esc(w['막힘']) + '</td><td class="d">' + esc(w['임자']) + '</td><td>' + esc(w['다음']) + '</td><td class="src">' + esc(w['산출근거']) + '<br>' + esc(w['적은이']) + ' ' + esc(KST(w['기준시각'])) + '</td></tr></tbody></table></div>'; })() : '<p class="note">상태 줄이 없습니다(미확인)</p>';
  const stT = st.length ? '<div class="scroll"><table><thead><tr><th>날짜</th><th>단계</th><th class="r">끝낸 묶음</th><th class="r">끝낸 문항</th><th class="r">수율</th><th class="r">묶음당 시간</th><th class="r">가장 긴 멈춤</th><th>지은 때</th></tr></thead><tbody>' +
    st.slice(0, 20).map(r => '<tr><td class="d">' + esc(String(r['날짜']).slice(5)) + '</td><td class="d">' + esc(r['단계']) + '</td>' + cell(r, '끝낸묶음', null, 'r') + cell(r, '끝낸문항', null, 'r') + cell(r, '수율', null, 'r') + cell(r, '묶음당분', mins, 'r') + cell(r, '긴멈춤분', mins, 'r') + '<td class="d">' + made(r['지은때']) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="note">발행기 통계에 이 작업자 줄이 없습니다(미확인)</p>';
  const Q = qOf(hq, name), PT = arr(hq, '참여').filter(r => r['작업자'] === name).sort((a, b) => b['날짜'].localeCompare(a['날짜']) || rank(a['단계']) - rank(b['단계'])), RC = arr(hq, '기록').filter(r => r['작업자'] === name), LM = arr(hq, '한도').filter(r => r['작업자'] === name);
  const HS = histRows(hq).some(r => r['작업자'] === name), known = w || plans.length || logs.length || st.length || Q.length || PT.length || LM.length;
  shell(hq, at, esc(name) + ' <small>작업자 상세</small>', (HS ? histMini(hq, 'w:' + name, '누적 기록') : '') + (!known ? (HS ? '' : '<p class="note">이 작업자 줄을 찾지 못했습니다(미확인)</p>') :
    '<section class="card"><h2>지금 상태</h2>' + (Q.length && !w ? '<p class="sumline">' + qBadges(Q) + ' <span class="mut">' + qHead(Q) + '</span><br>' + qSum(Q) + '</p>' : ws) + '</section>' +
    '<section class="card"><h2>계획 대 실제' + (plans.length ? ' <small>계획 ' + plans.length + '줄</small>' : '') + '</h2>' + (plans.length ? '<p class="note sumline">' + sum + '</p>' : EMPTY(hq)) + '</section>' +
    '<section class="card"><h2>오늘 계획 <small>' + part('now').length + '줄</small></h2>' + planTable(part('now')) + '</section>' +
    (Q.length ? '<section class="card"><h2>대기줄 폴더 <small>' + qHead(Q) + '</small></h2>' + qTable(Q) + '</section>' : '') +
    '<section class="card"><h2>참여 <small>날마다 일한 시간대 · 잡은 일 · 끝낸 양</small></h2>' + partTable(PT, false) + '</section>' +
    '<section class="card"><h2>효율 <small>셈법은 ' + lnk('e', undefined, '참여 · 효율 쪽') + '</small></h2>' + effTable(hq, PT, false) + '</section>' +
    '<section class="card"><h2>한도 멈춤 대책</h2>' + (LM.length ? limTable(hq, LM) : '<p class="note">이 작업자 줄이 없습니다(미확인)</p>') + '</section>' +
    '<section class="card"><h2>앞으로 <small>' + part('next').length + '줄</small></h2>' + planTable(part('next')) + '</section>' +
    '<section class="card"><h2>지난 것 <small>' + part('past').length + '줄</small></h2>' + planTable(part('past')) + (part('unk').length ? '<h3>날 꼴 미확인</h3>' + planTable(part('unk')) : '') + '</section>' +
    '<section class="card"><h2>발행기 통계에서 이 작업자 줄 <small>새것 위 · 20줄까지</small></h2>' + stT + '</section>' +
    '<section class="card"><h2>작업 기록 <small>묶음마다 · 새것 위 · ' + RC.length + '줄</small></h2>' + recTable(RC, false, 40) + '</section>' +
    '<section class="card"><h2>점검 기록 <small>' + logs.length + '줄 · 새것 위</small></h2>' + logTable(logs) + '</section>'));
}
function viewSubject(rows, hq, at, s) {
  const P = arr(hq, '생산').filter(r => r['과목'] === s), plans = arr(hq, '계획').filter(p => p['과목'] === s || p['과목'] === '네 과목').sort(byDay), Q = arr(hq, '대기줄').filter(q => q['과목'] === s);
  const body = '<section class="card"><h2>갈래마다 목표 · 지금 · 모자람</h2><div class="scroll"><table><thead><tr><th>갈래</th><th class="r">목표</th><th class="r">지금</th><th class="r">모자람</th><th>기한</th><th>누가</th><th>상태</th><th>근거 · 비고</th><th>적은 때</th></tr></thead><tbody>' +
    KIND.map(g => { const L = P.filter(r => r['갈래'] === g); if (!L.length) return '<tr><td class="d"><b>' + esc(g) + '</b></td><td colspan="8"><span class="mut">미확인 · 아직 적은 줄이 없습니다</span></td></tr>';
      return L.map(r => { const t = r['목표수'], n = r['지금수'], gap = r['모자람'] !== '' ? r['모자람'] : isNum(t) && isNum(n) ? String(Math.max(0, t - n)) : '', u = r['단위'] ? ' <small class="mut">' + esc(r['단위']) + '</small>' : '';
        return '<tr class="' + (['늦음', '멈춤'].includes(r['상태']) ? 'hot' : '') + '"><td class="d"><b>' + esc(g) + '</b></td><td class="d r">' + (t === '' ? UNK : numT(t) + u) + '</td><td class="d r">' + (n === '' ? UNK : numT(n) + u) + '</td><td class="d r">' + (gap === '' ? UNK : numT(gap) + u) + '</td><td class="d">' + (r['기한'] ? due(r['기한']).html : UNK) + '</td><td>' + (esc(r['누가']) || UNK) + '</td><td>' + stB(r['상태']) + '</td><td class="src">' + (esc(r['지금근거']) || '근거 미확인') + (r['비고'] ? '<br>' + esc(r['비고']) : '') + '</td><td class="d src">' + (r['기준시각'] ? esc(KST(r['기준시각'])) : '미확인') + '</td></tr>'; }).join(''); }).join('') + '</tbody></table></div></section>' +
    '<section class="card"><h2>이 과목에 걸린 작업자 계획 <small>' + plans.length + '줄(「네 과목」 줄 함께)</small></h2>' + planTable(plans, true) + '</section>' +
    (Q.length ? '<section class="card"><h2>이 과목의 대기줄 폴더 <small>' + Q.length + '폴더</small></h2>' + qTable(Q, true) + '</section>' : '');
  shell(hq, at, esc(s) + ' <small>과목 상세</small>', (SUBJ.includes(s) ? '' : '<p class="note bad">알 수 없는 과목입니다(미확인) · 대수 · 공통수학1 · 미적분Ⅱ · 확률과 통계</p>') + body);
}
function viewPage(rows, hq, at, p) {
  const {card, stateOf, prog} = mk(rows, hq), byId = {}; for (const r of rows) byId[r.id] = r;
  const ids = Object.keys(card).filter(id => card[id]['페이지'] === p);
  const L = ids.map(id => ({id, c: card[id], r: byId[id]}));
  const body = L.length ? '<section class="card"><h2>진척과 총괄 <small>' + L.length + '줄</small></h2><div class="scroll"><table><thead><tr><th>상태</th><th>날</th><th>할 일 · 임자</th><th>얼마나</th><th>지금 · 걸림</th><th>근거</th></tr></thead><tbody>' +
    L.map(({id, c, r}) => { const s = r ? stateOf(r) : '미확인', d = r ? due(r['기한']) : {html: UNK, cls: ''};
      return '<tr class="' + (s === '막힘' || s === '늦음' ? 'hot' : d.cls) + '"><td>' + badge(s, TASK[s] ?? 'unk') + '</td><td class="d">' + (r && r['기한'] ? d.html : UNK) + '</td><td>' + (r ? esc(r['할일']) + '<br><span class="mut">' + esc(r['임자']) + ' · 다음 ' + esc(r['다음걸음']) + '</span>' : '<span class="mut">총괄에 이 줄이 없음(미확인)</span>') + '</td><td>' + prog(id) + '</td><td>' + (esc(c['지금']) || UNK) + (c['걸림'] ? '<br><span class="why">' + esc(c['걸림']) + '</span>' + (c['누구손'] ? ' <span class="mut">(' + esc(c['누구손']) + ')</span>' : '') : '') + '</td><td class="src">' + esc(id) + '<br>' + esc(c['근거'] || (r && r['근거']) || '') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' :
    '<section class="card"><p class="note">이 쪽에 걸린 진척 줄이 없습니다(미확인)</p></section>';
  const pages = [...new Set(Object.values(card).map(c => c['페이지']))];
  const cnt = {}; for (const {r} of L) { const s = r ? stateOf(r) : '미확인'; cnt[s] = (cnt[s] || 0) + 1; }
  const stuckL = L.filter(({r}) => r && ['막힘', '늦음'].includes(stateOf(r))).length, meL = L.filter(({r}) => r && r['임자'] === '형' && r['상태'] !== '끝').length, soon = L.filter(({r}) => r && r['상태'] !== '끝' && r['기한']).sort((a, b) => due(a.r['기한']).n - due(b.r['기한']).n)[0];
  shell(hq, at, esc(PNAME[p] || p) + ' <small>쪽 상세 · ' + esc(p) + '</small>', (L.length ? '<section class="card"><p class="sumline">' + Object.keys(cnt).map(k => badge(k + ' ' + cnt[k], TASK[k] ?? 'unk')).join(' ') + '<br>막힘 · 늦음 <b>' + stuckL + '</b> · 형 몫 <b>' + meL + '</b> · 가장 가까운 날 ' + (soon ? due(soon.r['기한']).html + ' ' + esc(soon.r['할일']) : UNK) + '</p></section>' : '') + body + '<p class="pages">' + PAGES.filter(x => x[0] !== p).map(x => '<a href="' + esc(href('p', x[0])) + '">' + esc(x[1]) + (pages.includes(x[0]) ? '' : ' <span class="mut">줄 없음</span>') + '</a>').join('') + '</p>');
}
function viewLog(rows, hq, at) {
  const L = arr(hq, '점검').slice().sort(byNew), days = [...new Set(L.map(logDate))];
  shell(hq, at, '점검 기록 <small>날짜별 · 새것 위 · ' + L.length + '줄</small>', L.length ? days.map(d => '<section class="card"><h2>' + esc(d) + ' <small>' + L.filter(l => logDate(l) === d).length + '줄</small></h2><p class="sumline">' + Object.keys(JST).map(k => { const n = L.filter(l => logDate(l) === d && (l['판정'] || '미확인') === k).length; return badge(k + ' ' + n, n ? JST[k] : 'unk'); }).join(' ') + '</p>' + logTable(L.filter(l => logDate(l) === d), true) + '</section>').join('') : '<section class="card">' + EMPTY(hq) + '</section>');
}
// ---- 12-01 덧 둘째: 공정 쪽 #f (타임테이블 · 단계 쌓임 · 마무리할 것) — payload 칸 「공정」 「마무리」
const AUTO = {'예': 'done', '일부': 'late', '아니오': 'stop'};
const autoB = v => v ? badge(v === '예' ? '자동' : v === '일부' ? '자동 일부' : '자동 아님', AUTO[v] || 'unk') : badge('자동 미확인', 'unk');
const isoOf = v => { const d = dayNo(v); return d === null ? '' : ISO(d); };
function procOverview(hq) {
  const F = arr(hq, '공정'), M = arr(hq, '마무리');
  const left = M.filter(m => m['상태'] !== '끝'), over = left.filter(m => m['기한'] && due(m['기한']).late);
  const steps = new Map(); for (const f of F) steps.set(f['줄'] + '\u0001' + f['단계'], f['자동']);
  const notAuto = [...steps.values()].filter(v => v === '아니오' || v === '일부').length;
  return {left: left.length, over: over.length, notAuto, F, M};
}
// 형이 정한 흐름(걸음 이름) ← 공정 계획 · 발행기 통계의 단계 이름. 이름이 달라도 값은 고치지 않고 여기서만 이어 보인다.
const STEPNO = s => { const i = FLOW.findIndex(x => x[0] === s); return i < 0 ? 99 : i; };
const FLOW = [['짓기', ['제작'], ''], ['수거', ['수거'], ''], ['가림', ['가림', '둘째눈'], ''], ['눈검', ['문제지면', '눈검'], ''], ['대조', ['정식C3', '대조', '보호답'], ''], ['정식 해설', ['정식C4', '해설지면'], ''], ['등재', ['등재 접수', '등재접수', '등재'], '정식 해설이 붙은 것만'], ['홈페이지 연결', ['연결'], ''], ['형 샘플눈판정', ['샘플눈판정'], '형이 직접']];
function flowTable(hq) {
  const F = arr(hq, '공정'), S = hq['통계'] || {}, A = S['단계'] || [], B = S['작업자'] || [], d = ISO(today()), q = qNames(hq);
  const nm = v => isNum(v) ? num(v) : '<span class="mut">미확인</span>';
  const used = new Set(FLOW.flatMap(x => x[1])), rest = [...new Set(A.filter(r => r['날짜'] === d).map(r => r['단계']))].filter(s => !used.has(s));
  return '<div class="scroll"><table><thead><tr><th>걸음</th><th>오늘 들어옴 → 끝남 · 쌓임</th><th>오늘 계획 끝남</th><th>오늘 한 작업자(끝낸 묶음 · 문항)</th><th>임자</th><th>자동</th><th>조건</th></tr></thead><tbody>' +
    FLOW.map((x, i) => {
      const a = A.filter(r => r['날짜'] === d && x[1].includes(r['단계'])), w = B.filter(r => r['날짜'] === d && x[1].includes(r['단계'])), f = F.filter(r => x[1].includes(r['단계'])), ft = f.filter(r => isoOf(r['날짜']) === d), steps = [...new Set([...a, ...f].map(r => r['단계']))];
      const own = [...new Set(f.map(r => r['임자']).filter(Boolean))], au = [...new Set(f.map(r => r['자동'] || ''))], pl = ft.filter(r => isNum(r['계획끝남']));
      return '<tr><td class="d"><b>' + (i + 1) + ' ' + esc(x[0]) + '</b>' + (steps.length && !(steps.length === 1 && steps[0] === x[0]) ? '<br><span class="src">표 이름 ' + esc(steps.join(' · ')) + '</span>' : '') + '</td>' +
        '<td>' + (a.length ? a.map(r => (steps.length > 1 ? '<span class="mut">' + esc(r['단계']) + '</span> ' : '') + nm(r['들어옴']) + ' → <b>' + nm(r['끝남']) + '</b> · 쌓임 <b>' + nm(r['쌓임']) + '</b> <small class="mut">' + esc(r['단위']) + '</small>').join('<br>') : '<span class="mut">발행기 통계에 오늘 줄 없음(미확인)</span>') + '</td>' +
        '<td class="d">' + (pl.length ? pl.map(r => num(r['계획끝남']) + ' <small class="mut">' + esc(r['단위']) + '</small>').join('<br>') : ft.length ? '<span class="mut">계획 수 빔</span>' : '<span class="mut">계획 줄 없음</span>') + '</td>' +
        '<td>' + (w.length ? w.map(r => lnk('w', r['작업자']) + ' ' + nm(r['끝낸묶음']) + ' · ' + nm(r['끝낸문항'])).join('<br>') : DASH) + (i === 0 && q.length ? (w.length ? '<br>' : ' ') + q.map(n => lnk('w', n) + ' ' + qBadges(qOf(hq, n))).join('<br>') : '') + '</td>' +
        '<td>' + (own.length ? esc(own.join(' · ')) : x[2] === '형이 직접' ? '형' : UNK) + '</td><td>' + (f.length ? autoB(au.length === 1 ? au[0] : '일부') : x[2] === '형이 직접' ? DASH : badge('계획 줄 없음', 'unk')) + '</td><td>' + (x[2] ? '<b>' + esc(x[2]) + '</b>' : DASH) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    '<p class="note">통계 지은 때 ' + made(S['지은때']) + (rest.length ? ' · 이 흐름 밖 단계(옛 걸음) ' + esc(rest.join(' · ')) + ' 는 아래 표에' : '') + '</p>';
}
function viewProcess(rows, hq, at) {
  const F = arr(hq, '공정'), M = arr(hq, '마무리'), S = hq['통계'] || {}, A = S['단계'] || [], t = today(), tISO = ISO(t);
  // 날(가로): 공정계획 날과 발행기 통계 「단계」 날 — 오늘 앞 4일 · 뒤 9일 안(없으면 전부)
  let days = [...new Set([...F.map(f => isoOf(f['날짜'])).filter(Boolean), ...A.map(r => r['날짜']), tISO])].sort();
  const near = days.filter(d => { const n = Date.parse(d + 'T00:00:00Z') / DAY; return n >= t - 4 && n <= t + 9; });
  const cut = near.length && near.length < days.length; if (near.length) days = near;
  const planOf = (f, d) => isoOf(f['날짜']) === d;
  const stageNames = [...new Set([...F.map(f => f['단계']), ...A.map(r => r['단계'])])];
  const pairs = []; for (const f of F) if (!pairs.some(p => p.line === f['줄'] && p.step === f['단계'])) pairs.push({line: f['줄'], step: f['단계']});
  pairs.sort((a, b) => a.line.localeCompare(b.line) || rank(a.step) - rank(b.step) || a.step.localeCompare(b.step));
  const onlyStat = [...new Set(A.map(r => r['단계']))].filter(s => !F.some(f => f['단계'] === s)).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(s => ({line: '', step: s}));
  const act = (step, d) => A.filter(r => r['단계'] === step && r['날짜'] === d);
  const sumPlan = (step, d, k, u) => { const L = F.filter(f => f['단계'] === step && planOf(f, d) && f['단위'] === u && isNum(f[k])); return L.length ? L.reduce((a, f) => a + +f[k], 0) : null; };
  const cellHtml = (pr, d) => {
    const mine = pr.line ? F.filter(f => f['줄'] === pr.line && f['단계'] === pr.step && planOf(f, d)) : [], as = act(pr.step, d), dn = Date.parse(d + 'T00:00:00Z') / DAY, past = dn <= t, pu = mine.length ? mine[0]['단위'] : '', a = as.find(r => r['단위'] === pu);
    const pin = mine.length && isNum(mine[0]['계획들어옴']) ? mine.reduce((x, f) => x + (isNum(f['계획들어옴']) ? +f['계획들어옴'] : 0), 0) : null, pout = mine.length && mine.some(f => isNum(f['계획끝남'])) ? mine.reduce((x, f) => x + (isNum(f['계획끝남']) ? +f['계획끝남'] : 0), 0) : null;
    const tot = pr.line ? sumPlan(pr.step, d, '계획끝남', pu) : null, aout = a && isNum(a['끝남']) ? +a['끝남'] : null;
    const behind = dn < t && tot !== null && aout !== null && aout < tot;
    const planTxt = pr.line ? (mine.length ? pin === null && pout === null ? '<span class="mut">계획 수 빔</span>' : '계획 ' + (pin === null ? '—' : num(pin)) + ' / ' + (pout === null ? '—' : num(pout)) + (mine[0]['단위'] ? ' <small class="mut">' + esc(mine[0]['단위']) + '</small>' : '') : '<span class="mut">계획 없음</span>') : '<span class="mut">계획 없음</span>';
    const actTxt = as.length ? as.map(x => '실제 ' + (isNum(x['들어옴']) ? num(x['들어옴']) : '미확인') + ' / ' + (isNum(x['끝남']) ? num(x['끝남']) : '미확인') + ' <small class="mut">' + esc(x['단위']) + ' · 쌓임 ' + (isNum(x['쌓임']) ? num(x['쌓임']) : '미확인') + '</small>').join('<br>') : (past ? '실제 <span class="mut">미확인</span>' : '<span class="mut">—</span>');
    const cls = !mine.length && pr.line ? '' : behind ? 'late' : aout !== null && tot !== null && aout >= tot ? 'ok' : '';
    return '<td class="fc ' + cls + (d === tISO ? ' today' : '') + '"><div>' + planTxt + '</div><div>' + actTxt + '</div>' + (behind ? '<div>' + badge('늦음', 'late') + '</div>' : '') + '</td>';
  };
  const grid = days.length && (pairs.length || onlyStat.length) ?
    '<div class="scroll"><table class="tt"><thead><tr><th>줄</th><th>단계</th>' + days.map(d => '<th class="' + (d === tISO ? 'today' : '') + '">' + esc(d.slice(5)) + (d === tISO ? ' ' + badge('오늘', 'late') : '') + '</th>').join('') + '</tr></thead><tbody>' +
    [...pairs, ...onlyStat].map(pr => '<tr><td class="d">' + (pr.line ? '<b>' + esc(pr.line) + '</b>' : '<span class="mut">계획 줄 없음 · 통계만</span>') + '</td><td class="d">' + esc(pr.step) + '</td>' + days.map(d => cellHtml(pr, d)).join('') + '</tr>').join('') + '</tbody></table></div>' : EMPTY(hq);
  // ② 단계마다 지금 쌓임 · 임자 · 자동
  const stSorted = stageNames.slice().sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const stRows = stSorted.map(s => {
    const mine = F.filter(f => f['단계'] === s), A2 = A.filter(r => r['단계'] === s).sort((a, b) => String(b['날짜']).localeCompare(String(a['날짜']))), last = A2[0], lastU = last ? A2.filter(r => r['날짜'] === last['날짜']) : [];
    const owners = [...new Set(mine.map(f => f['임자']).filter(Boolean))], au = [...new Set(mine.map(f => f['자동']).filter(Boolean))];
    const autoV = !mine.length ? '' : mine.some(f => !f['자동']) && !au.length ? '' : au.length === 1 && mine.every(f => f['자동']) ? au[0] : '일부';
    return '<tr class="' + (autoV === '아니오' ? 'warm' : '') + '"><td class="d"><b>' + esc(s) + '</b></td><td class="d r">' + (lastU.length ? lastU.map(r => (isNum(r['쌓임']) ? num(r['쌓임']) : '미확인') + ' <small class="mut">' + esc(r['단위']) + '</small>').join('<br>') : UNK) + '</td><td class="d">' + (last ? esc(String(last['날짜']).slice(5)) : UNK) + '</td><td>' + (owners.length ? esc(owners.join(' · ')) : UNK) + '</td><td>' + (mine.length ? autoB(autoV) : badge('계획 줄 없음', 'unk')) + '</td></tr>';
  }).join('');
  const steps = new Map(); for (const f of F) steps.set(f['줄'] + '\u0001' + f['단계'], f['자동']);
  const notAuto = [...steps.values()].filter(v => v === '아니오' || v === '일부').length;
  // ③ 마무리할 것 — 기한 지난 것 맨 위 · 기한 순
  const isOver = m => m['상태'] !== '끝' && m['기한'] && due(m['기한']).late;
  const Ms = M.slice().sort((a, b) => (isOver(b) ? 1 : 0) - (isOver(a) ? 1 : 0) || (a['상태'] === '끝' ? 1 : 0) - (b['상태'] === '끝' ? 1 : 0) || (dayNo(a['기한']) ?? 1e9) - (dayNo(b['기한']) ?? 1e9));
  const sums = {}; for (const m of M) { const u = m['단위'] || '단위 미확인', o = sums[u] || (sums[u] = {all: 0, left: 0, unk: 0}); if (isNum(m['수'])) { o.all += +m['수']; if (m['상태'] !== '끝') o.left += +m['수']; } else o.unk++; }
  const sumT = Object.keys(sums).map(u => '<b>' + esc(u) + '</b> 남은 ' + num(sums[u].left) + ' · 전체 ' + num(sums[u].all) + (sums[u].unk ? ' <span class="mut">(수 미확인 ' + sums[u].unk + '줄은 안 셈)</span>' : '')).join('<br>');
  const left = M.filter(m => m['상태'] !== '끝').length, over = M.filter(isOver).length;
  const mT = M.length ? '<p class="note sumline">' + sumT + '</p><div class="scroll"><table><thead><tr><th>상태</th><th>기한</th><th>무엇</th><th class="r">수</th><th>지금 단계</th><th>마무리법</th><th>임자</th><th>자동</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
    Ms.map(m => '<tr class="' + (isOver(m) ? 'hot' : m['기한'] && due(m['기한']).cls) + '"><td>' + stB(m['상태']) + '</td><td class="d">' + (m['기한'] ? due(m['기한']).html : UNK) + '</td><td><b>' + (esc(m['무엇']) || UNK) + '</b><br><span class="src">' + esc(m['id']) + '</span></td><td class="d r">' + (m['수'] === '' ? UNK : numT(m['수']) + (m['단위'] ? ' <small class="mut">' + esc(m['단위']) + '</small>' : '')) + '</td><td class="d">' + (esc(m['지금단계']) || UNK) + '</td><td class="d">' + (esc(m['마무리법']) || UNK) + '</td><td class="d">' + (esc(m['임자']) || UNK) + '</td><td>' + autoB(m['자동']) + '</td><td class="src">' + (esc(m['근거']) || '근거 미확인') + '<br>' + (m['기준시각'] ? esc(KST(m['기준시각'])) : '적은 때 미확인') + '</td></tr>').join('') + '</tbody></table></div>' : EMPTY(hq);
  shell(hq, at, '공정 · 마무리 <small>타임테이블 · 단계 쌓임 · 마무리할 것</small>',
    '<p class="alert"><b>마무리 남은 ' + left + '줄 · 기한 지난 ' + over + ' · 자동 아닌 걸음 ' + notAuto + '</b> <span class="mut">(자동 아닌 걸음 = 공정 계획의 줄 × 단계 가운데 자동이 「아니오」 · 「일부」)</span></p>' +
    '<section class="card" id="flow"><h2>변형 문항 공정 <small>형이 12-01 에 정한 아홉 걸음 · 오늘 값</small></h2>' + flowTable(hq) + '</section>' +
    '<section class="card"><h2>타임테이블 <small>가로 = 날 · 세로 = 줄 × 단계' + (cut ? ' · 오늘 앞 4일 · 뒤 9일만' : '') + '</small></h2>' + grid +
    '<p class="note">계획 = 공정 계획(들어옴 / 끝남) · 실제 = 발행기 통계 「단계」 표의 그날 값(들어옴 / 끝남 · 쌓임). 통계 표에는 줄을 가르는 칸이 없어 <b>실제는 단계 합</b>으로만 보이고, 같은 단계의 줄이 여럿이면 줄마다 같은 실제가 보임 · 늦음은 <b>지난 날</b>의 계획 끝남 합보다 실제 끝남이 적을 때(단위가 같을 때만 견줌 · 오늘은 아직 안 가름) · 실제가 없으면 「미확인」.</p></section>' +
    '<section class="card"><h2>단계마다 지금 쌓임 · 임자 · 자동 <small>' + stSorted.length + '단계</small></h2>' + (stRows ? '<div class="scroll"><table><thead><tr><th>단계</th><th class="r">지금 쌓임</th><th>그 값의 날</th><th>임자</th><th>자동</th></tr></thead><tbody>' + stRows + '</tbody></table></div>' : EMPTY(hq)) + '</section>' +
    '<section class="card"><h2>마무리할 것 <small>' + M.length + '줄 · 기한 지난 것 위</small></h2>' + mT + '</section>');
}
// 휴대폰 — 글 표는 한 줄을 카드로 쌓는다(칸 이름을 data-l 로). 수 표 · 격자 · 타임테이블은 옆으로 민다.
function label() {
  for (const t of main.querySelectorAll('.scroll > table')) {
    if (t.matches('.grid, .tt') || t.closest('#st-a, #st-b, #goals')) continue;
    const ths = [...t.querySelectorAll('thead th')], hs = ths.map(x => x.textContent);
    ths.forEach((th, i) => { const c = [...t.querySelectorAll('tbody tr')].map(r => r.children[i]).filter(Boolean); if (c.length && c.every(x => x.classList.contains('src'))) th.classList.add('src'); });
    if (!hs.length) { t.classList.add('nohead'); continue; }
    t.classList.add('stk');
    for (const tr of t.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => { if (td.colSpan !== 1 || !hs[i] || td.dataset.l) return; td.dataset.l = hs[i]; const v = document.createElement('div'); while (td.firstChild) v.append(td.firstChild); td.append(v); });
  }
}
let ST = null;
const VIEWS = {'': home, '#mac': viewMacPage, '#line': viewLine, '#ddal': viewDdal, '#judge': viewJudge, '#jobs': viewJobs, '#people': viewPeople, '#me': viewMe, '#more': viewMore,
  '#prod': viewProd, '#wnow': viewNow, '#due': viewDue, '#today': viewToday, '#log': viewLog, '#q': viewQueue, '#t': viewPlan, '#g': viewWork, '#e': viewEff, '#d': viewDuty, '#m': viewMac, '#f': viewProcess};
const VIEWM = {w: viewWorker, s: viewSubject, p: viewPage, a: viewJob, h: viewHist};
VIEWS['#hist'] = (rows, hq, at) => viewHist(rows, hq, at, 'all');
function route() {
  if (!ST) return; const {rows, hq, at} = ST, h = hashNow(), m = /^#([wspah])=(.*)$/.exec(safeDec(h));
  try {
    if (VIEWS[h]) VIEWS[h](rows, hq, at); else if (m) VIEWM[m[1]](rows, hq, at, m[2]); else home(rows, hq, at);
    label();
  } catch (e) { try { console.error(e); } catch {} say('이 쪽을 그리지 못했습니다 · <a href="#">한눈에</a>로 돌아가 다시 열어 주세요', true); }
}
const boot = (rows, hq, at) => { ST = {rows, hq, at}; route(); };
window.addEventListener('hashchange', route);
// 문항 생산 — 격자 · 대기줄 · 하루 수 · 목표 · 단계별
function viewProd(rows, hq, at) {
  const S = hq['통계'], W = (hq['작업자'] || []).map(w => workerState(w)), cnt = k => W.filter(s => k.includes(s[0])).length;
  shell(hq, at, '문항 생산', '<section class="card" id="grid">' + gridHtml(hq) + '</section><section class="card" id="goals">' + goalHtml(hq['목표']) + '</section>' +
    '<section class="stat" id="stat"><div class="st-head"><h2>하루 수 다섯</h2>' + (S ? '<label>날짜 <select id="st-day"></select></label><p class="note" id="st-made"></p></div><div class="top" id="st-five"></div>' : '<p class="note">통계 자료가 아직 올라오지 않음(미확인)</p></div>') + '</section>' +
    '<section class="card" id="queue">' + queueCard(hq) + '</section>' + (S ? '<section class="card" id="st-a"></section><section class="card" id="st-b"></section>' : '') + '<p class="note">' + lnk('p', 'prod', '생산 진척 줄 전체') + '</p>');
  if (S) statMount(S, {n: W.length, stop: cnt(['멈춤', '멈춤 의심']), idle: cnt(['대기', '일감 없음']), unk: cnt(['미확인', '묵음(모름)'])});
}
// 작업자 — 오늘 · 지금 상태
function viewNow(rows, hq, at) {
  const W = (hq['작업자'] || []).map(w => ({w, s: workerState(w)})).sort((a, b) => a.s[2] - b.s[2]), cnt = k => W.filter(x => k.includes(x.s[0])).length;
  shell(hq, at, '작업자 오늘', '<section class="card" id="wtoday"><h2>작업자 오늘 <small>작업자마다 한 줄 · 걸린 것 위</small></h2>' + workerToday(hq) + '</section>' +
    '<section class="card" id="workers"><h2>작업자별 지금 상태 <small>돎 ' + cnt(['돎', '돎 · 산출 때 미확인']) + ' · 대기 ' + cnt(['대기', '일감 없음']) + ' · 멈춤 ' + cnt(['멈춤', '멈춤 의심']) + ' · 모름 ' + cnt(['미확인', '묵음(모름)']) + '</small></h2>' + (W.length ? '<p class="note">' + esc(hq['작업자주'] || '') + '</p><div class="scroll"><table><thead><tr><th>작업자</th><th>상태</th><th>지금 묶음</th><th>마지막 산출</th><th>막힘</th><th>임자</th><th>다음</th><th>근거 · 적은 때</th></tr></thead><tbody>' +
      W.map(({w, s}) => '<tr class="' + (s[1] === 'stop' ? 'hot' : '') + '"><td><b>' + lnk('w', w['작업자']) + '</b><br><span class="mut">' + esc(w['줄기']) + '</span></td><td>' + badge(s[0], s[1]) + '</td><td>' + (esc(w['지금묶음']) || UNK) + '</td><td class="d">' + ago(w['마지막산출']) + '</td><td class="why">' + esc(w['막힘']) + '</td><td class="d">' + esc(w['임자']) + '</td><td>' + esc(w['다음']) + '</td><td class="src">' + esc(w['산출근거']) + '<br>' + esc(w['적은이']) + ' ' + esc(KST(w['기준시각'])) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="note">자료 없음</p>') + '</section>');
}
// 일정 · 형 몫 — 날짜 줄 · 형이 할 것 · 임자별 할 일
function viewDue(rows, hq, at) {
  const {card, stateOf, prog} = mk(rows, hq), open = rows.filter(r => r['상태'] !== '끝'), others = open.filter(r => r['임자'] !== '형');
  const me = open.filter(r => r['임자'] === '형').map(r => ({r, d: due(r['기한'])})).sort((a, b) => a.d.n - b.d.n), dated = me.filter(x => x.d.n < 1e9), undated = me.filter(x => x.d.n >= 1e9);
  const meRow = x => '<tr class="' + x.d.cls + '"><td class="d">' + x.d.html + '</td><td><b>' + esc(x.r['할일']) + '</b></td><td>' + esc(x.r['다음걸음']) + '</td><td class="src">' + esc(x.r.id) + '<br>' + esc(x.r['근거']) + '</td></tr>';
  const meTable = L => '<div class="scroll"><table><thead><tr><th>날</th><th>할 일</th><th>다음</th><th>근거</th></tr></thead><tbody>' + L.map(meRow).join('') + '</tbody></table></div>';
  const days = (hq['날짜줄'] || []).map(d => { const a = dayNo(d['부터']), b = dayNo(d['까지']), t = today(), on = a <= t && t <= b, past = b < t;
    return '<tr class="' + (on ? 'warm' : '') + '"><td class="d">' + esc(d['부터'] === d['까지'] ? d['부터'] : d['부터'] + '~' + d['까지']) + ' ' + (on ? badge('지금', 'late') : past ? badge('지난 날', 'unk') : '') + '</td><td>' + esc(d['닿아야 하는 것']) + '</td><td class="mut d">' + esc(d['갈래']) + '</td></tr>'; }).join('');
  const owners = [...new Set(others.filter(r => card[r.id] || r['기한']).map(r => r['임자']))];
  const ownBox = o => {
    const L = others.filter(r => r['임자'] === o && (card[r.id] || r['기한'])).map(r => ({r, s: stateOf(r), d: due(r['기한'])})).sort((a, b) => (a.s === '막힘' ? 0 : a.s === '늦음' ? 1 : 2) - (b.s === '막힘' ? 0 : b.s === '늦음' ? 1 : 2) || a.d.n - b.d.n);
    const bad = L.filter(x => x.s === '막힘' || x.s === '늦음').length;
    return '<details><summary><b>' + esc(o) + '</b> ' + L.length + '줄' + (bad ? ' · 막힘 · 늦음 ' + bad : '') + '</summary><div class="scroll"><table><thead><tr><th>상태</th><th>날</th><th>할 일</th><th>얼마나</th><th>지금 · 걸림</th><th>근거</th></tr></thead><tbody>' +
      L.map(x => { const c = card[x.r.id]; return '<tr class="' + (x.s === '막힘' || x.s === '늦음' ? 'hot' : x.d.cls) + '"><td>' + badge(x.s, TASK[x.s] ?? 'unk') + '</td><td class="d">' + x.d.html + '</td><td>' + esc(x.r['할일']) + '<br><span class="mut">다음 ' + esc(x.r['다음걸음']) + '</span></td><td>' + prog(x.r.id) + '</td><td>' + esc(c?.['지금'] || '') + (c?.['걸림'] ? '<br><span class="why">' + esc(c['걸림']) + '</span>' + (c['누구손'] ? ' <span class="mut">(' + esc(c['누구손']) + ')</span>' : '') : '') + '</td><td class="src">' + esc(x.r.id) + '<br>' + esc(c?.['근거'] || x.r['근거']) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  };
  shell(hq, at, '일정 · 형 몫', '<section class="card" id="me"><h2>형이 확인 · 지시할 것 <small>' + num(me.length) + '줄 · 기한 지남 ' + dated.filter(x => x.d.late).length + '</small></h2>' + (dated.length ? meTable(dated) : '<p class="note">날이 적힌 줄 없음</p>') + (undated.length ? '<details><summary>날이 없는 것 ' + undated.length + '줄</summary>' + meTable(undated) + '</details>' : '') + '</section>' +
    '<section class="card"><h2>12-28 까지 날짜 줄</h2><div class="scroll"><table><tbody>' + days + '</tbody></table></div></section><section class="card"><h2>임자별 할 일과 진척</h2>' + owners.map(ownBox).join('') + '</section>');
}
function viewToday(rows, hq, at) {
  const evs = [...(hq['오늘'] || [])].sort((a, b) => String(b['시각']).localeCompare(String(a['시각'])));
  shell(hq, at, '오늘 일어난 일 <small>' + evs.length + '줄</small>', '<section class="card">' + topLine(hq) + '<div class="scroll"><table><tbody>' + evs.map(e => '<tr><td class="d">' + esc(KST(e['시각'])) + '</td><td class="d"><b>' + esc(e['누가']) + '</b></td><td>' + esc(e['무엇']) + '</td><td class="src">' + esc(e['근거']) + '</td></tr>').join('') + '</tbody></table></div></section>');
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
  if (ONLY) return startJudge();
  if (window.HQ_DATA) return boot(window.HQ_DATA.rows, window.HQ_DATA.hq, null);
  let token = ''; try { token = (window.DSAuth ? window.DSAuth.get() : localStorage.getItem('ds_tk')) || ''; } catch {}
  if (!token) return say('<a href="/auth/?next=' + encodeURIComponent(location.pathname) + '">홈페이지 회원으로 로그인</a>');
  try {
    const me = await call('me', token);
    if (!(me.level >= 3)) return say('이 쪽을 볼 등급이 아닙니다', true);
    const c = (await call('company', token)).company;
    if (!c?.body?.['본부쪽']) return say('본부 쪽 자료가 아직 올라오지 않았습니다(총괄만 올라온 판일 수 있음)', true);
    boot(c.body.rows, c.body['본부쪽'], c.at);
  } catch (e) {
    say(e.status === 401 ? '<a href="/auth/?next=' + encodeURIComponent(location.pathname) + '">다시 로그인</a>' : e.status === 403 ? '이 쪽을 볼 등급이 아닙니다' : e.status === 429 ? '잠시 막혔습니다 · 15분 뒤 다시' : '지금 읽을 수 없습니다 · 잠시 뒤 다시', e.status !== 401);
  }
}
start();
})();
