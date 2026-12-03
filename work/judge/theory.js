const API = 'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/theory-judge';
const STATUS = { accepted: '수용', reviewing: '검토중', unknown: '미확인' };
const ROLE = { student: '학생용', teacher: '교사용' };
export function selectItems(items, filters = {}, allEditions = false) {
  // The server owns acceptance and edition precedence; never infer it from a filename.
  return items.filter(item => (allEditions || item.preferred === true) &&
    Object.entries(filters).every(([key, value]) => !value || String(item[key] ?? '') === value));
}
export function readToken(storage, now = Date.now()) {
  try { const value = JSON.parse(storage.getItem('dsj.token')); return value?.token && value.exp > now ? value.token : null; } catch { return null; }
}
export function statusLabel(value) { return STATUS[value] || STATUS.unknown; }
export function editionDetails(item) {
  return [['주문판', item.edition], ['원고판', item.manuscript_edition], ['분기', item.branch], ['작업일', item.work_date], ['보관일', item.storage_date]]
    .map(([label, value]) => `${label}: ${value || '미확인'}`).join(' · ');
}
if (typeof document !== 'undefined') init();
function init() {
  const $ = id => document.getElementById(`theory-${id}`);
  let items = [], currentId = null, objectURL = null, requestNumber = 0, listNumber = 0, pdfController = null, listController = null;
  const fields = ['subject', 'unit', 'work_date', 'edition', 'role'];
  const el = (tag, text, className) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; };
  function clearPDF() { pdfController?.abort(); pdfController = null; requestNumber++; if (objectURL) URL.revokeObjectURL(objectURL); objectURL = null; }
  function errorMessage(error) { return error.message || '요청 처리 중 오류가 발생했습니다.'; }
  async function api(body, signal) {
    const token = readToken(localStorage);
    if (!token) { location.replace('/work/'); throw new Error('관리자 입구에서 다시 로그인하세요.'); }
    const response = await fetch(API, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal, cache: 'no-store', credentials: 'omit' });
    if (!response.ok) {
      if (response.status === 401) throw new Error('인증이 만료되었습니다. 관리자 입구에서 다시 로그인하세요.');
      if (response.status === 403) throw new Error('검토자 접근 권한이 없습니다. 관리자 입구에서 권한을 확인하세요.');
      throw new Error(`자료 요청에 실패했습니다 (${response.status}). 잠시 후 다시 시도하세요.`);
    }
    return response;
  }
  function setStatus(message, error = false) { $('status').textContent = message; $('status').classList.toggle('is-error', error); }
  function badge(item) { return el('span', statusLabel(item.status), `rp-badge ${item.status === 'accepted' ? 'is-usable' : item.status === 'reviewing' ? 'is-revise' : ''}`); }
  function filtered() { const filters = Object.fromEntries(fields.map(key => [key, $(key).value])); filters.status = $('status-filter').value; return selectItems(items, filters, $('all').checked); }
  function drawList() {
    const shown = filtered(); $('list').replaceChildren(); $('count').textContent = `${shown.length}개 표시 · 전체 ${items.length}개`;
    for (const item of shown) {
      const button = el('button'); button.type = 'button'; button.setAttribute('aria-current', String(item.id === currentId));
      button.append(el('strong', `${item.subject || '과목 미확인'} · ${item.unit || '단원 미확인'}`), el('small', `${item.work_date || '날짜 미확인'} · 주문판 ${item.edition || '미확인'} · ${ROLE[item.role] || '역할 미확인'}`), badge(item));
      button.append(el('small', `분기 ${item.branch || '미확인'} · 원고판 ${item.manuscript_edition || '미확인'}`));
      if (item.preferred) button.append(el('small', item.status === 'accepted' ? '최신 수용판 · 우선 표시' : '우선 표시 · 수용 여부 확인 필요'));
      button.addEventListener('click', () => openItem(item)); const li = el('li'); li.append(button); $('list').append(li);
    }
    if (!shown.length) $('list').append(el('li', '조건에 맞는 자료가 없습니다. 필터 또는 모든 판 보기를 확인하세요.', 'theory-list-empty'));
    if (currentId && !shown.some(item => item.id === currentId)) { currentId = null; clearPDF(); $('detail').replaceChildren(el('p', '목록에서 자료를 선택하세요.', 'rp-empty')); }
  }
  async function openItem(item) {
    clearPDF(); currentId = item.id; const generation = requestNumber; pdfController = new AbortController(); drawList();
    const heading = el('div', undefined, 'theory-item-title'); heading.append(el('h2', `${item.subject} · ${item.unit}`), badge(item));
    const meta = el('p', `${ROLE[item.role] || '역할 미확인'} · ${editionDetails(item)}`, 'theory-meta');
    const order = el('p', `주문 ${item.order_id} · 인출판 ${item.print_revision || '미확인'}`, 'theory-digest'); const digest = el('p', `SHA-256 ${item.sha256 || '미확인'}`, 'theory-digest');
    const loading = el('p', 'PDF를 불러오는 중입니다.', 'rp-empty'); $('detail').replaceChildren(heading, meta, order, digest);
    if (item.status !== 'accepted') $('detail').append(el('p', item.status === 'reviewing' ? '검토중 자료입니다. 수용 확정판이 아닙니다.' : '수용 여부가 확인되지 않은 자료입니다.', 'theory-reviewing'));
    $('detail').append(loading);
    try {
      const response = await api({ action: 'pdf', id: item.id }, pdfController.signal);
      const blob = await response.blob(); if (generation !== requestNumber) return;
      if (!/application\/pdf/i.test(blob.type)) throw new Error('PDF 형식이 아닌 응답입니다. 자료 연결을 확인하세요.');
      objectURL = URL.createObjectURL(blob); const actions = el('div', undefined, 'theory-actions');
      const download = el('a', 'PDF 내려받기'); download.href = objectURL; download.download = `theory-${String(item.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      const open = el('a', '새 창에서 PDF 열기'); open.href = objectURL; open.target = '_blank'; open.rel = 'noopener'; actions.append(download, open);
      const frame = el('iframe', undefined, 'theory-viewer'); frame.title = `${item.subject} ${item.unit} ${ROLE[item.role] || ''} PDF`; frame.src = objectURL;
      loading.replaceWith(actions, frame);
    } catch (error) {
      if (generation !== requestNumber || error.name === 'AbortError') return;
      loading.className = 'rp-error'; loading.replaceChildren(el('span', errorMessage(error)), document.createTextNode(' '));
      const retry = el('button', '다시 열기'); retry.type = 'button'; retry.addEventListener('click', () => openItem(item)); const gate = el('a', '관리자 입구'); gate.href = '/work/'; loading.append(retry, document.createTextNode(' '), gate);
    }
  }
  async function refresh() {
    listController?.abort(); listController = new AbortController(); const generation = ++listNumber;
    clearPDF(); currentId = null; items = []; drawList(); $('detail').replaceChildren(el('p', '목록을 확인하는 중입니다.', 'rp-empty')); $('unlinked').replaceChildren(); $('request').textContent = ''; setStatus('목록을 불러오는 중입니다.'); $('refresh').disabled = true;
    try {
      const data = await (await api({ action: 'list' }, listController.signal)).json(); if (generation !== listNumber) return;
      if (!Array.isArray(data.items) || !Array.isArray(data.unlinked)) throw new Error('목록 응답 형식을 확인할 수 없습니다.');
      items = data.items;
      for (const key of ['subject', 'unit', 'work_date', 'edition']) {
        const value = $(key).value; $(key).replaceChildren(new Option('전체', ''));
        [...new Set(items.map(item => String(item[key] ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko', { numeric: true })).forEach(value => $(key).append(new Option(value, value)));
        if ([...$(key).options].some(option => option.value === value)) $(key).value = value;
      }
      $('request').textContent = `요청 ID: ${data.request_id || '미확인'} · 미연결 ${data.unlinked.length}개`;
      data.unlinked.forEach(item => $('unlinked').append(el('li', `${item.label || '자료'} — ${item.reason || '사유 미확인'}`)));
      if (!data.unlinked.length) $('unlinked').append(el('li', '미연결 자료 없음'));
      setStatus('목록 확인 완료'); drawList(); $('detail').replaceChildren(el('p', '목록에서 자료를 선택하세요.', 'rp-empty'));
    } catch (error) { if (generation === listNumber && error.name !== 'AbortError') { setStatus(errorMessage(error), true); $('detail').replaceChildren(el('p', errorMessage(error), 'rp-error')); } }
    finally { if (generation === listNumber) $('refresh').disabled = false; }
  }
  [...fields, 'status-filter', 'all'].forEach(key => $(key).addEventListener('change', drawList)); $('refresh').addEventListener('click', refresh);
  window.addEventListener('pagehide', () => { clearPDF(); listController?.abort(); });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  refresh();
}
