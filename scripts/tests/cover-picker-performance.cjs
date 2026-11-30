const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../..');
const context = vm.createContext({
  window: {}, URL,
  location: {href: 'https://example.test/app/'},
  document: {currentScript: {src: 'https://example.test/app/book-cover-v65.js'}}
});
for (const file of ['book-cover-editorial-templates.js', 'book-cover-photo-templates.js',
  'book-cover-object-templates.js', 'book-cover-type-templates.js', 'book-cover-v65.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'app', file), 'utf8'), context, {filename: file});
}
const cover = context.window.DSBookCoverV65;
const model = {title: '수학 <img src="injected">', academy: '학원 & 수업', subject: '공통수학2', count: 12};
const images = html => html.match(/<img\b[^>]*>/gi) || [];
const withoutHints = tag => tag.replace(/\s(?:loading|decoding)="[^"]*"/g, '');
let checkedImages = 0;

// Exercise actual registered artwork renderers as well as classic covers.
for (const style of cover.styles) {
  const selected = {...model, style: style.id};
  const full = cover.render(selected);
  const options = cover.options(selected, style.id, style.group);
  const pickerImages = images(options);
  const expected = images(full);
  assert.equal(pickerImages.length, expected.length, style.id);
  pickerImages.forEach((tag, i) => {
    assert.equal((tag.match(/\bloading=/g) || []).length, 1, style.id);
    assert.equal((tag.match(/\bdecoding=/g) || []).length, 1, style.id);
    assert.match(tag, /loading="lazy"/);
    assert.match(tag, /decoding="async"/);
    assert.equal(withoutHints(tag), withoutHints(expected[i]), `artwork preserved: ${style.id}`);
    checkedImages++;
  });
  assert.doesNotMatch(full, /loading="lazy"|decoding="async"/, `full preview: ${style.id}`);
  const print = cover.documentHTML(selected);
  assert.ok(print.includes(full), `print retains full artwork: ${style.id}`);
  assert.doesNotMatch(print, /loading="lazy"|decoding="async"/, `print: ${style.id}`);
  assert.match(print, /document\.fonts\?\.ready/);
  assert.match(options, /data-bf62-cover checked/);
  assert.doesNotMatch(options, /<img src="injected">/);
}
assert.ok(checkedImages >= 21, 'all image-bearing collections covered');
const all = cover.options(model);
assert.equal((all.match(/type="radio"/g) || []).length, cover.styles.length);
assert.match(cover.options(model, 'no-such-cover'), /bc65-no-result/);
assert.equal(images(cover.options(model, 'no-such-cover')).length, 0);
assert.equal(images(cover.picker(model)).length, checkedImages);
console.log(`PASS: ${cover.styles.length} cover styles / ${checkedImages} thumbnails defer loading and decoding; artwork, selection, escaping and print readiness preserved`);
