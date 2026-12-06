/* 델타스킬 공용 로그인 조각 (1008) — 토큰은 늘 짝(ds_tk + ds_tk_ph)으로 다룬다. 빠뜨리면 파일럿 저장이 need_pin 으로 막힌다.
   쓰는 곳: / · /partners/ · /report/… 헤더(#authnav · #mauth) · /my/ · /auth/ · /pilot/ · /sol/
   DSAuth.get()/has()/phone() · set(token, phone) · clear() · logout() · requireLogin(next) · loginUrl(next, mode) · header() */
(function () {
  var API_PATH = '/functions/v1/api';
  var env = window.SiteEnvironment;
  var API = new URL(API_PATH, env?.config.apiOrigin || window.location.origin).href;
  function safeNext(n) { n = String(n || ""); return /^\/[A-Za-z0-9_\-./?#=&%]*$/.test(n) && n.indexOf("//") !== 0 ? n : "/my/"; }
  var signingOut = false;
  var lostAsk = {}, aliveAt = {};
  var logoutEpochKey = "ds_logout_epoch";
  var tabPrivateKeys = ["ds_order", "delta-pass-test-attempt", "ds_oauth", "ds_l2"];
  var memberKeys = ["ds_phone", "ds_students", "ds_subs", "ds_subid", "ds_pw_old", "ds_pin_short"];
  function clearTabData() {
    try { tabPrivateKeys.forEach(function (key) { sessionStorage.removeItem(key); }); } catch (e) {}
  }
  // Only an account-free marker is shared. Each tab owns its own order and OAuth state.
  function syncTabLogout() {
    try {
      var epoch = localStorage.getItem(logoutEpochKey);
      if (sessionStorage.getItem(logoutEpochKey) === epoch) return;
      clearTabData();
      if (epoch) sessionStorage.setItem(logoutEpochKey, epoch);
      else sessionStorage.removeItem(logoutEpochKey);
    } catch (e) {}
  }
  function recordLogout() {
    clearTabData();
    try { localStorage.setItem(logoutEpochKey, String(Date.now()) + "-" + Math.random()); } catch (e) {}
    syncTabLogout();
  }

  var A = {
    api: API,
    get: function () { try { return localStorage.getItem("ds_tk") || ""; } catch (e) { return ""; } },
    has: function () { return !!A.get(); },
    phone: function () { try { return localStorage.getItem("ds_tk_ph") || localStorage.getItem("ds_phone") || ""; } catch (e) { return ""; } },
    onChange: function (callback) {
      var previous = A.get();
      function check() {
        var current = A.get();
        if (current === previous) return;
        previous = current;
        callback(current);
      }
      window.addEventListener("ds-auth-change", check);
      window.addEventListener("storage", function (event) { if (event.key === "ds_tk" || event.key === null) check(); });
      window.addEventListener("pageshow", check);
    },
    set: function (t, ph) { try { localStorage.setItem("ds_tk", t); if (ph) { localStorage.setItem("ds_tk_ph", ph); localStorage.setItem("ds_phone", ph); } } catch (e) {} window.dispatchEvent(new Event("ds-auth-change")); },
    clear: function () { try { localStorage.removeItem("ds_tk"); localStorage.removeItem("ds_tk_ph"); sessionStorage.removeItem("ds_l2"); } catch (e) {} window.dispatchEvent(new Event("ds-auth-change")); },   /* ds_l2: 강사 페이지 값 — 로그아웃하면 이 탭에도 남기지 않는다 */
    /* 로그아웃 때만: 이 기기에 남긴 번호 · 이름 · 학원 · 기록표를 지운다(형 1105 — 공용 컴퓨터에서 다음 사람에게 보였다). 토큰이 풀렸을 뿐일 때(clear)는 남겨 다시 로그인을 쉽게 한다. */
    forget: function () { try { memberKeys.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} },
    /* H32(관문 86): 회원 api 401 하나로 토큰을 지우지 않는다. auth_verify 는 IP 시간 한도 · DB 오류에도 null → 401 을 내서
       한도에 걸린 실회원도 로그아웃되던 흠. 지우기 전에 /welcome-points(토큰 줄 SELECT 만 · 한도 밖)로 한 번 더 묻는다:
       401 unauthorized(없음 · 만료 · 철회)일 때만 잃은 토큰. 200 · 503 · 429 · 연결 실패 = 살아 있음(지우지 않음).
       같은 토큰 물음은 하나로 모으고, 살아 있으면 30초 기억한다(되풀이 부름 0). */
    lost: function (t) {
      t = t || A.get();
      if (!t) return Promise.resolve(true);
      if (aliveAt[t] && Date.now() - aliveAt[t] < 30000) return Promise.resolve(false);
      if (lostAsk[t]) return lostAsk[t];
      var ctrl = typeof AbortController === "function" ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 10000) : 0;
      var ask = env.request(API_PATH + "/welcome-points", { method: "GET", headers: { "Authorization": "Bearer " + t }, credentials: "omit", cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) {
          if (r.status !== 401) return false;
          return r.json().then(function (d) { return !!(d && d.ok === false && d.error === "unauthorized"); }, function () { return false; });
        }, function () { return false; })
        .then(function (gone) { clearTimeout(timer); delete lostAsk[t]; if (!gone) aliveAt[t] = Date.now(); return gone; });
      lostAsk[t] = ask;
      return ask;
    },
    /* 잃은 토큰일 때만 지운다(그새 다른 토큰으로 바뀌었으면 손대지 않음). 돌려주는 값 = 잃었는지. */
    clearIfLost: function (t) {
      t = t || A.get();
      return A.lost(t).then(function (gone) { if (gone && A.get() === t) A.clear(); return gone; });
    },
    loginUrl: function (next, mode) { return "/auth/?" + (mode ? "mode=" + mode + "&" : "") + "next=" + encodeURIComponent(safeNext(next || (location.pathname + location.search + location.hash))); },
    requireLogin: function (next) { if (A.has()) return true; location.replace(A.loginUrl(next)); return false; },
    /* 서버 토큰도 지운다(이 기기만). 서버가 안 받아도 로컬은 지운다. */
    logout: function () {
      var t = A.get();
      signingOut = true;
      A.forget();
      recordLogout();
      A.clear();
      signingOut = false;
      A.header();
      if (t) {
        try {
          env.request(API_PATH + "/logout", { method: "POST", headers: { "Authorization": "Bearer " + t, "Content-Type": "application/json" }, body: "{}", keepalive: true }).catch(function () {});
        } catch (e) {}
      }
      location.replace("/");
    },
    /* 헤더: #authnav(데스크톱 링크 묶음) · #mauth(모바일 단추) — 옛 인라인 조각과 같은 꼴 */
    header: function () {
      var n = document.getElementById("authnav"), on = A.has(), q = location.pathname.indexOf("/auth/") === 0 ? new URLSearchParams(location.search).get("next") : "", back = q || (n && n.dataset.next) || (location.pathname + location.search + location.hash);
      document.documentElement.classList.toggle("authed", on);
      function link(target, name, href, signOut) {
        target.textContent = name;
        target.href = href;
        target.classList.toggle("dsout", signOut);
        target.onclick = signOut ? function (event) {
          event.preventDefault();
          A.logout();
        } : null;
      }
      function slot(attribute) {
        var anchor = n.querySelector("[" + attribute + "]");
        if (!anchor) {
          anchor = document.createElement("a");
          anchor.setAttribute(attribute, "");
          n.appendChild(anchor);
        }
        return anchor;
      }
      if (n) {
        n.classList.add("ds-account-links");
        link(slot("data-account-primary"), on ? "로그아웃" : "로그인", on ? "#" : A.loginUrl(back), on);
        link(slot("data-account-secondary"), on ? "마이페이지" : "회원가입", on ? "/my/" : A.loginUrl(back, "signup"), false);
      }
      var mb = document.getElementById("mauth");
      if (mb) link(mb, on ? "로그아웃" : "로그인", on ? "#" : A.loginUrl(back), on);
    }
  };
  syncTabLogout();
  window.addEventListener("pageshow", syncTabLogout);
  window.addEventListener("storage", function (event) {
    if (event.storageArea !== localStorage) return;
    if (event.key === logoutEpochKey || event.key === null) syncTabLogout();
    if (event.key === "ds_tk" && event.oldValue && !event.newValue) clearTabData();
  });
  window.DSAuth = A;
  var leaveOnLogout = document.querySelector("[data-logout-next]");
  if (leaveOnLogout) {
    A.onChange(function (token) {
      if (!token && !signingOut) location.replace(safeNext(leaveOnLogout.dataset.logoutNext));
    });
  }
  if (document.getElementById("authnav") || document.getElementById("mauth")) {
    A.header();
    window.addEventListener("pageshow", function (event) { if (event.persisted) A.header(); });
    window.addEventListener("storage", function (event) { if (event.key === "ds_tk" || event.key === null) A.header(); });
  }
  // Individual terms notice. Confirmation is a receipt, never agreement to a new contract.
  (function memberTermsNotice() {
    if (!env?.config.enableTermsReceipt || location.origin !== env.config.siteOrigin) return;
    var dialog = null, generation = 0, current = '', busy = false;
    var noticeId = 'terms-20270101', previousFocus = null;
    function tokenDigest(token) {
      return crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)).then(function(b) {
        return Array.from(new Uint8Array(b)).map(function(n) { return n.toString(16).padStart(2, '0'); }).join('');
      });
    }
    function remove() { if(dialog) dialog.remove(); dialog=null; busy=false; }
    function same(token,epoch) { return epoch===generation && A.get()===token; }
    async function ask(token, action) {
      var controller = new AbortController(), timer = setTimeout(function(){controller.abort();},10000);
      try {
        var response = await env.request(API_PATH+'/member-notice', {method:action?'POST':'GET',
          headers:Object.assign({'Authorization':'Bearer '+token}, action?{'Content-Type':'application/json'}:{}),
          body:action?JSON.stringify({action:action}):undefined,credentials:'omit',cache:'no-store',signal:controller.signal});
        var data=await response.json();
        if(!response.ok || data.ok!==true || data.notice_id!==noticeId) throw new Error('notice_unavailable');
        return data;
      } finally { clearTimeout(timer); }
    }
    function element(tag,text) { var el=document.createElement(tag); if(text)el.textContent=text; return el; }
    async function check() {
      var token=A.get(); if(token===current)return;
      current=token; var epoch=++generation; remove();
      if(!token || Date.now()>=Date.parse('2027-01-01T00:00:00+09:00')) return;
      try {
        var digest=await tokenDigest(token), key='ds_notice_later_'+noticeId;
        try { if(localStorage.getItem(key)===digest)return; } catch(_) {}
        var data=await ask(token);
        if(!same(token,epoch) || !data.show)return;
        var box=element('dialog'); box.setAttribute('aria-labelledby','ds-notice-title');
        box.style.cssText='max-width:32rem;width:calc(100% - 3rem);border:1px solid #d5d5df;border-radius:14px;padding:24px;color:#222;background:#fff;font:inherit;line-height:1.7;box-sizing:border-box';
        var title=element('h2','이용약관 개정 안내 — 2027년 1월 1일부터 달라지는 점'); title.id='ds-notice-title'; title.style.cssText='font-size:1.2rem;margin:0 0 12px'; box.appendChild(title);
        ['2026년 11월 29일에 알려 드린 이용약관 개정 가운데, 12월 27일까지 가입하신 회원께 걸리는 부분이 2027년 1월 1일 0시(한국시간)부터 시행됩니다. ⑴ 포인트로 파일을 살 수 없고(파일은 캐시로만) ⑵ 프린트 값이 1벌 1,000P 로 정해지며 ⑶ 거짓 정보나 여러 계정으로 받은 전환 포인트는 소명 기회를 드린 뒤 거두거나 이용을 제한할 수 있습니다.',
         '12월 27일까지 가입하신 회원의 무료 기간 포인트(50,000P)는 액수 · 쓰는 곳 · 소멸 때(2026년 12월 31일 23시 59분)가 바뀌지 않습니다.',
         '전문은 공지(/notice/) · 이용약관 부칙(/terms/) · 신구 비교표(/terms/compare-20261129/)에서 보실 수 있습니다.',
         '동의하지 않으시면 2026년 12월 31일까지 이용 계약을 해지하고 남은 캐시와 결제의 환불을 청구하실 수 있습니다.'].forEach(function(text){box.appendChild(element('p',text));});
        var links=element('p'); [['공고 보기','/notice/'],['이용약관 부칙','/terms/'],['신구 비교표','/terms/compare-20261129/']].forEach(function(item){var link=element('a',item[0]);link.href=item[1];link.target='_blank';link.rel='noopener';link.style.marginRight='16px';links.appendChild(link);});box.appendChild(links);
        var status=element('p');status.setAttribute('role','status');box.appendChild(status);
        var later=element('button','나중에'), confirm=element('button','확인했습니다');
        later.type=confirm.type='button';later.style.marginRight='12px';box.append(later,confirm);
        async function act(action) {
          if(busy || !same(token,epoch))return;busy=true;later.disabled=confirm.disabled=true;
          try {
            var saved=action==='later'?null:await ask(token,action); if(!same(token,epoch))return;
            if(action==='confirm' && saved.eligible && !saved.acknowledged) throw new Error('not_saved');
            if(action==='later')try{localStorage.setItem(key,digest);}catch(_){}
            remove(); if(previousFocus && previousFocus.isConnected)previousFocus.focus();
          } catch(_) {if(same(token,epoch)){status.textContent='확인 기록을 저장하지 못했습니다. 다시 눌러 주세요.';busy=false;later.disabled=confirm.disabled=false;}}
        }
        later.onclick=function(){act('later');};confirm.onclick=function(){act('confirm');};
        box.addEventListener('cancel',function(event){event.preventDefault();act('later');});
        dialog=box;previousFocus=document.activeElement;document.body.appendChild(box);box.showModal();confirm.focus();
        ask(token,'viewed').catch(function(){if(same(token,epoch)&&dialog)status.textContent='표시 기록을 저장하지 못했습니다. 확인 또는 나중에를 눌러 다시 저장해 주세요.';});
      } catch(_) { /* Notice failure never clears a valid session or blocks customer work. */ }
    }
    A.onChange(check);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',check,{once:true});else check();
  })();
})();

