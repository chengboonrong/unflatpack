(() => {
  const MAX_PHOTOS = 12;
  const SUPABASE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm";
  const MARK = '<script type="application/json" id="guide-data">null</script>';
  const I18N = {
    zh: {
      other: "English", name: "照着装",
      h1: "把纸质组装说明书，变成会动的手机教程",
      lead: "拍下说明书的每一页，就能得到一份在手机上好用的教程：每一步都有动画，演示零件怎么装到一起，配上中英文说明和这一步要用的零件。",
      example: "看 AI 生成的示例",
      demo: "看手工绘制的动画演示",
      email: "邮箱", s1: "选择生成方式", provider: "AI 服务", account: "登录并使用教程次数", key: "API 密钥",
      keyInfo: "浏览器直接将密钥和照片发送给所选服务。本站不接收密钥和照片。费用由服务商收取，无需登录或消耗教程次数。",
      e_key: "请检查所选服务、API 密钥、模型权限和余额。", s1p: "我们会把登录链接发到你的邮箱。第一份教程免费。", s1b: "发送登录链接",
      sent: (e) => `登录链接已发到 ${e}，请查收邮件。`, who: (e) => `已登录：${e}`, credits: (n) => `还可以做 ${n} 份教程`,
      buy: "购买教程次数", pack: (n, p) => `${n} 份教程 · ${p}`, signout: "退出登录",
      uses: "每做一份用掉 1 次；没做成会退回。", paying: "已收到付款，正在更新次数…",
      s2: "拍下说明书的每一页", s2p: "把纸摊平，整页拍进去，光线要亮。最多 12\u00a0张。", add: "添加照片", preparing: "正在处理照片…",
      remove: (n) => `删除第 ${n} 张`, page: (n) => `第 ${n} 张`,
      s3: "生成教程", s3p: "生成一次需要几分钟，期间请不要关掉这个页面。", make: "生成教程",
      busy: "正在读说明书…", model: "模型", dflt: "（默认）",
      r: "你的教程", download: "下载教程", again: "重新开始",
      rp: "下载的是一个 HTML 文件，手机和电脑都能直接打开，也可以放到你的网站上分享给买家。",
      privacy: () => `只上传你有权分享的说明书。照片会发送给${{ gemini: " Google Gemini ", claude: " Anthropic 的 Claude ", openai: " OpenAI 的 GPT " }[provider.value || ai] || " AI 服务"}来生成教程，本站不保存照片。`,
      e_auth: "登录已失效，请重新登录。", e_credits: "教程次数用完了，购买后可继续。", e_limit: "今天做的教程已达上限，请明天再试。",
      e_pack: "这个套餐已不可用，请选择其他套餐。", e_email: "请输入有效的邮箱地址。", e_photos: "照片没能读取，请重新选择。", e_many: "最多 12 张照片，多出的没有加入。",
      e_bad: "有照片无法读取，已跳过。请用 JPG 或 PNG 照片。", e_busy: "服务现在太忙，请过几分钟再试。", e_mails: "登录邮件发得太多了，请过一会儿再试。", e_model: "这个模型现在不能用了，已换回默认模型，请再试一次。",
      e_declined: "这些照片没能处理。请换几张清楚的说明书照片再试。", e_not_manual: "这些照片看起来不像组装说明书。",
      e_server: "服务暂时不可用，请稍后再试。", e_failed: "出了点问题，没能生成教程。请再试一次。",
    },
    en: {
      other: "中文", name: "Follow Along",
      h1: "Turn a paper assembly manual into an animated phone guide",
      lead: "Photograph each page of the manual and get a guide that works on a phone: every step animated, with the parts going together, words in Chinese and English, and the parts that step needs.",
      example: "See an AI-made example",
      demo: "Hand-built animated demo (Chinese)",
      email: "Email address", s1: "Choose how to make your guide", provider: "AI service", account: "Sign in and use credits", key: "API key",
      keyInfo: "Your browser sends your key and photos directly to the selected provider. This site never receives them. Your provider bills you directly. No sign-in or guide credits needed.",
      e_key: "Check your provider, API key, model access and billing balance.", s1p: "We'll email you a sign-in link. Your first guide is free.", s1b: "Email me a link",
      sent: (e) => `Check ${e} for the sign-in link.`, who: (e) => `Signed in as ${e}`, credits: (n) => (n === 1 ? "1 guide left" : `${n} guides left`),
      buy: "Buy guides", pack: (n, p) => `${n} guides · ${p}`, signout: "Sign out",
      uses: "Each guide uses 1. If no guide is made, you get it back.", paying: "Payment received. Updating your balance…",
      s2: "Photograph every page", s2p: "Lay each page flat, fit the whole page in, and use good light. Up to 12\u00a0photos.", add: "Add photos", preparing: "Preparing photos…",
      remove: (n) => `Remove photo ${n}`, page: (n) => `Photo ${n}`,
      s3: "Make the guide", s3p: "It takes a few minutes. Keep this page open until it's done.", make: "Make guide",
      busy: "Reading the manual…", model: "Model", dflt: " (default)",
      r: "Your guide", download: "Download guide", again: "Start over",
      rp: "The download is a single HTML file. It opens on any phone or computer, and you can put it on your website for your buyers.",
      privacy: () => `Only upload manuals you have the right to share. Photos are sent to ${{ gemini: "Google Gemini", claude: "Anthropic's Claude", openai: "OpenAI's GPT" }[provider.value || ai] || "an AI service"} to make the guide; this site doesn't keep them.`,
      e_auth: "You've been signed out. Sign in again.", e_credits: "You have no guides left. Buy more to continue.",
      e_limit: "That's the most guides for one day. Try again tomorrow.", e_pack: "That pack isn't available any more. Choose another.",
      e_email: "Enter a valid email address.", e_photos: "The photos couldn't be read. Choose them again.",
      e_many: "Up to 12 photos; the extra ones weren't added.", e_bad: "Some photos couldn't be read and were skipped. Use JPG or PNG photos.",
      e_busy: "The service is busy. Try again in a few minutes.", e_mails: "Too many sign-in emails were sent. Try again later.", e_model: "That model isn't available any more; the default is selected now. Try again.", e_declined: "These photos couldn't be processed. Try clearer photos of the manual.",
      e_not_manual: "These photos don't look like an assembly manual.", e_server: "The service isn't available right now. Try again later.",
      e_failed: "Something went wrong and no guide was made. Try again.",
    },
  };

  const $ = (s) => document.querySelector(s);
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch {} };
  let lang = keep("mg-lang") || keep("guide-lang") || (/^zh/i.test(navigator.language) ? "zh" : "en");
  const provider = $("[data-provider]"), key = $("[data-key]");
  let ai = ""; // which AI the server uses, named in the privacy line
  let models = [], model = keep("mg-model") || ""; // the models the server allows; the first is its default
  let sb = null, me = null, packs = [], sentTo = "", paying = false, down = false; // Supabase client, { email, credits } when signed in, Stripe packs
  let known = false; // the first sign-in check has settled; until then step 1 shows neither form nor account
  let busy = false, preparing = false, html = "", title = "", started = 0, timer = 0;
  const photos = [];
  const t = (k, ...a) => { const s = I18N[lang][k]; return typeof s === "function" ? s(...a) : s; };

  function err(where, key) {
    const p = $(`[data-err="${where}"]`);
    p.dataset.errKey = key || "";
    p.hidden = !key;
    p.textContent = key ? t(key) || t("e_failed") : "";
  }

  function paint() {
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : "en";
    document.title = `${t("name")} · ${I18N[lang === "zh" ? "en" : "zh"].name}`;
    for (const e of document.querySelectorAll("[data-i18n]")) e.textContent = t(e.dataset.i18n);
    for (const e of document.querySelectorAll("[data-i18n-label]")) e.setAttribute("aria-label", t(e.dataset.i18nLabel));
    for (const e of document.querySelectorAll("[data-i18n-title]")) e.title = t(e.dataset.i18nTitle);
    $("[data-lang]").textContent = t("other");
    $("[data-lang]").lang = lang === "zh" ? "en" : "zh-Hans";
    $("[data-email]").placeholder = "name@example.com";
    $("[data-personal]").hidden = !provider.value;
    $('[data-i18n="uses"]').hidden = !!provider.value;
    $("[data-modelpick]").hidden = !!provider.value || models.length < 2;
    $("[data-model]").replaceChildren(...models.map((m, i) => new Option(m + (i ? "" : t("dflt")), m, false, m === model)));
    for (const p of document.querySelectorAll("[data-err]")) if (p.dataset.errKey) p.textContent = t(p.dataset.errKey) || t("e_failed");
    thumbs();
    packBtns();
    $("[data-busy]").replaceChildren(); // re-say "busy" in the new language
    state();
  }

  function state() {
    $("[data-signin]").hidden = !!provider.value || !known || !!me;
    $("[data-sent]").hidden = !sentTo;
    $("[data-sent]").textContent = sentTo ? t("sent", sentTo) : "";
    $("[data-account]").hidden = !!provider.value || !me;
    $("[data-who]").textContent = me ? t("who", me.email) : "";
    $("[data-credits]").textContent = me ? t("credits", me.credits) : "";
    $("[data-buy]").hidden = $("[data-packs]").hidden = !packs.length; // Stripe unreachable: sell nothing, the rest still works
    $("[data-paying]").hidden = !paying;
    $("[data-paying]").textContent = paying ? t("paying") : "";
    $("[data-make]").disabled = busy || preparing || !photos.length || (provider.value ? !key.value.trim() : !me || me.credits < 1);
    provider.disabled = key.disabled = busy;
    $("[data-file]").disabled = busy || preparing;
    $("[data-prep]").hidden = !preparing;
    $("[data-prep]").textContent = preparing ? t("preparing") : "";
    $("[data-model]").disabled = busy;
    $("[data-busy]").hidden = !busy;
    // The status line is announced once; only the clock ticks, hidden from screen readers so it isn't read out every second.
    const b = $("[data-busy]");
    if (!busy) return b.replaceChildren();
    if (!b.firstChild) b.append(t("busy"), Object.assign(document.createElement("span"), { className: "d", ariaHidden: "true" }));
    const s = Math.floor((Date.now() - started) / 1000);
    b.lastChild.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function thumbs() {
    $("[data-thumbs]").replaceChildren(...photos.map((p, k) => {
      const li = document.createElement("li");
      const img = Object.assign(document.createElement("img"), { src: p.url, alt: t("page", k + 1) });
      const pg = Object.assign(document.createElement("span"), { className: "pg d", textContent: String(k + 1) });
      const x = Object.assign(document.createElement("button"), { type: "button", className: "x", disabled: busy });
      x.setAttribute("aria-label", t("remove", k + 1));
      x.innerHTML = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
      x.onclick = () => {
        URL.revokeObjectURL(p.url);
        photos.splice(k, 1);
        if ($('[data-err="photos"]').dataset.errKey === "e_many" && photos.length < MAX_PHOTOS) err("photos");
        thumbs();
        state();
        const btns = document.querySelectorAll("[data-thumbs] .x");
        (btns[Math.min(k, btns.length - 1)] || $("[data-file]")).focus();
      };
      li.append(img, pg, x);
      return li;
    }));
  }

  async function api(path, body) {
    const session = sb && (await sb.auth.getSession()).data.session;
    let r;
    try {
      r = await fetch(path, { redirect: "error", method: body ? "POST" : "GET", headers: { ...(body && { "content-type": "application/json" }), ...(session && { authorization: `Bearer ${session.access_token}` }) }, body: body && JSON.stringify(body) });
    } catch {
      throw new Error("failed");
    }
    let j = {};
    try { j = await r.json(); } catch {}
    if (!r.ok) {
      if (j.error === "auth") { me = null; signOut(); err("auth", "e_auth"); state(); }
      throw new Error(j.error || ([404, 405, 501].includes(r.status) ? "server" : "failed")); // no AI service behind this host, e.g. the static Vercel copy
    }
    return j;
  }

  async function refreshMe() {
    if (!sb) return;
    if (!(await sb.auth.getSession()).data.session) me = null;
    else {
      try { me = await api("/api/me"); sentTo = ""; } catch (x) { if (!me && x.message !== "auth") err("auth", `e_${x.message}`); }
    }
    known = true;
    state();
  }

  function packBtns() {
    const fmt = (p) => new Intl.NumberFormat(lang, { style: "currency", currency: p.currency.toUpperCase() }).format(p.amount / 100);
    $("[data-packs]").replaceChildren(...packs.map((p) => {
      const b = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: t("pack", p.credits, fmt(p)) });
      b.onclick = async () => {
        b.disabled = true; err("auth");
        try {
          const { url } = await api("/api/checkout", { pack: p.id });
          try { sessionStorage.setItem(BEFORE, String(me.credits)); } catch {}
          location.href = url;
        } catch (x) { if (x.message !== "auth") err("auth", `e_${x.message}`); b.disabled = false; }
      };
      return b;
    }));
  }

  // Back from Stripe the webhook may land a moment after the redirect: poll until the balance rises above
  // what it was when the maker left for Stripe. Without that number (another tab, storage blocked), read it once.
  const BEFORE = "mg-before-pay";
  async function settle() {
    let before = null;
    try { before = sessionStorage.getItem(BEFORE); sessionStorage.removeItem(BEFORE); } catch {}
    paying = true; state();
    await refreshMe();
    for (let i = 0; before !== null && me && me.credits <= Number(before) && i < 10; i++) { await new Promise((ok) => setTimeout(ok, 2000)); await refreshMe(); }
    paying = false; state();
    history.replaceState(null, "", "/");
  }

  const decode = async (src) => { const img = new Image(); img.src = src; await img.decode(); return img; };
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
  const jpeg = (c, q) => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", q));
  const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });

  // The model reads up to 2576 px on the long edge and about 3.75 MP; staying inside means it sees the whole photo, not a downscaled copy.
  async function prep(file) {
    const src = URL.createObjectURL(file);
    try {
      const img = await decode(src);
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      const s = Math.min(1, 2560 / Math.max(w0, h0), Math.sqrt(3.6e6 / (w0 * h0)));
      const w = Math.round(w0 * s), h = Math.round(h0 * s);
      const c = canvas(w, h);
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      const blob = await jpeg(c, 0.85);
      c.width = c.height = 0;
      return { blob, url: URL.createObjectURL(blob), w, h };
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  async function build(g) {
    const tpl = await (await fetch("guide.html", { cache: "no-store" })).text();
    if (!tpl.includes(MARK)) throw new Error("failed");
    const data = JSON.stringify(g).replace(/</g, "\\u003c");
    return tpl.replace(MARK, () => `<script type="application/json" id="guide-data">${data}</script>`);
  }

  const CACHE = "mg-last", KEY = "/__last-guide";
  async function save() {
    try { await (await caches.open(CACHE)).put(KEY, new Response(html, { headers: { "content-type": "text/html", "x-title": encodeURIComponent(title) } })); } catch {}
  }
  async function restore() {
    try {
      const r = await (await caches.open(CACHE)).match(KEY);
      if (!r) return;
      title = decodeURIComponent(r.headers.get("x-title") || "");
      html = await r.text();
      showResult(false);
    } catch {}
  }

  function showResult(scroll) {
    $("[data-preview]").srcdoc = html;
    $("[data-result]").hidden = false;
    if (scroll) $("[data-result]").focus({ preventScroll: true }), $("[data-result]").scrollIntoView({ block: "start" });
  }

  $("[data-lang]").onclick = () => { lang = lang === "zh" ? "en" : "zh"; keep("mg-lang", lang); keep("guide-lang", lang); paint(); if (down) err("auth", "e_server"); };

  provider.onchange = () => {
    key.value = "";
    err("make");
    paint();
  };
  key.oninput = state;
  addEventListener("pagehide", () => { key.value = ""; state(); });

  $("[data-signin]").onsubmit = async (e) => {
    e.preventDefault();
    const email = $("[data-email]").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return err("auth", "e_email"), $("[data-email]").focus();
    const b = e.submitter || $("[data-signin] button");
    b.disabled = true; err("auth");
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + "/" } }).catch(() => ({ error: true }));
    if (error) err("auth", error.status === 429 ? "e_mails" : "e_busy"); else sentTo = email; // 429: Supabase's email send limit
    b.disabled = false;
    state();
  };
  const signOut = () => sb.auth.signOut({ scope: "local" }).catch(() => {}); // this device only
  $("[data-signout]").onclick = signOut;

  $("[data-file]").onchange = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    err("photos");
    preparing = true;
    state();
    let bad = 0, many = false;
    try {
      for (const f of files) {
        if (photos.length >= MAX_PHOTOS) { many = true; break; }
        try { photos.push(await prep(f)); thumbs(); } catch { bad++; }
      }
      if (many) err("photos", "e_many"); else if (bad) err("photos", "e_bad");
    } finally {
      preparing = false;
      thumbs();
      state();
    }
  };

  async function makePersonal(photos) {
    const { handleKey } = await import("./personal.js");
    const [status, result] = await handleKey({ photos, provider: provider.value, apiKey: key.value.trim() });
    if (status !== 200) throw new Error(result.error);
    return result;
  }

  $("[data-make]").onclick = async () => {
    busy = true; started = Date.now(); err("make"); state(); thumbs();
    timer = setInterval(state, 1000);
    try {
      const shots = await Promise.all(photos.map(async (p) => ({ width: p.w, height: p.h, data: await b64(p.blob) })));
      const { guide, credits } = provider.value
        ? await makePersonal(shots)
        : await api("/api/convert", { photos: shots, model: model || undefined });
      if (me && !provider.value) me.credits = credits;
      if (!guide?.is_manual || !guide.steps?.length) throw new Error("not_manual");
      title = guide.title?.[lang] || guide.title?.en || guide.title?.zh || "";
      html = await build(guide);
      await save();
      showResult(true);
    } catch (x) {
      if (x.message !== "auth") err("make", `e_${x.message}`); // step 1 already says to sign in again
      if (x.message === "credits") $("[data-packs]").scrollIntoView({ block: "center" });
      if (x.message === "model") loadConfig(); // the server's list changed since this page loaded
    } finally {
      busy = false;
      if (provider.value) key.value = "";
      else refreshMe(); // a failed guide is refunded on the server
      clearInterval(timer);
      state();
      thumbs();
    }
  };

  addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });

  $("[data-download]").onclick = () => {
    // eslint-disable-next-line no-control-regex -- control characters are not allowed in file names
    const name = (title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim().slice(0, 60) || "guide") + ".html";
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([html], { type: "text/html" })), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };

  $("[data-again]").onclick = async () => {
    for (const p of photos) URL.revokeObjectURL(p.url);
    photos.length = 0;
    html = title = "";
    $("[data-preview]").srcdoc = "";
    $("[data-result]").hidden = true;
    try { await caches.delete(CACHE); } catch {}
    err("make"); err("photos");
    thumbs();
    state();
    scrollTo({ top: 0 });
  };

  paint();
  async function loadConfig() {
    try {
      const r = await fetch("/config.json");
      if (!r.ok) throw new Error("config");
      const j = await r.json();
      $("[data-choice]").hidden = false;
      if (!j.auth) provider.querySelector('option[value=""]')?.remove();
      ai = j.ai;
      models = Array.isArray(j.models) ? j.models : [];
      packs = Array.isArray(j.packs) ? j.packs : [];
      if (!models.includes(model)) model = models[0] || "";
      if (j.auth && !sb) {
        const { createClient } = await import(SUPABASE);
        sb = createClient(j.auth.url, j.auth.key);
        sb.auth.onAuthStateChange(() => setTimeout(refreshMe)); // not awaited inside the callback: Supabase would deadlock on getSession
        if (new URLSearchParams(location.search).has("paid")) settle();
      }
      down = false;
    } catch {
      down = true;
      err("auth", "e_server");
    }
    paint();
  }
  loadConfig();
  addEventListener("pageshow", (e) => { if (e.persisted) packBtns(); }); // back from Stripe: the buttons were left disabled
  $("[data-model]").onchange = (e) => { model = e.target.value; keep("mg-model", model === models[0] ? null : model); }; // picking the default follows the server's default
  restore();
})();
