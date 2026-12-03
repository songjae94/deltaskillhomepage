import {S, $, esc, say, X, num, UNK, call, view, health, steps, progress, segState, lineState, open1, mark, due, md, iso, dayNo, todayNo, stamp, stale, SEG, word, worst, list, group, nick, path, plain, shortRow, shorts, rowState, memosOf, allowed, tidy, tag, old, idOf, jobOf} from './app-core.js?v=1203c';
import * as E from './app-edit.js?v=1203c';
import {draw, rowSheet, jobSheet, jobStep, tagSheet} from './app-target.js?v=1203c';
const calc = () => window.DSDeepHQ.calc, arr = k => S.hq && Array.isArray(S.hq[k]) ? S.hq[k] : [];
export const deepLinks = L => '<p class="deep"><b>자세히</b>' + L.map(([h, t]) => '<a href="' + (h[0] === '#' || h[0] === '/' ? h : '#/old/' + h) + '">' + esc(t) + '</a>').join('') + '</p>';
const head = (t, line, right = '') => '<header class="hd"><h1>' + t + '</h1>' + (line ? '<p class="line">' + line + '</p>' : '') + right + '</header>';
const q0 = s => new URLSearchParams(s || '');
const none = t => '<p class="none">' + t + '</p>';
const tabs = (L, cur, label = '탭') => '<nav class="tabs" aria-label="' + label + '">' + L.map(([h, t]) => '<a href="' + h + '"' + (h === cur ? ' aria-current="true"' : '') + '>' + t + '</a>').join('') + '</nav>';
export const trow = (href, st, name, next, who, d, attr = '') => '<li><' + (href ? 'a href="' + href + '"' : 'button type="button" ' + attr) + ' class="ln five">' + mark(st) + '<b>' + esc(name) + '</b><span class="nt">' + next + '</span><span class="sp">' + esc(who || '') + '</span>' + d + '</' + (href ? 'a' : 'button') + '></li>';
const th = L => '<div class="th five" aria-hidden="true">' + L.map(x => '<span>' + x + '</span>').join('') + '</div>';
const TH = th(['상태', '이름', '다음 할 일', '누가', '날']);
const trT = t => { const v = view(t), n = v.next.find(x => !x.done); return trow(path(t), v.state, t.name, n ? X(n.t) : UNK, n?.w || v.who, n && n.due ? due(n.due) : v.due ? due(v.due) : '<span class="dt unk">날 미정</span>'); };
const RK = ['막힘', '늦음', '느림', '하는 중', '아직', '미확인', '끝'];
const bySt = (a, b) => RK.indexOf(view(a).state) - RK.indexOf(view(b).state);
function more(L, first, f, id = 'm') { return '<ul class="rows" data-more="' + id + '">' + L.slice(0, first).map(f).join('') + '</ul>' + (L.length > first ? '<details class="fd mr"><summary>더 보기 <span>' + (L.length - first) + '</span></summary><ul class="rows">' + L.slice(first).map(f).join('') + '</ul></details>' : ''); }
const common = e => { const g = e.target.closest('[data-tag]'); if (g) { tagSheet(g.dataset.tag, g.dataset.at); return true; } const r = e.target.closest('[data-row]'); if (r) { rowSheet(r.dataset.row); return true; } const j = e.target.closest('[data-job]'); if (j) { jobSheet(j.dataset.job); return true; } };
const statAt = () => (S.hq?.['통계'] || {})['지은때'] || '';
const MISS = new Set(['아침 글 없음', '덜 적음', '마감 글 없음']);
const sixM = s => six(s) === '늦음' ? '<span class="m m-late"><i aria-hidden="true">▲</i><span class="vh">' + esc(s) + '</span></span>' : mark(six(s), 1);
const six = s => s === '적음' ? '끝' : s === '아직' ? '아직' : '늦음';
export const dailyMiss = () => { const D = S.daily?.page; return D ? D.rows.reduce((a, r) => a + MISS.has(r.startState) + MISS.has(r.endState), 0) : null; };
const checkText = (k, c) => c ? (c.none === undefined ? esc(c.who) + ' ' + esc(c.at.slice(11, 16) || c.at) + (c.miss ? ' · 빠진 곳 ' + esc(c.miss) : '') : c.none ? '<span class="m m-late"><i aria-hidden="true">▲</i></span>확인 안 됨' : '아직') : UNK;
export const dailyChips = D => D ? D.rows.map(r => '<a class="ch dc" href="#/t/' + (idOf(r.name)) + '" title="시작 ' + esc(r.startState) + ' · 한 일 ' + r.did.length + ' · 마감 ' + esc(r.endState) + '">' + esc(r.name) + sixM(r.startState) + r.did.length + sixM(r.endState) + '</a>').join('') : UNK;
const dailyFoot = D => { const cm = D.commits, bad = D.rows.reduce((a, r) => a + r.bad.length, 0); return '확인: 시작 ' + checkText('시작', D.check.시작) + ' · 마감 ' + checkText('마감', D.check.마감) + ' · 못 읽은 줄 ' + bad + ' · 글에 없는 커밋 ' + (cm ? cm.none.length : '안 잼'); };
function dailyTable(D, wide) {
  if (!D) return none('하루 글 ' + UNK + ' · 읽는 도구가 돌지 않았습니다');
  const cell = (x, k) => '<span><span class="mo">' + k + ' </span>' + sixM(x) + (wide ? esc(x) : '') + '</span>';
  const row = r => '<li><a class="ln dg" href="#/t/' + (idOf(r.name)) + '"><b>' + esc(r.name) + '</b>' + cell(r.startState, '시작') + '<span class="n"><span class="mo">한 일 </span>' + r.did.length + '</span>' + cell(r.endState, '마감') + '<span class="dt">' + (r.bad.length ? '못 읽음 ' + r.bad.length : '') + '</span></a></li>';
  return '<div class="th dg" aria-hidden="true"><span>작업 창</span><span>시작</span><span>한 일</span><span>마감</span><span></span></div><ul class="rows dgs">' + D.rows.map(row).join('') + '</ul>' +
    '<p class="sub">' + dailyFoot(D) + '</p>';
}
function stepDays(x) {
  const A = (S.hq?.['통계'] || {})['단계'] || [], D = [...new Set(A.map(r => r['날짜']))].sort().reverse(); let n = 0;
  for (const d of D) { const L = A.filter(r => r['날짜'] === d && (x.s || []).includes(r['단계']) && r['단위'] === '묶음'); if (!L.length) break; if (L.reduce((a, r) => a + (Number(r['쌓임']) || 0), 0) > 0) n++; else break; }
  return {n, more: n === D.length};
}
const near = (L, t0) => [...L.filter(o => o.n >= t0).sort((a, b) => a.n - b.n), ...L.filter(o => o.n < t0).sort((a, b) => b.n - a.n)];
export function todayData() {
  const sh = shorts(), C = list('customer'), t0 = todayNo(), open = S.rows.filter(r => r['상태'] !== '끝');
  const mine = C.flatMap(c => c.lines.filter(l => open1(l) && l.hand === '형' && ['ask', 'task'].includes(l.kind) && l.due).map(l => ({k: l.kind === 'ask' ? '답' : '일', n: dayNo(l.due), t: l.name, href: path(c), d: l.due})));
  const hy = open.filter(r => r['임자'] === '형' && r['기한']).map(r => ({k: sh[r.id]?.k === '답' ? '답' : '일', n: dayNo(r['기한']), t: shortRow(r), row: r.id, d: r['기한']}));
  const seen = new Set(), ans = near([...hy, ...mine].filter(o => { const k = o.k + o.t; if (seen.has(k)) return false; seen.add(k); return true; }), t0);
  const act = near(open.filter(r => r['임자'] !== '형' && r['기한'] && ['늦음', '막힘', '하는 중'].includes(rowState(r))).map(r => ({n: dayNo(r['기한']), t: shortRow(r), row: r.id, d: r['기한'], w: r['임자']})), t0);
  const late = open.filter(r => rowState(r) === '늦음').length, nodue = open.filter(r => !r['기한']).length;
  const stops = [], mk = S.by['s_mkmatch'];
  const m = arr('마무리').filter(r => r['상태'] === '멈춤' && calc().isNum(r['수'])).sort((a, b) => b['수'] - a['수'])[0];
  if (m) { const st = calc().STEPS.find(x => /^답/.test(x.n)), d = st ? stepDays(st) : {n: 0}; stops.push({big: 1, t: (sh[m.id]?.s || tidy(m['무엇'])) + ' ' + num(m['수']) + m['단위'], days: d.n ? d.n + '일째' + (d.more ? ' 넘게' : '') : '', w: mk ? view(mk).hand || view(mk).who : '', href: '#/line'}); }
  const bad = list('service', t => !['돈', '법인', '법무', '홍보', '전략기획', '운영'].includes(t.body?.group)).map(t => ({t, v: view(t)})).filter(x => x.v.state === '막힘' && x.t.body?.big && x.t.id !== 's_mkmatch').sort((a, b) => (dayNo(a.v.due) ?? 1e9) - (dayNo(b.v.due) ?? 1e9));
  for (const x of bad) stops.push({t: nick(x.t), days: '', w: x.v.hand || x.v.who, href: path(x.t)});
  const empty = C.filter(c => !view(c).next.some(x => !x.done));
  const big = list('plan', t => t.body?.big).sort((a, b) => dayNo(a.open) - dayNo(b.open)).slice(0, 4);
  return {ans, act, late, nodue, stops, empty, cust: C, big};
}
import {countOf, pct, sumCount} from './app-count.js?v=1203c';
const n0 = v => { const x = Number(String(v ?? '').replace(/,/g, '')); return String(v ?? '').trim() !== '' && isFinite(x) ? x : null; };
const CO = new Set(['돈', '법인', '법무', '홍보', '전략기획', '운영', '형', '본부', '계획']);
const grpOf = g => { const a = String(g || '').split(' · ')[0].trim(); return !a || CO.has(a) ? '회사' : a === '생산' ? '문항 생산' : a; };
export const weekStart = t0 => t0 - new Date(t0 * 864e5).getUTCDay();
export function weekData(staff) {
  const t0 = todayNo(), sun = weekStart(t0), inW = n => n !== null && n >= sun && n < sun + 7;
  const subs = t => { const L = (t.lines || []).filter(l => !l.archived && !l.na && ['step', 'task'].includes(l.kind)); return L.length ? {n: L.filter(l => l.state === '끝').length, all: L.length} : null; };
  const jobNum = t => { const j = t.body?.job ? jobOf(t.body.job) : null, a = n0(j?.['지금수']), b = n0(j?.['전체수']); return j && a !== null && b ? {n: a, all: b} : null; };
  const rec = s => { const w = word(s); return s && w !== '미확인' ? w : ''; };
  let A;
  if (staff) A = S.rows.filter(r => inW(dayNo(r['기한']))).map(r => ({t: shortRow(r), w: r['임자'], d: r['기한'], p: null, c: countOf(r), s: rec(r['상태']), g: r['갈래'] || '갈래 없음', href: '#/old/work/all'}));
  else {
    const plans = list('plan', t => t.body?.period ? t.body.period === '이번 주' : inW(dayNo(t.open))).map(t => ({t: nick(t), w: t.body?.read?.who || t.owner, d: t.open, p: subs(t) || jobNum(t), c: countOf(t), s: rec(t.body?.read?.state), g: grpOf(t.body?.group), href: plain(t)}));
    const cl = list('customer').flatMap(c => c.lines.filter(l => !l.archived && !l.na && ['task', 'step'].includes(l.kind) && inW(dayNo(l.due))).map(l => ({t: l.name, w: l.owner || l.hand, d: l.due, p: null, c: countOf(l), s: rec(l.state), g: c.service === 'academy' ? '학원' : '단과 강사', href: path(c)})));
    const sv = list('service').map(t => ({t, v: view(t)})).filter(x => inW(dayNo(x.v.due))).map(x => ({t: nick(x.t), w: x.v.hand || x.v.who, d: x.v.due, p: subs(x.t) || jobNum(x.t), s: rec(x.t.body?.read ? x.t.body.read.state : (x.t.lines || []).length ? x.v.state : ''), g: grpOf(x.t.body?.group), href: path(x.t)}));
    const ct = (S.by['o_rows']?.lines || []).filter(l => l.kind === 'contract' && !l.archived && inW(dayNo(l.due))).map(l => ({t: l.grp + ' · ' + l.name, w: l.owner || l.hand, d: l.due, p: null, s: rec(l.state), g: '회사', href: '#/money?tab=law'}));
    A = [...plans, ...cl, ...sv, ...ct];
  }
  const L = A.map(x => { const n = dayNo(x.d), s = x.c ? x.s || (x.c.n >= x.c.all ? '끝' : x.c.n ? '하는 중' : '') : x.p ? (x.p.n >= x.p.all ? '끝' : '하는 중') : x.s, done = s === '끝';
    const k = done ? 'fin' : !s ? 'unk' : s === '아직' ? 'todo' : 'doing';
    const lt = done ? 'g' : s === '막힘' || (n !== null && n < t0) ? 'r' : !s || (s === '아직' && n !== null && n <= t0 + 1) ? 'y' : 'g';
    return {...x, p: x.c || x.p, n, s, done, k, lt}; });
  const ORD = {r: 0, y: 1, g: 2};
  L.sort((a, b) => (a.done - b.done) || (ORD[a.lt] - ORD[b.lt]) || ((a.n ?? 1e9) - (b.n ?? 1e9)));
  const G = [...new Set(L.map(x => x.g))].map(g => ({g, L: L.filter(x => x.g === g)})).map(o => ({...o, lt: o.L.some(x => !x.done && x.lt === 'r') ? 'r' : o.L.some(x => !x.done && x.lt === 'y') ? 'y' : 'g', n: Math.min(...o.L.filter(x => !x.done).map(x => x.n ?? 1e9), 1e9)}));
  G.sort((a, b) => (ORD[a.lt] - ORD[b.lt]) || (a.n - b.n));
  return {sun, L, G, num: L.filter(x => x.p).length, st: L.filter(x => !x.p && x.s).length, unk: L.filter(x => !x.p && !x.s).length};
}
const LT = {r: '기한 지남 또는 중단', y: '주의', g: '순조'}, KS = [['fin', '끝'], ['doing', '하는 중'], ['todo', '안 함'], ['unk', '미확인']];
const tally = L => Object.fromEntries(KS.map(([k]) => [k, L.filter(x => x.k === k).length]));
const stack = (c, all) => '<span class="stk" aria-hidden="true">' + KS.map(([k]) => c[k] ? '<i class="s-' + k + '" style="flex:' + c[k] + '"></i>' : '').join('') + (all ? '' : '<i class="s-none" style="flex:1"></i>') + '</span>';
const counts = c => KS.map(([k, t]) => '<span class="c-' + k + '"><i aria-hidden="true"></i>' + t + ' ' + c[k] + '</span>').join('');
const segs = s => '<span class="sg" role="img" aria-label="상태 ' + esc(say(s)) + '">' + ['아직', '하는 중', '끝'].map(k => '<i' + (s === k || (k === '하는 중' && s === '막힘') ? ' class="on"' : '') + '>' + (k === '아직' ? '안 함' : k === '하는 중' && s === '막힘' ? '중단' : k) + '</i>').join('') + '</span>';
const nums = (p, k = '') => '<span class="pg cnt' + k + '"><span class="meter" aria-hidden="true"><i style="width:' + pct(p) + '%"></i></span><span class="n">' + num(p.n) + ' / ' + num(p.all) + (p.unit ? ' ' + esc(p.unit) : '') + ' · ' + pct(p) + '%</span></span>';
export function weekBox(at, staff) {
  const w = weekData(staff), N = w.L.length, c = tally(w.L), stop = w.L.filter(x => !x.done && x.s === '막힘').length, late = w.L.filter(x => !x.done && x.lt === 'r').length - stop, T = staff ? '이번 주 할 일' : '이번 주 계획';
  const prog = x => x.p ? x.c ? nums(x.c) : '<span class="pg"><span class="meter" aria-hidden="true"><i style="width:' + Math.round(100 * Math.min(1, x.p.n / x.p.all)) + '%"></i></span><span class="n">' + num(x.p.n) + ' / ' + num(x.p.all) + '</span></span>' : x.s ? segs(x.s) : '<span class="pg">' + UNK + '</span>';
  const row = x => '<li><a class="wk" href="' + x.href + '" title="' + esc(x.t) + '"><span class="lt lt-' + x.lt + '"><span class="vh">' + LT[x.lt] + '</span></span><b>' + esc(x.t) + '</b><span class="sp">' + esc(String(x.w || '').split(/[ ·(]/)[0] || '미정') + '</span>' + due(x.d, x.done) + prog(x) + '</a></li>';
  const grp = o => { const gc = tally(o.L), gs = sumCount(o.L.map(x => x.c)), r1 = o.L.find(x => !x.done && x.lt === 'r'), d1 = o.L.find(x => !x.done && x.n === o.n);
    return '<li><details class="fd wg"><summary><span class="lt lt-' + o.lt + '"><span class="vh">' + LT[o.lt] + '</span></span><b title="' + esc(o.g) + '">' + esc(o.g) + '</b><span class="gn">' + o.L.length + '</span>' + stack(gc, o.L.length) + '<span class="cn">' + counts(gc) + '</span>' + (d1 ? due(d1.d) : '<span class="dt"></span>') +
      (gs ? '<span class="gs">셀 수 있는 일 ' + gs.of + nums(gs) + '</span>' : '') + (r1 ? '<span class="pv"><span class="m m-late"><i aria-hidden="true">▲</i></span>' + esc(r1.t) + ' · ' + md(r1.d) + '</span>' : '') + '</summary><ul class="wks">' + o.L.map(row).join('') + '</ul></details></li>'; };
  return '<section class="week" aria-label="' + T + '"><div class="wh"><h2>' + T + ' <span class="dt">' + md(iso(w.sun)) + ' ~ ' + md(iso(w.sun + 6)) + '</span></h2>' +
    '<p class="big"><span><small>끝</small><b>' + c.fin + ' / ' + N + '</b></span><span><small>하는 중</small><b>' + c.doing + '</b></span><span class="' + (late ? 'bad' : '') + '"><small>기한 지남</small><b>' + late + '</b></span><span class="' + (stop ? 'bad' : '') + '"><small>중단</small><b>' + stop + '</b></span></p>' + tag(staff ? 'rows' : 'plan', at) +
    '<div class="wbar">' + stack(c, N) + '<span class="cn">' + counts(c) + '</span></div></div>' +
    (N ? '<ul class="wgs">' + w.G.map(grp).join('') + '</ul>' : none('이번 주에 걸린 일이 적혀 있지 않습니다')) +
    '<p class="sub">진행 근거: 수 ' + w.num + ' · 상태만 ' + w.st + ' · 미확인 ' + w.unk + (staff ? ' · 할 일 표에서 볼 수 있는 줄만' : ' · <a href="#/plan">계획</a>') + '</p></section>';
}
export const workerCounts = () => {
  const W = list('worker'), last = t => t.lines.filter(l => l.kind === 'stop' && !l.archived).sort((a, b) => a.at < b.at ? 1 : -1)[0];
  const stop = W.filter(t => { const l = last(t); return l ? l.state !== '풀림' : view(t).state === '막힘'; }), hy = W.filter(t => { const l = last(t); return l ? l.state === '형 누름' : view(t).state === '막힘' && /형/.test(view(t).hand || ''); });
  const J = S.daily?.auto?.jobs; return {stop: stop.length, wait: J ? J.filter(j => jobStep(j) === '검수 기다림').length : null, hy: hy.length};
};
export function flow() {
  const D = S.daily, L = [['총괄 표', S.hq?.['기준시각'] || S.at, 'rows'], ['발행기', statAt(), 'prod'], ['하루 글', D?.page?.at, 'daily'], ['맡긴 일', D?.auto?.at, 'jobs']], bad = L.filter(([, at, k]) => !at || old(at, k));
  return bad.length ? '<span class="m m-late"><i aria-hidden="true">▲</i></span>' + bad.map(x => x[0]).join(' · ') + ' 끊김' : '<span class="m"><i aria-hidden="true">●</i></span>자료 이어짐';
}
const SVC = [['홈페이지', '#/home', () => worst(group('홈페이지').filter(t => t.body.big).map(t => view(t).state))], ['딸깍 교재', '#/ddal', () => S.by['s_ddmain'] ? view(S.by['s_ddmain']).state : '미확인'], ['단과 강사', '#/teacher', () => { const C = list('customer', c => c.service === 'teacher'); return C.length ? worst(C.map(c => health(c)?.s || '하는 중')) : '아직'; }], ['학원', '#/academy', () => list('customer', c => c.service === 'academy').length ? '하는 중' : '아직'], ['문항 생산', '#/line', () => worst(group('문항 생산').filter(t => t.body.big).map(t => view(t).state))], ['자료 창고', '#/material', () => worst(group('교재와 자료').filter(t => t.body.big).map(t => view(t).state))]];
export function today(main) {
  const d = todayData(), t0 = todayNo(), miss = dailyMiss(), D = S.daily?.page, wc = workerCounts(), at = S.hq?.['기준시각'] || S.at || '';
  const li = o => '<li>' + (o.row ? '<button type="button" class="tl" data-row="' + esc(o.row) + '">' : '<a class="tl" href="' + o.href + '">') + (o.k ? '<span class="k">' + o.k + '</span>' : '') + '<b>' + esc(o.t) + '</b>' + due(o.d) + (o.row ? '</button>' : '</a>') + '</li>';
  const cell = (n, t, tg, body) => '<section class="cell c' + n + '"><h2>' + t + tg + '</h2>' + body + '</section>';
  const chip = (href, st, n) => '<a class="ch" href="' + href + '">' + mark(st, 1) + esc(n) + '</a>';
  const dA = d.ans.filter(o => o.k === '답'), nA = dA.length;
  main.innerHTML = '<div class="page today"><header class="hd"><h1>결재 대기 ' + nA + ' · 중단 ' + d.stops.length + '</h1><p class="line">' + flow() + ' · 하루 글 빠짐 ' + (miss === null ? '안 잼' : miss) + (D && D.check.시작.none ? ' · 확인 안 됨' : '') + '</p></header>' + weekBox(at) + '<div class="six">' +
    cell(1, '결재 대기', tag('rows', at), (nA ? '<ul>' + dA.slice(0, 4).map(o => li({...o, k: ''})).join('') + '</ul>' : none('없음')) + '<p class="rests">' + (nA > 4 ? '<a class="rest" href="#/tasks?o=' + encodeURIComponent('형') + '">나머지 ' + (nA - 4) + '</a>' : '') + '<a class="rest" href="#/tasks?o=' + encodeURIComponent('형') + '">대표 직접 할 일 ' + (d.ans.length - nA) + '</a></p>') +
    cell(2, '진행 업무', tag('rows', at), (d.act.length ? '<ul>' + d.act.slice(0, 3).map(li).join('') + '</ul>' : none('없음')) + '<a class="rest" href="#/tasks">기한 지남 ' + d.late + ' · 기한 없음 ' + d.nodue + '</a>') +
    cell(3, '중단', tag('prod', statAt()), d.stops.length ? '<ul>' + d.stops.slice(0, 3).map(s => '<li><a class="tl' + (s.big ? ' xl' : '') + '" href="' + s.href + '"><span class="m m-stop"><i aria-hidden="true">■</i><span class="vh">중단</span></span><b>' + esc(s.t) + '</b><span class="dt">' + esc([s.days, s.w ? s.w.split(/[ ·(]/)[0] + ' 손' : '풀 사람 미확인'].filter(Boolean).join(' · ')) + '</span></a></li>').join('') + '</ul>' : none('없음')) +
    cell(4, '고객', tag('cust', ''), d.empty.length ? '<ul>' + d.empty.slice(0, 3).map(c => '<li><a class="tl" href="' + path(c) + '">' + mark('미확인', 1) + '<b>' + esc(c.name) + '</b><span class="dt">다음 할 일 없음</span></a></li>').join('') + '</ul>' : '<p class="one">다음 할 일이 빈 고객 없음 · 고객 ' + d.cust.length + '</p>') +
    cell(5, '큰 날', tag('plan', ''), '<ul class="days">' + d.big.map(t => '<li><a class="tl" href="' + plain(t) + '"><b>' + md(t.open) + '</b><span>' + esc(nick(t)) + '</span></a></li>').join('') + '</ul>') +
    cell(6, '돈', tag('money', ''), '<p class="one"><a href="#/money">정산 값 없음</a></p>') + '</div>' +
    '<section class="board"><h2>회사 판</h2><p><b>서비스</b>' + SVC.map(([n, h, f]) => chip(h, f(), n)).join('') + '</p><p><b>작업자</b><a class="ch" href="#/workers">멈춤 ' + wc.stop + '</a><a class="ch" href="#/workers">검수 기다림 ' + (wc.wait === null ? '안 잼' : wc.wait) + '</a><a class="ch" href="#/workers">형 누름 ' + wc.hy + '</a>' + tag('jobs', S.daily?.auto?.at || '') + '</p>' +
    '<p><b>하루 글</b>' + dailyChips(D) + tag('daily', D?.at || '') + '</p>' + (D ? '<p class="sub">' + dailyFoot(D) + '</p>' : '') + '</section></div>';
  main.onclick = common;
}
export function plan(main, qs) {
  const q = q0(qs), P = ['이번 주', '다음 주', '12월', '1월 뒤'], p = P.includes(q.get('p')) ? q.get('p') : P[0], f = q.get('f') || '', t0 = todayNo(), mon = weekStart(t0);
  const inP = n => n === null ? false : p === P[0] ? n >= mon && n < mon + 7 : p === P[1] ? n >= mon + 7 && n < mon + 14 : p === P[2] ? n >= mon + 14 && n < dayNo('2027-01-01') : n >= dayNo('2027-01-01');
  const plans = list('plan', t => t.body?.period ? t.body.period === p : inP(dayNo(t.open))).map(t => ({n: dayNo(t.open) ?? 1e9, d: t.open, to: t.body?.to, when: t.body?.read?.when, t: t.name, w: t.body?.read?.who || t.owner, s: view(t).state, href: plain(t), g: t.body?.group || '계획', rel: (t.body?.rel || []).map(id => S.by[id]?.name)}));
  const cl = list('customer').flatMap(c => c.lines.filter(l => open1(l) && ['task', 'step'].includes(l.kind) && inP(dayNo(l.due))).map(l => ({n: dayNo(l.due), d: l.due, t: l.name, w: l.owner || l.hand, s: lineState(l), href: path(c), g: c.name, rel: []})));
  const sv = list('service').map(t => ({t, v: view(t)})).filter(x => inP(dayNo(x.v.due))).map(x => ({n: dayNo(x.v.due), d: x.v.due, t: x.t.name + ' 기한', w: x.v.who, s: x.v.state, href: path(x.t), g: x.t.body.group, rel: [x.t.name]}));
  const ct = (S.by['o_rows']?.lines || []).filter(l => l.kind === 'contract' && open1(l) && inP(dayNo(l.due))).map(l => ({n: dayNo(l.due), d: l.due, t: l.grp + ' · ' + l.name, w: l.owner || l.hand || '미정', s: lineState(l), href: '#/money?tab=law', g: '계약', rel: []}));
  const wp = f.startsWith('w:') ? arr('계획').filter(r => r['작업자'] === f.slice(2) && inP(dayNo(r['부터']))).map(r => ({n: dayNo(r['부터']), d: r['부터'], t: tidy(r['무엇']), w: r['작업자'], s: r['상태'], href: '#/old/w=' + encodeURIComponent(r['작업자']), g: '작업자', rel: []})) : [];
  let L = [...plans, ...cl, ...sv, ...ct, ...wp].sort((a, b) => a.n - b.n);
  const G = [...new Set(L.map(x => x.g))], W = [...new Set(list('worker', t => !t.body?.sub).map(nick))];
  if (f.startsWith('g:')) L = L.filter(x => x.g === f.slice(2)); if (f.startsWith('w:')) L = L.filter(x => String(x.w || '').includes(f.slice(2)));
  main.innerHTML = '<div class="page">' + head('계획', L.length + '줄', (S.save ? '<button type="button" class="b1" data-do="new">새 계획</button>' : '')) + '<nav class="tabs" aria-label="기간">' + P.map(x => '<a href="#/plan?p=' + encodeURIComponent(x) + '"' + (x === p ? ' aria-current="true"' : '') + '>' + x + '</a>').join('') + '<select aria-label="거름" id="pf"><option value="">모두</option>' + G.map(g => '<option value="g:' + esc(g) + '"' + (f === 'g:' + g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + W.map(w => '<option value="w:' + esc(w) + '"' + (f === 'w:' + w ? ' selected' : '') + '>작업자 ' + esc(w) + '</option>').join('') + '</select></nav>' + th(['상태', '날', '할 일', '누가', '갈래']).replace('five', 'five pl') +
    (L.length ? more(L, 10, x => '<li><a class="ln five pl" href="' + x.href + '">' + mark(x.s) + '<b>' + (x.d ? md(x.d) + (x.to ? '~' + md(x.to) : '') : esc(x.when || '날 미정')) + '</b><span class="nt">' + X(x.t) + '</span><span class="sp">' + esc(x.w || '미정') + '</span><span class="dt">' + esc(x.g) + '</span></a></li>') : none('이 기간에 적힌 계획이 없습니다')) + '<p class="sub">세금 · 등기 · 계약 기한은 이 쪽에만 둡니다 ' + tag('plan', '') + '</p>' + deepLinks([['t', '작업자 계획 막대 표'], ['due', '날짜 줄'], ['#/old/all?dp=plan', '회사 방향과 중점']]) + '</div>';
  $('#pf').onchange = e => { location.hash = '#/plan?p=' + encodeURIComponent(p) + (e.target.value ? '&f=' + encodeURIComponent(e.target.value) : ''); };
  main.onclick = e => { if (common(e)) return; if (e.target.closest('[data-do=new]')) E.create('plan'); };
}
export function ddal(main) {
  const t = S.by['s_ddmain']; if (!t) return main.innerHTML = none('딸깍 교재 자료가 없습니다');
  const L = arr('세부').filter(x => x['쪽'] === '딸깍'), G = [...new Set(L.map(x => x['갈래']))], nameD = {'계획': '날마다 계획', '형 결정': '형 결정'};
  const gs = G.map(g => { const X1 = L.filter(x => x['갈래'] === g), f = X1.filter(x => x['상태'] === '끝').length, s = worst(X1.map(x => x['상태'] !== '끝' && dayNo(x['까지']) !== null && dayNo(x['까지']) < todayNo() ? '늦음' : x['상태'])); return '<li><a class="ln" href="#/old/ddal">' + mark(s) + '<b>' + esc(nameD[g] || g) + '</b><span class="sp"></span><span class="dt">' + f + ' / ' + X1.length + '</span></a></li>'; }).join('');
  const sub = group('딸깍 교재').filter(x => x.id !== t.id);
  draw(main, t, {back: '#/services', backText: '서비스', extra: '<section class="card"><h2>걸음 · 공급표 · 주문</h2><ul class="rows">' + gs + '<li><span class="ln">' + mark('미확인') + '<b>공급표</b><span class="sp">줄 수 있는 수 미확인</span><span class="dt"></span></span></li>' + sub.map(x => '<li><a class="ln" href="' + path(x) + '">' + mark(view(x).state) + '<b>' + esc(x.name) + '</b><span class="sp"></span>' + due(view(x).due) + '</a></li>').join('') + '</ul></section>'});
}
export function customer(main, svc, id) {
  const t = S.by[id]; if (!t) return main.innerHTML = none('없는 고객입니다') + '<p><a href="#/' + svc + '">목록으로</a></p>';
  if (t.service !== svc) { location.replace('#/' + t.service + '/' + id); return; }
  draw(main, t, {back: '#/' + svc, backText: svc === 'teacher' ? '단과 강사' : '학원'});
}
export function process(main, svc) {
  const P = S.process[svc]; if (!P) return main.innerHTML = none(S.off || '표준 과정이 없습니다');
  main.innerHTML = '<div class="page">' + '<header class="hd"><a class="bk" href="#/' + svc + '">' + (svc === 'teacher' ? '단과 강사' : '학원') + '</a><h1>표준 과정</h1><span class="dt">' + esc(P.mark || '') + '</span></header><div class="proc">' + P.segs.map(s => '<section><h2>' + s.n + ' ' + esc(s.name) + '</h2><ol>' + P.lines.filter(l => l.seg === s.n).map(l => '<li><b>' + esc(l.name) + '</b><span>' + (esc(l.note) || '하는 일 ' + UNK) + '</span><span class="dt">' + (esc(l.owner) || '누가 미확인') + '</span></li>').join('') + (s.n === 4 ? '<li><b>달마다 새 표</b><span>청구 · 리포트 · 점검</span></li>' : '') + '</ol><p class="end">끝 조건 ' + esc(s.end) + '</p></section>').join('') + '</div><ul class="txt"><li>「끝」은 근거를 적어야 저장됩니다.</li><li>서명이 끝나기 전에는 「학생 가입」을 끝으로 저장할 수 없습니다.</li><li>걸음은 나란히 갈 수 있습니다.</li></ul></div>';
  main.onclick = null;
}
export function site(main) {
  const F = S.features, t = S.by['p_site'];
  main.innerHTML = '<div class="page"><header class="hd"><a class="bk" href="#/teacher">단과 강사</a><h1>함께 쓰는 기능</h1><span class="dt">배포됨이 되어야 고객이 켤 수 있음</span></header>' + TH.replace('다음 할 일', '덧글') + '<ul class="rows">' + F.map(f => trow('', f.state, f.name, esc(f.note), f.owner, due(f.due, f.state === '배포됨'), 'data-f="' + f.id + '"')).join('') + '</ul></div>';
  main.onclick = e => { const b = e.target.closest('[data-f]'); if (b && S.save) E.editLine(t, F.find(f => f.id === b.dataset.f)); };
}
export function line(main, qs) {
  if (!S.hq) return main.innerHTML = '<div class="page">' + head('문항 생산', '본부 표를 읽지 못했습니다') + '</div>';
  const C = calc(), st0 = S.by['s_mkmatch'], V = C.STEPS.map((x, i) => ({x, i, v: C.stepVal(x, S.hq), d: stepDays(x)})), mx = Math.max(1, ...V.map(o => o.v.wait || 0)), b = V.filter(o => o.v.wait > 0).sort((a, c) => c.v.wait - a.v.wait)[0], q = q0(qs).get('s'), k = V[q !== null && V[Number(q)] ? Number(q) : b ? b.i : 0], at = (S.hq['통계'] || {})['지은때'], G = group('문항 생산');
  const pc = o => o.v.wait ? Math.max(4, 100 * o.v.wait / mx).toFixed(0) : 0, wait = o => o.v.waitT ? o.v.waitT : o.v.wait === null ? '미확인' : num(o.v.wait);
  const svcOf = {'문항 짓기': 's_mkmake', '거두고 검사': 's_mkpack', '따로 풀어 보기': 's_mkblind', '눈으로 검사': 's_mkblind', '답 대조': 's_mkmatch', '정식 해설': 's_mksol', '등재': 's_mkenroll', '홈페이지 연결': 's_mklink', '형 눈판정': 's_mkjudge', '재료 고르기': 's_mkpack', '꾸러미 짓기': 's_mkpack'}[k.x.n], st = S.by[svcOf];
  const A = (S.hq['통계'] || {})['단계'] || [], D = [...new Set(A.map(r => r['날짜']))].sort().reverse().slice(0, 4), val = (d, f) => { const L = A.filter(r => r['날짜'] === d && (k.x.s || []).includes(r['단계']) && r['단위'] === '묶음' && C.isNum(r[f])); return L.length ? num(L.reduce((a, r) => a + Number(r[f]), 0)) : UNK; };
  main.innerHTML = '<div class="page">' + head('문항 생산', '묶음 · 문항 · 사람은 섞어 세지 않습니다 ' + tag('prod', at), '<a class="b1" href="/work/judge/">눈판정 열기</a>') + (b ? '<p class="call"><span class="m m-stop"><i aria-hidden="true">■</i>가장 많이 쌓인 곳</span><b>' + esc(b.x.n) + ' ' + num(b.v.wait) + '묶음</b><span>' + (b.d.n ? b.d.n + '일째' + (b.d.more ? ' 넘게' : '') + ' 쌓임' : '') + '</span><span class="dt">' + (st0 && (view(st0).hand || view(st0).who) ? esc(view(st0).hand || view(st0).who) + ' 손' : '풀 사람 ' + UNK) + '</span></p>' : '<p class="call"><b>막힌 걸음 ' + UNK + '</b></p>') +
    '<ol class="flow">' + V.map(o => '<li' + (o === k ? ' aria-current="true"' : '') + '><a href="#/line?s=' + o.i + '"><span class="bar" aria-hidden="true"><i style="height:' + pc(o) + '%;--p:' + pc(o) + '%"></i></span><b>' + esc(o.x.n) + '</b><span class="w">' + (o.v.wait === null && !o.v.waitT ? '—' : wait(o)) + '</span><span class="vs">' + mark(o.v.s) + '</span></a></li>').join('') + '</ol><p class="sub">막대는 기다리는 묶음 · 「—」는 미확인 · 센 때 ' + (at ? stamp(at) + (stale(at) ? ' 묵음' : '') : '미확인') + '</p>' +
    '<section class="card"><h2>' + esc(k.x.n) + ' ' + mark(k.v.s) + '</h2><p class="sub">' + esc(k.x.d) + '</p><dl class="kv">' + [['누가', esc(k.v.own) || UNK], ['오늘 끝', k.v.done === null ? UNK : num(k.v.done) + (k.v.u || '')], ['기다림', wait(k) === '미확인' ? UNK : wait(k) + (k.v.waitT ? ' ' + k.v.waitS : '묶음')], ['며칠째', k.d.n ? k.d.n + '일' + (k.d.more ? ' 넘게' : '') : k.v.wait === 0 ? '안 쌓임' : UNK]].map(x => '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>').join('') + '</dl>' +
    (k.x.s ? '<table class="tb"><thead><tr><th>날</th><th class="r">들어옴</th><th class="r">끝남</th><th class="r">쌓임</th></tr></thead><tbody>' + D.map(d => '<tr><td>' + d.slice(5) + '</td><td class="r">' + val(d, '들어옴') + '</td><td class="r">' + val(d, '끝남') + '</td><td class="r">' + val(d, '쌓임') + '</td></tr>').join('') + '</tbody></table>' : '') + (st ? '<p class="add"><a href="' + path(st) + '">' + esc(st.name) + ' 관리와 기록</a></p>' : '') + '</section>' +
    '<section class="card"><h2>되돌림</h2><dl class="kv"><div><dt>되돌린 수</dt><dd>안 잼</dd></div><div><dt>까닭</dt><dd>안 잼</dd></div><div><dt>다시 온 수</dt><dd>안 잼</dd></div></dl><p class="sub">검수 판정을 이 화면에 적기 시작하면 셉니다(작업자 쪽 「검수 적기」).</p>' + (S.memo?.num ? '<h3>수의 뜻</h3><ul class="txt">' + S.memo.num.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '</section>' + '<details class="fd" data-fold="g"><summary>이 묶음의 일 <span>' + G.length + '</span></summary><ul class="rows">' + G.slice().sort(bySt).map(trT).join('') + '</ul></details><details class="fd" data-fold="s"><summary>과목</summary><p class="deep">' + ['대수', '공통수학1', '미적분Ⅱ', '확률과 통계'].map(s => '<a href="#/old/s=' + encodeURIComponent(s) + '">' + s + '</a>').join('') + '</p></details>' +
    deepLinks([['line', '공정 전체'], ['f', '날짜표와 마무리'], ['q', '대기줄'], ['prod', '통계 표'], ['p=prod', '생산 줄'], ['judge', '눈판정 볼 것'], ['p=judge', '눈판정 줄'], ['a=repair', '고침과 그림'], ['a=bank', '문항 은행']]) + '</div>';
  main.onclick = common;
}
export function services(main) {
  main.innerHTML = '<div class="page">' + head('서비스', '') + '<ul class="rows">' + SVC.map(([n, h, f]) => '<li><a class="ln" href="' + h + '">' + mark(f()) + '<b>' + n + '</b></a></li>').join('') + '</ul></div>';
  main.onclick = common;
}
const HP = [['공부하기', ['s_hpstudy']], ['타임어택', ['s_hptimed']], ['만들기', ['s_hpmakebook', 's_hpprint', 's_hpmakestudent', 's_hpmakevariant', 's_hpmakecsat', 's_hpcustom', 's_hphwp']], ['뽑기', ['s_hpdraw']], ['수능', ['s_hpcsat', 's_hpcsatmock', 's_hpexam', 's_hpanalysis', 's_hpstore']], ['오답과 기록', ['s_hpnotes', 's_hprecord', 's_hpdiag']], ['공부 스케줄', ['s_hpplan']], ['리마인드', ['s_hpremind']], ['교재 판매', ['s_hpsale', 's_hpmaterials', 's_hppass', 's_hppoint', 's_hppay']], ['회원', ['s_hpmember', 's_hpcare', 's_hpparents', 's_hpclass', 's_hpinfo', 's_hpfront']]];
const LIVE = ['배포', '운영'], OPEN = ['맛보기', '로그인하면', '돈 내면'];
const lineOf = (t, k) => t?.lines.find(l => l.kind === k && !l.archived);
export function home(main) {
  const R = HP.map(([n, ids]) => { const t = S.by[ids[0]], st = lineOf(t, 'stage'), dr = lineOf(t, 'door'), v = t ? view(t) : null, nx = v?.next.find(x => !x.done), s = st?.state || '미확인', g = dr?.state || '미확인';
    const odd = s !== '미확인' && g !== '미확인' && ((LIVE.includes(s) && g === '닫힘') || (!LIVE.includes(s) && OPEN.includes(g))); return {n, t, s, g, gd: dr?.due, v, nx, odd, sub: ids.slice(1).map(id => S.by[id]).filter(Boolean)}; });
  R.sort((a, b) => b.odd - a.odd);
  const used = new Set(HP.flatMap(x => x[1])), rest = group('홈페이지').filter(t => !used.has(t.id)).sort(bySt), unk = R.filter(r => r.s === '미확인' || r.g === '미확인').length;
  const row = r => '<li><a class="ln hp" href="' + (r.t ? path(r.t) : '#/home') + '">' + mark(r.v?.state || '미확인') + '<b>' + esc(r.n) + '</b><span>' + (r.odd ? '<span class="m m-stop"><i aria-hidden="true">■</i></span>어긋남 ' : '') + esc(r.s) + '</span><span>' + esc(r.g) + (r.gd ? ' <span class="dt">' + md(r.gd) + '</span>' : '') + '</span><span class="nt">' + (r.nx ? X(r.nx.t) : UNK) + '</span>' + (r.nx?.due ? due(r.nx.due) : r.v?.due ? due(r.v.due) : '<span class="dt"></span>') + '</a></li>';
  main.innerHTML = '<div class="page">' + head('홈페이지', '열 줄 · 걸음이나 손님 문이 미확인 ' + unk + ' ' + tag('door', ''), (S.save ? '<button type="button" class="b1" data-do="new">새 서비스</button>' : '')) +
    '<div class="th hp" aria-hidden="true"><span>상태</span><span>이름</span><span>걸음</span><span>손님 문</span><span>다음 할 일</span><span>날</span></div><ul class="rows">' + R.map(row).join('') + '</ul>' +
    '<p class="sub">걸음 = 기획 → 짓기 → 시험 → 배포 → 운영 · 손님 문 = 닫힘 · 안내만 · 맛보기 · 로그인하면 · 돈 내면 · 미확인(확인한 날과 함께). 각 줄을 열어 적습니다.</p>' +
    '<details class="fd mr" data-fold="sub"><summary>줄마다 딸린 일 <span>' + R.reduce((a, r) => a + r.sub.length, 0) + '</span></summary>' + R.filter(r => r.sub.length).map(r => '<h3>' + esc(r.n) + '</h3><ul class="rows">' + r.sub.map(trT).join('') + '</ul>').join('') + '</details>' +
    (rest.length ? '<details class="fd mr" data-fold="rest"><summary>열 줄 밖 <span>' + rest.length + '</span></summary><ul class="rows">' + rest.map(trT).join('') + '</ul></details>' : '') +
    deepLinks([['jobs', '다른 작업'], ['a=study', '공부하기 표'], ['a=csat', '수능공부 표'], ['a=draw', '뽑기 표'], ['a=book', '교재 판매 표'], ['a=site', '홈페이지 공통 표'], ['p=judge', '페이지별 진척']]) + '</div>';
  main.onclick = e => { if (common(e)) return; if (e.target.closest('[data-do=new]')) E.create('service'); };
}
export function material(main) {
  const A = group('교재와 자료'), B = A.filter(t => t.body.big).sort(bySt), R = A.filter(t => !B.includes(t)).sort(bySt), V = A.map(t => view(t).state), c = k => V.filter(x => x === k).length;
  main.innerHTML = '<div class="page">' + head('자료 창고', A.length + '가지, 중단 ' + c('막힘') + ', 미확인 ' + c('미확인') + ' ' + tag('svc', ''), (S.save ? '<button type="button" class="b1" data-do="new">새 서비스</button>' : '')) + TH + '<ul class="rows">' + B.map(trT).join('') + '</ul>' + (R.length ? '<details class="fd mr" data-fold="rest"><summary>나머지 <span>' + R.length + '</span></summary><ul class="rows">' + R.map(trT).join('') + '</ul></details>' : '') + deepLinks([['a=theory', '이론은행 표'], ['a=map', '사전 표'], ['a=atlas', '문제집 지도 표'], ['p=book', '판매 교재 줄'], ['p=teach', '교재 줄']]) + '</div>';
  main.onclick = e => { if (common(e)) return; if (e.target.closest('[data-do=new]')) E.create('service'); };
}
export function customers(main, svc, qs) {
  const all = list('customer', c => c.service === svc), T = svc === 'teacher', name = T ? '단과 강사' : '학원', q = q0(qs), tb = ['list', 'promise', 'feat'].includes(q.get('tab')) ? q.get('tab') : 'list';
  const t0 = todayNo(), wk = all.flatMap(c => c.lines.filter(l => open1(l) && ['task', 'ask', 'step'].includes(l.kind) && dayNo(l.due) !== null && dayNo(l.due) <= t0 + 7)).length, H = all.map(health), st = H.filter(h => h?.s === '막힘').length;
  const dec = S.process[svc]?.decided || [], G = group(name), arch = S.T.filter(c => c.type === 'customer' && c.service === svc && c.archived);
  const top = '<div class="page">' + head(name, '고객 ' + all.length + ', 이번 주 할 일 ' + wk + ', 중단 ' + st + ' ' + tag('cust', ''), (S.save ? '<button type="button" class="b1" data-do="new">새 고객</button>' : '')) + tabs([['#/' + svc, '고객'], ['#/' + svc + '?tab=promise', '이번 주 약속'], ['#/' + svc + '?tab=feat', '함께 쓰는 기능']], '#/' + svc + (tb === 'list' ? '' : '?tab=' + tb));
  let body = '';
  if (tb === 'list') {
    const row = (c, i) => { const n = view(c).next[0], h = H[i]; return '<li><a class="ln cust" href="' + path(c) + '"><b>' + esc(c.name) + '</b><span class="segs">' + [1, 2, 3, 4].map(k => '<span>' + mark(segState(c, k), 1) + SEG[k] + '</span>').join('') + '</span><span class="nt">' + (n ? esc(n.t) : '할 일 없음') + '</span><span class="sp">' + esc(n?.hand || n?.w || '미정') + '</span>' + (n ? due(n.due) : '<span class="dt"></span>') + '<span class="hl">' + (h ? mark(h.s) : '') + '</span></a></li>'; };
    body = (all.length ? '<div class="th cust" aria-hidden="true"><span>이름</span><span>구간 넷</span><span>다음 할 일</span><span>누구 손</span><span>날</span><span>걱정</span></div><ul class="rows">' + all.map(row).join('') + '</ul>' : none('아직 고객이 없습니다' + (S.save ? ' · 「새 고객」을 누르면 표준 과정이 저절로 들어갑니다' : ''))) +
      (!T ? '<section class="card"><h2>정해진 것</h2><ul class="txt">' + (dec.length ? dec.slice(0, 3).map(x => '<li>' + esc(x.text) + '</li>').join('') : '<li>' + UNK + '</li>') + '</ul></section>' : '') +
      (G.length ? '<details class="fd mr" data-fold="g"><summary>이 서비스 일 <span>' + G.length + '</span></summary><ul class="rows">' + G.slice().sort(bySt).map(trT).join('') + '</ul></details>' : '') +
      (arch.length ? '<details class="fd"><summary>보관한 고객 <span>' + arch.length + '</span></summary><ul class="rows">' + arch.map(c => '<li><a class="ln" href="' + path(c) + '"><b>' + esc(c.name) + '</b></a></li>').join('') + '</ul></details>' : '') +
      '<p class="deep"><b>자세히</b><a href="#/' + svc + '/process">표준 과정</a><a href="#/old/p=teach">본부 표의 강사 줄</a></p>';
  } else if (tb === 'promise') {
    const L = all.flatMap(c => c.lines.filter(l => l.kind === 'promise' && !l.archived).map(l => ({c, l}))), R = all.flatMap(c => c.lines.filter(l => l.kind === 'round' && !l.archived).map(l => ({c, l})));
    body = '<p class="sub">약속 안 함 · 준비 · 약속함. 약속 안 한 것은 기한 지남이 아닙니다. 회차 수(나감 · 받음 · 빠짐)는 기계만 적고, 사람은 까닭만 적습니다(기계는 아직 안 켬).</p>' +
      (L.length ? '<ul class="rows">' + L.map(({c, l}) => '<li><a class="ln five" href="' + path(c) + '"><span class="m">' + esc(l.state) + '</span><b>' + esc(l.name) + '</b><span class="nt">' + esc(c.name) + '</span><span class="sp">' + esc(l.owner || l.hand || '') + '</span><span class="dt"></span></a></li>').join('') + '</ul>' : none('적힌 약속이 없습니다')) +
      '<h2 class="sec">회차</h2>' + (R.length ? '<ul class="rows">' + R.map(({c, l}) => '<li><a class="ln" href="' + path(c) + '"><span class="m">' + esc(l.state) + '</span><b>' + esc(l.name) + '</b><span class="sp">' + esc(l.why || '') + '</span></a></li>').join('') + '</ul>' : none('회차 안 잼'));
  } else {
    const F = S.features, cnt = k => F.filter(f => f.state === k).length;
    body = '<p class="sub">배포됨이 되어야 고객이 켤 수 있습니다 · ' + ['배포됨', '시험 통과', '짓는 중', '아직', '미확인'].filter(cnt).map(k => k + ' ' + cnt(k)).join(' · ') + '</p>' + TH.replace('다음 할 일', '덧글') + '<ul class="rows">' + F.map(f => trow('', f.state, f.name, esc(f.note), f.owner, due(f.due, f.state === '배포됨'), 'data-f="' + f.id + '"')).join('') + '</ul>';
  }
  main.innerHTML = top + body + '</div>';
  main.onclick = e => { if (common(e)) return; const b = e.target.closest('[data-f]'); if (b && S.save) return E.editLine(S.by['p_site'], S.features.find(f => f.id === b.dataset.f)); if (e.target.closest('[data-do=new]')) E.create('customer', svc); };
}
const PEOPLE = [['형', ['w_hy']], ['본부와 센터', ['w_hq', 'w_mac', 'w_macgpt', 'w_s1', 'w_s2', 'w_s2gpt']], ['만드는 창', ['w_machome', 'w_s1c', 'w_pay', 'w_s1gpt', 'w_s2c', 'w_sec', 'w_s2sub']], ['dot', ['w_dot1', 'w_dot2', 'w_dot3', 'w_dot4']], ['외주', ['w_sy', 'w_sang']]];
const JSTEP = ['초안', '보냄', '받음', '하는 중', '검수 기다림', '끝', '되돌림'];
const wrow = t => { const v = view(t), n = v.next.find(x => !x.done); return trow(path(t), v.state, nick(t), v.why ? '<em>문제</em> ' + X(v.why) : n ? X(n.t) : UNK, v.why ? v.hand : '', n && n.due ? due(n.due) : '<span class="dt"></span>'); };
export function workers(main, qs) {
  const q = q0(qs), tb = q.get('tab') === 'people' ? 'people' : 'work', A = list('worker'), D = S.daily?.page, J = S.daily?.auto?.jobs || null;
  const top = '<div class="page">' + head('작업자', '') + tabs([['#/workers', '일'], ['#/workers?tab=people', '사람']], tb === 'work' ? '#/workers' : '#/workers?tab=people');
  let body = '';
  if (tb === 'work') {
    const wc = workerCounts(), st = J ? JSTEP.map(s => [s, J.filter(j => jobStep(j) === s).length]) : [], open = J ? J.filter(j => jobStep(j) !== '끝').sort((a, b) => JSTEP.indexOf(b.step) - JSTEP.indexOf(a.step) || (dayNo(a.due) ?? 1e9) - (dayNo(b.due) ?? 1e9)) : [];
    const jr = j => '<li><button type="button" class="ln five" data-job="' + esc(j.who + '/' + j.no) + '"><span class="m">' + esc(jobStep(j)) + '</span><b>' + esc(j.t) + '</b><span class="nt">' + esc(j.no) + '</span><span class="sp">' + esc(j.who) + '</span>' + (j.due ? due(j.due) : '<span class="dt"></span>') + '</button></li>';
    const stopped = A.map(t => ({t, l: t.lines.filter(l => l.kind === 'stop' && !l.archived).sort((a, b) => a.at < b.at ? 1 : -1)[0]})).filter(x => x.l ? x.l.state !== '풀림' : view(x.t).state === '막힘').map(x => x.l ? x : {t: x.t, l: {state: '까닭 안 적음', why: tidy(view(x.t).why || '')}});
    const out = A.filter(t => /^w_(dot|sy|sang)/.test(t.id) && !t.body?.sub);
    body = '<p class="line">멈춤 ' + wc.stop + ' · 검수 기다림 ' + (wc.wait === null ? '안 잼' : wc.wait) + ' · 형 누름 ' + wc.hy + '</p>' +
      '<section class="card"><h2>하루 글 ' + tag('daily', D?.at || '') + '</h2>' + dailyTable(D, true) +
      fold2('form', '적는 꼴', (S.memo?.form ? '<p class="sub">' + esc(S.memo.form) + '</p>' : '') + '<dl class="kv"><div><dt>시작</dt><dd>' + (S.daily?.form?.시작 || []).map(esc).join(' · ') + '</dd></div><div><dt>마감</dt><dd>' + (S.daily?.form?.마감 || []).map(esc).join(' · ') + '</dd></div></dl>') +
      (D?.commits?.none.length ? fold2('cm', '글에 없는 커밋 ' + D.commits.none.length, '<ul class="txt">' + D.commits.none.map(c => '<li><span class="dt">' + esc(c.sha.slice(0, 7)) + '</span> ' + esc(c.t) + '</li>').join('') + '</ul>') : '') + '</section>' +
      '<section class="card"><h2>맡긴 일 ' + tag('jobs', S.daily?.auto?.at || '') + '</h2>' + (J ? '<ol class="stg">' + st.map(([s, n]) => '<li>' + s + ' ' + n + '</li>').join('') + '</ol><p class="sub">「받음」은 받음 표시 파일이 없어 못 셉니다 · 「검수 기다림」은 끝 장이 있고 판정이 아직인 것</p>' + more(open, 5, jr, 'jobs') : none('맡긴 일 ' + UNK + ' · 모음 기계가 돌지 않았습니다')) + '</section>' +
      '<section class="card"><h2>멈춘 자리</h2>' + (stopped.length ? '<ul class="rows">' + stopped.map(x => '<li><a class="ln" href="' + path(x.t) + '"><span class="m m-stop"><i aria-hidden="true">■</i></span><b>' + esc(nick(x.t)) + '</b><span class="sp">' + esc(x.l.state) + (x.l.why ? ' · ' + esc(x.l.why) : '') + '</span></a></li>').join('') + '</ul>' : none('멈춘 자리 없음')) + '<p class="sub">멈춘 까닭(일 없음 · 앞 걸음 막힘 · 잡고 안 끝냄 · 다음 일 안 잡음 · 한도 참 · 형 누름)은 작업자 쪽 「더」에서 적습니다.</p>' +
      '<p class="line">dot · 외주 ' + out.map(t => '<a class="ch" href="' + path(t) + '">' + mark(view(t).state, 1) + esc(nick(t)) + '</a>').join(' ') + ' · <a href="#/workers?tab=people">사람 탭</a></p></section>';
  } else {
    const used = new Set(PEOPLE.flatMap(x => x[1])), other = A.filter(t => !used.has(t.id) && !t.body?.sub);
    body = '<p class="line">' + '작업 창 ' + A.length + '개 ' + tag('work', '') + '</p>' + th(['상태', '작업자', '문제 또는 다음 일', '누구 손', '날']) + PEOPLE.map(([g, ids], i) => { const L = ids.map(id => S.by[id]).filter(Boolean), sub = g === '외주' ? A.filter(t => t.body?.sub) : [];
      return '<details class="fd" data-fold="pp' + i + '"' + (i < 2 ? ' open' : '') + '><summary>' + g + ' <span>' + (L.length + sub.length) + '</span></summary><ul class="rows">' + L.map(wrow).join('') + '</ul>' + (sub.length ? '<details class="fd mr"><summary>승열 안 <span>' + sub.length + '</span></summary><ul class="rows">' + sub.map(wrow).join('') + '</ul></details>' : '') + '</details>'; }).join('') +
      (other.length ? '<details class="fd"><summary>그 밖 <span>' + other.length + '</span></summary><ul class="rows">' + other.map(wrow).join('') + '</ul></details>' : '') +
      deepLinks([['people', '작업자 이력'], ['wnow', '작업자 오늘'], ['g', '작업 기록'], ['d', '담당과 한도']]);
  }
  main.innerHTML = top + body + '</div>';
  main.onclick = common;
}
const fold2 = (id, t, html) => '<details class="fd" data-fold="' + id + '"><summary>' + t + '</summary>' + html + '</details>';
const FT = {'홍보': /홍보|네이버|영상|마케팅/, '전략기획': /전략|제안|사업계획|투자|교육기관|도입/};
const inF = (r, f) => f === '홍보' ? r['갈래'] === '홍보 · 마케팅' || FT['홍보'].test(r['서비스']) : f === '전략기획' ? FT['전략기획'].test(r['서비스']) : f === '안 이어진 줄' ? (S.by['o_rows']?.body?.unlinked || []).includes(r.id) : true;
export function tasks(main, qs) {
  const q = q0(qs), F = ['전체', '홍보', '전략기획', '담당'], f = [...F, '안 이어진 줄'].includes(q.get('f')) ? q.get('f') : '전체', o = q.get('o') || '', fin = q.get('end') === '1', kw = q.get('k') || '';
  const own = S.T.filter(t => !t.archived && t.type !== 'company').flatMap(t => t.lines.filter(l => l.kind === 'task' && (fin ? l.state === '끝' : open1(l))).map(l => ({n: dayNo(l.due) ?? 1e9, st: lineState(l), t: l.name, w: l.owner || l.hand, d: l.due, href: path(t), from: nick(t), g: t.body?.group || ''})));
  const ops = S.rows.filter(r => (r['상태'] === '끝') === fin && inF(r, f)).map(r => ({n: dayNo(r['기한']) ?? 1e9, st: rowState(r), t: shortRow(r), full: tidy(r['할일']), w: r['임자'], d: r['기한'], row: r.id, from: r['서비스'], memo: memosOf(r.id).length}));
  const gm = {'홍보': ['홍보'], '전략기획': ['전략기획']}[f];
  let L = [...ops, ...(['전체', '담당'].includes(f) ? own : gm ? own.filter(x => gm.includes(x.g)) : [])];
  const owners = [...new Set(L.map(x => x.w).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  if (o) L = L.filter(x => x.w === o); if (kw) L = L.filter(x => (x.full || x.t).includes(kw) || x.from.includes(kw));
  L.sort((a, b) => a.n - b.n);
  const late = L.filter(x => x.st === '늦음').length, stop = L.filter(x => x.st === '막힘').length, nodue = L.filter(x => x.n === 1e9).length, svc = f === '전체' ? group('운영') : (gm || []).flatMap(group), un = S.rows.filter(r => (r['상태'] === '끝') === fin && inF(r, '안 이어진 줄')).length;
  const href = p => '#/tasks?' + new URLSearchParams(Object.entries({f, o, k: kw, end: fin ? '1' : '', ...p}).filter(([, v]) => v && v !== '전체')).toString();
  const row = x => x.row ? trow('', x.st, x.t, esc(x.from) + (x.memo ? ' · 메모 ' + x.memo : ''), x.w, due(x.d, fin), 'data-row="' + esc(x.row) + '" title="' + esc(x.full) + '"') : trow(x.href, x.st, x.t, esc(x.from), x.w, due(x.d, fin));
  const who = f === '담당' && !o ? '<ul class="rows">' + owners.map(w => { const n = L.filter(x => x.w === w); return '<li><a class="ln" href="' + href({o: w}) + '">' + mark(worst(n.map(x => x.st))) + '<b>' + esc(w) + '</b><span class="sp">기한 지남 ' + n.filter(x => x.st === '늦음').length + '</span><span class="dt">' + n.length + '줄</span></a></li>'; }).join('') + '</ul>' : null;
  main.innerHTML = '<div class="page">' + head('할 일', L.length + '줄, 기한 지남 ' + late + ', 중단 ' + stop + ', 기한 없음 ' + nodue + ' ' + tag('rows', S.hq?.['기준시각'] || S.at || '')) + '<nav class="tabs" aria-label="거름">' + F.map(x => '<a href="' + href({f: x, o: x === '담당' ? o : ''}) + '"' + (x === f ? ' aria-current="true"' : '') + '>' + x + '</a>').join('') + (f === '담당' || o ? '<select id="to" aria-label="누가"><option value="">누가 모두</option>' + owners.map(w => '<option' + (w === o ? ' selected' : '') + '>' + esc(w) + '</option>').join('') + '</select>' : '') + '<a href="' + href({f: '안 이어진 줄', o: ''}) + '"' + (f === '안 이어진 줄' ? ' aria-current="true"' : '') + '>안 이어진 줄 ' + un + '</a><a href="' + href({end: fin ? '' : '1'}) + '"' + (fin ? ' aria-current="true"' : '') + '>끝난 줄</a></nav>' +
    (who ?? (th(['상태', '할 일', '어디', '누가', '날']) + (L.length ? more(L, 10, row) : none('없음')))) +
    (svc.length ? '<details class="fd"><summary>이 거름의 회사 일 <span>' + svc.length + '</span></summary><ul class="rows">' + svc.map(trT).join('') + '</ul></details>' : '') + deepLinks([['#/old/work/all', '갈래 · 원칙 · 매뉴얼 표'], ['me', '내가 할 것 표'], ['mac', '전략기획 표'], ['m', '맥 작업표'], ['jobs', '다른 작업'], ['a=admin', '관리와 지휘'], ['p=hq', '진척 줄']]) + '</div>';
  const to = $('#to'); if (to) to.onchange = e => { location.hash = href({o: e.target.value}); };
  main.onclick = common;
}
const MONEY = ['청구', '들어온 돈', '환불', '나간 돈', '돌려줄 캐시'], CG = ['계약', '동의', '저작권', '명의', '법 물음'];
export function money(main, qs) {
  const tb = q0(qs).get('tab') === 'law' ? 'law' : 'money', o = S.by['o_rows'], k = tb === 'law' ? 'legal' : 'money';
  main.innerHTML = '<div class="page">' + head('돈과 계약', '') + tabs([['#/money', '돈'], ['#/money?tab=law', '계약과 권리']], tb === 'law' ? '#/money?tab=law' : '#/money') + '<div id="mbox">' + none('여는 중…') + '</div></div>';
  main.onclick = common;
  const box = $('#mbox');
  (allowed('manage') ? call('work-board', 'targets', {door: k}) : Promise.resolve()).then(() => { if (!box.isConnected) return; box.innerHTML = tb === 'money' ? moneyTab() : lawTab(o); box.onclick = e => { const b = e.target.closest('[data-do=ct]'); if (b && o) return E.addLine(o, 'contract'); const l = e.target.closest('[data-cl]'); if (l && o && S.save) E.editLine(o, o.lines.find(x => x.id === l.dataset.cl)); }; })
    .catch(e => { if (box.isConnected && !e.handled) box.innerHTML = none(e.status === 403 ? '이 쪽을 볼 등급이 아닙니다(경영진만)' : '열지 못했습니다'); });
}
function moneyTab() {
  const G = [...group('돈'), ...group('법인')].sort(bySt);
  return '<ul class="cells">' + MONEY.map(m => '<li><b>' + m + '</b><span class="unk">값 없음</span>' + tag('money', '') + '</li>').join('') + '</ul><p class="sub">결제 시스템과 은행을 읽는 함수가 아직 없어 값이 없습니다. 빈 값을 0 으로 쓰지 않습니다. 세금 · 등기 기한은 <a href="#/plan?p=' + encodeURIComponent('12월') + '">계획</a>에서 봅니다.</p>' +
    '<h2 class="sec">돈 · 법인 일</h2>' + TH + '<ul class="rows">' + G.map(trT).join('') + '</ul>';
}
function lawTab(o) {
  const C = (o?.lines || []).filter(l => l.kind === 'contract' && !l.archived), P = list('customer').flatMap(c => c.lines.filter(l => l.kind === 'paper' && !l.grp && !l.archived)), law = S.rows.filter(r => r['갈래'] === '법무와 보안');
  const odd = l => { const p = P.find(x => x.name === l.name); return p && (p.state !== l.state || (p.due || '') !== (l.due || '')); };
  const cl = l => '<li><button type="button" class="ln five" data-cl="' + l.id + '">' + mark(lineState(l)) + '<b>' + esc(l.name) + '</b><span class="nt">' + (odd(l) ? '<span class="m m-late"><i aria-hidden="true">▲</i></span>어긋남(고객 서류와 다름)' : esc(l.note || '')) + '</span><span class="sp">' + esc(l.owner || l.hand || '') + '</span>' + (l.due ? due(l.due) : '<span class="dt"></span>') + '</button></li>';
  return '<p class="line">' + tag('law', '') + (S.save ? ' <button type="button" class="b1" data-do="ct">계약 줄 더하기</button>' : '') + '</p>' + CG.map(g => { const L = C.filter(l => l.grp === g); return '<h2 class="sec">' + g + '</h2>' + (L.length ? '<ul class="rows">' + L.map(cl).join('') + '</ul>' : none('적힌 줄 없음')); }).join('') +
    '<p class="sub">기한은 <a href="#/plan">계획</a>에 함께 보입니다. 학생 가입은 서명 · 처리방침 · 동의 글 · 재수탁자 빈칸 0 · 계약 상대가 다 끝나야 서버가 엽니다.</p>' +
    (law.length ? '<details class="fd" data-fold="lw"><summary>법무와 보안 할 일 <span>' + law.length + '</span></summary>' + TH + '<ul class="rows">' + law.map(r => trow('', rowState(r), shortRow(r), esc(r['서비스']), r['임자'], due(r['기한']), 'data-row="' + esc(r.id) + '"')).join('') + '</ul></details>' : '<h3>법무와 보안 할 일</h3><p class="line">' + UNK + ' 자료에 이 갈래가 따로 나뉘어 있지 않습니다.</p>') +
    '<details class="fd" data-fold="ls"><summary>법무 일 <span>' + group('법무').length + '</span></summary><ul class="rows">' + group('법무').sort(bySt).map(trT).join('') + '</ul></details>';
}
export function records(main, tab, qs) {
  const TABS = [['day', '날짜'], ['decision', '결정'], ['daily', '하루 글'], ['review', '돌아보기'], ['access', '접속']].filter(x => x[0] !== 'access' || allowed('log')), q = q0(qs), t = TABS.some(x => x[0] === tab) ? tab : 'day';
  const R = list('service', x => x.body?.read), n67 = R.filter(x => x.body.read.state && x.body.read.state !== '미확인').length;
  const top = head('기록', '상태가 적힌 줄 ' + n67 + ' / ' + R.length + ' · 적혀 있을 뿐 새로 확인한 수가 아님') + tabs(TABS.map(x => ['#/records/' + x[0], x[1]]), '#/records/' + t);
  main.onclick = common;
  if (t === 'day') {
    const d = /^20\d\d-\d\d-\d\d$/.test(q.get('d') || '') ? q.get('d') : iso(todayNo()), n = dayNo(d), H = calc() && S.hq ? calc().histRows(S.hq).filter(r => r['날짜'] === d) : [], G = S.recent.filter(g => iso(Math.floor((Date.parse(g.at) + 324e5) / 864e5)) === d), cnt = r => Number(r['건수']) || 0, B = {}; for (const r of H) (B[r['작업자']] = B[r['작업자']] || []).push(r);
    const L = Object.entries(B).sort((a, b) => a[0].localeCompare(b[0], 'ko'));
    main.innerHTML = '<div class="page">' + top + '<p class="dayp"><a href="#/records/day?d=' + iso(n - 1) + '">앞날</a><b>' + d + '</b>' + (n < todayNo() ? '<a href="#/records/day?d=' + iso(n + 1) + '">뒷날</a>' : '<span></span>') + '</p><h2 class="sec">이 화면에서 바꾼 것 ' + G.length + '</h2>' + (G.length ? '<ul class="log">' + G.slice(0, 8).map(g => '<li><span class="dt">' + stamp(g.at).slice(6) + '</span><span class="k">' + esc(g.label) + '</span><p><a href="' + (S.by[g.target] ? path(S.by[g.target]) : '#/records') + '">' + esc(g.target_name) + '</a> ' + g.change.map(E.changeText).map(esc).join(' / ') + '</p></li>').join('') + '</ul>' + (G.length > 8 ? none('그 밖에 ' + (G.length - 8) + '줄 · 각 세부 쪽에서') : '') : none('없음')) + '<h2 class="sec">작업자가 남긴 것</h2>' + (L.length ? '<ul class="rows">' + L.slice(0, 10).map(([w, R1]) => '<li><a class="ln" href="#/old/h=' + encodeURIComponent('w:' + w + '@' + d) + '"><b>' + esc(w) + '</b><span class="sp">' + esc([...new Set(R1.map(r => r['갈래']))].slice(0, 2).join(' · ')) + '</span><span class="dt">' + num(R1.reduce((a, r) => a + cnt(r), 0)) + '건</span></a></li>').join('') + '</ul>' + (L.length > 10 ? none('그 밖에 작업 창 ' + (L.length - 10) + '개') : '') : none('이 날 기록이 없거나 아직 모으지 않았습니다')) + deepLinks([['today', '오늘 일어난 일'], ['log', '점검 기록'], ['g', '작업 기록']]) + '</div>';
  } else if (t === 'decision') {
    const D = S.T.flatMap(x => x.lines.filter(l => (l.kind === 'decision' || l.grp === 'quote') && !l.archived).map(l => ({x, l, at: l.grp === 'quote' ? l.due : l.at}))).sort((a, b) => a.at < b.at ? 1 : -1), o = S.by['o_rows'];
    main.innerHTML = '<div class="page">' + top.replace('</header>', (o && S.save ? '<button type="button" class="b1" data-do="dec">결정 적기</button>' : '') + '</header>') + (D.length ? '<ul class="log">' + D.slice(0, 20).map(q1 => '<li><span class="dt">' + md(q1.at) + '</span><span class="k">' + (q1.l.grp === 'quote' ? '형' : esc(q1.l.by)) + '</span><p>' + (q1.l.grp === 'quote' ? '「' + esc(q1.l.name) + '」' : esc(q1.l.name)) + ' <a href="' + (q1.x.type === 'company' ? '#/records/decision' : path(q1.x)) + '">' + esc(q1.x.name) + '</a></p></li>').join('') + '</ul>' : none('적힌 결정이 없습니다')) + deepLinks([['ddal', '딸깍 교재 형 결정'], ['#/old/work/all?p=rule', '원칙과 매뉴얼']]) + '</div>';
    main.onclick = e => { if (common(e)) return; if (e.target.closest('[data-do=dec]')) E.addLine(o, 'decision'); };
  } else if (t === 'daily') {
    const D = S.daily?.page, days = S.daily?.days || [], cur = D?.day || '';
    main.innerHTML = '<div class="page">' + top + '<p class="dayp">' + (days.length ? days.map(x => '<a href="#/records/daily?d=' + x + '"' + (x === cur ? ' aria-current="true"' : '') + '>' + x.slice(0, 2) + '-' + x.slice(2) + '</a>').join('') : '날 ' + UNK) + ' ' + tag('daily', D?.at || '') + '</p>' + dailyTable(D, true) +
      (D ? D.rows.filter(r => r.start.length || r.did.length || r.end.length || r.bad.length).map(r => '<section class="card"><h2>' + esc(r.name) + '</h2><dl class="kv one">' + (r.start.length ? '<div><dt>시작</dt><dd>' + r.start.map(x => esc(x.k) + ': ' + esc(x.t)).join('<br>') + '</dd></div>' : '') + (r.did.length ? '<div><dt>한 일</dt><dd>' + r.did.map(x => esc(x.at) + ' ' + esc(x.t) + ' · ' + esc(x.r)).join('<br>') + '</dd></div>' : '') + (r.end.length ? '<div><dt>마감</dt><dd>' + r.end.map(x => esc(x.k) + ': ' + esc(x.t)).join('<br>') + '</dd></div>' : '') + (r.bad.length ? '<div><dt>못 읽은 줄</dt><dd>' + r.bad.map(b => b.n + '줄 ' + esc(b.why)).join('<br>') + '</dd></div>' : '') + '</dl></section>').join('') : '') + '</div>';
  } else if (t === 'review') {
    const V = S.daily?.vals || [];
    main.innerHTML = '<div class="page">' + top + '<p class="sub">하루값 열다섯 · 본부가 마감 글을 쓸 때 한 번 적습니다 ' + tag('val', V[0]?.잰때 || '') + '. 주와 달 돌아보기는 이 값이 이레 쌓인 뒤에 엽니다.</p>' + (V.length ? '<ul class="rows">' + V.map(v => '<li><span class="ln"><b>' + esc(v.이름) + '</b><span class="sp">' + esc(v.원천 || '') + '</span><span class="dt' + (v.값 === '안 잼' ? ' unk' : '') + '">' + esc(v.값) + (v.값 !== '안 잼' ? ' ' + esc(v.단위 || '') : '') + (v.믿음 === '어림' ? ' 어림' : '') + '</span></span></li>').join('') + '</ul>' : none('하루값 ' + UNK)) + '</div>';
  } else {
    main.innerHTML = '<div class="page">' + top + '<div id="tabbox">' + none('읽는 중…') + '</div></div>';
    const box = $('#tabbox'), put = h => { if (box.isConnected) box.innerHTML = h; };
    call('work-board', 'log').then(d => { const L = d.log || [], A = {}; for (const g of L) { const k = g.label + '|' + iso(Math.floor((Date.parse(g.at) + 324e5) / 864e5)); (A[k] = A[k] || []).push(g); }
      const R1 = Object.entries(A).map(([k, V]) => ({w: k.split('|')[0], d: k.split('|')[1], n: V.length, bad: V.filter(g => g.outcome !== 'ok').length, at: V[0].at, g: V[0].grade})).sort((a, b) => a.at < b.at ? 1 : -1);
      put('<p class="sub">사람마다 하루 한 줄 · 마지막 ' + L.length + '번</p>' + (R1.length ? more(R1, 10, r => '<li><span class="ln"><span class="dt">' + md(r.d) + '</span><b>' + esc(r.w) + '</b><span class="sp">' + (r.bad ? '막힌 요청 ' + r.bad : esc(r.g)) + '</span><span class="dt">' + num(r.n) + '번, 마지막 ' + stamp(r.at).slice(6) + '</span></span></li>') : none('없음')) + deepLinks([['#/old/work/log', '접속 하나하나와 등급 표']])); }).catch(e => { if (!e.handled) put(none('접속 기록을 읽지 못했습니다')); });
  }
}
