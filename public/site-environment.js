(() => {
  "use strict";
  const config = Object.freeze({"environment":"preview","profile":"g3-full-review","siteOrigin":"https://g3-full-review.deltaskill-home.pages.dev","allowedPageOrigins":["https://g3-full-review.deltaskill-home.pages.dev"],"paymentMode":"mock"});
  const dev = config.environment === "dev";
  const here = new URL(window.location.href);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(here.hostname);
  if (dev ? !local || !["http:", "https:"].includes(here.protocol) : !config.allowedPageOrigins.includes(here.origin)) {
    throw new Error("Environment origin mismatch");
  }

  if (!dev) Object.freeze(config.allowedPageOrigins);
  const immutablePreview = !dev && here.origin !== config.siteOrigin;
  if (immutablePreview) {
    const meta = window.document.createElement("meta");
    meta.httpEquiv = "Content-Security-Policy";
    meta.content = "connect-src 'self'; form-action 'none'; frame-src 'none'";
    window.document.head.appendChild(meta);
  }
  function openCanonical() {
    if (!immutablePreview) return false;
    const target = new URL(config.siteOrigin);
    target.pathname = here.pathname;
    // Never forward callback queries, hash tokens or an in-flight write.
    window.location.replace(target.href);
    return true;
  }

    // The mock lives entirely in this document. No network or persisted customer records.
  const orders = new Map();
  // An explicit preview fixture. Never send credentials, order numbers or member details over the network.
  async function reviewContract(route, options) {
    const path = route.split('?')[0];
    const method = (options.method || 'GET').toUpperCase();
    let body = {};
    try { body = options.body ? JSON.parse(options.body) : {}; } catch { return Response.json({ok:false,error:'bad_request'},{status:400}); }
    const reply=(data,status=200)=>Response.json(data,{status});
    const denied=()=>reply({ok:false,error:'not_found'},404);
    const member = new Headers(options.headers).get('Authorization') === 'Bearer local-review-member';
    if (path === '/functions/v1/api/login' && method === 'POST') {
      const trialPhone='010'+'0000'+'0000';
      if (body.phone!==trialPhone || body.pin!=='482619')return reply({ok:false,error:'bad_login'},401);
      return reply({ok:true,token:'local-review-member'});
    }
    if (path === '/functions/v1/api/logout')return reply({ok:true});
    if (path === '/functions/v1/api/me' || path === '/functions/v1/api/profile') {
      if (!member)return reply({ok:false,error:'unauthorized'},401);
      if (method!=='GET')return reply({ok:false,error:'fixture_read_only'},405);
      return reply({ok:true,role:'student',name:'합성 시험 회원',profile:{name:'합성 시험 회원',role:'student'}});
    }
    if (path === '/functions/v1/api/history')return member ? reply({ok:true,items:[]}) : reply({ok:false,error:'unauthorized'},401);
    if (path === '/functions/v1/member-library') {
      if (!member)return reply({ok:false,error:'unauthorized'},401);
      if (body.action==='textbooks') return reply({ok:true,names:{}});
      return reply({ok:true,items:[],orders:[],files:[]});
    }
    if (path === '/functions/v1/order-lookup' || path === '/functions/v1/download-url') {
      if (method!=='POST')return reply({ok:false,error:'method_not_allowed'},405);
      const state=['paid','refunded','pending','expired'].find(s=>body.orderId==='fixture-'+s);
      if (body.email!=='owner@example.invalid' || !state)return denied();
      if(path.endsWith('/order-lookup'))return reply({ok:true,order:{orderId:body.orderId,orderName:'합성 시험 자료',amount:100,status:state==='refunded'?'canceled':state==='pending'?'ready':'paid',mode:'mock',files:[{id:'fixture-file',title:'합성 PDF',ready:true}]}});
      if(body.fileId!=='fixture-file')return denied();
      if(state!=='paid')return reply({ok:false,error:state==='expired'?'expired':state==='refunded'?'canceled':'not_paid'},403);
      return reply({ok:true,url:'/__local-study/sample.pdf'});
    }
    return null;
  }

  async function mock(route, options) {
    const fixed=await reviewContract(route,options); if(fixed)return fixed;
    const method = (options.method || "GET").toUpperCase();
    if (route === "/catalog" && method === "GET") {
      return Response.json([{ id: "fixture-book", title: "합성 교재" }]);
    }
    if (route === "/orders" && method === "POST") {
      const input = JSON.parse(options.body || "{}");
      if (input.item !== "fixture-book" || typeof input.request !== "string" || !input.request) {
        return Response.json({ error: "invalid fixture" }, { status: 400 });
      }
      if (!orders.has(input.request)) orders.set(input.request, { id: "fixture-order-" + (orders.size + 1), state: "simulated" });
      return Response.json(orders.get(input.request));
    }
    return Response.json({ error: "unknown fixture" }, { status: 404 });
  }



  function routePath(value) {
    if (typeof value !== "string" || !/^\/(?!\/)[A-Za-z0-9_/-]*(?:\?[A-Za-z0-9_=&%.-]*)?$/.test(value) || value.split("/").some(part => part === "..")) {
      throw new Error("Expected a relative service path");
    }
    return value;
  }
  async function request(path, options = {}) {
    const route = routePath(path);
    if (dev || config.profile === "g3-full-review") return mock(route, options);
    if (openCanonical()) throw new Error("Continue on the canonical preview origin");
    const headers = new Headers(options.headers);
    headers.set("apikey", config.dbPublicKey);
    return window.fetch(new URL(route, config.apiOrigin), {
      ...options, headers, mode: "cors", redirect: "error", credentials: "omit",
    });
  }
  Object.defineProperty(window, "SiteEnvironment", {
    value: Object.freeze({ config, request, openCanonical }), configurable: false, writable: false,
  });
})();
