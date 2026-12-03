import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// Import as ESM independently of the website's package type. No browser or dependency needed.
const source = await readFile(new URL('../work/judge/theory.js', import.meta.url), 'utf8');
const { selectItems, readToken, statusLabel, editionDetails } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const items = [
  { id: 'old', order_id: 'A', role: 'student', subject: '대수', unit: '지수', work_date: '2026-12-02', edition: 'r1', status: 'accepted', preferred: false },
  { id: 'new', order_id: 'A', role: 'student', subject: '대수', unit: '지수', work_date: '2026-12-03', edition: 'r2', status: 'accepted', preferred: true },
  { id: 'teacher', order_id: 'A', role: 'teacher', subject: '대수', unit: '지수', work_date: '2026-12-03', edition: 'r2', status: 'reviewing', preferred: true },
  { id: 'other', order_id: 'B', role: 'student', subject: '기하', unit: '벡터', work_date: '2026-12-03', edition: 'r3', status: 'unknown', preferred: true },
];
assert.deepEqual(selectItems(items).map(x => x.id), ['new', 'teacher', 'other']);
assert.equal(selectItems(items, {}, true).length, 4);
assert.deepEqual(selectItems(items, { subject: '대수', unit: '지수', work_date: '2026-12-03', edition: 'r2', role: 'student', status: 'accepted' }).map(x => x.id), ['new']);
assert.equal(selectItems(items, { edition: 'r1' }).length, 0);
assert.equal(selectItems(items, { edition: 'r1' }, true)[0].id, 'old');
assert.equal(selectItems(items, { status: 'reviewing' })[0].id, 'teacher');
assert.equal(selectItems(items, { subject: '없는 과목' }).length, 0);
assert.equal(editionDetails({ edition: 'order-r2', manuscript_edition: 'manuscript-r4', branch: 'theory', work_date: '2026-12-03', storage_date: '2026-12-04' }), '주문판: order-r2 · 원고판: manuscript-r4 · 분기: theory · 작업일: 2026-12-03 · 보관일: 2026-12-04');
assert.equal(editionDetails({}), '주문판: 미확인 · 원고판: 미확인 · 분기: 미확인 · 작업일: 미확인 · 보관일: 미확인');
assert.equal(statusLabel('reviewing'), '검토중'); assert.equal(statusLabel('unexpected'), '미확인');
for (const raw of [null, '{', '{}', '{"token":"x","exp":99}']) assert.equal(readToken({ getItem: () => raw }, 100), null);
assert.equal(readToken({ getItem: () => '{"token":"x","exp":101}' }, 100), 'x');
assert.equal(readToken({ getItem: () => { throw Error('blocked'); } }, 100), null);
assert.equal(readToken({ getItem: () => '{"token":"x","exp":100}' }, 100), null);
assert.deepEqual(selectItems([...items, { id: 'unmarked', status: 'accepted' }]).map(x => x.id), ['new', 'teacher', 'other']);
const html = await readFile(new URL('../work/judge/theory.html', import.meta.url), 'utf8');
assert.match(html, /judge-gate\.js/); assert.match(html, /noindex,nofollow,noarchive/);
assert.match(source, /URL\.revokeObjectURL/); assert.match(source, /generation !== requestNumber/);
assert.doesNotMatch(source, /innerHTML\s*=/); assert.doesNotMatch(source, /localStorage\.setItem/);
console.log('PASS: theory selection, role/date/edition/status filters, expired/malformed auth, HTML protection and lifecycle guards');
