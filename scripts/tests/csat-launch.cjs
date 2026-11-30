const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../../app/csat-student.js'),'utf8');
const block=source.slice(source.indexOf('  const launchTime ='),source.indexOf('  function launchNotice'));
assert(block.includes('2026-12-28T00:00:00+09:00'));
function gate(date,approved=[]){return vm.runInNewContext(block.replace('Object.freeze([])','Object.freeze('+JSON.stringify(approved)+')')+';awaitingLaunch',{Date:{parse:Date.parse,now:()=>Date.parse(date)},Object});}
for(const day of ['2026-12-26T00:00:00+09:00','2026-12-28T00:00:00+09:00','2027-01-01T00:00:00+09:00']){
 assert(gate(day)('study'));assert(gate(day)('mock'));assert.equal(gate(day)('downloads'),false);
}
assert(gate('2026-12-27T23:59:59+09:00',['study'])('study'));
assert.equal(gate('2026-12-28T00:00:00+09:00',['study'])('study'),false);
assert(gate('2026-12-28T00:00:00+09:00',['study'])('mock'));
assert(!source.includes('2026-12-26'));
console.log('CSAT date + explicit readiness gate: 14 assertions passed; no production tab enabled.');
