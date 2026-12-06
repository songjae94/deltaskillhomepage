// Resolve a student's selected chapter to the relevant book and server unit.
// A unit code such as "05" is meaningful only inside its own subject and book.
(() => {
  'use strict';
  const normalized = title => String(title || '').trim().replace(/^\d+\s+/, '');
  function titleId(id) {
    return /^GJCALC1-S[1-4]$/.test(id) ? 'GJCALC1' : id;
  }
  function titles(books) {
    const byId = new Map();
    for (const book of books) {
      const id = titleId(book.id);
      if (!byId.has(id)) byId.set(id,{id,label:id==='GJCALC1'?'고쟁이 미적분Ⅰ':book.label});
    }
    return [...byId.values()];
  }
  const editions = new Map();
  const chapters = window.DSTimedWorkbookChapters || {};
  const chapterByPin = new Map();
  for (const [book, entries] of Object.entries(chapters)) {
    for (const entry of entries) {
      for (const pin of entry.pins) chapterByPin.set(pin, {
        book, unit:entry.unit, title:entry.title, originGroup:entry.originGroups?.[pin]
      });
    }
  }

  async function prepare(rows) {
    const pending = rows.filter(q => chapters[q.bookId] && typeof q.id === 'string' && typeof q.version === 'string' && !editions.has(q.id + '@' + q.version));
    if (!pending.length) return;
    const encoder = new TextEncoder();
    await Promise.all(pending.map(async q => {
      const key = q.id + '@' + q.version;
      const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(key)));
      const pin = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      editions.set(key, chapterByPin.get(pin) || null);
    }));
  }

  function commonTitles(title) {
    const name = normalized(title);
    if (/^도함수의 활용(?:\s*\(\d\))?$/.test(name)) return ['도함수의 활용'];
    // A combined textbook chapter is eligible for the combined selection. A
    // narrower selection accepts only editions whose source verifies that part.
    const pairs = [
      ['부정적분과 정적분','부정적분','정적분'],
      ['유리함수와 무리함수','유리식과 유리함수','무리식과 무리함수'],
      ['집합','집합의 뜻과 표현','집합의 연산']
    ];
    for (const [whole, ...parts] of pairs) {
      if (name === whole) return [whole];
      if (parts.includes(name)) return [whole, name];
    }
    return [name];
  }

  function units({books,subject,bookId}) {
    const options = new Map();
    function add(id, label, b, unit, chapter, strict) {
      if (!options.has(id)) options.set(id, {id,label,ids:[],types:[],locations:[],strict});
      const row = options.get(id);
      if (!row.ids.includes(unit.id)) row.ids.push(unit.id);
      const known = new Set(row.types.map(t => t.id));
      for (const t of unit.types || []) if (!known.has(t.id)) { row.types.push(t); known.add(t.id); }
      row.locations.push({book:b.id,unit:unit.id,chapter});
    }
    for (const b of books || []) {
      if (b.subject !== subject || (bookId && b.id !== bookId && titleId(b.id) !== bookId)) continue;
      for (const u of b.units || []) {
        const fine = chapters[b.id]?.filter(e => e.unit === u.id);
        if (fine?.length) {
          if (bookId) {
            for (const e of fine) add((bookId==='GJCALC1'?bookId:u.id) + ':' + e.title,e.title,b,u,e.title,true);
          } else {
            for (const e of fine) for (const name of commonTitles(e.title)) add(name,name,b,u,e.title,true);
          }
        } else if (bookId) add(u.id,u.label,b,u,null,false);
        else for (const name of commonTitles(u.label)) add(name,name,b,u,null,true);
      }
    }
    const choices = [...options.values()];
    if (bookId === 'GJCALC1') {
      const section = u => u.ids.some(id=>id.endsWith('-DERIVATIVE')) ? 0 : 1;
      choices.sort((a,b)=>section(a)-section(b)||a.label.localeCompare(b.label,'ko',{numeric:true}));
    }
    return choices;
  }

  function filterFor(selected) {
    if (!selected?.length || !selected.some(u => u.strict)) return null;
    const rules = selected.flatMap(u => u.locations || []);
    return q => rules.some(r => {
      if (q.bookId !== r.book || (q.unitId !== r.unit && !q.permittedUnits?.includes(r.unit))) return false;
      if (!r.chapter) return true;
      const bound = editions.get(q.id + '@' + q.version);
      return bound?.book === r.book && bound.unit === r.unit && bound.title === r.chapter;
    });
  }
  function originGroup(q) {
    return editions.get(q.id + '@' + q.version)?.originGroup || null;
  }
  window.DSTimedCurriculum = {units,filterFor,prepare,originGroup,titleId,titles};
})();
