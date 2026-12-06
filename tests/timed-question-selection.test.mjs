import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../app/timed-question-selection.js', import.meta.url), 'utf8');
const subject = '공통수학2';
const baseScope = {subject, bookId:'base', unitIds:['U1'], typeIds:[]};
const units = [
  {id:'U1', label:'01 함수', types:[{id:'T', label:'합성함수'},{id:'V', label:'역함수'}]},
  {id:'U2', label:'명제', types:[{id:'P', label:'충분조건'}]},
];
const books = [
  {id:'base', subject, units},
  {id:'peer', subject, units:[
    {id:'P1', label:'함수', types:[{id:'T', label:'합성함수'}, {id:'V', label:'역함수'}, {id:'P', label:'충분조건'}]},
    {id:'P2', label:'다른 단원', types:[{id:'T', label:'합성함수'}]},
    {id:'P3', label:'명제', types:[{id:'P', label:'충분조건'}]},
  ]},
  {id:'wrong-label', subject, units:[{id:'U1',label:'함수',types:[{id:'T',label:'서로 다른 풀이'}]}]},
];
const row = (id, overrides = {}) => ({id, version:'v-' + id, subject, bookId:'base', unitId:'U1',
  sourceKind:'existing_print', answerType:'choice', typeId:'T', stage:'1', difficulty:'보통', ...overrides});
const peer = (id, overrides = {}) => row(id, {bookId:'peer', unitId:'P1', ...overrides});
const plain = value => JSON.parse(JSON.stringify(value));
function harness(questions, extra = {}) {
  const calls = [];
  const window = {
    DSTimedOriginalGroups:{lookup:q => 'public-' + q.id},
    DSGuestWorkbook:{catalog:async args => {calls.push(['guest',args]); return {questions,...extra};}},
    DSStudentServices:{catalog:async args => {calls.push(['member',args]); return {questions,...extra};}},
  };
  vm.runInNewContext(source, {window});
  const api = window.DSTimedQuestionSelection;
  return {window, calls, api, read:(patch = {}) => api.load({scope:baseScope, books, member:true, ...patch})};
}

test('two workbook stages derived from one source can appear only once in a whole-subject exam', async () => {
  const h = harness([row('stage2'), peer('stage4'), row('another')]);
  h.window.DSTimedOriginalGroups.lookup = () => null;
  let prepared = false;
  h.window.DSTimedCurriculum = {
    async prepare(rows) { assert.equal(rows.length,3); prepared=true; },
    originGroup(q) { assert(prepared); return q.id === 'another' ? 'distinct' : 'shared'; }
  };
  const result = await h.read({scope:{subject}});
  assert.equal(result.totalCount,2);
});

test('one textbook title pools its own stages before other titles and sends only server book and unit IDs', async () => {
  const stages = ['GJCALC1-S1','GJCALC1-S2'];
  const [first,second] = stages;
  const catalogs = stages.map((id,i)=>({id,subject,units:[{id:'chapter'+i,label:'함수',types:[{id:'T',label:'합성함수'}]}]}));
  const h = harness([row('alias1',{bookId:first,unitId:'chapter0',originalGroupId:'one'}),
    row('alias2',{bookId:second,unitId:'chapter1',originalGroupId:'one'}),
    row('other-original',{bookId:second,unitId:'chapter1'}),peer('extra')]);
  h.window.DSTimedCurriculum={titleId:id=>stages.includes(id)?'GJCALC1':id};
  const scope={subject,bookId:'GJCALC1',unitIds:[],typeIds:[]};
  const result=await h.read({scope,books:[...catalogs,books[1]],supplement:true});
  assert.equal(result.totalCount,3);
  const plan=h.api.plan({scope,rows:result.rows,count:3});
  assert(plan.rows.slice(0,2).every(q=>stages.includes(q.bookId)));
  assert.equal(plan.rows[2].bookId,'peer');
  assert.equal(plan.selectionScope.bookId,undefined);
  assert(!plan.selectionScope.unitIds.includes('GJCALC1'));
  assert.equal(result.fullBooks.find(b=>b.id==='GJCALC1').count,2);
});

test('unclassified member rows can serve a whole book without breaking or entering a specific chapter', async () => {
  const h=harness([row('classified'),row('uncategorized',{unitId:null}),peer('extra'),
    row('outside',{bookId:'peer',unitId:null}),row('invalid',{id:''})]);
  const specific=await h.read({supplement:true});
  assert.deepEqual(plain(specific.rows.map(q=>q.id)),['classified','extra']);
  const scope={...baseScope,unitIds:[]};
  const all=await h.read({scope,supplement:true});
  assert.deepEqual(plain(all.rows.map(q=>q.id)).sort(),['classified','extra','uncategorized']);
  const plan=h.api.plan({scope,rows:all.rows,count:3});
  assert.deepEqual(plain(plan.selectionScope.unitIds),[]);
  assert.equal(plan.questionIds.length,3);
  const multi=harness([row('two-units',{unitId:null,unitIds:['U1','U2'],typeId:null})]);
  assert.equal((await multi.read()).totalCount,1);
  assert.equal((await multi.read({scope:{...baseScope,unitIds:['OTHER']}})).totalCount,0);
  assert.equal((await multi.read({scope:{...baseScope,typeIds:['T']}})).totalCount,0);
});

test('book priority, exact primary type and unit, logical dedup and pinned quote/draw agree', async () => {
  const h = harness([peer('linked'), peer('wrong-unit',{unitId:'P2'}), peer('alias',{familyId:'f'}),
    row('native',{familyId:'f'}), row('int',{answerType:'integer'}), peer('secondary',{typeId:'X',typeIds:['T']}),
    peer('relabeled',{bookId:'wrong-label',unitId:'U1'}), peer('other-subject',{subject:'미적분Ⅰ'}),
    peer('other-source',{sourceKind:'supplement'}), peer('no-link',{typeId:'P'})]);
  const {rows, totalCount} = await h.read({supplement:true});
  assert.deepEqual(plain(rows.map(q => q.id)), ['native','linked']);
  assert.equal(totalCount, 2);
  const plan = h.api.plan({scope:baseScope, rows, count:2});
  assert.deepEqual(plain(plan.selectionScope), {subject,unitIds:['U1','P1'],typeIds:['T']});
  assert.deepEqual(plain(plan.byBook), [{bookId:'base',count:1},{bookId:'peer',count:1}]);
  assert.deepEqual(baseScope, {subject,bookId:'base',unitIds:['U1'],typeIds:[]});
  assert.equal(h.api.matches(plan, rows), true);
  assert.equal(h.api.matches(plan, rows, {guest:true}), true);
  assert.equal(h.api.matches(plan, [...rows].reverse()), false);
  assert.equal(h.api.matches(plan, [rows[0], {...rows[1], version:'stale'}]), false);
  for (const patch of [{unitId:'P2'},{subject:'미적분Ⅰ'},{typeId:'P'},{answerType:'integer'},{bookId:'wrong-label'}])
    assert.equal(h.api.matches(plan, [rows[0], {...rows[1],...patch}], {guest:true}), false);
  const short = h.api.plan({scope:baseScope, rows, count:3});
  assert.equal(short.shortfall,1);
  assert.equal(h.api.matches(short,rows),false);
  const native = h.api.plan({scope:baseScope, rows, count:1});
  assert.deepEqual(plain(native.selectionScope),baseScope);
  assert.deepEqual(plain(h.calls), [['member',{purpose:'timeattack',sourceKind:'existing_print',subject}]]);
});

test('base-only, multiple units, whole book and zero-native matched type', async () => {
  const h = harness([row('b'),row('b2',{unitId:'U2',typeId:'P'}),peer('p'),peer('p2',{unitId:'P3',typeId:'P'}),peer('v',{typeId:'V'})]);
  assert.equal((await h.read()).totalCount,1);
  for (const unitIds of [[],['U1','U2']]) {
    const s = {...baseScope,unitIds};
    const {rows} = await h.read({scope:s,supplement:true});
    assert.equal(rows.length,5);
    assert.ok(rows.slice(0,2).every(q=>q.bookId==='base'));
    assert.ok(rows.slice(2).every(q=>q.bookId==='peer'));
  }
  const s = {...baseScope, typeIds:['V']};
  const {rows} = await h.read({scope:s, supplement:true});
  const plan = h.api.plan({scope:s,rows,count:1});
  assert.deepEqual(plain(plan.selectionScope), {subject,bookId:'peer',unitIds:['P1'],typeIds:['V']});
});

test('verified curriculum slices respect versions and never lend a type from another slice', async () => {
  const h = harness([row('yes'),row('stale'),row('other',{typeId:'V'}),peer('same'),peer('outside',{typeId:'V'})]);
  const unitPins = [{id:'yes',version:'v-yes'},{id:'stale',version:'old'}];
  const {rows} = await h.read({unitPins,supplement:true});
  assert.deepEqual(plain(rows.map(q=>q.id)), ['yes','same']);
  assert.equal((await h.read({unitPins:[],supplement:true})).totalCount,0);
  assert.equal((await h.read({scope:{subject,unitIds:['U1','P1'],typeIds:[]},baseFilter:q=>q.id==='yes'})).totalCount,1);
  assert.equal((await h.read({baseFilter:q=>q.id==='other',supplement:true})).totalCount,2);
});

test('guest catalog uses current guest permits, rejects outdated or incomplete lists, preserves difficulty and stage', async () => {
  const h = harness([row('b'),row('hard',{difficulty:'어려움'}),row('other-stage',{stage:'2'}),row('int',{answerType:'integer'})]);
  const s = {subject,unitIds:[],typeIds:[],difficulty:'보통',level:'1'};
  const {rows, inventory, levelCounts} = await h.read({scope:s, member:false});
  assert.deepEqual(plain(rows.map(q=>q.id)),['b']);
  assert.deepEqual(plain(h.calls),[['guest',{purpose:'timed',subject}]]);
  assert.deepEqual(plain(levelCounts),{'1':1});
  assert.equal(inventory.find(g=>g.bookId==='base' && g.unitId==='U1').count,3);
  const plan = h.api.plan({scope:s,rows,count:1});
  assert.equal(h.api.matches(plan,[{...rows[0],stage:'2'}],{guest:true}),false);
  assert.equal(h.api.matches(plan,[{...rows[0],difficulty:'어려움'}],{guest:true}),false);
  await assert.rejects(harness([row('a'),row('a',{version:'changed'})]).read(),/version/);
  await assert.rejects(harness([], {hasMore:true}).read(),/incomplete/);
  assert.throws(()=>h.api.plan({scope:s, rows, count:26}),/count/);
});

test('original, published group and family chains deduplicate even across filtered rows', async () => {
  const h = harness([row('native',{originalGroupId:'original'}), peer('dup',{familyId:'family'}),
    row('bridge',{unitId:'U2',originalGroupId:'original',familyId:'family'}), peer('lookup'),peer('independent')]);
  h.window.DSTimedOriginalGroups = {lookup:q => ['native','lookup'].includes(q.id) ? 'public-equivalent' : 'group-' + q.id};
  const {rows} = await h.read({supplement:true});
  assert.deepEqual(plain(rows.map(q=>q.id)),['native','independent']);
});


test('incomplete source identities never expand a book scope or guest supply', async () => {
  const h = harness([row('base'),peer('unknown'),peer('known',{familyId:'f'})]);
  h.window.DSTimedOriginalGroups = {lookup:() => null};
  assert.deepEqual(plain((await h.read({supplement:true})).rows.map(q=>q.id)),['base']);
  assert.deepEqual(plain((await h.read({member:false,supplement:true})).rows.map(q=>q.id)),['known']);
  h.window.DSTimedOriginalGroups = null;
  await assert.rejects(h.read({member:false}),/missing_timed_original_groups/);
  await assert.rejects(harness([row('a')],{totalCount:3}).read(),/incomplete/);
});

test('awaits the curriculum pin digest before applying its predicate', async () => {
  const h = harness([row('included'),row('excluded')]);
  let ready = false;
  h.window.DSTimedCurriculum = {prepare:async rows => {await Promise.resolve(); assert.equal(rows.length,2); ready=true;}};
  const {rows} = await h.read({baseFilter:q => ready && q.id==='included'});
  assert.deepEqual(plain(rows.map(q => q.id)),['included']);
});
