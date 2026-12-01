// Read-only guest previews share the same registered question IDs as member study.
(() => {
  'use strict';
  const endpoint = 'https://cvlrphtupjmaefahodgz.supabase.co/functions/v1/guest-workbook';
  const catalogs = new Map();
  // Availability comes from the current server gate, including the first catalog response.
  async function request(action, args, member = false, options) {
    const headers = {'Content-Type':'application/json'};
    if (member) {
      const token = window.DSAuth?.get?.();
      if (!token) throw Object.assign(Error('login_required'), {status:401, code:'login_required'});
      headers.Authorization = 'Bearer ' + token;
    }
    const response = await fetch(endpoint, {method:'POST', headers, credentials:'omit', priority:options?.priority,
      body:JSON.stringify({...args, action}), signal:AbortSignal.timeout(30000)});
    const result = await response.json();
    if (!response.ok) throw Object.assign(Error(result.error || 'service_unavailable'), {status:response.status, code:result.error});
    return result;
  }
  function catalog(args, options) {
    const key = JSON.stringify(args);
    const hit = catalogs.get(key);
    if (!options?.force && hit && Date.now() < hit.expires) return hit.result;
    const result = request('catalog',args,false,options);
    catalogs.set(key, {result, expires:Date.now()+(args?.summaryOnly?12000:180000)});
    if (args?.summaryOnly) result.then(() => { if (catalogs.get(key)?.result === result) catalogs.delete(key); }, () => {});
    result.catch(() => { if (catalogs.get(key)?.result === result) catalogs.delete(key); });
    if (catalogs.size > 48) catalogs.delete(catalogs.keys().next().value);
    return result;
  }
  window.DSGuestWorkbook = {
    catalog, draw:(args,options) => request('draw',args,false,options), grade:args => request('grade',args,true),
    previewSolutions:args => request('previewSolutions',args),
    printQuote:args => request('printQuote',args,true), printConfirm:args => request('printConfirm',args,true)
  };
})();
