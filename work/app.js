import {LOCAL, S, $, esc, tok, store, session, keepJudge, gate, call, allowed, load, loadDaily, stamp, stale, path, list, talk, talkStr} from './app-core.js?v=1203c';
new MutationObserver(R => { for (const r of R) for (const n of r.addedNodes) talk(n); }).observe(document.body, {childList: true, subtree: true}); talk(document.body);
import * as P from './app-pages.js?v=1203c';
import {draw} from './app-target.js?v=1203c';
import * as E from './app-edit.js?v=1203c';
const main = $('#main'), menu = $('#menu'), dock = $('#dock');
const full = () => S.me?.level >= 3 && allowed('hq');
const MENU = [['', [['today', '오늘'], ['plan', '계획']]], ['서비스', [['home', '홈페이지'], ['ddal', '딸깍 교재'], ['teacher', '단과 강사'], ['academy', '학원']]], ['만들기', [['line', '문항 생산'], ['material', '자료 창고'], ['workers', '작업자']]], ['회사', [['tasks', '할 일'], ['money', '돈과 계약'], ['records', '기록']]]];
const DOORS = [['/admin/', '학생 관리', 'hq'], ['/admin/commission', '맞춤 제작 의뢰', 'hq']];
const STAFF = [['old/work/home', '첫 화면', 'home'], ['old/work/prod', '문항 생산관리', 'prod'], ['old/work/board', '작업자 상황판', 'board'], ['old/work/all', '회사 할 일', 'company']];
const DOCK = [['today', '오늘'], ['services', '서비스'], ['line', '문항 생산'], ['tasks', '할 일'], ['all', '전체']];
const UP = {site: 'teacher', t: '', all: 'all', services: 'services'};
const SVCS = ['home', 'ddal', 'teacher', 'academy'];
const parse = () => { let h = location.hash.replace(/^#\/?/, ''); const i = h.indexOf('?'), p = i < 0 ? h : h.slice(0, i), qs = i < 0 ? '' : h.slice(i + 1); return {p, seg: p.split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } }), qs}; };
function menuOf(p) {
  const [a, b] = p.seg; if (a === 't') { const t = S.by[b]; return !t ? '' : t.type === 'worker' ? 'workers' : t.type === 'plan' ? 'plan' : ({'홈페이지': 'home', '딸깍 교재': 'ddal', '단과 강사': 'teacher', '학원': 'academy', '문항 생산': 'line', '교재와 자료': 'material', '돈': 'money', '법인': 'money', '법무': 'money'})[t.body?.group] || 'tasks'; }
  if (a === 'old') { const x = p.seg.slice(1).join('/'); return /^work\/prod|^(line|f|q|prod|judge|s=|p=prod|p=judge)/.test(x) ? 'line' : /^work\/board|^(people|wnow|w=|e$|g$|d$|hist|h=)/.test(x) ? 'workers' : /^work\/log|^(log|today)/.test(x) ? 'records' : /^ddal/.test(x) ? 'ddal' : x === '' ? 'today' : /^t$|^due/.test(x) ? 'plan' : 'tasks'; }
  return UP[a] ?? (a || 'today');
}
function nav(p) {
  const on = menuOf(p); $('#who').textContent = S.me ? S.me.label + ' · ' + S.me.grade : ''; $('#out').hidden = !S.me;
  const A = (h, t, cur) => '<a href="' + h + '"' + (cur ? ' aria-current="page"' : '') + '>' + t + '</a>';
  if (full()) {
    menu.hidden = dock.hidden = false;
    menu.innerHTML = MENU.map(([g, L]) => (g ? '<p>' + g + '</p>' : '') + L.map(([k, t]) => A('#/' + k, t, k === on)).join('')).join('') + '<p>다른 문</p>' + DOORS.filter(d => allowed(d[2])).map(d => A(d[0], d[1])).join('');
    dock.innerHTML = DOCK.map(([k, t]) => A('#/' + k, t, k === on || (k === 'services' && SVCS.includes(on)) || (k === 'all' && !DOCK.some(d => d[0] === on) && !SVCS.includes(on)))).join('');
  } else if (S.me?.level === 2) {
    menu.hidden = false; dock.hidden = true; const cur = p.seg.join('/');
    menu.innerHTML = '<p>관리자</p>' + STAFF.filter(x => allowed(x[2])).map(x => A('#/' + x[0], x[1], cur.startsWith(x[0]))).join('') + (allowed('judge') ? '<p>다른 문</p>' + A('/work/judge/', '눈판정') : '');
  } else { menu.hidden = dock.hidden = true; menu.innerHTML = dock.innerHTML = ''; }
  document.body.classList.toggle('nomenu', menu.hidden); document.body.classList.toggle('staff', !full());
}
gate.login = () => { S.me = null; nav(parse()); const next = '/auth/?next=' + encodeURIComponent(location.pathname + location.search + location.hash); main.innerHTML = '<section class="card gate"><h1>관리자 페이지</h1><p>홈페이지 회원으로 로그인하면 등급에 맞는 쪽이 열립니다.</p><p><a class="b1" id="wk-member-login" href="' + esc(next) + '">홈페이지 회원 로그인</a></p></section>'; };
gate.denied = (account, locked) => { nav(parse()); main.innerHTML = '<section class="card gate" data-denied="' + (locked ? 'locked' : account ? 'account' : 'page') + '"><h1>관리자 페이지</h1><p>' + (locked ? '요청이 여러 번 거부되어 잠시 막혔습니다. 15분 뒤 다시 여세요.' : account ? '이 계정은 관리자 등급 표에 없습니다. 등급이 필요하면 관리자에게 알려 주세요.' : '이 쪽을 볼 등급이 아닙니다.') + '</p>' + (account || locked ? '' : '<p><a class="b1" href="/work/">첫 화면</a></p>') + '</section>'; };
$('#out').onclick = () => { S.me = null; store.del('dsj.token'); if (!LOCAL && window.DSAuth?.logout) window.DSAuth.logout(); else { try { localStorage.removeItem('ds_tk'); } catch {} gate.login(); } };
const OLDW = {'돎': '하는 중', '멈춤': '중단', '막힘': '중단', '늦음': '계획보다 늦음', '예정': '아직'};
function fix(box, ctx) {
  for (const a of box.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); let m;
    if ((m = /^\/work\/(all|prod|board|log)\/(?:#(.*))?$/.exec(h))) a.setAttribute('href', '#/old/work/' + m[1] + (m[2] ? '?' + m[2] : '')); else if (h === '/work/') a.setAttribute('href', '#/old/work/home'); else if (h === '/work/hq/') a.setAttribute('href', '#/old/');
    else if (h[0] === '#' && h[1] !== '/') a.setAttribute('href', ctx === 'hq' ? (h === '#' ? '#/old/' : '#/old/' + h.slice(1)) : '#/old/' + ctx + (h.length > 1 ? '?' + h.slice(1) : '')); }
  for (const el of box.querySelectorAll('.b,.st,.wk-badge')) for (const n of el.childNodes) if (n.nodeType === 3) { const t = n.data.replace(/^(돎|멈춤|막힘|늦음|예정)(?=$| )/, x => OLDW[x]); if (t !== n.data) n.data = t; }
}
let watch = null;
function deep(box, key, qs) {
  const w = key.startsWith('work/') ? key.slice(5) : null; box.className = w ? 'deep-work' : 'deep-hq';
  watch?.disconnect(); const ctx = w ? 'work/' + w : 'hq'; let busy = false;
  watch = new MutationObserver(() => { if (busy) return; busy = true; queueMicrotask(() => { fix(box, ctx); busy = false; watch.takeRecords(); }); }); watch.observe(box, {childList: true, subtree: true});
  if (w) { const need = {home: 'home', prod: 'prod', board: 'board', all: 'company', log: 'log'}[w]; if (!need || !allowed(need)) return gate.denied(false); return window.DSDeepWork.mount(box, w, qs, {me: S.me, call, session, go: (pg, q) => { location.hash = '#/old/work/' + pg + (q ? '?' + q : ''); }}); }
  if (!S.hq) { box.innerHTML = '<p class="none">본부 자료가 아직 올라오지 않았습니다</p>'; return; }
  window.DSDeepHQ.mount(box, S.rows, S.hq, S.at, key ? '#' + key : '');
}
function allMenu() { main.innerHTML = '<div class="page"><header class="hd"><h1>전체</h1></header>' + MENU.map(([g, L]) => (g ? '<h2 class="sec">' + g + '</h2>' : '') + '<ul class="rows">' + L.map(([k, t]) => '<li><a class="ln" href="#/' + k + '"><b>' + t + '</b></a></li>').join('') + '</ul>').join('') + '<h2 class="sec">다른 문</h2><ul class="rows">' + DOORS.filter(d => allowed(d[2])).map(d => '<li><a class="ln" href="' + d[0] + '"><b>' + d[1] + '</b></a></li>').join('') + '</ul><details class="fd"><summary>옛 표(읽기만)</summary><p class="deep">' + [['', '옛 한눈에'], ['more', '더 보기'], ['today', '오늘 일어난 일'], ['due', '날짜 줄'], ['me', '내가 할 것 표']].map(([k, t]) => '<a href="#/old/' + k + '">' + t + '</a>').join('') + '</p></details></div>'; main.onclick = null; }
let last = '';
function route() {
  if (!S.me) return; const p = parse(), [a, b] = p.seg, key = p.p;
  const keep = key === last ? window.scrollY : 0, opened = key === last ? [...main.querySelectorAll('details.fd')].map(d => d.open) : null;
  watch?.disconnect(); if (key !== last) { main.dataset.t = ''; E.close(); } nav(p);
  $('#at').textContent = S.hq ? '자료 ' + stamp(S.hq['기준시각']) + (stale(S.hq['기준시각']) ? ' 묵음' : '') : '';
  if (!full()) return small(p);
  try {
    if (!a || a === 'today') P.today(main); else if (a === 'plan') P.plan(main, p.qs); else if (a === 'home') P.home(main); else if (a === 'services') P.services(main);
    else if (a === 'material') P.material(main); else if (a === 'money') P.money(main, p.qs);
    else if (a === 'ddal') P.ddal(main); else if (a === 'teacher' || a === 'academy') b === 'process' ? P.process(main, a) : b ? P.customer(main, a, b) : P.customers(main, a, p.qs);
    else if (a === 'site') P.site(main); else if (a === 'line') P.line(main, p.qs); else if (a === 'workers') P.workers(main, p.qs); else if (a === 'tasks') P.tasks(main, p.qs);
    else if (a === 'records') P.records(main, b, p.qs); else if (a === 'all') allMenu();
    else if (a === 't') { const t = S.by[b], m = menuOf(p), name = MENU.flatMap(x => x[1]).find(x => x[0] === m); if (t) draw(main, t, {back: '#/' + (m || 'today'), backText: name ? name[1] : '오늘'}); else main.innerHTML = '<p class="none">없는 쪽입니다</p>'; }
    else if (a === 'old') oldPage(p); else { location.replace('#/today'); return; }
  } catch (e) { console.error(e); main.innerHTML = '<p class="none">이 쪽을 그리지 못했습니다 · <a href="#/today">오늘</a></p>'; }
  if (opened) main.querySelectorAll('details.fd').forEach((d, i) => { if (opened[i] !== undefined) d.open = opened[i]; });
  document.title = talkStr(($('h1', main)?.textContent || '관리자')).slice(0, 30) + ' · 델타스킬';
  if (key !== last) { window.scrollTo(0, 0); if (last) main.focus({preventScroll: true}); } else window.scrollTo(0, keep); last = key;
  if (['today', 'workers', 'records'].includes(a || 'today') || (a === 't' && S.by[b]?.type === 'worker')) loadDaily(false, a === 'records' && b === 'daily' ? new URLSearchParams(p.qs).get('d') || '' : '').then(ch => { if (ch && parse().p + '?' + parse().qs === key + '?' + p.qs) route(); }).catch(() => {});
}
function oldPage(p) { const key = location.hash.replace(/^#\/old\/?/, ''), w = key.startsWith('work/'), i = key.indexOf('?'), m = menuOf(p), name = MENU.flatMap(x => x[1]).find(x => x[0] === m); main.onclick = null; main.innerHTML = '<div class="page"><p class="crumb"><a class="bk" href="#/' + (m || 'today') + '">' + (name ? name[1] : '오늘') + '</a></p><div id="deepbox"></div></div>'; deep($('#deepbox'), w ? (i < 0 ? key : key.slice(0, i)) : decodeURIComponent(key), w && i >= 0 ? key.slice(i + 1) : ''); }
function small(p) {
  if (S.me.level === 2) { const L = STAFF.filter(x => allowed(x[2])), was = ({line: 'old/work/prod', workers: 'old/work/board', tasks: 'old/work/all'})[p.seg[0]]; if (was) { location.replace('#/' + was); return; }
    const cur = p.seg.join('/'), hit = L.find(x => cur.startsWith(x[0])); if (!hit) { location.replace('#/' + (L[0]?.[0] || 'old/work/home')); return; } main.onclick = null; const wk = hit[0] === 'old/work/home' && allowed('company'); main.innerHTML = '<div class="page">' + (wk ? '<div id="wkbox"></div>' : '') + '<div id="deepbox"></div></div>';
    if (wk) (S.rows.length ? Promise.resolve() : call('work-board', 'company').then(d => { S.rows = d.company?.body?.rows || []; S.at = d.company?.at || null; })).then(() => { const b = $('#wkbox'); if (b) b.outerHTML = P.weekBox(S.at || '', true); }).catch(() => {});  deep($('#deepbox'), hit[0].slice(4), p.qs); last = p.p; return; }
  main.innerHTML = '<section class="card gate"><h1>눈판정</h1><p>들어온 이름 ' + esc(S.me.label) + ' · 등급 ' + esc(S.me.grade) + '. 남기는 판정은 이 이름으로 적힙니다.</p><p id="jn"></p>' + (allowed('judge') ? '<p><a class="b1" href="/work/judge/">문항 눈판정 열기</a></p>' : '') + '</section>';
  if (allowed('judge')) call('item-judge', 'menu').then(d => { let n = 0, all = 0; for (const s of d.subjects || []) for (const k of s.books || []) { n += k.judged || 0; all += k.total || 0; } $('#jn').textContent = '판정 ' + n + ' / ' + all; }).catch(() => { $('#jn').textContent = '판정 수 미확인'; });
}
async function only() {
  const say = t => { main.innerHTML = '<section class="card gate"><h1>눈판정</h1><p>' + t + '</p></section>'; };
  const t = tok(); if (!t) return gate.login(); document.body.classList.add('nomenu');
  try { const r = await call('work-board', 'judge-view'); if (!r?.judge) return say('눈판정 자료가 아직 열리지 않았습니다'); const J = r.judge; main.innerHTML = '<div class="page"><div id="deepbox" class="deep-hq"></div></div>'; window.DSDeepHQ.mount($('#deepbox'), J.rows || [], J.hq || J, r.at, '#judge', true); }
  catch (e) { say(e.status === 403 ? '이 쪽을 볼 등급이 아닙니다' : '눈판정 쪽이 아직 열리지 않았습니다(서버 문 준비 중)'); }
}
async function start() {
  if (new URLSearchParams(location.search).get('only') === 'judge') return only();
  if (!tok()) return gate.login();
  main.innerHTML = '<p class="wait">등급 확인 중…</p>';
  try { S.me = await call('work-board', 'me'); } catch (e) { if (!e.handled) main.innerHTML = '<p class="none">지금 들어갈 수 없습니다(' + esc(e.status || '연결') + '). 잠시 뒤 다시 여세요.</p>'; return; }
  keepJudge(S.me); nav(parse());
  if (!allowed('home')) return gate.denied(false);
  if (full()) { main.innerHTML = '<p class="wait">불러오는 중…</p>'; try { await load(); await loadDaily(true).catch(() => {}); } catch (e) { if (!e.handled) main.innerHTML = '<p class="none">자료를 읽지 못했습니다(' + esc(e.status || '연결') + '). 잠시 뒤 다시 여세요.</p>'; return; } }
  route();
}
E.onRedraw(route);
window.addEventListener('hashchange', route);
start();
