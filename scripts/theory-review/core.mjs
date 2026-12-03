// Existing reviewer HMAC format; no passwords, tokens or source materials in source.
const enc=new TextEncoder();
async function sign(key,text){const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(text)));}
export async function tokenKey(secret){return [...await sign(secret,'item-judge-token-v1')].map(b=>b.toString(16).padStart(2,'0')).join('');}
export async function readReviewer(secret,token,now=Date.now()){
 if(typeof token!=='string'||token.length>600)return null;
 const parts=token.split('.');if(parts.length!==2)return null;
 const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 try{const sig=decode(parts[1]),expected=await sign(await tokenKey(secret),'tk:'+parts[0]);if(sig.length!==expected.length)return null;let diff=0;sig.forEach((x,i)=>diff|=x^expected[i]);if(diff)return null;
 const p=JSON.parse(new TextDecoder().decode(decode(parts[0])));return Number.isFinite(p.e)&&p.e>now&&typeof p.r==='string'&&p.r.trim().length>0&&p.r.length<=20&&!/[<>"'`\\]/.test(p.r)?{reviewer:p.r,exp:p.e}:null;
 }catch{return null;}
}
export const publicItem=({id,order_id,subject,unit,work_date,edition,manuscript_edition,branch,print_revision,storage_date,role,status,preferred,sha256})=>({id,order_id,subject,unit,work_date,edition,manuscript_edition,branch,print_revision,storage_date,role,status,preferred,sha256});
export function createHandler({secret,readManifest,readPdf,now=Date.now}){
 const origins=['https://www.deltaskill.co.kr','https://deltaskill.co.kr'];
 return async req=>{
 const origin=req.headers.get('origin');const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',...(origins.includes(origin)?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}:{})};
 const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:{...headers,'Content-Type':'application/json'}});
 if(origin&&!origins.includes(origin))return json({error:'origin'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return json({error:'method'},405);
 if(!await readReviewer(secret,(req.headers.get('authorization')||'').replace(/^Bearer\s+/i,''),now()))return json({error:'auth'},401);
 try{
 const text=await req.text();if(text.length>2048)return json({error:'size'},413);
 let b;try{b=JSON.parse(text);}catch{return json({error:'json'},400);}
 if(!['list','pdf'].includes(b?.action))return json({error:'action'},400);
 const m=await readManifest();
 if(b.action==='list')return json({items:m.items.map(publicItem),unlinked:m.unlinked,request_id:m.request_id});
 const row=m.items.find(x=>x.id===b.id);if(!row||!/^[a-f0-9]{64}$/.test(row.sha256))return json({error:'not_found'},404);
 const bytes=await readPdf(row.sha256);if(!bytes)return json({error:'not_found'},404);
 const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');if(sha!==row.sha256)return json({error:'integrity'},503);
 return new Response(bytes,{headers:{...headers,'Content-Type':'application/pdf','Content-Disposition':'inline; filename="theory-review.pdf"'}});
 }catch{return json({error:'unavailable'},503);}
 };
}
