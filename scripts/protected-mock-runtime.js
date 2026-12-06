(()=>{'use strict';
 const config=Object.freeze(/* MOCK_CONFIG */ null);
 const here=new URL(location.href);
 if(config.localMock ? !['127.0.0.1','localhost','[::1]'].includes(here.hostname) : !config.allowedPageOrigins.includes(here.origin))throw Error('Mock origin mismatch');
 async function request(path,options={}){
  if(options.method!=='POST')return Response.json({ok:false,error:'bad_request'},{status:400});
  let input;try{input=JSON.parse(options.body);}catch{return Response.json({ok:false,error:'bad_request'},{status:400});}
  if(!input||typeof input!=='object'||Array.isArray(input))return Response.json({ok:false,error:'bad_request'},{status:400});
  const states=['paid','expired','refunded','pending'];
  const state=states.find(s=>input.orderId==='fixture-'+s);
  if(input.email!=='owner@example.invalid'||!state)return Response.json({ok:false,error:'not_found'},{status:404});
  if(path==='/functions/v1/order-lookup')return Response.json({ok:true,order:{orderId:input.orderId,orderName:'합성 교재',amount:100,status:state==='refunded'?'canceled':state==='pending'?'ready':'paid',mode:'mock',files:[{id:'fixture-file',title:'합성 파일',ready:true}]}});
  if(path==='/functions/v1/download-url'){
   if(input.fileId!=='fixture-file')return Response.json({ok:false,error:'bad_file'},{status:400});
   if(state!=='paid')return Response.json({ok:false,error:state==='expired'?'expired':state==='refunded'?'canceled':'not_paid'},{status:403});
   return Response.json({ok:true,url:'/_test-assets/fixture.txt'});
  }
  return Response.json({ok:false,error:'bad_request'},{status:400});
 }
 Object.defineProperty(window,'SiteEnvironment',{value:Object.freeze({config,request}),writable:false,configurable:false});
})();
