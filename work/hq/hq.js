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
    const st = r['상태'] || '미확인', c = {'돎': 'run', '끝': 'done', '늦음': 'late', '멈춤': 'stop', '예정': 'plan'}[st] || 'unk';
    return '<td class="gc"><a class="gcell g-' + c + '" href="' + esc(href('s', s)) + '"><span class="gl">목표 <b>' + (t === '' ? '미확인' : numT(t)) + '</b></span><span class="gl">지금 <b>' + (n === '' ? '미확인' : numT(n)) + '</b></span><span class="gl">모자람 <b>' + (gap === '' ? '미확인' : numT(gap)) + '</b></span>' +
      stB(st) + (L.length > 1 ? ' <span class="mut">외 ' + (L.length - 1) + '줄</span>' : '') + '</a></td>';
  };
  return '<h2>12월 3주 완성판 <small>과목 넷 × 갈래 다섯 · 칸을 누르면 그 과목 상세</small></h2>' + (P.length ? '' : EMPTY(hq)) +
    '<div class="scroll"><table class="grid"><thead><tr><th>과목</th>' + KIND.map(g => '<th>' + esc(g) + '</th>').join('') + '</tr></thead><tbody>' +
    SUBJ.map(s => '<tr><th class="d">' + lnk('s', s) + '</th>' + KIND.map(g => cellOf(s, g)).join('') + '</tr>').join('') + '</tbody></table></div>';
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
  return rowsW.length ? '<div class="scroll"><table><thead><tr><th>작업자</th><th>오늘 계획 · 실제</th><th>지금 상태</th><th>마지막 점검</th><th></th></tr></thead><tbody>' +
    rowsW.map(x => '<tr class="' + (x.score === 0 ? 'hot' : '') + '"><td class="d"><b>' + esc(x.n) + '</b></td><td>' + todLines(x) + '</td><td>' + (x.s ? badge(x.s[0], x.s[1]) + (WS[x.n]['지금묶음'] ? '<br><span class="src">' + esc(WS[x.n]['지금묶음']) + '</span>' : '') : '<span class="mut">상태 줄 없음(미확인)</span>') + '</td><td class="d">' +
      (x.last ? jB(x.last['판정']) + ' <span class="mut">' + esc(logDate(x.last).slice(5)) + ' ' + esc(x.last['시각']) + '</span>' : '<span class="mut">점검 기록 없음</span>') + '</td><td class="d">' + lnk('w', x.n, '상세') + '</td></tr>').join('') + '</tbody></table></div>' : EMPTY(hq);
}
function topLine(hq) {
  const plans = arr(hq, '계획'), pa = plans.filter(p => span(p) !== 'next'), n = k => pa.filter(p => (p['상태'] || '미확인') === k).length;
  const names = new Set([...(hq['작업자'] || []).map(w => w['작업자']), ...plans.map(p => p['작업자'])]);
  const noPlan = [...names].filter(w => !plans.some(p => p['작업자'] === w && span(p) === 'now')).length;
  const pages = {}; for (const c of hq['진척'] || []) pages[c['페이지']] = (pages[c['페이지']] || 0) + 1;
  return '<p class="alert"><b>늦음 ' + n('늦음') + ' · 멈춤 ' + n('멈춤') + ' · 미확인 ' + n('미확인') + '</b> <span class="mut">(지난 날과 오늘 계획 ' + pa.length + '줄 가운데) · 오늘 계획 없는 작업자 ' + noPlan + '명 · </span>' + lnk('log', undefined, '점검 기록 전체') + '</p>' +
    (() => { const o = procOverview(hq); return '<p class="alert"><b>마무리 남은 ' + o.left + '줄 · 기한 지난 ' + o.over + ' · 자동 아닌 걸음 ' + o.notAuto + '</b> <span class="mut">· </span>' + lnk('f', undefined, '공정 쪽(타임테이블 · 마무리할 것)') + '</p>'; })() +
    '<p class="note">쪽별 진척: ' + (Object.keys(pages).length ? Object.keys(pages).map(k => lnk('p', k, k + ' ' + pages[k])).join(' · ') : '미확인') + '</p>';
}
function shell(hq, at, title, body) {
  const stale = now() - Date.parse(hq['기준시각']) > 12 * H;
  sync.textContent = '자료 ' + KST(hq['기준시각']) + (at ? ' · 올림 ' + KST(at) : ' · 이 PC 판') + (stale ? ' · 묵음(12시간 넘음)' : '');
  main.innerHTML = '<div class="subhead"><a class="back" href="#">← 전체로</a><h1>' + title + '</h1><p class="note">지은 때 ' + made(hq['기준시각']) + ' · 읽기만 · 값이 없으면 「미확인」</p></div>' + body;
  try { window.scrollTo(0, 0); } catch {}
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
  const known = w || plans.length || logs.length || st.length;
  shell(hq, at, esc(name) + ' <small>작업자 상세</small>', !known ? '<p class="note">이 작업자 줄을 찾지 못했습니다(미확인)</p>' :
    '<section class="card"><h2>지금 상태</h2>' + ws + '</section>' +
    '<section class="card"><h2>계획 대 실제' + (plans.length ? ' <small>계획 ' + plans.length + '줄</small>' : '') + '</h2>' + (plans.length ? '<p class="note sumline">' + sum + '</p>' : EMPTY(hq)) + '</section>' +
    '<section class="card"><h2>오늘 계획 <small>' + part('now').length + '줄</small></h2>' + planTable(part('now')) + '</section>' +
    '<section class="card"><h2>앞으로 <small>' + part('next').length + '줄</small></h2>' + planTable(part('next')) + '</section>' +
    '<section class="card"><h2>지난 것 <small>' + part('past').length + '줄</small></h2>' + planTable(part('past')) + (part('unk').length ? '<h3>날 꼴 미확인</h3>' + planTable(part('unk')) : '') + '</section>' +
    '<section class="card"><h2>발행기 통계에서 이 작업자 줄 <small>새것 위 · 20줄까지</small></h2>' + stT + '</section>' +
    '<section class="card"><h2>점검 기록 <small>' + logs.length + '줄 · 새것 위</small></h2>' + logTable(logs) + '</section>');
}
function viewSubject(rows, hq, at, s) {
  const P = arr(hq, '생산').filter(r => r['과목'] === s), plans = arr(hq, '계획').filter(p => p['과목'] === s).sort(byDay);
  const body = '<section class="card"><h2>갈래마다 목표 · 지금 · 모자람</h2><div class="scroll"><table><thead><tr><th>갈래</th><th class="r">목표</th><th class="r">지금</th><th class="r">모자람</th><th>기한</th><th>누가</th><th>상태</th><th>근거 · 비고</th><th>적은 때</th></tr></thead><tbody>' +
    KIND.map(g => { const L = P.filter(r => r['갈래'] === g); if (!L.length) return '<tr><td class="d"><b>' + esc(g) + '</b></td><td colspan="8"><span class="mut">미확인 · 아직 적은 줄이 없습니다</span></td></tr>';
      return L.map(r => { const t = r['목표수'], n = r['지금수'], gap = r['모자람'] !== '' ? r['모자람'] : isNum(t) && isNum(n) ? String(Math.max(0, t - n)) : '', u = r['단위'] ? ' <small class="mut">' + esc(r['단위']) + '</small>' : '';
        return '<tr class="' + (['늦음', '멈춤'].includes(r['상태']) ? 'hot' : '') + '"><td class="d"><b>' + esc(g) + '</b></td><td class="d r">' + (t === '' ? UNK : numT(t) + u) + '</td><td class="d r">' + (n === '' ? UNK : numT(n) + u) + '</td><td class="d r">' + (gap === '' ? UNK : numT(gap) + u) + '</td><td class="d">' + (r['기한'] ? due(r['기한']).html : UNK) + '</td><td>' + (esc(r['누가']) || UNK) + '</td><td>' + stB(r['상태']) + '</td><td class="src">' + (esc(r['지금근거']) || '근거 미확인') + (r['비고'] ? '<br>' + esc(r['비고']) : '') + '</td><td class="d src">' + (r['기준시각'] ? esc(KST(r['기준시각'])) : '미확인') + '</td></tr>'; }).join(''); }).join('') + '</tbody></table></div></section>' +
    '<section class="card"><h2>이 과목에 걸린 작업자 계획 <small>' + plans.length + '줄</small></h2>' + planTable(plans, true) + '</section>';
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
  shell(hq, at, esc(p) + ' <small>쪽 상세</small>', body + '<p class="note">다른 쪽: ' + pages.map(k => lnk('p', k)).join(' · ') + '</p>');
}
function viewLog(rows, hq, at) {
  const L = arr(hq, '점검').slice().sort(byNew), days = [...new Set(L.map(logDate))];
  shell(hq, at, '점검 기록 <small>날짜별 · 새것 위 · ' + L.length + '줄</small>', L.length ? days.map(d => '<section class="card"><h2>' + esc(d) + ' <small>' + L.filter(l => logDate(l) === d).length + '줄</small></h2>' + logTable(L.filter(l => logDate(l) === d), true) + '</section>').join('') : '<section class="card">' + EMPTY(hq) + '</section>');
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
  const act = (step, d) => A.find(r => r['단계'] === step && r['날짜'] === d);
  const sumPlan = (step, d, k) => { const L = F.filter(f => f['단계'] === step && planOf(f, d) && isNum(f[k])); return L.length ? L.reduce((a, f) => a + +f[k], 0) : null; };
  const cellHtml = (pr, d) => {
    const mine = pr.line ? F.filter(f => f['줄'] === pr.line && f['단계'] === pr.step && planOf(f, d)) : [], a = act(pr.step, d), past = Date.parse(d + 'T00:00:00Z') / DAY <= t;
    const pin = mine.length && isNum(mine[0]['계획들어옴']) ? mine.reduce((x, f) => x + (isNum(f['계획들어옴']) ? +f['계획들어옴'] : 0), 0) : null, pout = mine.length && mine.some(f => isNum(f['계획끝남'])) ? mine.reduce((x, f) => x + (isNum(f['계획끝남']) ? +f['계획끝남'] : 0), 0) : null;
    const tot = pr.line ? sumPlan(pr.step, d, '계획끝남') : null, aout = a && isNum(a['끝남']) ? +a['끝남'] : null;
    const behind = past && tot !== null && (aout === null || aout < tot) && !(pr.line === '' );
    const planTxt = pr.line ? (mine.length ? '계획 ' + (pin === null ? '미확인' : num(pin)) + ' / ' + (pout === null ? '미확인' : num(pout)) + (mine[0]['단위'] ? ' <small class="mut">' + esc(mine[0]['단위']) + '</small>' : '') : '<span class="mut">계획 없음</span>') : '<span class="mut">계획 없음</span>';
    const actTxt = a ? '실제 ' + (isNum(a['들어옴']) ? num(a['들어옴']) : '미확인') + ' / ' + (isNum(a['끝남']) ? num(a['끝남']) : '미확인') + ' <span class="mut">쌓임 ' + (isNum(a['쌓임']) ? num(a['쌓임']) : '미확인') + '</span>' : (past ? '실제 <span class="mut">미확인</span>' : '<span class="mut">—</span>');
    const cls = !mine.length && pr.line ? '' : behind ? 'late' : a && tot !== null ? 'ok' : '';
    return '<td class="fc ' + cls + (d === tISO ? ' today' : '') + '"><div>' + planTxt + '</div><div>' + actTxt + '</div>' + (behind ? '<div>' + badge('늦음', 'late') + '</div>' : '') + '</td>';
  };
  const grid = days.length && (pairs.length || onlyStat.length) ?
    '<div class="scroll"><table class="tt"><thead><tr><th>줄</th><th>단계</th>' + days.map(d => '<th class="' + (d === tISO ? 'today' : '') + '">' + esc(d.slice(5)) + (d === tISO ? ' ' + badge('오늘', 'late') : '') + '</th>').join('') + '</tr></thead><tbody>' +
    [...pairs, ...onlyStat].map(pr => '<tr><td class="d">' + (pr.line ? '<b>' + esc(pr.line) + '</b>' : '<span class="mut">계획 줄 없음 · 통계만</span>') + '</td><td class="d">' + esc(pr.step) + '</td>' + days.map(d => cellHtml(pr, d)).join('') + '</tr>').join('') + '</tbody></table></div>' : EMPTY(hq);
  // ② 단계마다 지금 쌓임 · 임자 · 자동
  const stSorted = stageNames.slice().sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const stRows = stSorted.map(s => {
    const mine = F.filter(f => f['단계'] === s), A2 = A.filter(r => r['단계'] === s).sort((a, b) => String(b['날짜']).localeCompare(String(a['날짜']))), last = A2[0];
    const owners = [...new Set(mine.map(f => f['임자']).filter(Boolean))], au = [...new Set(mine.map(f => f['자동']).filter(Boolean))];
    const autoV = !mine.length ? '' : mine.some(f => !f['자동']) && !au.length ? '' : au.length === 1 && mine.every(f => f['자동']) ? au[0] : '일부';
    return '<tr class="' + (autoV === '아니오' ? 'warm' : '') + '"><td class="d"><b>' + esc(s) + '</b></td><td class="d r">' + (last && isNum(last['쌓임']) ? num(last['쌓임']) + (last['단위'] ? ' <small class="mut">' + esc(last['단위']) + '</small>' : '') : UNK) + '</td><td class="d">' + (last ? esc(String(last['날짜']).slice(5)) : UNK) + '</td><td>' + (owners.length ? esc(owners.join(' · ')) : UNK) + '</td><td>' + (mine.length ? autoB(autoV) : badge('계획 줄 없음', 'unk')) + '</td></tr>';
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
    '<section class="card"><h2>타임테이블 <small>가로 = 날 · 세로 = 줄 × 단계' + (cut ? ' · 오늘 앞 4일 · 뒤 9일만' : '') + '</small></h2>' + grid +
    '<p class="note">계획 = 공정 계획(들어옴 / 끝남) · 실제 = 발행기 통계 「단계」 표의 그날 값(들어옴 / 끝남 · 쌓임). 통계 표에는 줄을 가르는 칸이 없어 <b>실제는 단계 합</b>으로만 보이고, 같은 단계의 줄이 여럿이면 줄마다 같은 실제가 보임 · 늦음은 그날 단계 계획 끝남 합보다 실제 끝남이 적을 때(오늘 포함) · 실제가 없으면 「미확인」.</p></section>' +
    '<section class="card"><h2>단계마다 지금 쌓임 · 임자 · 자동 <small>' + stSorted.length + '단계</small></h2>' + (stRows ? '<div class="scroll"><table><thead><tr><th>단계</th><th class="r">지금 쌓임</th><th>그 값의 날</th><th>임자</th><th>자동</th></tr></thead><tbody>' + stRows + '</tbody></table></div>' : EMPTY(hq)) + '</section>' +
    '<section class="card"><h2>마무리할 것 <small>' + M.length + '줄 · 기한 지난 것 위</small></h2>' + mT + '</section>');
}
let ST = null;
function route() {
  if (!ST) return; const {rows, hq, at} = ST, m = /^([wsp])=(.*)$/.exec(safeDec(location.hash.slice(1)));
  try {
    if (location.hash === '#log') viewLog(rows, hq, at); else if (location.hash === '#f') viewProcess(rows, hq, at); else if (m && m[1] === 'w') viewWorker(rows, hq, at, m[2]); else if (m && m[1] === 's') viewSubject(rows, hq, at, m[2]); else if (m && m[1] === 'p') viewPage(rows, hq, at, m[2]); else home(rows, hq, at);
  } catch (e) { try { console.error(e); } catch {} say('이 쪽을 그리지 못했습니다 · 전체로 돌아가 다시 열어 주세요', true); }
}
const boot = (rows, hq, at) => { ST = {rows, hq, at}; route(); };
window.addEventListener('hashchange', route);
function home(rows, hq, at) {
  const {card, stateOf, prog} = mk(rows, hq);
  const open = rows.filter(r => r['상태'] !== '끝');
  const me = open.filter(r => r['임자'] === '형').map(r => ({r, d: due(r['기한'])})).sort((a, b) => a.d.n - b.d.n);
  const dated = me.filter(x => x.d.n < 1e9), undated = me.filter(x => x.d.n >= 1e9);
  const others = open.filter(r => r['임자'] !== '형');
  const stuck = others.filter(r => stateOf(r) === '막힘'), late = others.filter(r => stateOf(r) === '늦음');
  const W = (hq['작업자'] || []).map(w => ({w, s: workerState(w)})).sort((a, b) => a.s[2] - b.s[2]);
  const cnt = k => W.filter(x => k.includes(x.s[0])).length;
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
    topLine(hq) + '<section class="card" id="grid">' + gridHtml(hq) + '</section>' +
    '<section class="card" id="wtoday"><h2>작업자 오늘 <small>작업자마다 한 줄 · 걸린 것 위</small></h2>' + workerToday(hq) + '</section>' +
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
