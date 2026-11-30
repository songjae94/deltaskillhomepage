const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {randomUUID} = require('node:crypto');
const source = fs.readFileSync(path.resolve(__dirname, '../../app/student-services.js'), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const empty = () => ({version: 1, records: [], pending: {}, plan: {unit: 'functions'}});
const deferred = () => { let resolve; const promise = new Promise(r => {resolve = r;}); return {promise, resolve}; };

async function fixture({catalogError, catalogGate, saveGate, responseOwner, saveError} = {}) {
  const calls = [], events = {};
  let version = 0;
  const ownerKey = 'a'.repeat(64);
  const service = {
    ready: Promise.resolve(), session: () => ({id: 'synthetic-student'}),
    async request(url, args, authenticated, opts) {
      calls.push({args: clone(args), opts});
      if (args.action === 'get_progress') return {ok: true, courseId: 'student-paths-v1', ownerKey, version, state: empty()};
      if (args.action === 'catalog') {
        if (catalogGate) await catalogGate.promise;
        if (catalogError) throw Object.assign(Error('service_unavailable'), {code: 'service_unavailable', status: 503});
        return {ok: true, questions: [{id: 'local-1', version: 'v1', course: 'core', sourceKind: 'supplement'}], books: [], catalogVersion: 'b'.repeat(64)};
      }
      assert.equal(args.action, 'save_progress');
      if (saveGate) await saveGate.promise;
      if (saveError) throw Object.assign(Error(saveError), {code: saveError, status: 422});
      return {ok: true, courseId: args.courseId, ownerKey: responseOwner || ownerKey, version: ++version, state: args.state};
    }
  };
  const context = vm.createContext({window: {DSService: service}, DSService: service, TextEncoder,
    crypto: {randomUUID}, addEventListener: (name, callback) => {events[name] = callback;},
    dispatchEvent() {}, CustomEvent: class {}});
  vm.runInContext(source, context);
  const api = context.window.DSStudentServices;
  await api.getProgress();
  calls.length = 0;
  return {api, calls, service, reset: () => events['ds-session-change']()};
}

(async () => {
  for (const pending of [{}, {core: {cleared: true, pool: ['ignored']}},
    {core: {pool: []}, other: null, invalid: {pool: 'invalid'}}, {core: {cleared: false}}, null]) {
    const f = await fixture({catalogError: true});
    const state = {...empty(), pending, sourcePending: {core: {questionId: 'remote-1', version: 'r1'}}};
    const result = await f.api.saveProgress(state);
    assert.deepEqual(f.calls.map(x => x.args.action), ['save_progress']);
    assert.deepEqual(f.calls[0].args.state.sourcePending, state.sourcePending, 'remote references still reach server validation');
    assert.deepEqual(f.calls[0].args.state.records, []);
    const entries = Object.entries(pending || {});
    assert.deepEqual(f.calls[0].args.state.pending, Object.fromEntries(entries.filter(([, p]) => p?.cleared === true)));
    assert.equal(result.localOnly.pending, entries.filter(([, p]) => p?.cleared !== true).length);
    assert.deepEqual(f.calls[0].args.state.plan, state.plan);
  }
  for (const state of [
    {...empty(), records: [{questionId: 'local-1', version: 'v1', course: 'core'}, {questionId: 'denied', version: 'v1', course: 'core'}]},
    {...empty(), pending: {core: {pool: ['local-1']}, denied: {pool: ['unknown']}}}
  ]) {
    const f = await fixture();
    const result = await f.api.saveProgress(state);
    assert.deepEqual(f.calls.map(x => x.args.action), ['catalog', 'save_progress']);
    assert.equal(f.calls[0].args.sourceKind, 'supplement');
    if (state.records.length) { assert.equal(result.state.records.length, 1); assert.equal(result.localOnly.records, 1); }
    else { assert.deepEqual(clone(result.state.pending), {core: {pool: ['local-1']}}); assert.equal(result.localOnly.pending, 1); }
    const failed = await fixture({catalogError: true});
    await assert.rejects(failed.api.saveProgress(state), error => error.code === 'service_unavailable');
    assert.deepEqual(failed.calls.map(x => x.args.action), ['catalog']);
  }
  // Both the fast path and the catalog path retain session-generation guards.
  const readyGate = deferred(), fast = await fixture();
  fast.service.ready = readyGate.promise;
  const fastSave = fast.api.saveProgress(empty(), {keepalive: true});
  fast.reset(); readyGate.resolve();
  await assert.rejects(fastSave, error => error.code === 'session_changed');
  assert.equal(fast.calls.length, 0);
  const catalogGate = deferred(), slow = await fixture({catalogGate});
  const slowSave = slow.api.saveProgress({...empty(), pending: {core: {pool: ['local-1']}}}, {keepalive: true});
  await Promise.resolve();
  slow.reset(); catalogGate.resolve();
  await assert.rejects(slowSave, error => error.code === 'session_changed');
  assert.ok(slow.calls.every(x => x.args.action !== 'save_progress'));
  const changedOwner = await fixture({responseOwner: 'c'.repeat(64)});
  await assert.rejects(changedOwner.api.saveProgress(empty()), error => error.code === 'owner_changed');
  await assert.rejects(changedOwner.api.saveProgress(empty()), error => error.code === 'progress_not_loaded');
  const remoteDenied = await fixture({saveError: 'invalid_source_pending'});
  await assert.rejects(remoteDenied.api.saveProgress({...empty(), sourcePending: {core: {questionId: 'remote-denied'}}}),
    error => error.code === 'invalid_source_pending');
  assert.deepEqual(remoteDenied.calls.map(x => x.args.action), ['save_progress']);
  const invalid = await fixture();
  await assert.rejects(invalid.api.saveProgress({...empty(), records: null}), error => error.code === 'bad_state');
  assert.equal(invalid.calls.length, 0);
  console.log('PASS: plan/cleared/invalid-empty pending bypass catalog; records and nonempty pools retain admission/503; remote references, local-only counts and session guards preserved');
})().catch(error => {console.error(error); process.exitCode = 1;});
