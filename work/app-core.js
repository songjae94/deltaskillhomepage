export const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const FN = LOCAL ? '/functions/v1/' : 'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/';
const JT = 'dsj.token';
export const S = {me: null, co: null, hq: null, rows: [], at: null, T: [], by: {}, features: [], process: {}, recent: [], logs: {}, off: '', daily: null, dailyAt: 0, save: ''};
export const $ = (q, el = document) => el.querySelector(q);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
export const num = n => Number(n).toLocaleString('ko-KR');
export const UNK = '<span class="unk">미확인</span>';
export const tok = () => { try { return (window.DSAuth ? window.DSAuth.get() : localStorage.getItem('ds_tk')) || ''; } catch { return ''; } };
export const store = {get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} }};
export const session = () => { const s = store.get(JT); if (s && s.exp > Date.now() && s.token) return s; store.del(JT); return null; };
export const keepJudge = me => me.judge?.token ? store.set(JT, {token: me.judge.token, reviewer: me.label, exp: Date.now() + me.judge.hours * 3600e3 - 60e3}) : store.del(JT);
export class ApiError extends Error { constructor(status, body, handled = false) { super(body?.error || 'unavailable'); this.status = status; this.body = body; this.handled = handled; } }
export const gate = {login() {}, denied() {}};
export async function call(fn, action, body = {}) {
  const t = fn === 'work-board' ? tok() : session()?.token;
  const r = await fetch(FN + fn, {method: 'POST', credentials: 'omit', cache: 'no-store', headers: {'Content-Type': 'application/json', ...(t ? {Authorization: 'Bearer ' + t} : {})}, body: JSON.stringify({action, ...body})});
  let data = null; try { data = await r.json(); } catch {}
  if (r.status === 401) { store.del(JT); if (fn === 'work-board') { S.me = null; gate.login(); throw new ApiError(401, data, true); } throw new ApiError(401, data); }
  if (r.status === 403 && fn === 'work-board') { if (action === 'me') { S.me = null; store.del(JT); } gate.denied(action === 'me'); throw new ApiError(403, data, true); }
  if (r.status === 429 && fn === 'work-board') { gate.denied(false, true); throw new ApiError(429, data, true); }
  if (!r.ok) throw new ApiError(r.status, data);
  return data;
}
export const allowed = p => !!S.me && S.me.pages.some(x => x.page === p);
const DAY = 864e5, p2 = n => String(n).padStart(2, '0');
export const todayNo = () => Math.floor((Date.now() + 9 * 3600e3) / DAY);
export const iso = n => new Date(n * DAY).toISOString().slice(0, 10);
export const dayNo = v => { const s = String(v || ''), m = /^(20\d{2})-(\d{2})-(\d{2})/.exec(s) || (/^(\d{2})-(\d{2})$/.test(s) ? [0, Number(s.slice(0, 2)) < 7 ? 2027 : 2026, s.slice(0, 2), s.slice(3)] : null); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY) : null; };
export const md = v => { const n = dayNo(v); if (n === null) return ''; const d = new Date(n * DAY); return (d.getUTCFullYear() === new Date(todayNo() * DAY).getUTCFullYear() ? '' : d.getUTCFullYear() + '-') + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()); };
export function due(v, done) {
  const n = dayNo(v); if (n === null) return '<span class="unk">날 미정</span>';
  const g = n - todayNo(), t = done ? '' : g < 0 ? ' · ' + -g + '일 지남' : g === 0 ? ' · 오늘' : g <= 7 ? ' · ' + g + '일' : '';
  return '<span class="dt">' + md(v) + t + '</span>';
}
export const stamp = t => { const d = new Date(Date.parse(t) + 9 * 3600e3); return isNaN(d) ? '미확인' : p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()); };
export const stale = t => { const x = Date.parse(t); return isNaN(x) || Date.now() - x > DAY; };
const WORD = {'돎': '하는 중', '진행': '하는 중', '운영': '하는 중', '멈춤': '막힘', '예정': '아직', '준비': '아직', '기다림': '아직', '대기': '아직', '미정': '미확인', '모름': '미확인'};
export const SIGN = {'아직': '○', '하는 중': '◐', '끝': '●', '늦음': '▲', '느림': '▲', '막힘': '■', '미확인': '?', '해당 없음': '–', '끔': '○', '준비 중': '◐', '켬': '●', '짓는 중': '◐', '시험 통과': '◐', '배포됨': '●', '보냄 전': '○', '보냄': '●', '거둠': '–'};
export const word = s => { const w = WORD[s] || s || '미확인'; return SIGN[w] ? w : '미확인'; };
const CLS = {'늦음': 'late', '느림': 'late', '막힘': 'stop', '미확인': 'q'};
export const say = w => w === '막힘' ? '중단' : w === '늦음' ? '기한 지남' : w;
export const mark = (s, only) => { const w = word(s); return '<span class="m' + (CLS[w] ? ' m-' + CLS[w] : '') + '"><i aria-hidden="true">' + SIGN[w] + '</i>' + (only ? '<span class="vh">' + say(w) + '</span>' : say(w)) + '</span>'; };
const RANK = ['막힘', '늦음', '느림', '미확인', '하는 중', '아직'];
export const worst = L => { const W = L.map(word).filter(x => x !== '해당 없음'); if (!W.length) return '미확인'; if (W.every(x => x === '끝')) return '끝'; for (const k of RANK.slice(0, 4)) if (W.includes(k)) return k; return W.includes('하는 중') || W.includes('끝') ? '하는 중' : '아직'; };
export const lineState = l => l.na ? '해당 없음' : ['끝', '막힘', '끔', '준비 중', '켬', '짓는 중', '시험 통과', '배포됨', '보냄 전', '보냄', '거둠'].includes(l.state) ? l.state : dayNo(l.due) !== null && dayNo(l.due) < todayNo() ? '늦음' : word(l.state);
export const tidy = t => String(t ?? '').replace(/정식 ?C3/g, '답 대조').replace(/정식 ?C4|\bC4\b/g, '정식 해설').replace(/문제지면/g, '눈검').replace(/발행기/g, '자동 배정').replace(/\S+\.(md|csv|py|json|log)\b/g, '').replace(/(#\d+ )?\b7[23]\d{8}\b/g, '').replace(/ ?\br\d{1,2}\b/g, '').replace(/임무 장 (\S+ )?\d{4}-h\d+( · h\d+)*/g, '임무 장').replace(/작업_\d{6}_\d+( · \d+)*/g, '').replace(/\(\s*[·~ ]*\)/g, '').replace(/ {2,}/g, ' ').trim();
export const X = t => esc(tidy(t));
export const open1 = l => !l.archived && !l.na && !['끝', '거둠'].includes(l.state);
export async function load(only) {
  if (allowed('company') && only !== 'targets') { const d = await call('work-board', 'company'); S.co = d; const c = d.company; S.rows = c?.body?.rows || []; S.hq = c?.body?.['본부쪽'] || null; S.at = c?.at || null; }
  if (allowed('manage')) {
    try { const d = await call('work-board', 'targets'); S.T = d.targets; S.features = d.features; S.memo = d.memo; S.site = d.site; S.process = d.process; S.recent = d.recent || []; S.save = typeof d.save === 'string' ? d.save : ''; S.by = Object.fromEntries(S.T.map(t => [t.id, t])); if (S.site) S.by[S.site.id] = {...S.site, lines: S.features}; S.off = ''; }
    catch (e) { if (e.handled) throw e; S.off = '관리 자료를 읽지 못했습니다'; }
  } else S.off = '관리 자료는 아직 올리지 않았습니다';
}
export async function loadDaily(force, day) {
  if (!allowed('manage') || (!force && Date.now() - S.dailyAt < 4000 && (day || '') === (S.dailyDay || ''))) return false;
  S.dailyDay = day || '';
  try { const d = await call('work-board', 'daily', day ? {day} : {}), old = JSON.stringify(S.daily); S.daily = d.daily; S.dailyAt = Date.now(); return old !== JSON.stringify(S.daily); } catch (e) { if (e.handled) throw e; S.daily = null; return false; }
}
export const SRC = {
  rows: ['손', '본부의 총괄 표', '바뀔 때', '48시간 넘으면 묵음'], svc: ['손', '본부의 업무 목록', '바뀔 때', '48시간 넘으면 묵음'], work: ['손', '본부의 작업자 목록 · 하루 글', '바뀔 때 · 하루', '이틀 넘으면 「한도 모름」'],
  prod: ['자동', '끝 글 · 산출 폴더 → 발행기', '10분', '기계가 3시간 안 돌면 묵음'], jobs: ['자동', '임무 장 · 끝 장 → 모음(안 켬 · 로컬 흉내)', '10분', '시한 지나면 「시한 지남」'],
  daily: ['손 → 자동', '하루 글 폴더 → 읽는 도구', '새로 고칠 때', '10:00 뒤 「아침 글 없음」'], cust: ['손', '이 화면의 고객 쪽', '생길 때', '답할 날 지나면 ▲'], money: ['자동', '결제 시스템 · 은행(읽는 함수 없음)', '하루 1번', '「값 없음」'],
  deploy: ['자동', '홈페이지 커밋', '배포마다', '새 배포 뒤 안 보면 미확인'], door: ['둘 다', '잠금 파일 + 눈으로 확인', '배포마다', '새 배포 뒤 안 보면 미확인'], plan: ['손', '총괄 표 · 계획', '바뀔 때', '48시간 넘으면 묵음'],
  law: ['둘 다', '리포 계약 글 · 계약 탭', '커밋 때', '서명 이레 앞 빈칸이면 ■'], val: ['손(첫 판)', '본부가 마감 글을 쓸 때 한 번', '하루', '「안 잼」']};
window.__SRC = SRC;
export const old = (at, k) => { const x = Date.parse(at); if (isNaN(x)) return true; return Date.now() - x > (SRC[k]?.[0] === '자동' ? 3 : 48) * 3600e3; };
export const SRCSAY = {'손': '수동 입력', '자동': '자동 수집', '손 → 자동': '수동 → 자동 수집', '둘 다': '수동 + 자동 수집', '손(첫 판)': '수동 입력(첫 판)'};
const JO = {'이': '가', '은': '는', '을': '를', '과': '와', '으로': '로'};
const TB = '자체|자기|넘김|통합|(?:답|한컴) 재|(?:비공개|경영진|직원|검토자|복구|소액|실사용|흐름|대조기|열쇠|길|뚫는|뽑기|불러오는|도구|격리|마디|묶음|작업 단위|글|일지|보임|DB|가드|꼴|폴더|방식|전환|전용|확정|결제|가림|간격|쓰기|넘김|자기|한 번) ';
const TA = '작업자|판(?!정|별)|해(?!설)|용(?= 사본| 가짜| 막힘|\\)|$)| (?:통과|전용|결제|프록시|조립|담당자|임자|청함|생산|도구|폴더|공정|한 바퀴|알림 한 통)| 표$| · 집행| \\d+ (?:통과|가운데)|과 (?:열기|흠|결함)| · (?:흠|결함) 없음';
const tj = j => j === undefined ? '' : JO[j] || j;
const fileish = w => /[_/\\]|\.[a-z]/i.test(w);
export const SAY = [
  [/^(\s*)시험(\s*)$/, '$1테스트$2'], [/→ 시험 →/g, '→ 테스트 →'], [/원 시험권/g, '원 테스트권'], [/세 시험의 차감/g, '세 테스트의 차감'], [/도구 · 시험(?= \d)/g, '도구 · 테스트'],
  [new RegExp('(^|[^가-힣])(' + TB + ')시험(?!지|과목)(이(?=[\\s,·)]|$)|은|을|과|으로)?', 'g'), (m, p, a, j) => p + a + '테스트' + tj(j)],
  [new RegExp('(^|[^가-힣])시험(?=' + TA + ')(과(?= ))?', 'g'), (m, p, j) => p + '테스트' + tj(j)],
  [/\S*눈판정\S*/g, w => fileish(w) ? w : w.replace(/([가-힣])눈판정/g, '$1 눈판정').replace(/눈판정(이(?![가-힣])|은|을|과|으로)?/g, (m, j) => '육안 검수' + tj(j))],
  [/\S*꾸러미\S*/g, w => fileish(w) ? w : w.replace(/(\d)꾸러미/g, '$1개 꾸러미').replace(/([가-힣])꾸러미/g, '$1 꾸러미').replace(/꾸러미/g, '작업 자료')],
  [/아침 (?:글|일지) 없음/g, '아침 일지 미작성'], [/덜 적음/g, '일부 작성'], [/하루 ?글을/g, '업무 일지를'],
  [/걸음이나/g, '단계나'], [/걸음과/g, '단계와'], [/걸음이/g, '단계가'], [/걸음을/g, '단계를'], [/걸음은/g, '단계는'], [/손님 문이/g, '고객 공개 범위가'], [/손님 문을/g, '고객 공개 범위를'],
  [/끝 장이/g, '완료 보고가'], [/끝 장을/g, '완료 보고를'], [/임무 장이/g, '작업 지시서가'], [/묶음이/g, '작업 단위가'], [/묶음을/g, '작업 단위를'], [/묶음은/g, '작업 단위는'],
  [/(^|[\s(·「/])형이(?=\s)/g, '$1대표가'], [/(^|[\s(·「/])형은(?=\s)/g, '$1대표는'], [/(^|[\s(·「/])형을(?=\s)/g, '$1대표를'],
  [/거름/g, '필터'], [/돌아보기/g, '회고'], [/쌓임/g, '적체'], [/되돌린 수/g, '반려 수'], [/되돌림/g, '반려'], [/대기줄/g, '대기열'], [/적는 꼴/g, '작성 양식'],
  [/구간 넷/g, '4단계 구간'], [/걱정/g, '위험'], [/맡은 이/g, '담당'], [/맡긴 일/g, '배정 작업'], [/갈래/g, '분류'],
  [/하루 글 빠짐/g, '업무 일지 미작성'], [/하루 ?글/g, '업무 일지'], [/아침 글/g, '아침 일지'], [/마감 글/g, '마감 일지'], [/확인 안 됨/g, '미확인'],
  [/글에 없는 커밋/g, '일지에 없는 작업 기록'], [/못 읽은 줄/g, '읽기 실패 줄'], [/못 읽음/g, '읽기 실패'], [/묵음/g, '갱신 지연'],
  [/누구 손/g, '담당'], [/([^\s·,(]+) 손(?=$|[\s·,)])/g, '담당 $1'], [/임자/g, '담당자'], [/발행기/g, '자동 배정'],
  [/답 대조/g, '정답 검수'], [/(문항 )?등재/g, '문항 등록'], [/(\d)묶음/g, '$1개 작업 단위'], [/묶음/g, '작업 단위'],
  [/짓기와/g, '제작과'], [/짓기/g, '제작'], [/짓는 중/g, '제작 중'], [/수거/g, '회수'], [/지시 받음 글/g, '지시 확인'],
  [/형 누름/g, '대표 보류'], [/멈춘 자리/g, '중단된 작업자'], [/멈춘 까닭/g, '중단 사유'], [/멈춤/g, '중단'],
  [/큰 날/g, '주요 일정'], [/회사 판/g, '회사 현황'], [/다른 문/g, '다른 화면'], [/손님 문/g, '고객 공개 범위'], [/걸음/g, '단계'], [/진행 근거/g, '진행률 기준'],
  [/(^|[\s(·「/])형(?=$|[\s,·)」/의이께:(])/g, '$1대표'], [/안 잼/g, '측정 안 함'], [/이레/g, '7일'], [/센 때/g, '집계 시각'], [/잰 때/g, '측정 시각'], [/어림/g, '추정'], [/가름/g, '구분'],
  [/임무 장/g, '작업 지시서'], [/끝 장/g, '완료 보고'], [/(이|세부|없는|고객|작업자|육안 검수|각|그) 쪽/g, '$1 화면'], [/흠/g, '결함'], [/손으로/g, '직접']];
export const talkStr = t => SAY.reduce((a, [r, b]) => a.replace(r, b), String(t ?? ''));
const NOTALK = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE']);
export function talk(root) {
  if (!root || root.nodeType === 3 && NOTALK.has(root.parentElement?.tagName)) return;
  if (root.nodeType === 3) { const v = talkStr(root.data); if (v !== root.data) root.data = v; return; }
  if (root.nodeType !== 1 || NOTALK.has(root.tagName) || root.isContentEditable) return;
  const fix1 = el => { for (const a of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v) { const w = talkStr(v); if (w !== v) el.setAttribute(a, w); } } if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', el.textContent); };
  fix1(root); for (const el of root.querySelectorAll('[title],[aria-label],[placeholder],option')) fix1(el);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const n = tw.currentNode; if (NOTALK.has(n.parentElement?.tagName) || n.parentElement?.isContentEditable) continue; const v = talkStr(n.data); if (v !== n.data) n.data = v; }
}
export const tag = (k, at) => { const s = SRC[k]; if (!s) return ''; const t = at ? (/T/.test(at) ? stamp(at).slice(at && Date.now() - Date.parse(at) < 864e5 ? 6 : 0, 11) : md(at)) : ''; return '<button type="button" class="tag" data-tag="' + k + '" data-at="' + esc(at || '') + '">' + esc(SRCSAY[s[0]] || s[0]) + (t ? ' ' + t : '') + (at && old(at, k) ? ' 묵음' : '') + '</button>'; };
export const list = (type, f = () => true) => S.T.filter(t => t.type === type && !t.archived && f(t));
export const shorts = () => S.by['o_rows']?.body?.short || {};
export const shortRow = r => shorts()[r.id]?.s || tidy(r['할일']).split(/ — | \(|\(|;/)[0].trim();
const calc = () => window.DSDeepHQ.calc;
export const jobOf = id => S.hq ? calc().arr(S.hq, '작업판').find(r => r.id === id) : null;
export function view(t) {
  const L = t.lines.filter(l => !l.archived), own = L.filter(l => ['step', 'task', 'ask'].includes(l.kind) && open1(l)), b = t.body || {}, R = b.read, j = !R && b.job ? jobOf(b.job) : null;
  const v = {state: '미확인', goal: t.goal, due: t.open, now: '', next: [], why: '', hand: '', who: t.owner, at: '', done: [], limit: '', src: b.src || [], read: !!(R || (j && j['층'] !== '대기'))};
  if (R) Object.assign(v, {state: R.state, goal: R.goal || v.goal, guest: R.guest, due: R.due || v.due, now: R.now, why: R.why, hand: R.hand === '없음' || R.hand === '미확인' ? '' : R.hand, who: R.who || v.who, at: R.at, done: R.done || [], limit: R.limit, last: R.last, note: R.note, next: (R.next || []).map(n => ({t: n.t, w: n.w || '', due: n.due, read: 1}))});
  else if (j && j['층'] !== '대기') { const c = calc(); Object.assign(v, {state: c.jobState(j), goal: j['목표'], due: j['기한'], now: j['한것'], why: ['멈춤', '느림', '미확인'].includes(c.jobState(j)) ? j['까닭'] : '', at: j['기준시각'], next: c ? [1, 2, 3].filter(i => j['할것' + i]).map(i => ({t: j['할것' + i], w: j['누가' + i], due: (S.rows.find(r => r.id === j['줄' + i]) || {})['기한'] || '', done: (S.rows.find(r => r.id === j['줄' + i]) || {})['상태'] === '끝', read: 1})) : []}); v.who = [...new Set(v.next.map(n => n.w).filter(Boolean))].join(' · '); v.hand = v.why ? v.next.find(n => !n.done)?.w || '' : ''; v.job = j; v.n = c.jobNum(j, S.hq, c.mk(S.rows, S.hq).card); }
  const mine = own.map(l => ({t: l.name, w: l.owner || l.hand, hand: l.hand, due: l.due, line: l, st: lineState(l)})).sort((a, b) => (dayNo(a.due) ?? 1e9) - (dayNo(b.due) ?? 1e9));
  if (t.type === 'customer') { v.next = mine; v.state = worst(L.filter(l => l.kind === 'step' && l.seg).map(lineState)); v.due = t.open; }
  else { v.next = [...v.next.filter(n => !n.done), ...mine]; const mw = mine.map(m => m.st); if (mw.includes('막힘')) v.state = '막힘'; else if (!v.read && mine.length) v.state = worst(mw); if (t.type === 'plan' && !mine.length) v.state = dayNo(b.to || t.open) === null ? '미확인' : dayNo(t.open) <= todayNo() && todayNo() <= dayNo(b.to || t.open) ? '하는 중' : dayNo(t.open) !== null && dayNo(t.open) < todayNo() ? '늦음' : '아직'; }
  const stop = mine.find(m => m.st === '막힘'); if (stop) { v.why = stop.line.why; v.hand = stop.hand || v.hand; }
  v.state = word(v.state); v.why = v.why === '미확인' || v.why === '없음' ? '' : v.why;
  return v;
}
export function health(t) {
  const L = t.lines.filter(l => ['step', 'task', 'paper', 'ask'].includes(l.kind) && open1(l)), s = L.map(lineState), st = L.filter((l, i) => s[i] === '막힘'), lt = L.filter((l, i) => s[i] === '늦음'), q = L.filter((l, i) => s[i] === '미확인');
  if (st.length) return {s: '막힘', n: st.length, l: st[0]}; if (lt.length) return {s: '늦음', n: lt.length, l: lt.sort((a, b) => dayNo(a.due) - dayNo(b.due))[0]}; if (q.length) return {s: '미확인', n: q.length, l: q[0]}; return null;
}
export const SEG = ['', '알아보기', '준비', '시작', '운영'];
export const steps = t => t.lines.filter(l => l.kind === 'step' && l.seg && !l.archived);
export const progress = t => { const L = steps(t).filter(l => !l.na); return {n: L.filter(l => l.state === '끝').length, all: L.length}; };
export const segState = (t, n) => worst(steps(t).filter(l => l.seg === n).map(lineState));
export const idOf = n => S.T.find(t => t.type === 'worker' && (t.body?.alias || []).includes(n))?.id || '';
export const path = t => t.type === 'customer' ? '#/' + t.service + '/' + t.id : t.id === 's_ddmain' ? '#/ddal' : t.body?.go ? path(S.by[t.body.go] || {type: 'x', id: t.id, body: {}}) : '#/t/' + t.id;
export const plain = t => '#/t/' + t.id;
export const toast = (t, bad) => { const el = $('#toast'); el.textContent = t; el.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toast.k); toast.k = setTimeout(() => { el.className = ''; el.textContent = ''; }, 4000); };
export const group = g => list('service', t => t.body?.group === g).sort((a, b) => (a.body.ord ?? 999) - (b.body.ord ?? 999));
export const nick = t => t.body?.short || t.name.replace(/\(.*\)/, '').trim();
export const rowState = r => { const s = word(r['상태']); return s === '끝' ? '끝' : dayNo(r['기한']) !== null && dayNo(r['기한']) < todayNo() ? '늦음' : s; };
export const memosOf = id => (S.by['o_rows']?.lines || []).filter(l => l.ref === 'rows:' + id && !l.archived);
