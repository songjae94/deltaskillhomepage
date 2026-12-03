import {createHandler} from './core.mjs';
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const base=Deno.env.get('SUPABASE_URL')+'/storage/v1/object/authenticated/theory-review-1203/';
async function read(path:string){const r=await fetch(base+path,{headers:{apikey:secret,Authorization:'Bearer '+secret},cache:'no-store'});if(!r.ok)throw Error('storage');return r;}
Deno.serve(createHandler({secret,readManifest:async()=>await (await read('manifest.json')).json(),readPdf:async(sha:string)=>await (await read('pdfs/'+sha+'.pdf')).arrayBuffer()}));
