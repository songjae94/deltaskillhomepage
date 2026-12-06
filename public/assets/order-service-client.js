/* Existing order UI contract routed through the explicit environment adapter. */
(()=>{'use strict';
 const methods=new Set(['order-lookup','download-url']);
 function available(){return !!window.SiteEnvironment&&typeof window.SiteEnvironment.request==='function';}
 async function call(name,body){
  if(!available()||!methods.has(name))return {ok:false,error:'server'};
  if(!body||typeof body.email!=='string'||typeof body.orderId!=='string')return {ok:false,error:'bad_request'};
  if(name==='download-url'&&typeof body.fileId!=='string')return {ok:false,error:'bad_file'};
  const input={email:body.email,orderId:body.orderId};if(name==='download-url')input.fileId=body.fileId;
  try{
   const response=await window.SiteEnvironment.request('/functions/v1/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)});
   const result=await response.json();
   if(!response.ok)return {ok:false,error:typeof result?.error==='string'?result.error:'server'};
   if(!result||typeof result!=='object')return {ok:false,error:'server'};
   if(name==='order-lookup'&&result.ok&&(!result.order||result.order.orderId!==input.orderId))return {ok:false,error:'server'};
   if(name==='download-url'&&result.ok){
    const config=window.SiteEnvironment.config,target=new URL(result.url,location.origin);
    const trial=config.environment==='dev'||config.profile==='g3-full-review';
    const allowed=trial ? target.origin===location.origin && target.pathname==='/__local-study/sample.pdf' && !target.search && !target.hash
                        : target.protocol==='https:' && target.origin===config.storageOrigin && target.pathname.startsWith('/storage/v1/object/sign/');
    if(!allowed||target.username||target.password)return {ok:false,error:'server'};
   }
   return result;
  }catch{return {ok:false,error:'network'};}
 }
 Object.defineProperty(window,'OrderServiceClient',{value:Object.freeze({available,call}),writable:false,configurable:false});
})();
