import {readCount, COUNT_KEYS, COUNT_SAVE} from './app-count.js?v=1203b';
import {S, $, esc, call, load, toast, stamp, md, lineState, mark, SEG} from './app-core.js?v=1203b';
const LABEL = {goal_why: '목표를 바꾸는 까닭', ref: '일 번호', grp: '표', name: '이름', state: '상태', due: '날', hand: '누구 손', owner: '맡은 이', why: '막힌 까닭', proof: '근거', note: '덧글', na: '해당 없음', na_why: '해당 없는 까닭', service: '갈래', subject: '과목', party: '계약 상대', academy: '딸린 학원', open: '여는 날', goal: '목표', archived: '보관', add: '더함', month: '달 표', create: '새로 만듦', done_n: '끝낸 수', goal_n: '목표 수', unit: '단위'};
export const label = k => LABEL[k] || k;
const val = (k, v) => k === 'service' ? ({teacher: '단과 강사', academy: '학원'})[v] || v : k === 'archived' || k === 'na' ? (v ? '예' : '아니오') : ['due', 'open'].includes(k) ? md(v) || '없음' : v === '' || v === undefined || v === null ? '없음' : String(v);
export const changeText = c => (c.name ? c.name + ' · ' : '') + label(c.k) + (['add', 'month', 'create'].includes(c.k) ? (c.k === 'add' ? '' : ' ' + val(c.k, c.to)) + (c.k === 'add' && ['메모', '지시', '결정'].includes(c.name) ? ' — ' + c.to : '') : ' ' + val(c.k, c.from) + ' → ' + val(c.k, c.to));
export let redraw = () => {};
export const onRedraw = f => { redraw = f; };
let D = null;
export function dialog(title, html, cls = '') {
  close(); D = document.createElement('dialog'); D.className = 'dlg ' + cls;
  D.innerHTML = '<div class="dlg-h"><h2>' + esc(title) + '</h2><button type="button" class="x" aria-label="닫기">닫기</button></div>' + html;
  document.body.append(D); $('.x', D).onclick = close; D.addEventListener('close', () => { D?.remove(); D = null; }); D.showModal(); return D;
}
export function close() { if (D) { const d = D; D = null; d.close(); d.remove(); } }
const locked = () => { if (S.save) return false; toast('저장은 아직 켜지 않았습니다'); return true; };
export async function save(id, ver, op, v, again) {
  if (locked()) return null;
  const body = {id, ver, op, v}; let r;
  try { r = await call('work-board', S.save, op === 'create' ? {op, v} : body); }
  catch (e) {
    if (e.handled) throw e;
    if (e.status === 409 && e.body?.error === 'conflict') { conflict(id, op, v, e.body, again); return null; }
    if (e.status === 409) { fail('같은 이름이 이미 있습니다'); return null; }
    if (e.status === 400) { fail((label(e.body?.field) === e.body?.field ? '' : label(e.body?.field) + ' · ') + (e.body?.why || '받을 수 없는 값')); return null; }
    fail('저장하지 못했습니다(' + (e.status || '연결') + ') · 적은 값은 그대로 있습니다'); return null;
  }
  let back; try { back = await call('work-board', 'targets', {id: r.target.id}); } catch { fail('저장 뒤 다시 읽지 못했습니다 · 새로 고쳐 확인하세요'); return null; }
  const pick = x => v.line ? x.lines.find(l => l.id === v.line)?.ver : x.target.ver, same = back.target.id === r.target.id && pick(back) >= pick(r) && back.log.length >= r.log.length;
  if (!same) { fail('저장한 값이 다시 읽히지 않습니다 · 새로 고쳐 확인하세요'); return null; }
  S.logs[back.target.id] = back.log; await load('targets'); close(); toast((r.same ? '바뀐 것이 없습니다' : '저장됨') + ' · ' + stamp(new Date().toISOString()).slice(6)); redraw(); return back;
}
function fail(t) { const el = D && $('.err', D); if (el) { el.textContent = t; el.hidden = false; } else toast(t, true); }
function conflict(id, op, v, b, again) {
  const now = b.now, keys = Object.keys(v).filter(k => k !== 'line' && k !== 'log');
  S.logs[id] = b.log;
  dialog('다른 사람이 먼저 고쳤습니다', '<p class="sub">' + esc(now.by || now.updated_by || '') + ' · ' + stamp(now.at || now.updated_at) + '에 고침. 어느 값을 둘지 고르세요.</p><table class="tb two"><thead><tr><th>칸</th><th>내가 적은 값</th><th>지금 값</th></tr></thead><tbody>' +
    keys.map(k => '<tr><td>' + esc(label(k)) + '</td><td>' + esc(val(k, v[k])) + '</td><td>' + esc(val(k, now[k])) + '</td></tr>').join('') + '</tbody></table><p class="err" hidden></p><div class="btns"><button type="button" class="b1" data-a="keep">지금 값 두기</button><button type="button" data-a="mine">내 값으로 저장</button></div>', 'conf');
  $('[data-a=keep]', D).onclick = async () => { close(); await load('targets'); redraw(); toast('지금 값을 두었습니다'); };
  $('[data-a=mine]', D).onclick = () => save(id, now.ver, op, v, again);
}
const sel = (n, v, L) => '<select name="' + n + '">' + L.map(x => { const [a, t] = Array.isArray(x) ? x : [x, x || '없음']; return '<option value="' + esc(a) + '"' + (a === v ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>';
const F = {
  text: (n, v, max, ph) => '<input name="' + n + '" value="' + esc(v) + '" maxlength="' + max + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + ' autocomplete="off">', long: (n, v, max) => '<textarea name="' + n + '" maxlength="' + max + '" rows="3">' + esc(v) + '</textarea>', date: (n, v) => '<input type="date" name="' + n + '" value="' + esc(v || '') + '">', sel};
const row = (n, html, hint) => '<label class="f" data-f="' + n + '"><span>' + esc(label(n)) + (hint ? ' <small>' + esc(hint) + '</small>' : '') + '</span>' + html + '</label>';
function form(title, rows, btn, onSave, {head = '', ready = () => true, sure = ''} = {}) {
  dialog(title, head + '<form class="fm">' + rows.join('') + '<p class="err" role="alert" hidden></p><div class="btns"><button class="b1" type="submit">' + esc(btn) + '</button></div></form>');
  const d = D, f = $('form', d), b = $('.b1', d), get = () => { const o = {}; for (const el of f.elements) if (el.name) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; return o; };
  const tick = () => { b.disabled = !ready(get(), f); }; f.addEventListener('input', tick); tick();
  let asked = false;
  f.addEventListener('submit', async e => { e.preventDefault(); if (b.disabled) return; if (sure && sure(get()) && !asked) { asked = true; b.textContent = sure(get()); return; } b.disabled = true; try { await onSave(get()); } finally { if (f.isConnected) tick(); } });
  $('select,input,textarea', f)?.focus();
}
export const KS = {setting: ['끔', '준비 중', '켬'], feature: ['아직', '짓는 중', '시험 통과', '배포됨', '미확인'], order: ['보냄 전', '보냄', '거둠'], stage: ['기획', '짓기', '시험', '배포', '운영', '미확인'], door: ['닫힘', '안내만', '맛보기', '로그인하면', '돈 내면', '미확인'], promise: ['약속 안 함', '준비', '약속함'], round: ['안 잼', '나감', '받음', '빠짐'], flaw: ['열림', '급함', '고침'], test: ['아직', '통과', '실패'], review: ['통과', '일부', '되돌림'], stop: ['일 없음', '앞 걸음 막힘', '잡고 안 끝냄', '다음 일 안 잡음', '한도 참', '형 누름', '풀림'], incident: ['열림', '닫힘']};
const HANDS = [['', '없음'], '형', '우리', '고객', '업체'], STATES = ['아직', '하는 중', ['막힘', '지연'], '끝', '미확인'];
const pickDiff = (o, l) => Object.fromEntries(Object.entries(o).filter(([k, v]) => (l[k] ?? '') !== v));
const shows = (f, n, on) => { const el = $('[data-f=' + n + ']', f); if (el) el.hidden = !on; };
const num1 = (n, v) => '<input name="' + n + '" value="' + esc(v ?? '') + '" inputmode="numeric" maxlength="8" autocomplete="off">';
export const countRows = x => ['<fieldset class="cnts" data-f="count"><legend>셀 수 있는 일만 적음 <small>' + (COUNT_SAVE ? '(비워 두면 상태만 보임)' : '(서버 준비 전이라 아직 저장되지 않음)') + '</small></legend><div>' + row('done_n', num1('done_n', x.done_n)) + row('goal_n', num1('goal_n', x.goal_n)) + row('unit', F.text('unit', x.unit ?? '', 8, '예: 문항')) + '</div><p class="hint" role="status" hidden></p></fieldset>'];
const cutCount = o => { const {done_n, goal_n, unit, ...rest} = o; return rest; };
const countDiff = (o, x) => Object.fromEntries(COUNT_KEYS.filter(k => o[k] !== undefined && String(o[k]).trim() !== String(x[k] ?? '')).map(k => [k, k === 'unit' ? o[k].trim() : o[k].trim() === '' ? null : Number(o[k])]));
export function countReady(o, f, x) {
  const el = f.querySelector('.cnts .hint'); if (!el) return true;
  const r = readCount(o.done_n, o.goal_n, o.unit), moved = COUNT_KEYS.some(k => String(o[k] ?? '').trim() !== String(x[k] ?? ''));
  const t = !moved ? '' : r.why ? r.why : !COUNT_SAVE ? '수 칸은 아직 저장할 수 없습니다. 세 칸을 비우면 다른 칸은 저장됩니다' : '';
  el.textContent = t; el.hidden = !t; return !t;
}
export function editLine(t, l, want) {
  if (locked()) return;
  const K = l.kind, fixed = ['quote', 'hist'].includes(l.grp); if (fixed) return;
  const states = KS[K] || (K === 'step' && ['card', 'bill'].includes(l.key) ? [...STATES, '미룸'] : STATES);
  const feat = K === 'setting' ? S.features.find(x => x.key === l.key) : null, cant = feat && feat.state !== '배포됨';
  const rows = [], st = want || l.state;
  if (!l.key && !['memo', 'decision', 'order', 'feature', 'setting'].includes(K)) rows.push(row('name', F.text('name', l.name, K === 'task' || K === 'ask' ? 24 : 18)));
  if (!['memo', 'decision'].includes(K)) rows.push(row('state', sel('state', st, states.filter(x => !(x === '켬' && cant))), cant ? '아직 못 켬 · 함께 쓰는 기능이 배포 전' : ''));
  if (!['setting', 'memo', 'decision', 'order', 'stage', 'door', 'promise', 'round'].includes(K)) rows.push(row('proof', F.text('proof', l.proof, 200), '끝내려면 꼭 적음'), row('why', F.text('why', l.why, 20), '막힘이면 꼭 적음 · 20자'));
  if (K === 'round') rows.push(row('why', F.text('why', l.why, 20), '빠진 까닭만 · 수는 기계가 적음'));
  if (K === 'order') rows.push(row('proof', F.text('proof', l.proof, 200), '어디로 보냈는지'));
  if (!['memo', 'decision', 'setting', 'round'].includes(K)) rows.push(row('due', F.date('due', l.due), K === 'door' ? '눈으로 확인한 날' : l.key === 'card' || l.key === 'bill' ? '미룸이면 다시 볼 날' : ''), row('hand', sel('hand', l.hand, HANDS)), row('owner', F.text('owner', l.owner, 30)));
  if (K === 'step' && !['sign', 'join'].includes(l.key)) rows.push('<label class="f ck" data-f="na"><input type="checkbox" name="na"' + (l.na ? ' checked' : '') + '><span>해당 없음</span></label>', row('na_why', F.text('na_why', l.na_why, 40)));
  const cnt = ['task', 'step'].includes(K); if (cnt) rows.push(...countRows(l));
  rows.push(row('note', F.long('note', l.note, 300)));
  const src = l.src?.length ? '<details class="src"><summary>근거 ' + l.src.length + '</summary>' + l.src.map(x => '<p>' + esc(x) + '</p>').join('') + '</details>' : '';
  form(['memo', 'order', 'decision'].includes(K) ? ({memo: '메모', order: '지시', decision: '결정'})[K] : l.name, rows, '저장', o => { const v = {...pickDiff(cutCount(o), l), ...(cnt ? countDiff(o, l) : {})}; return Object.keys(v).length ? save(t.id, l.ver, 'line_set', {line: l.id, ...v}) : (close(), toast('바뀐 것이 없습니다')); }, {
    head: (['memo', 'order', 'decision'].includes(K) ? '<p class="long">' + esc(l.name) + '</p>' : '') + (K === 'step' && l.seg ? '<p class="sub">' + l.seg + ' ' + SEG[l.seg] + ' 구간 · ' + mark(lineState(l)) + '</p>' : '') + src,
    ready: (o, f) => { if (cnt && !countReady(o, f, l)) return false; const s = o.state ?? l.state; shows(f, 'why', s === '막힘' || !!l.why); shows(f, 'na_why', o.na); const pr = !['끝', '시험 통과', '배포됨', '보냄', '통과', '실패', '고침'].includes(s) || (o.proof ?? '').trim(); if (s === '미룸' && !(o.due ?? l.due)) return false; if (K === 'door' && s !== '미확인' && !(o.due ?? l.due)) return false; return !!pr && (s !== '막힘' || (o.why ?? '').trim()) && (!o.na || (o.na_why ?? '').trim()) && (o.name === undefined || o.name.trim()); },
    sure: o => o.state === '끝' && l.state !== '끝' && (['sign', 'open', 'renew'].includes(l.key) || l.month) ? '되돌리기 어렵습니다 · 한 번 더 누르면 끝으로 저장' : ''});
  const d = D; if (!l.key && !['setting', 'feature'].includes(K)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = l.archived ? '되살리기' : '보관'; b.onclick = () => save(t.id, l.ver, l.archived ? 'line_restore' : 'line_archive', {line: l.id}); $('.btns', d).append(b); }
  if (want === '끝') $('[name=proof]', d)?.focus();
}
export function moveDay(t, l) { if (locked()) return; form(l.name + ' — 날 바꿈', [row('due', F.date('due', l.due)), row('note', F.long('note', l.note, 300))], '저장', o => save(t.id, l.ver, 'line_set', {line: l.id, ...pickDiff(o, l)}), {ready: o => o.due !== l.due || o.note !== l.note}); }
export function addLine(t, kind, {seg = 0, ref = '', grp = '', state = ''} = {}) {
  if (locked()) return;
  const T = {task: '할 일', step: '걸음', ask: '정할 것', paper: grp === 'money' ? '돈' : '서류', memo: '메모', order: '지시', decision: '결정', stage: '걸음 칸', door: '손님 문 칸', promise: '약속', request: '요청', flaw: '흠', test: '테스트', review: '검수', stop: '멈춘 까닭', contract: '계약 줄', incident: '사고'}[kind], long = ['memo', 'order', 'decision'].includes(kind), max = kind === 'task' || kind === 'ask' ? 24 : 18;
  const segs = t.type === 'customer' ? [1, 2, 3, 4].map(n => [String(n), n + ' ' + SEG[n]]) : [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], bare = ['stage', 'door'].includes(kind), pick = ['review', 'stop'].includes(kind) || bare;
  const R = [row('name', long ? F.long('name', '', 1000) : F.text('name', bare ? T.replace(' 칸', '') : kind === 'review' ? '검수' : kind === 'stop' ? '멈춤' : '', max), long ? '' : max + '자까지')];
  if (pick) R.push(row('state', sel('state', state || (bare ? '미확인' : KS[kind][0]), KS[kind])), ...(bare ? kind === 'door' ? [row('due', F.date('due', ''), '확인한 날 · 미확인이 아니면 꼭 적음')] : [] : [row('why', F.text('why', '', 20), kind === 'review' ? '일부 · 되돌림이면 꼭 적음' : '풀 사람 · 까닭')]));
  if (kind === 'contract') R.push(row('grp', sel('grp', grp || '계약', ['계약', '동의', '저작권', '명의', '법 물음'])));
  if (!(long && kind !== 'order') && !pick && !bare) R.push(row('due', F.date('due', '')), row('hand', sel('hand', '', HANDS)), row('owner', F.text('owner', '', 30)));
  if (kind === 'step' || (kind === 'task' && t.type === 'customer')) R.push('<label class="f"><span>구간</span>' + sel('seg', String(seg || 1), segs) + '</label>');
  form(T + ' 더하기', R, '저장',
    o => save(t.id, t.ver, 'line_add', {kind, name: o.name, ...(o.seg ? {seg: Number(o.seg)} : {}), ...(o.due ? {due: o.due} : {}), ...(o.hand ? {hand: o.hand} : {}), ...(o.owner ? {owner: o.owner} : {}), ...(ref ? {ref} : {}), ...(o.grp || grp ? {grp: o.grp || grp} : {}), ...(pick ? {state: o.state, ...(o.why ? {why: o.why} : {})} : {})}),
    {head: kind === 'order' ? '<p class="sub">적어 두기만 합니다. 작업자에게 저절로 가지 않으니 「보냄 전」으로 시작합니다.</p>' : kind === 'review' ? '<p class="sub">검수는 고치지 않고 새 줄로 더합니다. 자기 일은 스스로 통과시킬 수 없습니다.</p>' : kind === 'incident' ? '<p class="sub">적은 때부터 강사 알림 24시간 · 72시간 두 시계가 돕니다.</p>' : '', ready: o => !!o.name.trim() && (kind !== 'review' || o.state === '통과' || !!(o.why || '').trim())});
}
export function more(t, extra = []) {
  if (locked()) return;
  const K = t.type === 'customer' ? ['task', 'step', 'ask', 'paper', 'promise', 'request', 'test', 'flaw', 'incident', 'order', 'decision', 'memo'] : t.type === 'service' ? ['task', 'step', 'ask', 'test', 'flaw', 'order', 'decision', 'memo', ...['stage', 'door'].filter(k => !t.lines.some(l => l.kind === k && !l.archived))] : t.type === 'worker' ? ['task', 'ask', 'stop', 'order', 'decision', 'memo'] : t.type === 'company' ? ['contract', 'decision', 'memo'] : ['task', 'step', 'ask', 'order', 'decision', 'memo'];
  const N = {task: '할 일', step: '걸음', ask: '정할 것', paper: '서류', promise: '약속', request: '요청', test: '테스트', flaw: '흠', incident: '사고', order: '지시', decision: '결정', memo: '메모', stop: '멈춘 까닭', contract: '계약 줄', stage: '걸음 칸', door: '손님 문 칸'};
  const d = dialog('더', '<div class="adds">' + K.map(k => '<button type="button" data-k="' + k + '">' + N[k] + ' 더하기</button>').join('') + extra.map((x, i) => '<button type="button" data-x="' + i + '">' + esc(x[0]) + '</button>').join('') + (t.type === 'company' ? '' : '<button type="button" data-k="info">정보 고침</button>') + (t.type === 'customer' ? '<button type="button" data-k="month">달 표 만들기</button>' : '') + '</div>');
  d.onclick = e => { const b = e.target.closest('button[data-k],button[data-x]'); if (!b) return; if (b.dataset.x) return extra[b.dataset.x][1](); const k = b.dataset.k; k === 'info' ? editInfo(t) : k === 'month' ? addMonth(t) : addLine(t, k); };
}
export function editInfo(t) {
  if (locked()) return;
  const c = t.type === 'customer', lock = t.body?.locked || [], rows = [row('name', F.text('name', t.name, 40))];
  if (c) rows.push(row('service', sel('service', t.service, [['teacher', '단과 강사'], ['academy', '학원']])), row('subject', F.text('subject', t.subject, 40)), row('party', sel('party', t.party, ['미정', '본인', '학원'])), row('academy', F.text('academy', t.academy, 40)), row('open', F.date('open', t.open)));
  else { if (!lock.includes('goal')) rows.push(row('goal', F.text('goal', t.goal, 60))); if (!lock.includes('owner')) rows.push(row('owner', F.text('owner', t.owner, 30))); if (!lock.includes('open')) rows.push(row('open', F.date('open', t.open))); }
  if (!c && !lock.includes('goal')) rows.push(row('goal_why', F.text('goal_why', '', 60), '목표를 바꿀 때만 · 앞값 · 뒷값 · 까닭 · 날이 기록에 남음'));
  const cnt = t.type === 'plan'; if (cnt) rows.push(...countRows(t));
  form('정보 고침', rows, '저장', o => { const {goal_why: gw, ...o2} = cutCount(o), v = {...pickDiff(o2, t), ...(cnt ? countDiff(o, t) : {})}; if (v.goal !== undefined && gw) v.goal_why = gw; return Object.keys(v).length ? save(t.id, t.ver, 'info', v) : close(); }, {head: lock.length ? '<p class="sub">목표 · 맡은 이 · 날은 본부 표에서 와서 여기서 못 바꿉니다.</p>' : '', ready: (o, f) => (!cnt || countReady(o, f, t)) && !!o.name.trim() && (o.goal === undefined || o.goal === t.goal || !t.goal || !!(o.goal_why || '').trim())});
  const b = document.createElement('button'); b.type = 'button'; b.textContent = t.archived ? '되살리기' : '보관'; b.onclick = () => { if (!b.dataset.s) { b.dataset.s = 1; b.textContent = t.archived ? '한 번 더 누르면 되살림' : '한 번 더 누르면 보관'; return; } save(t.id, t.ver, t.archived ? 'restore' : 'archive', {}); }; $('.btns', D).append(b);
}
export function create(type, service) {
  if (locked()) return;
  const n = {customer: service === 'academy' ? '학원' : '단과 강사', service: '서비스', worker: '작업자', plan: '계획'}[type];
  const code = type === 'customer' ? (service === 'academy' ? '학원-' : '강사-') + String(1 + Math.max(0, ...S.T.filter(x => x.type === 'customer' && x.service === service).map(x => Number(x.name.split('-')[1]) || 0))).padStart(2, '0') : '';
  form('새 ' + n, [row('name', F.text('name', code, 40), type === 'customer' ? '이름 대신 번호만 · 「' + code.split('-')[0] + '-01」 꼴' : ''), ...(type === 'customer' ? [row('subject', F.text('subject', '', 40))] : [row('goal', F.text('goal', '', 60)), row('owner', F.text('owner', '', 30))]), row('open', F.date('open', ''))], '만들기', async o => { const r = await save(null, null, 'create', {type, ...(service ? {service} : {}), name: o.name, ...(o.subject ? {subject: o.subject} : {}), ...(o.goal ? {goal: o.goal} : {}), ...(o.owner ? {owner: o.owner} : {}), ...(o.open ? {open: o.open} : {})}); if (r) location.hash = r.target.type === 'customer' ? '#/' + service + '/' + r.target.id : '#/t/' + r.target.id; },
    {head: type === 'customer' ? '<p class="sub">표준 과정의 걸음과 서비스 설정이 저절로 들어갑니다. 이름 · 연락처는 적지 않습니다.</p>' : '', ready: o => !!o.name.trim()});
}
export function addMonth(t) { if (locked()) return; form('운영 달 표', ['<label class="f"><span>달</span><input type="month" name="month"></label>'], '만들기', o => save(t.id, t.ver, 'month_add', {month: o.month}), {head: '<p class="sub">청구 · 리포트 · 점검 세 줄이 생깁니다.</p>', ready: o => /^20\d\d-\d\d$/.test(o.month)}); }
export const revert = (t, g) => { const lid = g.change.find(c => c.line)?.line, l = lid && t.lines.find(x => x.id === lid); return save(t.id, l ? l.ver : t.ver, 'revert', {log: g.id}); };
export const canRevert = g => g.change.length && !g.change.some(c => ['add', 'month', 'create'].includes(c.k));
