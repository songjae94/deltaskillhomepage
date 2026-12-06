// Timed catalog rows are permits for the current account. The workbook menu supplies
// labels and exact unit/type correspondences, never item availability.
(() => {
  'use strict';
  const text = value => typeof value === 'string' && value.trim().length > 0;
  const unique = values => [...new Set(values)];
  const tuple = (...values) => JSON.stringify(values);
  const has = (ids, value) => !ids?.length || ids.includes(value);
  const unitName = unit => (unit.label || '').replace(/^\d+\s+/, '').trim();

  function linkedUnits(books, scope, permittedTypes, baseBooks) {
    const units = books.filter(book => baseBooks.has(book.id) && book.subject === scope.subject).flatMap(b => b.units || []);
    const signatures = new Set();
    for (const unit of units) {
      if (!has(scope.unitIds, unit.id) || !unitName(unit)) continue;
      for (const type of unit.types || []) {
        if (text(type.id) && text(type.label) && has(scope.typeIds, type.id) &&
            (!permittedTypes || permittedTypes.has(tuple(unit.id, type.id))))
          signatures.add(tuple(unitName(unit), type.id, type.label.trim()));
      }
    }
    const links = new Set();
    for (const book of books) {
      if (book.subject !== scope.subject || baseBooks.has(book.id)) continue;
      for (const unit of book.units || []) {
        for (const type of unit.types || []) {
          if (text(type.label) && signatures.has(tuple(unitName(unit), type.id, type.label.trim())))
            links.add(tuple(book.id, unit.id, type.id));
        }
      }
    }
    return links;
  }

  // A row can link two groups through separate pieces of evidence. Resolve such
  // chains before choosing representatives, including links outside the selected unit.
  function logicalItems(rows) {
    const parents = new Map();
    function root(key) {
      let found = key;
      while (parents.has(found)) found = parents.get(found);
      while (parents.has(key)) {
        const next = parents.get(key);
        parents.set(key, found);
        key = next;
      }
      return found;
    }
    for (const q of rows) {
      const id = root(tuple('id', q.id));
      for (const [kind, key] of [['original', q.originalGroupId], ['public', q.publicOriginalGroup], ['edition', q.editionOriginGroup],
                                 ['family', q.familyId], ['logical', q.logicalFamily], ['source', q.originalKey]]) {
        if (!text(key)) continue;
        const other = root(tuple(kind, key));
        if (other !== id) parents.set(other, id);
      }
    }
    return row => root(tuple('id', row.id));
  }

  function shuffled(rows) {
    const result = rows.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function inventory(rows, groupOf) {
    const counts = new Map();
    for (const row of rows) {
      for (const bookId of ['', row.bookId]) {
        for (const unitId of new Set(['', ...row.permittedUnits])) {
          const key = tuple(bookId, unitId);
          if (!counts.has(key)) counts.set(key, {bookId, unitId, groups:new Set()});
          counts.get(key).groups.add(groupOf(row));
        }
      }
    }
    return [...counts.values()].map(({bookId, unitId, groups}) => ({bookId, unitId, count:groups.size}));
  }

  async function load({scope, member, supplement = false, books = [], unitPins, baseFilter}) {
    if (!scope || !text(scope.subject) || scope.fixedSetId) throw Error('invalid_timed_scope');
    const subject = scope.subject;
    const titleId = id => window.DSTimedCurriculum?.titleId?.(id) || id;
    const baseBooks = new Set(books.filter(b => b.id === scope.bookId || titleId(b.id) === scope.bookId).map(b => b.id));
    if (scope.bookId) baseBooks.add(scope.bookId);
    const response = member
      ? await window.DSStudentServices.catalog({purpose:'timeattack', sourceKind:'existing_print', subject})
      : await window.DSGuestWorkbook.catalog({purpose:'timed', subject});
    if (!Array.isArray(response?.questions) || response.hasMore || response.nextCursor || response.truncated ||
        response.totalCount > response.questions.length || response.available_count > response.questions.length)
      throw Error('incomplete_timed_catalog');
    const current = [];
    const versions = new Map();
    for (const q of response.questions) {
      if (q?.subject !== subject || q.answerType !== 'choice' || (member && q.sourceKind !== 'existing_print')) continue;
      if (!text(q.id) || !text(q.version) || !text(q.bookId)) continue;
      if (!member && !text(q.unitId)) continue;
      if (versions.has(q.id) && versions.get(q.id) !== q.version) throw Error('timed_version_changed');
      versions.set(q.id, q.version);
      const publicOriginalGroup = window.DSTimedOriginalGroups?.lookup?.(q);
      const verifiedOrigin = [q.originalGroupId, publicOriginalGroup, q.familyId, q.logicalFamily, q.originalKey].some(text);
      if (!member && !verifiedOrigin) {
        if (!window.DSTimedOriginalGroups) throw Error('missing_timed_original_groups');
        continue;
      }
      const aliases = member && Array.isArray(q.unitIds) ? q.unitIds.filter(text) : [];
      const permittedUnits = unique([q.unitId,...aliases].filter(text));
      current.push({...q, publicOriginalGroup, verifiedOrigin, permittedUnits, level:q.stage ?? q.level ?? ''});
    }
    await window.DSTimedCurriculum?.prepare?.(current);
    for (const q of current) {
      q.editionOriginGroup = window.DSTimedCurriculum?.originGroup?.(q);
      if (text(q.editionOriginGroup)) q.verifiedOrigin = true;
    }
    const groupOf = logicalItems(current);
    const pins = unitPins === undefined ? null : new Set(unitPins.map(p => tuple(p.id, p.version)));
    const native = [], outside = [];
    for (const q of current) {
      if ((scope.difficulty && q.difficulty !== scope.difficulty) || (scope.level && String(q.level) !== String(scope.level))) continue;
      if (!has(scope.typeIds, q.typeId)) continue;
      if (scope.bookId && !baseBooks.has(q.bookId)) {
        if (supplement && q.verifiedOrigin && text(q.unitId)) outside.push(q);
      } else if ((!scope.unitIds?.length || q.permittedUnits.some(id=>scope.unitIds.includes(id))) &&
                 (!pins || pins.has(tuple(q.id, q.version))) && (!baseFilter || baseFilter(q))) {
        native.push(q);
      }
    }
    // A selected portion of a server unit can contribute only its own proven
    // primary types; the remaining part of that broad unit cannot lend types.
    const permittedTypes = pins || baseFilter ? new Set(native.map(q => tuple(q.unitId, q.typeId))) : null;
    const links = outside.length && native.every(q => q.verifiedOrigin) ? linkedUnits(books, scope, permittedTypes, baseBooks) : new Set();
    const linked = outside.filter(q => links.has(tuple(q.bookId, q.unitId, q.typeId)));
    const rows = [], used = new Set(), levelCounts = {};
    for (const q of [...shuffled(native), ...shuffled(linked)]) {
      const group = groupOf(q);
      if (used.has(group)) continue;
      used.add(group);
      rows.push(q);
      const key = String(q.level);
      levelCounts[key] = (levelCounts[key] || 0) + 1;
    }
    const titleGroups = new Map();
    for (const q of current) {
      const id = titleId(q.bookId);
      if (!titleGroups.has(id)) titleGroups.set(id,new Set());
      titleGroups.get(id).add(groupOf(q));
    }
    const fullBooks = [...titleGroups].map(([id,groups])=>({id,count:groups.size}));
    const difficulties = {};
    for (const difficulty of ['쉬움','보통','어려움']) {
      difficulties[difficulty] = new Set(current.filter(q=>q.difficulty===difficulty).map(groupOf)).size;
    }
    const eligibleTitles = new Set(titleGroups.keys());
    if (!scope.bookId && !scope.difficulty && !scope.unitIds?.length && !scope.typeIds?.length) {
      for (const id of new Set(books.map(b=>titleId(b.id)))) {
        if (eligibleTitles.has(id)) continue;
        const members = new Set(books.filter(b=>titleId(b.id)===id).map(b=>b.id));
        const linked = linkedUnits(books, scope, null, members);
        if (current.some(q=>q.verifiedOrigin && linked.has(tuple(q.bookId,q.unitId,q.typeId)))) eligibleTitles.add(id);
      }
    }
    return {rows, totalCount:rows.length, levelCounts, inventory:inventory(current, groupOf), fullBooks,
      difficulties, eligibleTitles:[...eligibleTitles]};
  }

  function plan({scope, rows, count}) {
    if (!Array.isArray(rows) || !Number.isSafeInteger(count) || count < 1 || count > 25)
      throw Error('invalid_timed_count');
    const selected = rows.slice(0, count);
    const counts = new Map();
    for (const q of selected) counts.set(q.bookId, (counts.get(q.bookId) || 0) + 1);
    const selectionScope = {...scope, unitIds:[...(scope.unitIds || [])], typeIds:[...(scope.typeIds || [])]};
    if (scope.bookId && selected.some(q => q.bookId !== scope.bookId)) {
      if (counts.size === 1) selectionScope.bookId = selected[0].bookId;
      else delete selectionScope.bookId;
      selectionScope.unitIds = selected.every(q=>text(q.unitId)) ? unique(selected.map(q => q.unitId)) : [];
      // A native permit may have no registered primary type. Its pinned ID and
      // version stay compulsory even when the server cannot filter it by type.
      selectionScope.typeIds = selected.every(q => text(q.typeId)) ? unique(selected.map(q => q.typeId)) : [];
    }
    return {rows:selected, questionIds:selected.map(q => q.id), versions:selected.map(q => q.version),
      byBook:[...counts].map(([bookId, count]) => ({bookId, count})), selectionScope,
      availableCount:rows.length, shortfall:Math.max(0, count - selected.length)};
  }

  function matches(plan, questions, {guest = false} = {}) {
    if (!plan || plan.shortfall || !Array.isArray(questions) || questions.length !== plan.questionIds.length) return false;
    return questions.every((q, index) => {
      if (q?.id !== plan.questionIds[index] || q?.version !== plan.versions[index]) return false;
      if (!guest) return true;
      const expected = plan.rows[index];
      return q.subject === expected.subject && q.bookId === expected.bookId && q.unitId === expected.unitId &&
        (q.typeId ?? '') === (expected.typeId ?? '') && q.answerType === 'choice' &&
        (!plan.selectionScope.difficulty || q.difficulty === plan.selectionScope.difficulty) &&
        (!plan.selectionScope.level || String(q.stage ?? q.level ?? '') === String(plan.selectionScope.level));
    });
  }

  window.DSTimedQuestionSelection = Object.freeze({load, plan, matches});
})();
