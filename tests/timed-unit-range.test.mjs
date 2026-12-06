import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../app/student-timed.js',import.meta.url),'utf8');
const pure={};vm.runInNewContext(source.slice(source.indexOf('function createTimedUnitRange'),source.indexOf('// End pure scope state.'))+';this.create=createTimedUnitRange;this.counts=timedCountOptions;this.constrain=constrainTimedCount;',pure);
const normal=x=>JSON.parse(JSON.stringify(x));
test('draft single/multiple/final scope, deduplication, empty application and reset',()=>{
 const range=pure.create();range.single('U1');assert.deepEqual(normal(range.ids('U1')),['U1']);
 range.begin('multiple','U1');range.toggle('U2',true);range.toggle('U2',true);assert.deepEqual(normal(range.ids('U1')),['U1']);
 assert(range.apply(['U1','U2']));assert.deepEqual(normal(range.ids()),['U1','U2']);
 range.begin('final');range.toggle('U1',false);range.toggle('U2',false);assert.equal(range.apply(['U1','U2']),false);assert.deepEqual(normal(range.ids()),['U1','U2']);
 range.toggle('U2',true);assert(range.apply(['U1','U2']));assert.equal(range.snapshot().appliedMode,'final');assert.deepEqual(normal(range.ids()),['U2']);
 range.reset();assert.deepEqual(normal(range.snapshot()),{appliedMode:'single',applied:[],draftMode:'single',draft:[]});
});
test('1..25 count choices and server shortage/zero are bounded',()=>{
 assert.deepEqual(normal(pure.counts(3)),[1,2,3]);assert.deepEqual(normal(pure.counts(0)),[]);assert.equal(pure.counts(38980).length,25);
 assert.equal(pure.constrain(25,3),3);assert.equal(pure.constrain(10,0),0);assert.equal(pure.constrain(0,7),7);
});
