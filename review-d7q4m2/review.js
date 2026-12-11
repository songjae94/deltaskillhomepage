/* 문항 눈판정판 (2026-11-28). Holds no item text, answer, password or code: everything comes from the
   item-judge server function after the password gate. Items are cleaned by the draw card's own cleaner
   (render-copy.js) and typeset by the site's math renderer. */
(() => {
'use strict';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const API = LOCAL ? '/functions/v1/item-judge' : 'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/item-judge';
const K = {token: 'dsj.token', queue: 'dsj.queue', draft: 'dsj.draft.', last: 'dsj.last'};
const VERDICT = {1: '통과', 2: '수정', 3: '수정', 4: '수정'};
const FILTERS = [['todo', '미판정'], ['reviewed','검토완료'], ['all', '전체 목록'], ['sample', '표본'], ['machine', '기계 걸림'], ['pending', '수정대기'], ['recheck', '다시 볼 것'], ['discard', '폐기']];
const main = document.getElementById('jb-main'), syncLine = document.getElementById('jb-sync');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
function reviewBinding(value) {
  return value && /^[a-f0-9]{64}$/.test(value.version_sha ?? '') && /^[a-f0-9]{64}$/.test(value.original_sha ?? '') &&
    ['original','revision'].includes(value.target) && (value.source_binding_sha===undefined||/^[a-f0-9]{64}$/.test(value.source_binding_sha)) ? {version_sha:value.version_sha,original_sha:value.original_sha,target:value.target,...(value.source_binding_sha?{source_binding_sha:value.source_binding_sha}:{})} : null;
}
function sameBinding(a,b) { const x=reviewBinding(a),y=reviewBinding(b);return !!x&&!!y&&x.version_sha===y.version_sha&&x.original_sha===y.original_sha&&x.target===y.target&&x.source_binding_sha===y.source_binding_sha; }
function draftKey(d) { const b=reviewBinding(d.review_binding);return K.draft+d.item_id+'.'+(b?[b.version_sha,b.original_sha,b.target,...(b.source_binding_sha?[b.source_binding_sha]:[])].join('.'):'unbound'); }
function deliverySummary(value) {
  if(value?.status==='connected')return ['study','time_attack','draw'].every(k=>value.services?.[k]===true)?'3서비스 연결 완료':'서비스 연결 재확인 필요';
  return ({pending:'서비스 연결 대기',held:'연결 보류',unbound:'정확한 판본 재확인 필요',revoked:'서비스 연결 해제됨'})[value?.status]||'서비스 연결 상태 미확인';
}
function deliveryMarkup(value) {
  return '<section class="jb-note" aria-label="서비스 연결 상태"><strong>'+esc(deliverySummary(value))+'</strong><div class="jb-row">'+
    [['study','공부하기'],['time_attack','타임어택'],['draw','문항 뽑기']].map(([key,label])=>'<span>'+label+' <b>'+(value?.services?.[key]===true?'연결':value?.services?.[key]===false?'미연결':'미확인')+'</b></span>').join('')+'</div>'+
    (typeof value?.reason==='string'&&value.reason?'<p>'+esc(value.reason)+'</p>':'')+'</section>';
}
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const fixLabel = (s, r) => s === '수정됨' ? r + '차 수정됨' : s === '통과' ? r + '차 통과' : s === '수정대기' && r > 1 ? '수정대기(' + r + '차)' : s;
const time = ms => { const d = new Date(ms); return d.toLocaleDateString('ko-KR', {month: 'numeric', day: 'numeric'}) + ' ' + d.toLocaleTimeString('ko-KR', {hour: '2-digit', minute: '2-digit'}); };

// ---- session ----
function session() { const s = store.get(K.token); if (s && s.exp > Date.now() && s.token) return s; store.del(K.token); return null; }
class ApiError extends Error { constructor(status, body) { super(body?.error || 'unavailable'); this.status = status; this.body = body; } }
async function call(action, body = {}) {
  const s = session();
  const r = await fetch(API, {method: 'POST', credentials: 'omit', cache: 'no-store', headers: {'Content-Type': 'application/json', ...(s ? {Authorization: 'Bearer ' + s.token} : {})},
    body: JSON.stringify({action, ...body})});
  let data = null; try { data = await r.json(); } catch {}
  if (r.status === 401 && action !== 'login') { store.del(K.token); route('#login'); throw new ApiError(401, data); }
  if (!r.ok) throw new ApiError(r.status, data);
  return data;
}

// ---- send queue (입력 유실 방지) ----
let flushing = false, flushPromise = null, lastSaved = null, lastDelivery = null, queueNotice = '', acknowledgement = 0;
const recent = new Map(); // item_id → last server answer this tab got (laid over a list fetched before it landed)
const knownBindings = new Map();
let activeReview = null;
function queue() { return store.get(K.queue, []); }
const needsRecheck = job => !reviewBinding(job.review_binding) || job.requires_recheck === true;
function showSync(extra) {
  const q = queue(), blocked=q.filter(needsRecheck).length;
  syncLine.className = 'jb-sync' + (q.length ? ' warn' : '');
  syncLine.innerHTML = q.length ? '보내지 못함 ' + q.length + '건'+(q.length>blocked?' · <button type="button" class="jb-link" id="jb-resend">다시 보냄</button>':'')+(blocked?' · 정확한 판본 재확인 '+blocked+'건':'') : '';
  if(lastSaved)syncLine.innerHTML+=(q.length?' · ':'')+'마지막 판정 저장됨 '+esc(lastSaved)+' · '+esc(deliverySummary(lastDelivery));
  if (extra||queueNotice) syncLine.innerHTML += ' ' + esc(extra||queueNotice);
  document.getElementById('jb-resend')?.addEventListener('click', () => flush());
}
async function flush() {
  if (flushing) return flushPromise;
  if (!session()) return;
  flushing = true;
  flushPromise=(async()=>{
  try {
    for (let q = queue(); q.length; q = queue()) {
      const job = q.find(j=>!needsRecheck(j));
      if(!job)break; // Old unbound jobs remain for explicit rechecking, never auto-bound.
      let out;
      try { out = await call('verdict', job); }
      catch (e) {
        if ([400,404,409].includes(e.status)) { store.set(K.queue,queue().map(j=>j.client_id===job.client_id?{...j,requires_recheck:true}:j));queueNotice='해당 문항을 다시 열어 정확한 판본을 확인한 뒤 판정해 주세요.';continue; }
        break; // network / 5xx / 401: keep it for later
      }
      if(out?.conflict===true||out?.verdict!==job.verdict){
        store.set(K.queue,queue().map(j=>j.client_id===job.client_id?{...j,requires_recheck:true}:j));
        queueNotice='저장 응답의 판정을 확인하지 못했습니다. 정확한 판본을 다시 확인해 주세요.';continue;
      }
      store.set(K.queue, queue().filter(j => j.client_id !== job.client_id));
      lastSaved = time(Date.now());
      lastDelivery=out.delivery;
      const saved={...out,client_id:job.client_id,review_binding:reviewBinding(job.review_binding),acknowledgement:++acknowledgement};
      recent.set(job.item_id, saved);
      applySaved(job.item_id, saved);
    }
  } finally { flushing = false; showSync(); }
  })();
  return flushPromise;
}
setInterval(flush, 30000);
addEventListener('online', flush);
addEventListener('focus', flush);

// ---- routing ----
let unit = null; // {book, unit, items, filter, pos, current}
function route(h) { if (location.hash !== h) location.hash = h; else render(); }
addEventListener('hashchange', render);
function parseHash() {
  const [path, query] = location.hash.slice(1).split('?');
  const parts = path.split('/').map(decodeURIComponent);
  const qs = new URLSearchParams(query || '');
  return {view: parts[0] || 'menu', book: parts[1], unit: parts[2], f: qs.get('f') || 'all', i: qs.get('i')};
}
const decemberBook = '12월11일 4단계 눈판정판';
const stage4Unit = '4단계';
const otherUnit = '1~3단계';
const allDecember = '12월 11일 전체 등재';
const previousDayBook = '12월 10일 전체 등재';
const previousDayUnit = '전체 등재';
const datedReviewLinks = [
  {book: previousDayBook, unit: previousDayUnit, label: previousDayBook},
  {book: decemberBook, unit: allDecember, label: allDecember},
  {book: decemberBook, unit: stage4Unit, label: '12월 11일 4단계'},
];
const decemberStages = new Set(['4-1', '4-2']);

async function decemberList(scope) {
  if (scope !== stage4Unit && scope !== allDecember) return call('list', {book: decemberBook, unit: scope});
  const units = scope === allDecember ? [stage4Unit, otherUnit] : [stage4Unit];
  const lists = await Promise.all(units.map(u => call('list', {book: decemberBook, unit: u})));
  if (!lists.every((d, i) => d.book === decemberBook && d.unit === units[i] && Array.isArray(d.items) &&
    d.items.every(r => decemberStages.has(r.stage) === (units[i] === stage4Unit)))) {
    throw Error('등재 단계와 목록을 확인하지 못했습니다.');
  }
  const items = lists.flatMap(d => d.items);
  if (new Set(items.map(r => r.item_id)).size !== items.length) throw Error('등재 목록에 중복 문항이 있습니다.');
  return {book: decemberBook, unit: scope, items};
}

function unitHash(book, u, f, i) { return '#unit/' + encodeURIComponent(book) + '/' + encodeURIComponent(u) + '?f=' + f + (i ? '&i=' + i : ''); }

async function render() {
  const s = session(), h = parseHash();
  document.querySelector('.jb-nav').hidden = !s;
  document.getElementById('jb-who').textContent = s ? s.reviewer + ' 님' : '';
  document.body.dataset.view = s ? h.view : 'login';
  if (!s) return renderLogin();
  if (h.view === 'unit' && h.book && h.unit) return renderUnit(h);
  if (h.view === 'summary') return renderSummary();
  return renderMenu();
}

// ---- login ----
function renderLogin() {
  main.innerHTML = '<section class="jb-card jb-login"><p class="jb-kicker">내부 검토 · 문항 눈확인</p><h1>문항 눈판정</h1><p class="jb-help">전달받은 비밀번호와 검토자 이름을 넣어 주세요. 판정은 서버에 바로 남습니다.</p>' +
    '<form id="jb-login" autocomplete="off"><label>비밀번호<input id="jb-pw" type="password" required autocomplete="current-password"></label>' +
    '<label>검토자 이름<input id="jb-name" required maxlength="20" value="' + esc(store.get(K.last, {}).reviewer || '') + '"></label>' +
    '<button class="jb-primary" type="submit">들어가기</button><p class="jb-msg" id="jb-msg" role="alert"></p></form></section>';
  const form = document.getElementById('jb-login'), msg = document.getElementById('jb-msg');
  form.onsubmit = async e => {
    e.preventDefault();
    msg.textContent = '확인 중…';
    try {
      const d = await call('login', {password: document.getElementById('jb-pw').value, reviewer: document.getElementById('jb-name').value});
      store.set(K.token, {token: d.token, reviewer: d.reviewer, exp: Date.now() + d.hours * 3600e3 - 60e3});
      store.set(K.last, {reviewer: d.reviewer});
      route(/^#(unit|summary)/.test(location.hash) ? location.hash : '#menu'); flush();
    } catch (err) {
      msg.textContent = err.status === 401 ? '비밀번호가 맞지 않습니다.' : err.status === 429 ? '여러 번 틀려 잠시 막혔습니다. 15분 뒤 다시 해 주세요.' : err.status === 400 ? '검토자 이름을 1~20자로 적어 주세요.' : '서버에 닿지 못했습니다. 잠시 뒤 다시 해 주세요.';
      document.getElementById('jb-pw').select();
    }
  };
  document.getElementById('jb-pw').focus();
}
document.getElementById('jb-out').onclick = () => { store.del(K.token); route('#login'); };

// ---- menu ----
async function renderMenu() {
  unit = null;
  main.innerHTML = '<p class="jb-wait">목록 불러오는 중…</p>';
  let d; try { d = await call('menu'); } catch (e) { return fail(e); }
  const prog = u => '<span class="jb-prog"><b>판정 ' + u.judged.toLocaleString() + '</b> / ' + u.total.toLocaleString() + (u.pending ? ' · <i class="p">수정대기 ' + u.pending + '</i>' : '') +
    (u.machine ? ' · <i class="m">기계 ' + u.machine + '</i>' : '') + (u.sample ? ' · <i class="s">표본 ' + u.sample + '</i>' : '') + '</span>' +
    '<span class="jb-bar-mini" aria-hidden="true"><span style="width:' + (u.total ? Math.round(u.judged / u.total * 100) : 0) + '%"></span></span>';
  main.innerHTML = '<section class="jb-card"><div class="jb-head"><div><p class="jb-kicker">고르기</p><h1>과목 · 교재 · 단원</h1></div>' +
    '<div class="jb-tools"><button type="button" data-csv="verdicts">판정 CSV</button><button type="button" data-csv="rules">같은 꼴 규칙 후보 CSV</button><button type="button" id="jb-flags-open">기계 걸림 올리기</button></div></div>' +
    '<p class="jb-help"><a href="/work/judge/recent-20261208.html">2026-12-08 눈판정 · 최근 원장 입력 200문항 검토</a></p>' +
    '<div class="jb-subjects" role="tablist">' + d.subjects.map((s, i) => '<button type="button" role="tab" data-subj="' + i + '" aria-selected="' + (i === 0) + '">' + esc(s.subject) + '</button>').join('') + '</div>' +
    d.subjects.map((s, i) => '<div class="jb-books" data-books="' + i + '"' + (i ? ' hidden' : '') + '>' + s.books.map(b =>
      '<details class="jb-book"><summary><strong>' + esc(b.book.replace(/_/g, ' ')) + '</strong>' + prog(b) + '</summary><ul class="jb-units">' + b.units.map(u =>
        '<li><a href="' + unitHash(b.book, u.unit, 'todo') + '"><span class="jb-uname">' + esc(u.unit) + '</span>' + prog(u) + '</a>' +
        '<span class="jb-sample"><input type="number" min="1" max="200" value="10" aria-label="' + esc(u.unit) + ' 표본 수"><button type="button" data-book="' + esc(b.book) + '" data-unit="' + esc(u.unit) + '">표본 뽑기</button></span></li>').join('') +
      '</ul></details>').join('') + '</div>').join('') +
    '<dialog id="jb-flags"><form method="dialog" class="jb-flags-form"><h2>기계 걸림 올리기</h2><p class="jb-help">작업자가 잰 걸린 키 목록을 붙여 넣습니다. 줄마다 <code>키,규칙,까닭</code>(첫 줄 제목은 건너뜀). 걸린 문항은 「기계 걸림」 표시와 함께 수정대기가 됩니다.</p>' +
    '<label>묶음 이름<input id="jb-batch" maxlength="60" placeholder="예: 금4_큰분수_1128"></label><textarea id="jb-flag-rows" rows="8"></textarea><p class="jb-msg" id="jb-flag-msg"></p>' +
    '<div class="jb-row"><button value="cancel">닫기</button><button type="button" class="jb-primary" id="jb-flag-send">올리기</button></div></form></dialog></section>';
  main.querySelectorAll('[data-subj]').forEach(b => b.onclick = () => {
    main.querySelectorAll('[data-subj]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    main.querySelectorAll('[data-books]').forEach(x => x.hidden = x.dataset.books !== b.dataset.subj);
  });
  main.querySelectorAll('.jb-sample button').forEach(b => b.onclick = async () => {
    const n = Number(b.previousElementSibling.value) || 10;
    b.disabled = true; b.textContent = '뽑는 중…';
    try { const r = await call('sample', {book: b.dataset.book, unit: b.dataset.unit, n}); route(unitHash(b.dataset.book, b.dataset.unit, 'sample')); showSync('표본 ' + r.n + '문항 · 씨앗 ' + r.seed); }
    catch (e) { b.disabled = false; b.textContent = '표본 뽑기'; fail(e, true); }
  });
  main.querySelectorAll('[data-csv]').forEach(b => b.onclick = () => downloadCsv(b.dataset.csv));
  const dlg = document.getElementById('jb-flags');
  document.getElementById('jb-flags-open').onclick = () => dlg.showModal();
  document.getElementById('jb-flag-send').onclick = async () => {
    const msg = document.getElementById('jb-flag-msg');
    const rows = document.getElementById('jb-flag-rows').value.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(parseCsvLine)
      .filter(c => /^[0-9a-f-]{36}$/.test(c[0])).map(c => ({item_id: c[0], rule: c[1] || '', reason: c.slice(2).join(',')}));
    if (!rows.length) { msg.textContent = '키가 든 줄이 없습니다.'; return; }
    try { const r = await call('flags', {batch: document.getElementById('jb-batch').value.trim(), rows}); msg.textContent = '넣음 ' + r.added + ' · 모르는 키 ' + r.unknown; }
    catch (e) { msg.textContent = e.status === 400 ? '묶음 이름(글자 · 숫자 · _ . -)과 규칙 칸을 확인해 주세요.' : '서버에 닿지 못했습니다.'; }
  };
}
function parseCsvLine(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; }
  out.push(cur); return out.map(s => s.trim());
}
async function downloadCsv(kind) {
  try {
    const d = await call('export', {kind});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([d.csv], {type: 'text/csv;charset=utf-8'}));
    a.download = (kind === 'rules' ? '눈판정_같은꼴_규칙후보_' : '눈판정_') + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '') + '.csv';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) { fail(e, true); }
}

// ---- unit / judging ----
const pendingReview=r=>!r.verdict||r.fix_state==='수정됨';
const PRI = r => r.machine ? 0 : r.sample ? 1 : 2;
function filtered(items, f) {
  const pick = {all: () => true, todo: pendingReview, reviewed:r=>Boolean(r.verdict)&&!pendingReview(r), sample: r => r.sample, machine: r => r.machine, pending: r => r.fix_state === '수정대기', recheck: r => r.fix_state === '수정됨', discard: r => r.verdict === 4}[f] || (() => true);
  return items.filter(pick).sort((a, b) => PRI(a) - PRI(b) || a.n - b.n);
}
async function renderUnit(h) {
  if (!unit || unit.book !== h.book || unit.unit !== h.unit) {
    main.innerHTML = '<p class="jb-wait">문항 목록 불러오는 중…</p>';
    let d; try {
      d = h.book === decemberBook ? await decemberList(h.unit) : await call('list', {book: h.book, unit: h.unit});
    } catch (e) { return fail(e); }
    const latest = parseHash();
    if (latest.book !== h.book || latest.unit !== h.unit) return;
    unit = {book: d.book, unit: d.unit, items: d.items};
    knownBindings.clear();
    for (const [id, out] of recent) applySaved(id, out);
  }
  unit.filter = FILTERS.some(f => f[0] === h.f) ? h.f : 'all';
  const list = filtered(unit.items, unit.filter);
  let cur = list.find(r => r.item_id === h.i) || unit.items.find(r => r.item_id === h.i);
  if (!cur && list.length) { history.replaceState(null, '', unitHash(unit.book, unit.unit, unit.filter, list[0].item_id)); cur = list[0]; }
  const counts = Object.fromEntries(FILTERS.map(([k]) => [k, filtered(unit.items, k).length]));
  const isDecember = unit.book === decemberBook;
  const previousDay = unit.book === previousDayBook;
  const subnav = isDecember || previousDay
    ? '<nav class="jb-chips" aria-label="등재 날짜와 검토 범위">' + datedReviewLinks.map(({book, unit: scope, label}) =>
      '<a class="jb-chip" href="' + unitHash(book, scope, 'all') + '"' +
      (book === unit.book && scope === unit.unit ? ' aria-current="page"' : '') + '>' + esc(label) + '</a>').join('') +
      '</nav><p class="jb-note">' + unit.items.length + '문항 · 미판정 ' + counts.todo +
      (unit.unit === stage4Unit ? ' · S4a ' + unit.items.filter(r => r.stage === '4-1').length +
        ' · S4b ' + unit.items.filter(r => r.stage === '4-2').length : '') +
      (previousDay ? ' · 1단계 ' + unit.items.filter(r => r.stage === '1').length +
        ' · 2단계 ' + unit.items.filter(r => r.stage === '2').length : '') + '</p>' : '';
  main.innerHTML = '<div class="jb-judge"><aside class="jb-side"><a class="jb-back" href="#menu">← 고르기</a><h2>' + esc(unit.book.replace(/_/g, ' ')) + '</h2><p class="jb-uname">' + esc(unit.unit) + '</p>' +
    subnav + '<div class="jb-chips" role="group" aria-label="거르기">' + FILTERS.map(([k, n]) => '<a href="' + unitHash(unit.book, unit.unit, k) + '" class="jb-chip"' + (k === unit.filter ? ' aria-current="true"' : '') + '>' + n + ' <b>' + counts[k] + '</b></a>').join('') + '</div>' +
    '<nav class="jb-grid" aria-label="문항 번호">' + list.map(r => '<a href="' + unitHash(unit.book, unit.unit, unit.filter, r.item_id) + '" class="' + cellClass(r) + '"' + (cur && r.item_id === cur.item_id ? ' aria-current="step"' : '') +
      ' title="' + esc((isDecember ? r.stage + '단계 · ' : '') + r.n + '번 · ' + (r.verdict ? VERDICT[r.verdict] : '미판정') + ' · ' + fixLabel(r.fix_state, r.round)) + '">' + (isDecember ? esc((decemberStages.has(r.stage) ? '4-' : '일반-') + r.n) : r.n) + '</a>').join('') + '</nav>' +
    '<p class="jb-legend">' + [['v0', '미판정'], ['v1', '통과'], ['v3', '수정'], ['mk', '기계 걸림'], ['sp', '표본'], ['re', '다시 볼 것']].map(([c, n]) => '<span><i class="' + c + '"></i> ' + n + '</span>').join('') + '</p></aside>' +
    '<section class="jb-stage" id="jb-stage">' + (cur ? '<p class="jb-wait">문항 불러오는 중…</p>' : '<div class="jb-card"><p>이 거르기에 맞는 문항이 없습니다.</p></div>') + '</section></div>';
  if (cur) loadItem(cur, list);
}
function cellClass(r) { return 'v' + (r.verdict || 0) + (r.machine ? ' mk' : '') + (r.sample ? ' sp' : '') + (r.fix_state === '수정됨' ? ' re' : ''); }

let itemSeq = 0;
async function loadItem(row, list) {
  const seq = ++itemSeq, stage = document.getElementById('jb-stage'), startedAtAcknowledgement = acknowledgement;
  let d; try { d = await call('item', {item_id: row.item_id}); } catch (e) { if (seq === itemSeq) stage.innerHTML = '<div class="jb-card jb-error">' + errorText(e) + '</div>'; return; }
  if (seq !== itemSeq || !stage?.isConnected) return;
  const binding=reviewBinding(d.review_binding);
  if(binding?.target==='revision'&&!d.revision)d.review_binding=null;
  const saved=recent.get(d.item_id);
  if(saved?.acknowledgement>startedAtAcknowledgement&&sameBinding(saved.review_binding,d.review_binding)){
    if(saved.verdict)d.verdict=saved.verdict;
    if(saved.fix_state){d.fix_state=saved.fix_state;d.round=saved.round;}
    d.delivery=saved.delivery;
  }
  activeReview={item_id:d.item_id,review_binding:reviewBinding(d.review_binding)};
  knownBindings.set(d.item_id,activeReview.review_binding);
  const idx = list.findIndex(r => r.item_id === row.item_id);
  const body = (q, s, a, title) => '<div class="jb-paper">' + (title ? '<p class="jb-ver">' + title + '</p>' : '') + '<div class="jb-q" data-q></div>' +
    '<p class="jb-answer">정답 <b data-answer></b></p><div class="jb-s" data-s></div></div>';
  stage.innerHTML = '<article class="jb-card jb-item"><header class="jb-item-head"><div><p class="jb-kicker">' + esc(d.book.replace(/_/g, ' ')) + ' · ' + esc(d.unit) + ' · ' + esc(decemberStages.has(d.stage) && d.book === decemberBook ? (d.stage === '4-1' ? '4-1 (S4a)' : '4-2 (S4b)') : d.stage + '단계') + '</p>' +
    '<h1>' + d.n + '번 <span class="jb-state">' + esc(fixLabel(d.fix_state, d.round)) + '</span>' + (d.verdict ? ' <span class="jb-tag v' + d.verdict + '">' + (d.fix_state==='수정됨'?'이전 판정: ':'') + VERDICT[d.verdict] + '</span>' : '') + '</h1></div>' +
    '<p class="jb-pos">' + (idx + 1) + ' / ' + list.length + '</p></header>' +
    (d.machine.length ? '<p class="jb-flag">기계 걸림 · ' + d.machine.map(m => esc(m.rule) + (m.reason ? ' — ' + esc(m.reason) : '')).join(' · ') + '</p>' : '') +
    (d.worker.length ? '<p class="jb-worker">작업자 판정 <b>' + esc(d.worker[0].verdict) + '</b>' + (d.worker[0].note ? ' — ' + esc(d.worker[0].note) : '') + ' <small>(' + esc(d.worker[0].source) + ')</small></p>' : '') +
    (d.pics ? '<p class="jb-note">그림 ' + d.pics + '개 든 문항</p>' : '') +
    '<p class="jb-note" id="jb-review-target">판정 대상: '+(activeReview.review_binding?(activeReview.review_binding.target==='revision'?'수정판':'원판'):'미확인 · 정확한 판본을 다시 불러와 주세요.')+'</p><div id="jb-delivery">'+deliveryMarkup(d.delivery)+'</div>'+
    (Array.isArray(d.review_notes)&&d.review_notes.length?'<section class="jb-note" aria-label="검토 전 확인사항"><strong>검토 전 확인사항</strong><ul>'+d.review_notes.filter(note=>typeof note==='string').map(note=>'<li>'+esc(note)+'</li>').join('')+'</ul></section>':'')+
    '<div class="jb-papers' + (d.revision ? ' two' : '') + '">' + body(d.question_html, d.solution_html, d.answer, '원판'+(activeReview.review_binding?.target==='original'?' · 판정 대상':'')) +
    (d.revision ? body(d.revision.question_html, d.revision.solution_html, d.revision.answer, d.revision.round + '차 수정판'+(activeReview.review_binding?.target==='revision'?' · 판정 대상':'')) : '') + '</div>' +
    (d.history.length ? '<details class="jb-history"><summary>판정 이력 ' + d.history.length + '</summary><ol>' + d.history.map(v => '<li><b>' + VERDICT[v.verdict] + '</b> · ' + esc(v.reviewer) + ' · ' + time(v.at) + ' · ' + v.round + '차' +
      (v.side ? ' · ' + esc(v.side) : '') + (v.reasons?.length ? ' · ' + esc(v.reasons.join(' ')) : '') + (v.note ? '<br>' + esc(v.note) : '') + '</li>').join('') + '</ol></details>' : '') +
    '</article>' + verdictBar(d);
  const papers = stage.querySelectorAll('.jb-paper');
  let answerReady=true;
  const fill = (paper, q, s, a) => {
    for (const [sel, html, fn] of [['[data-q]', q, 'question'], ['[data-s]', s, 'solution']]) {
      const box = paper.querySelector(sel);
      if (!html) { box.innerHTML = '<p class="jb-missing">' + (fn === 'solution' ? '해설 없음' : '문항 없음') + '</p>'; continue; }
      try { box.replaceChildren(window.DSJudgeRender[fn](html)); }
      catch { box.innerHTML = '<p class="jb-missing">렌더 거절 — 손님 화면에서도 열리지 않는 꼴입니다(렌더 흠).</p>'; box.dataset.rejected = '1'; }
    }
    const answer=paper.querySelector('[data-answer]'),result=window.DSJudgeAnswer?.render?.(answer,a);
    if(!result){answer.textContent='정답 표시 모듈을 불러오지 못했습니다.';answer.dataset.answerState='invalid';}
    answerReady=answerReady&&result?.ok===true;
    window.WebMathRendererV23?.typeset?.(paper);
    window.DSNeqPresentationV1?.mark?.(paper);
  };
  fill(papers[0], d.question_html, d.solution_html,d.answer);
  if (d.revision) fill(papers[1], d.revision.question_html, d.revision.solution_html,d.revision.answer);
  d.answer_render_ok=answerReady;
  if(!answerReady){stage.querySelectorAll('[data-v],button[type=submit]').forEach(button=>button.disabled=true);showSync('정답 표시 형식을 확인해야 판정을 제출할 수 있습니다.');}
  wireBar(d, list, idx);
}

function verdictBar(d) {
  const draft = store.get(draftKey(d)) || {}, chosen=draft.verdict>1?3:draft.verdict;
  return '<form class="jb-vbar" id="jb-vbar" data-open="' + (chosen===3?1:0) + '" autocomplete="off">' +
    '<p class="jb-note">통과는 사유 없이 저장한 뒤 다음 문항으로 이동합니다. 수정은 내용을 적고 저장하세요.</p>'+
    '<div class="jb-reason"'+(chosen===3?'':' hidden')+'><label class="jb-note-label">수정 내용 <small>(내용 필수 · ⌘/Ctrl+Enter 저장)</small><textarea name="note" rows="2" maxlength="4000">'+esc(draft.note||'')+'</textarea></label>'+
    '<button type="submit" class="jb-primary"'+(!reviewBinding(d.review_binding)?' disabled':'')+'>수정 저장</button></div>'+
    '<div class="jb-row jb-keys"><button type="button" class="jb-nav-btn" data-move="-1" aria-label="이전 문항">←</button>'+
    [1,3].map(v=>'<button type="button" class="jb-v v'+v+'" data-v="'+v+'" aria-pressed="'+(chosen===v)+'"'+(!reviewBinding(d.review_binding)?' disabled':'')+'><kbd>'+(v===1?1:2)+'</kbd> '+VERDICT[v]+'</button>').join('')+
    '<button type="button" class="jb-nav-btn" data-move="1" aria-label="다음 문항">→</button></div><p class="jb-msg" id="jb-vmsg" role="alert"></p></form>';
}

function wireBar(d, list, idx) {
  const form=document.getElementById('jb-vbar'),reason=form.querySelector('.jb-reason'),msg=document.getElementById('jb-vmsg'),key=draftKey(d);
  let saving=false,pending=null,pendingFingerprint=null,acknowledgedFingerprint=null;
  const read=()=>({verdict:Number(form.querySelector('[data-v][aria-pressed=true]')?.dataset.v)||0,side:null,reasons:[],note:form.querySelector('[name=note]').value,sweep:false});
  const keepDraft=()=>{const v=read();if(v.verdict===3||v.note)store.set(key,v);else store.del(key);};
  form.addEventListener('input',keepDraft);
  const setSaving=value=>{saving=value;form.querySelectorAll('button,textarea').forEach(b=>b.disabled=value||(!reviewBinding(d.review_binding)&&b.matches('[data-v],[type=submit]')));};
  const move=step=>{if(saving||!form.isConnected)return;const next=list[idx+step];if(next)location.hash=unitHash(unit.book,unit.unit,unit.filter,next.item_id);};
  form.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>move(Number(b.dataset.move)));
  const choose=v=>{
    if(saving||!form.isConnected)return;
    form.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.v)===v)));
    reason.hidden=v!==3;form.dataset.open=String(v===3);
    if(v===1){void save();return;}
    reason.hidden=false;form.dataset.open='1';keepDraft();form.querySelector('[name=note]').focus();
  };
  form.querySelectorAll('[data-v]').forEach(b=>b.onclick=event=>{if(event.detail>1)return;choose(Number(b.dataset.v));});
  async function save(){
    if(saving||!form.isConnected)return;
    const v=read(),review_binding=reviewBinding(d.review_binding);
    if(d.answer_render_ok!==true){msg.textContent='정답 표시 형식을 확인해야 판정을 제출할 수 있습니다.';return;}
    if(!review_binding){msg.textContent='정확한 판본을 다시 불러온 뒤 판정해 주세요.';showSync(msg.textContent);return;}
    if(![1,3].includes(v.verdict)){msg.textContent='통과 또는 수정을 선택해 주세요.';return;}
    if(v.verdict===3&&!v.note.trim()){msg.textContent='수정할 내용을 적어야 저장됩니다.';form.querySelector('[name=note]').focus();return;}
    const row={item_id:d.item_id,review_binding,verdict:v.verdict,side:null,reasons:[],note:v.verdict===3?v.note.trim():'',sweep:false};
    const fingerprint=JSON.stringify(row);if(acknowledgedFingerprint===fingerprint)return;
    if(!pending||pendingFingerprint!==fingerprint){
      if(pending)store.set(K.queue,queue().filter(j=>j.client_id!==pending.client_id));
      pending={...row,client_id:uuid()};pendingFingerprint=fingerprint;
    }
    if(!queue().some(j=>j.client_id===pending.client_id))store.set(K.queue,[...queue(),pending]);
    const expectedJob=pending,startedHash=location.hash;keepDraft();setSaving(true);msg.textContent='저장 중…';showSync('보내는 중…');
    try{
      await flush();const saved=recent.get(d.item_id);
      if(saved?.client_id!==expectedJob.client_id||!sameBinding(saved.review_binding,review_binding)){
        if(form.isConnected)msg.textContent='저장 완료를 확인하지 못했습니다. 입력을 유지합니다. 다시 눌러 확인하세요.';return;
      }
      acknowledgedFingerprint=fingerprint;store.del(key);
      if(!form.isConnected||location.hash!==startedHash||activeReview?.item_id!==d.item_id||!sameBinding(activeReview.review_binding,review_binding))return;
      d.verdict=v.verdict;msg.textContent=v.verdict===1?'통과 저장됨':'수정 저장됨';
      const next=[...list.slice(idx+1),...list.slice(0,idx)].find(pendingReview);
      location.hash=unitHash(unit.book,unit.unit,'todo',next?.item_id);
      showSync(next?'저장한 문항을 미판정 목록에서 제외했습니다.':'현재 목록의 미판정 검토가 끝났습니다. 전체 자료 수신 완료를 뜻하지 않습니다.');
    }finally{if(form.isConnected)setSaving(false);else saving=false;}
  }
  form.onsubmit=e=>{e.preventDefault();void save();};
  form.querySelector('[name=note]').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();void save();}});
  onKey=e=>{
    if(saving||!form.isConnected||e.repeat||e.target.closest?.('textarea,input,select,dialog')||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='1'||e.key==='2'){e.preventDefault();choose(e.key==='1'?1:3);}
    else if(e.key==='ArrowLeft'){e.preventDefault();move(-1);}
    else if(e.key==='ArrowRight'){e.preventDefault();move(1);}
  };
}
let onKey = null;
addEventListener('keydown', e => { if (document.body.dataset.view === 'unit' && onKey) onKey(e); });

function applySaved(itemId, out) {
  const r = unit?.items.find(x => x.item_id === itemId);
  if (!r || !sameBinding(out.review_binding,r.review_binding??knownBindings.get(itemId))) return;
  if (out.verdict) r.verdict = out.verdict;
  if (out.fix_state) { r.fix_state = out.fix_state; r.round = out.round; }
  const cell = document.querySelector('.jb-grid a[href*="i=' + itemId + '"]');
  if (cell) cell.className = cellClass(r);
  document.querySelectorAll('.jb-chip').forEach(c => { const k = new URLSearchParams(c.getAttribute('href').split('?')[1]).get('f'); c.querySelector('b').textContent = filtered(unit.items, k).length; });
  if(activeReview?.item_id===itemId&&sameBinding(activeReview.review_binding,out.review_binding)){
    const box=document.getElementById('jb-delivery');if(box)box.innerHTML=deliveryMarkup(out.delivery);
  }
}

// ---- summary ----
async function renderSummary() {
  unit = null;
  main.innerHTML = '<p class="jb-wait">모아 보는 중…</p>';
  let d; try { d = await call('summary'); } catch (e) { return fail(e); }
  const tot = d.units.reduce((a, u) => { a.total += u.total; for (const k in u.verdict) a.verdict[k] = (a.verdict[k] || 0) + u.verdict[k]; for (const k in u.state) a.state[k] = (a.state[k] || 0) + u.state[k]; return a; }, {total: 0, verdict: {}, state: {}});
  const cols = ['미판정', ...Object.values(VERDICT)], states = ['미수정', '수정대기', '수정됨', '통과'];
  const row = (name, u) => '<tr><th scope="row">' + name + '</th><td>' + u.total.toLocaleString() + '</td>' + [0, 1, 2, 3, 4].map(k => '<td>' + (u.verdict[k] || 0).toLocaleString() + '</td>').join('') + states.map(s => '<td>' + (u.state[s] || 0).toLocaleString() + '</td>').join('') + '</tr>';
  main.innerHTML = '<section class="jb-card"><div class="jb-head"><div><p class="jb-kicker">모아 보기 · ' + time(Date.now()) + ' 기준</p><h1>판정 모아 보기</h1></div><div class="jb-tools"><button type="button" data-csv="verdicts">판정 CSV</button><button type="button" data-csv="rules">같은 꼴 규칙 후보 CSV</button></div></div>' +
    '<div class="jb-table-wrap"><table class="jb-table"><thead><tr><th>교재 · 단원</th><th>전체</th>' + cols.map(c => '<th>' + c + '</th>').join('') + states.map(s => '<th>' + s + '</th>').join('') + '</tr></thead><tbody>' +
    row('<b>모두</b>', tot) + d.units.map(u => row(esc(u.book.replace(/_/g, ' ')) + ' · ' + esc(u.unit), u)).join('') + '</tbody></table></div>' +
    '<h2>까닭별 수 <small>(문항마다 마지막 판정 기준)</small></h2><ul class="jb-reasons">' + (Object.keys(d.reasons).length ? Object.entries(d.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<li>' + esc(k) + ' <b>' + n + '</b></li>').join('') : '<li>아직 없음</li>') + '</ul></section>';
  main.querySelectorAll('[data-csv]').forEach(b => b.onclick = () => downloadCsv(b.dataset.csv));
}

function errorText(e) { return e.status === 404 ? '찾는 자리가 없습니다.' : e.status === 401 ? '다시 들어가 주세요.' : '서버에 닿지 못했습니다. 잠시 뒤 다시 해 주세요.'; }
function fail(e, soft) { if (e.status === 401) return; if (soft) { showSync(errorText(e)); return; } main.innerHTML = '<section class="jb-card jb-error"><p>' + errorText(e) + '</p><button type="button" onclick="location.reload()">다시 불러오기</button></section>'; }

showSync();
render();
flush();
})();
