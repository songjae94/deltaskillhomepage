(() => {
  const at = (/\/work\/(hq|all|board|prod|log)\b/.exec(location.pathname) || [])[1], h = location.hash.slice(1), q = new URLSearchParams(location.search);
  if (q.get('only') === 'judge') return location.replace('/work/?only=judge');
  const keep = q.get('as') ? '?as=' + encodeURIComponent(q.get('as')) : '', top = {hq: 'today', all: 'tasks', board: 'workers', prod: 'line', log: 'records/access'}[at];
  location.replace('/work/' + keep + '#/' + (!h ? top || 'today' : at === 'hq' ? 'old/' + h : 'old/work/' + at + '?' + h));
})();
