import {rowState, memosOf, shortRow, S, $, esc, X, num, UNK, call, view, health, steps, progress, lineState, open1, mark, due, md, dayNo, stamp, stale, SEG, worst, path, tidy, tag, idOf} from './app-core.js?v=1203b';
import * as E from './app-edit.js?v=1203b';
const kv = (k, html) => '<div><dt>' + k + '</dt><dd>' + html + '</dd></div>';
const btn = (a, t, more = '') => '<button type="button" data-do="' + a + '"' + more + '>' + esc(t) + '</button>';
export const tip = l => l.state === '막힘' ? l.why : l.na ? l.na_why : l.kind === 'review' || l.kind === 'stop' ? l.why : '';
const li = l => '<li><button type="button" class="ln" data-line="' + l.id + '">' + mark(lineState(l)) + '<b>' + esc(l.name) + '</b><span class="sp">' + esc(tip(l) || (l.hand || l.owner)) + '</span>' + (l.due && l.state !== '끝' ? due(l.due) : l.month ? '<span class="dt">' + l.month.slice(2) + '</span>' : '<span class="dt"></span>') + '</button></li>';
const ul = (L, none) => L.length ? '<ul class="rows">' + L.map(li).join('') + '</ul>' : '<p class="none">' + none + '</p>';
const fold = (id, t, n, html) => '<details class="fd" data-fold="' + id + '"><summary>' + t + (n === null ? '' : ' <span>' + n + '</span>') + '</summary>' + html + '</details>';
const STAGE = ['기획', '짓기', '시험', '배포', '운영'];
const srcOf = t => t.type === 'customer' ? 'cust' : t.type === 'worker' ? 'work' : t.type === 'plan' ? 'plan' : t.body?.read ? 'svc' : 'cust';
function stepBox(t, v) {
  if (t.type === 'customer') {
    const all = steps(t), cur = [1, 2, 3, 4].find(n => all.some(l => l.seg === n && open1(l))) || 4, ends = S.process[t.service]?.segs || [];
    return '<section class="card"><h2>걸음</h2>' + [1, 2, 3, 4].map(n => { const L = all.filter(l => l.seg === n && !l.month), M = all.filter(l => l.seg === n && l.month), T = t.lines.filter(l => l.kind === 'task' && l.seg === n && open1(l)).sort((a, b) => (dayNo(a.due) ?? 1e9) - (dayNo(b.due) ?? 1e9));
      return '<details class="seg" data-fold="seg' + n + '"' + (n === cur ? ' open' : '') + '><summary><b>' + n + ' ' + SEG[n] + '</b>' + mark(worst(L.map(lineState))) + '<span class="dt">' + L.filter(l => l.state === '끝').length + ' / ' + L.filter(l => !l.na).length + '</span></summary><p class="end">끝 조건 ' + esc(ends.find(e => e.n === n)?.end || '미확인') + '</p>' + ul(L, '걸음 없음') +
        (M.length ? ul(M.sort((a, b) => a.month < b.month ? 1 : -1), '') : '') + (T.length ? fold('tk' + n, '이 구간 할 일', T.length, ul(T, '')) : '') + '</details>'; }).join('') + '</section>';
  }
  if (t.type === 'service') {
    const st = t.lines.find(l => l.kind === 'stage' && !l.archived), dr = t.lines.find(l => l.kind === 'door' && !l.archived), at = STAGE.indexOf(st?.state);
    return '<section class="card"><h2>걸음과 손님 문</h2><ol class="stg">' + STAGE.map((x, i) => '<li' + (i === at ? ' aria-current="step"' : '') + (i < at ? ' class="past"' : '') + '>' + x + '</li>').join('') + '</ol><p class="sub">' + (st ? '' : '걸음 ' + UNK + ' · ') + '지금 걸음 ' + (v.now ? X(v.now) : UNK) + '</p>' +
      '<dl class="kv one">' + kv('손님 문', (dr ? esc(dr.state) + (dr.due ? ' <span class="dt">' + md(dr.due) + ' 확인</span>' : '') : UNK) + ' ' + tag('door', dr?.due || '')) + (v.guest ? kv('적힌 말', X(v.guest)) : '') + '</dl>' +
      '<p class="add">' + (st ? btn('line', '걸음 고침', ' data-id="' + st.id + '"') : (S.save ? btn('add-stage', '걸음 적기') : '')) + (dr ? btn('line', '손님 문 고침', ' data-id="' + dr.id + '"') : (S.save ? btn('add-door', '손님 문 적기') : '')) + '</p></section>';
  }
  return '';
}
function nextBox(t, v) {
  if (t.type === 'customer') return '';
  const own = t.lines.filter(l => ['step', 'task', 'ask', 'request'].includes(l.kind) && open1(l)).sort((a, b) => (dayNo(a.due) ?? 1e9) - (dayNo(b.due) ?? 1e9)), rd = v.next.filter(n => n.read);
  return '<section class="card"><h2>다음 할 일 ' + tag(srcOf(t), v.at || '') + '</h2>' + (rd.length ? '<ul class="rows ro">' + rd.map(n => '<li><span class="ln"><b>' + X(n.t) + '</b><span class="sp">' + esc(n.w || '') + '</span>' + (n.due ? due(n.due) : '<span class="dt"></span>') + '</span></li>').join('') + '</ul>' : own.length ? '' : '<p class="none">적힌 할 일이 없습니다</p>') + (own.length ? '<h3>여기서 적은 것</h3>' + ul(own, '') : '') +
    (t.type === 'worker' ? '<h3>끝낸 것</h3>' + (v.done.length ? '<ul class="txt">' + v.done.map(x => '<li>' + X(x) + '</li>').join('') + '</ul>' : '<p class="none">' + UNK + '</p>') : '') + '</section>';
}
export const jobsOf = id => (S.daily?.auto?.jobs || []).filter(j => idOf(j.who) === id);
export const reviewOf = j => { const w = S.by[idOf(j.who)]; return w ? w.lines.filter(l => l.kind === 'review' && l.ref === 'job:' + j.who + '/' + j.no).sort((a, b) => a.at < b.at ? 1 : -1)[0] : null; };
export const jobStep = j => { const r = reviewOf(j); return r ? (r.state === '통과' ? '끝' : r.state) : j.step; };
function workerBox(t, v) {
  const name = (S.daily?.page?.rows || []).find(x => idOf(x.name) === t.id)?.name, D = S.daily?.page, r = name && D ? D.rows.find(x => x.name === name) : null, J = jobsOf(t.id), stop = t.lines.filter(l => l.kind === 'stop' && !l.archived).sort((a, b) => a.at < b.at ? 1 : -1)[0];
  const day = !name ? '<p class="none">하루 글을 쓰지 않는 작업 창 · 기계가 셈</p>' : !r ? '<p class="none">하루 글 ' + UNK + '</p>' : '<dl class="kv one">' + kv('시작', esc(r.startState) + (r.start.length ? ' · ' + r.start.map(x => esc(x.k) + ' ' + esc(x.t)).join(' / ') : '')) + kv('한 일', r.did.length ? r.did.map(x => esc(x.at) + ' ' + esc(x.t) + ' ' + esc(x.r)).join(' / ') : '없음') + kv('마감', esc(r.endState)) + (r.bad.length ? kv('못 읽은 줄', r.bad.map(b => b.n + '줄 ' + esc(b.why)).join(' / ')) : '') + '</dl>';
  return '<h3>하루 글 ' + tag('daily', D?.at || '') + '</h3>' + day + '<h3>멈춘 까닭</h3><p>' + (stop ? esc(stop.state) + (stop.why ? ' · ' + esc(stop.why) : '') + ' <span class="dt">' + stamp(stop.at) + '</span>' : '적힌 까닭 없음') + '</p>' +
    '<dl class="kv one">' + kv('한도', v.limit ? X(v.limit) : UNK) + kv('마지막 기록', v.last ? X(v.last) : UNK) + '</dl>';
}
function jobsBox(t) {
  if (t.type !== 'worker') return ''; const J = jobsOf(t.id), jr = j => '<li><button type="button" class="ln" data-job="' + esc(j.who + '/' + j.no) + '"><span class="m">' + esc(jobStep(j)) + '</span><b>' + esc(j.t) + '</b><span class="sp">' + esc(j.no) + '</span>' + (j.due ? due(j.due, jobStep(j) === '끝') : '<span class="dt"></span>') + '</button></li>';
  return '<section class="card"><h2>맡긴 일 ' + J.length + ' ' + tag('jobs', S.daily?.auto?.at || '') + '</h2>' + (J.length ? '<ul class="rows">' + J.slice(0, 4).map(jr).join('') + '</ul>' + (J.length > 4 ? fold('jb', '나머지', J.length - 4, '<ul class="rows">' + J.slice(4).map(jr).join('') + '</ul>') : '') : '<p class="none">임무 장 없음</p>') + '</section>';
}
function manage(t, v) {
  const c = t.type === 'customer', asks = t.lines.filter(l => l.kind === 'ask' && open1(l)).sort((a, b) => (dayNo(a.due) ?? 1e9) - (dayNo(b.due) ?? 1e9)), of = k => t.lines.filter(l => l.kind === k && !l.archived);
  let h = '';
  if (c) { const sets = of('setting'), inc = of('incident').filter(l => l.state === '열림'), pr = of('promise');
    h += (inc.length ? '<h3>사고</h3><ul class="rows">' + inc.map(l => { const age = (Date.now() - Date.parse(l.at)) / 36e5; return '<li><button type="button" class="ln" data-line="' + l.id + '"><span class="m m-stop"><i aria-hidden="true">■</i>열림</span><b>' + esc(l.name) + '</b><span class="sp">알림 24시간 ' + (age >= 24 ? '지남' : Math.ceil(24 - age) + '시간 남음') + ' · 72시간 ' + (age >= 72 ? '지남' : Math.ceil(72 - age) + '시간 남음') + '</span><span class="dt"></span></button></li>'; }).join('') + '</ul>' : '') +
      '<h3>정할 것</h3>' + (asks.length ? ul(asks.slice(0, 4), '') + (asks.length > 4 ? fold('asks', '나머지', asks.length - 4, ul(asks.slice(4), '')) : '') : '<p class="none">없음</p>') +
      fold('set', '이 고객 설정', sets.length, '<ul class="rows">' + sets.map(l => { const f = S.features.find(x => x.key === l.key); return '<li><button type="button" class="ln" data-line="' + l.id + '">' + mark(l.state) + '<b>' + esc(l.name) + '</b><span class="sp">' + (f && f.state !== '배포됨' ? '아직 못 켬' : '') + '</span><span class="dt"></span></button></li>'; }).join('') + '</ul>') +
      fold('pr', '이번 주 약속', pr.length, ul(pr, '약속 없음') + '<p class="sub">회차(나감 · 받음 · 빠짐)는 기계가 적습니다 · 지금 안 켬</p>');
  }
  if (t.type === 'service') { const T = [...of('test'), ...of('flaw')]; h += '<h3>시험과 흠</h3>' + ul(T, '적힌 시험 · 흠 없음'); }
  if (t.type === 'worker') h += workerBox(t, v);
  return '<section class="card"><h2>관리</h2>' + (h || '<p class="none">더할 것이 있으면 「더」</p>') + (S.save ? '' : '<p class="sub">저장은 아직 켜지 않았습니다</p>') + '</section>';
}
function records(t) {
  const G = S.logs[t.id], M = t.lines.filter(l => ['memo', 'order', 'decision', 'review'].includes(l.kind) && !l.archived && !['quote', 'hist'].includes(l.grp) && (!l.ref || l.kind === 'review'));
  const it = [...M.map(l => ({at: l.at, who: l.by, k: {memo: '메모', order: '지시', decision: '결정', review: '검수'}[l.kind], t: l.kind === 'review' ? l.ref.slice(4) + ' ' + l.state + (l.why ? ' · ' + l.why : '') : l.name, l})), ...(G || []).filter(g => !g.change.every(c => c.k === 'add' && ['메모', '지시', '결정'].includes(c.name))).map(g => ({at: g.at, who: g.label, k: '고침', t: g.change.map(c => E.changeText(c) + (c.why ? ' (까닭 ' + c.why + ')' : '')).join(' / '), g}))].sort((a, b) => a.at < b.at ? 1 : -1);
  const row = x => '<li><span class="dt">' + stamp(x.at) + '</span><span class="k">' + (x.l?.kind === 'order' ? mark(x.l.state) : x.k) + '</span><p>' + esc(x.t) + ' <small>' + esc(x.who) + '</small></p>' + (!S.save ? '' : x.l && x.l.kind !== 'review' ? btn('open', '열기', ' class="sm" data-id="' + x.l.id + '"') : x.g && E.canRevert(x.g) ? btn('back', '되돌리기', ' class="sm" data-id="' + x.g.id + '"') : '') + '</li>';
  return fold('rec', '기록', G === undefined ? null : it.length, G === undefined ? '<p class="none">읽는 중…</p>' : it.length ? '<ul class="log">' + it.map(row).join('') + '</ul>' : '<p class="none">아직 기록이 없습니다</p>');
}
function folds(t, v) {
  const L = t.lines.filter(l => !l.archived), P = L.filter(l => l.kind === 'paper' && !l.grp), W = L.filter(l => l.kind === 'paper' && l.grp === 'money'), Q = L.filter(l => l.grp === 'quote'), H = L.filter(l => l.grp === 'hist'), A = t.lines.filter(l => l.archived), done = L.filter(l => ['task', 'ask', 'request'].includes(l.kind) && l.state === '끝'), b = t.body || {}, out = [records(t)];
  if (t.type === 'customer') out.push(fold('pp', '서류', P.length, ul(P, '없음')), fold('mn', '돈', null, '<p class="sub">정산 값 없음 · 금액은 손으로 적지 않습니다</p>' + ul(W, '없음')), fold('qt', '형 말씀', Q.length, '<ul class="txt">' + Q.map(l => '<li><span class="dt">' + md(l.due) + '</span> 「' + esc(l.name) + '」</li>').join('') + '</ul>'), fold('hs', '지난 기록', H.length, '<ul class="txt">' + H.map(l => '<li><span class="dt">' + md(l.due) + '</span> ' + esc(l.name) + '</li>').join('') + '</ul>'));
  if (done.length) out.push(fold('dn', '끝난 줄', done.length, ul(done, '')));
  if (A.length) out.push(fold('ar', '보관한 줄', A.length, ul(A, '')));
  const RL = (b.rows || []).map(id => S.rows.find(r => r.id === id)).filter(Boolean); if (RL.length) out.push(fold('rl', '딸린 할 일', RL.length, '<ul class="rows">' + RL.map(r => '<li><button type="button" class="ln" data-row="' + esc(r.id) + '">' + mark(rowState(r)) + '<b>' + X(shortRow(r)) + '</b><span class="sp">' + esc(r['임자']) + '</span>' + due(r['기한'], r['상태'] === '끝') + '</button></li>').join('') + '</ul>'));
  const REL = (b.rel || []).map(id => S.by[id]).filter(Boolean); if (REL.length) out.push(fold('re', '이어진 것', REL.length, '<ul class="rows">' + REL.map(x => '<li><a class="ln" href="' + path(x) + '">' + mark(view(x).state) + '<b>' + esc(x.name) + '</b></a></li>').join('') + '</ul>'));
  if (t.type === 'worker' && b.read?.svc?.length) out.push(fold('sv', '이어진 서비스', b.read.svc.length, '<p>' + b.read.svc.map(esc).join(' · ') + '</p>'));
  if (v.note) out.push(fold('nt', '덧글', null, '<p>' + X(v.note) + '</p>'));
  const src = [...new Set([...(b.src || []), ...L.flatMap(l => l.src || [])])]; if (src.length) out.push(fold('sr', '근거', src.length, '<div class="srcs">' + src.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>'));
  const deep = []; if (b.job && S.hq) deep.push(['a=' + b.job, '본부 표의 이 작업']); if (b.worker && S.hq) deep.push(['w=' + b.worker, '본부 표의 이 작업자']); if (t.id === 's_ddmain') deep.push(['ddal', '딸깍 교재 표']);
  return '<div class="folds">' + out.join('') + '</div>' + (deep.length ? '<p class="deep"><b>자세히</b>' + deep.map(d => '<a href="#/old/' + encodeURIComponent(d[0]).replace('%3D', '=') + '">' + esc(d[1]) + '</a>').join('') + '</p>' : '');
}
export function rowSheet(id) {
  const r = S.rows.find(x => x.id === id); if (!r) return;
  const M = memosOf(id), o = S.by['o_rows'];
  const d = E.dialog(shortRow(r), '<p class="long">' + X(r['할일']) + '</p><dl class="kv">' + kv('상태', mark(rowState(r))) + kv('누가', esc(r['임자'] || '미정')) + kv('날', due(r['기한'])) + kv('갈래', esc(r['갈래']) + ' · ' + esc(r['서비스'])) + '</dl><p class="sub"><b>다음</b> ' + (X(r['다음걸음']) || '미확인') + '</p><p class="sub">본부 표에서 온 줄이라 상태는 여기서 못 바꿉니다. 메모만 답니다. ' + tag('rows', r['고친날'] ? '2026-' + r['고친날'] : '') + '</p>' +
    (M.length ? '<ul class="log">' + M.map(l => '<li><span class="dt">' + stamp(l.at) + '</span><span class="k">메모</span><p>' + esc(l.name) + ' <small>' + esc(l.by) + '</small></p></li>').join('') + '</ul>' : '') + '<details class="src"><summary>근거</summary><p>' + esc(r.id) + '</p><p>' + esc(r['근거']) + '</p></details>' + (o && S.save ? '<div class="btns"><button type="button" class="b1" data-do="rm">메모 달기</button></div>' : ''));
  const b = $('[data-do=rm]', d); if (b) b.onclick = () => E.addLine(o, 'memo', {ref: 'rows:' + id});
}
export function jobSheet(key) {
  const j = (S.daily?.auto?.jobs || []).find(x => x.who + '/' + x.no === key); if (!j) return; const w = S.by[idOf(j.who)], R = w ? w.lines.filter(l => l.kind === 'review' && l.ref === 'job:' + key) : [];
  const d = E.dialog(j.no + ' · ' + j.who, '<p class="long">' + esc(j.t) + '</p><dl class="kv">' + kv('단계', esc(jobStep(j))) + kv('시한', j.due ? due(j.due) + (j.hour ? ' ' + esc(j.hour) + '시' : '') : UNK) + kv('보낸 때', stamp(j.at)) + kv('끝 장', j.end ? stamp(j.end) : '없음') + '</dl><p class="sub">단계는 임무 장 · 끝 장에서 읽습니다 ' + tag('jobs', S.daily?.auto?.at || '') + ' · 받음 표시 파일이 없어 「받음」은 못 봅니다.</p>' +
    (R.length ? '<ul class="log">' + R.map(l => '<li><span class="dt">' + stamp(l.at) + '</span><span class="k">' + esc(l.state) + '</span><p>' + esc(l.why) + ' <small>' + esc(l.by) + '</small></p></li>').join('') + '</ul>' : '') + '<details class="src"><summary>근거</summary><p>' + esc(j.src) + '</p></details>' + (w && S.save ? '<div class="btns"><button type="button" class="b1" data-do="rv">검수 적기</button></div>' : ''));
  const b = $('[data-do=rv]', d); if (b) b.onclick = () => E.addLine(w, 'review', {ref: 'job:' + key});
}
export function tagSheet(k, at) { const s = (window.__SRC || {})[k]; if (!s) return; E.dialog('자료가 오는 곳', '<dl class="kv">' + kv('구분', esc({'손': '수동 입력', '자동': '자동 수집', '손 → 자동': '수동 → 자동 수집', '둘 다': '수동 + 자동 수집', '손(첫 판)': '수동 입력(첫 판)'}[s[0]] || s[0])) + kv('주인', esc(s[1])) + kv('주기', esc(s[2])) + kv('늦으면', esc(s[3])) + kv('잰 때', at ? (/T/.test(at) ? stamp(at) : md(at)) : UNK) + '</dl>'); }
export function draw(main, t, {back, backText, extra = ''}) {
  const keep = new Set([...main.querySelectorAll('details[data-fold]')].filter(d => d.open).map(d => d.dataset.fold)), had = main.dataset.t === t.id;
  const v = view(t), n = v.next.find(x => !x.done), c = t.type === 'customer', h = c ? health(t) : null, p = c ? progress(t) : null, cur = c ? steps(t).filter(l => open1(l)).sort((a, b) => a.seg - b.seg || a.ord - b.ord)[0] : null;
  const goal = t.type === 'worker' ? X(t.body?.what || '') || UNK : c ? '개강 ' + due(t.open) : (v.goal ? X(v.goal) : UNK) + (v.due ? ' ' + due(v.due) : ''), who = c ? esc(n?.w || '미정') : esc(v.who || (t.type === 'worker' ? t.name : '')) || '미정';
  const l = n?.line, acts = S.save ? (l ? btn('done', '끝냄', ' class="b1" data-id="' + l.id + '"') + btn('day', '날 바꿈', ' data-id="' + l.id + '"') : btn('task', '할 일 더하기', ' class="b1"')) + btn('more', '더') : '';
  main.dataset.t = t.id;
  main.innerHTML = '<div class="page detail"><header class="hd"><a class="bk" href="' + back + '">' + esc(backText) + '</a><h1>' + esc(t.name) + '</h1>' + mark(t.archived ? '미확인' : h ? h.s : v.state) + tag(srcOf(t), c ? '' : v.at || '') + (t.archived ? '<span class="dt">보관됨</span>' : '') +
    '<p class="line">' + (t.type === 'worker' ? '하는 일 ' : '목표 ') + goal + ' · 맡은 이 ' + who + (c ? ' · ' + esc([t.subject, '계약 상대 ' + t.party, t.academy && '딸린 학원 ' + t.academy].filter(Boolean).join(' · ')) : '') + '</p></header>' +
    '<div class="nx"><p><b>다음</b> ' + (n ? (l ? esc(l.name) : X(n.t)) + ' <span class="dt">' + esc(n.w || '누가 미정') + '</span> ' + (n.due ? due(n.due) : '') : '할 일 없음') + '</p><div class="acts">' + acts + '</div></div>' +
    '<dl class="kv now">' + kv(t.type === 'worker' ? '지금 일' : '지금 걸음', c ? (cur ? SEG[cur.seg] + ' · ' + esc(cur.name) : '모두 끝') + ' <span class="dt">' + p.n + ' / ' + p.all + '</span>' : v.now ? X(v.now) : UNK) +
    kv('지연', v.why ? '<span class="m m-stop"><i aria-hidden="true">■</i></span>' + X(v.why) + (v.hand ? ' <span class="dt">' + esc(v.hand) + ' 손</span>' : '') : v.read || c ? '없음' : UNK) + '</dl>' +
    '<div class="two"><div>' + stepBox(t, v) + nextBox(t, v) + '</div>' + manage(t, v) + '</div>' + jobsBox(t) + extra + folds(t, v) + '</div>';
  if (had) main.querySelectorAll('details[data-fold]').forEach(d => { d.open = keep.has(d.dataset.fold); });
  main.onclick = e => {
    const tg = e.target.closest('[data-tag]'); if (tg) return tagSheet(tg.dataset.tag, tg.dataset.at);
    const rw = e.target.closest('[data-row]'); if (rw) return rowSheet(rw.dataset.row);
    const jb = e.target.closest('[data-job]'); if (jb) return jobSheet(jb.dataset.job);
    const ln = e.target.closest('[data-line]'), b = e.target.closest('[data-do]'); if (!ln && !b) return;
    const find = id => t.lines.find(x => x.id === id);
    if (ln) return S.save && E.editLine(t, find(ln.dataset.line));
    const a = b.dataset.do, id = b.dataset.id;
    if (a === 'done') E.editLine(t, find(id), '끝'); else if (a === 'day') E.moveDay(t, find(id)); else if (a === 'open' || a === 'line') E.editLine(t, find(id)); else if (a === 'more') E.more(t); else if (a === 'add-stage') E.addLine(t, 'stage'); else if (a === 'add-door') E.addLine(t, 'door');
    else if (a === 'back') { if (!b.dataset.s) { b.dataset.s = 1; b.textContent = '한 번 더'; return; } E.revert(t, S.logs[t.id].find(g => g.id === Number(id))); } else E.addLine(t, a);
  };
  if (S.logs[t.id] === undefined) call('work-board', 'targets', {id: t.id}).then(d => { S.logs[t.id] = d.log; if (main.dataset.t === t.id && main.isConnected) E.redraw(); }).catch(() => { S.logs[t.id] = []; });
}
