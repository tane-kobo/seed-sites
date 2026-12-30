const JJ_POP = {};
// Jimoto Japan：☆保存（旅のメモ）・役に立った・情報が違う。docs/TRIP_UGC.md
// scripts/trip_mytrip.py が data/sites/hotel-total/save.js に写す（先頭に「よく保存されている」の件数 JJ_POP を足す）。手で直すのはこのファイル。
// 保存した内容はこの端末（localStorage の jj_trip_v1）にだけ置く。アカウントなし・外へ送らない。
// 送るのは、決まった種類の印（save / unsave / helpful / wrong）と項目の id の件数だけ（GoatCounter・匿名）。文章・名前・位置は送らない。
// 「トラッキング拒否（Do Not Track / GPC）」の設定がある端末からは、印も送らない。
// 項目を見つける決まり：.hl（見どころ）・li.shop（店）・details.nb（周辺）・details.th-sp（テーマのスポット）・main[data-area-id]（エリア）。
// ほかのページで使うときは、要素に data-sv="<id>" data-svn="<名前>" data-ll="緯度,経度" data-sva="<エリアid>" を付ければ、ボタンが付く。
(() => {
  "use strict";
  const SCRIPT = document.currentScript;
  const ROOT = SCRIPT ? new URL(".", SCRIPT.src).href : new URL("./", location.href).href;   // サイト直下
  const JA = document.documentElement.lang === "ja";
  const LROOT = ROOT + (JA ? "" : "en/");   // 言語ごとの直下
  const TX = {
    ja: { save: "保存", saved: "保存済み", save_l: "{n}を旅のメモに保存", helpful: "役に立った", wrong: "情報が違う", thanks: "ありがとうございます",
      toast: "旅のメモに保存しました", open: "旅のメモを見る", removed: "旅のメモから外しました", nav: "旅のメモ", pop: "よく保存されています",
      w_q: "どこが違いましたか？（押したボタンだけを匿名で数えます）", w_closed: "閉店・休業", w_hours: "営業時間・定休日", w_price: "料金", w_place: "場所・行き方", w_other: "そのほか",
      area_save: "このエリアを保存" },
    en: { save: "Save", saved: "Saved", save_l: "Save {n} to My trip", helpful: "Helpful", wrong: "Something's wrong", thanks: "Thank you",
      toast: "Saved to My trip", open: "View My trip", removed: "Removed from My trip", nav: "My trip", pop: "Often saved",
      w_q: "What was wrong? (Only the button you tap is counted, anonymously.)", w_closed: "Closed", w_hours: "Hours / closing days", w_price: "Price", w_place: "Location / access", w_other: "Other",
      area_save: "Save this area" },
  };
  const T = TX[JA ? "ja" : "en"];
  const STAR = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z" fill="var(--svf,none)" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  const K = "jj_trip_v1", KF = "jj_trip_fb_v1", MAXI = 300;
  const f = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const clean = (s, n) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const keyOf = s => String(s || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 60);
  const okPath = u => typeof u === "string" && /^(area|theme|city|town|season)\/[a-z0-9_-]+\.html$|^[a-z0-9_-]+\.html$/.test(u);
  const okLL = ll => Array.isArray(ll) && ll.length === 2 && ll.every(x => typeof x === "number" && isFinite(x)) && ll[0] > 20 && ll[0] < 46 && ll[1] > 122 && ll[1] < 154;

  // ---------- 保存（この端末だけ） ----------
  function norm(it) {
    if (!it || typeof it !== "object") return null;
    const k = keyOf(it.k); if (!k) return null;
    const ll = Array.isArray(it.ll) ? it.ll.map(Number) : null;
    return { k, n: clean(it.n, 80) || k, a: keyOf(it.a), an: clean(it.an, 60), ll: okLL(ll) ? [+ll[0].toFixed(5), +ll[1].toFixed(5)] : null,
      u: okPath(it.u) ? it.u : "", t: /^[hsnpax]$/.test(it.t) ? it.t : "x", d: Math.max(0, Math.min(14, parseInt(it.d, 10) || 0)),
      o: Number.isFinite(+it.o) ? +it.o : 0, m: clean(it.m, 500), at: Number.isFinite(+it.at) ? +it.at : Date.now() };
  }
  function load() {
    let v = null; try { v = JSON.parse(localStorage.getItem(K)); } catch (e) {}
    const st = { v: 1, days: 3, items: {} };
    if (v && typeof v === "object") {
      st.days = Math.max(1, Math.min(14, parseInt(v.days, 10) || 3));
      for (const it of Object.values(v.items || {})) { const x = norm(it); if (x) st.items[x.k] = x; }
    }
    return st;
  }
  function store(st) {
    const xs = Object.values(st.items).sort((a, b) => b.at - a.at).slice(0, MAXI);
    st.items = Object.fromEntries(xs.map(x => [x.k, x]));
    try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("jjtrip"));
  }
  // 取り込み（ファイル・共有リンク）：今の内容に足す。同じ項目は、今のメモが空なら取り込んだメモを使う
  function merge(st, items, days) {
    let n = 0;
    for (const it of items || []) {
      const x = norm(it); if (!x) continue;
      const cur = st.items[x.k];
      if (cur) { if (!cur.m && x.m) cur.m = x.m; if (!cur.d && x.d) { cur.d = x.d; cur.o = x.o; } }
      else { st.items[x.k] = x; n++; }
    }
    if (days) st.days = Math.max(st.days, Math.min(14, parseInt(days, 10) || 0));
    return n;
  }

  // ---------- 匿名の印（決まった種類と id だけ） ----------
  const dnt = () => navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.msDoNotTrack === "1" || navigator.globalPrivacyControl === true;
  function track(kind, key) { if (dnt()) return; if (typeof signal === "function") signal(kind, key); }
  let fb = {}; try { fb = JSON.parse(localStorage.getItem(KF) || "{}") || {}; } catch (e) {}
  const fbDone = (k, v) => { fb[k + "_" + v] = 1; try { localStorage.setItem(KF, JSON.stringify(fb)); } catch (e) {} };

  window.JJTrip = { load, store, merge, norm, keyOf, track, T, TX, JA, ROOT, LROOT, okPath, okLL, clean };
  if (document.getElementById("mytrip")) { navLink(); return; }   // 旅のメモのページは mytrip.js が描く

  // ---------- ページの中の項目を見つける ----------
  const main = document.querySelector("main[data-area-id]");
  const aid = main ? keyOf(main.dataset.areaId) : "";
  const page = location.pathname.replace(/^.*?\/(?:en\/)?((?:area|theme|city|town|season)\/[^/]+\.html|[^/]+\.html)$/, "$1");
  const theme = (page.match(/^theme\/([a-z0-9_-]+)\.html$/) || [])[1] || "";
  const areaName = () => clean((document.querySelector("main h1") || {}).textContent, 60);
  const llOf = el => { const v = (el && el.dataset.ll || "").split(",").map(Number); return okLL(v) ? v : null; };
  const txt = el => clean(el && el.textContent, 80);
  function items() {
    const out = [];
    const add = (el, k, x) => { k = keyOf(k); if (k && !el.dataset.svk) { el.dataset.svk = k; out.push({ el, k, ...x }); } };
    if (main && aid) {
      document.querySelectorAll("article.hl[data-id]").forEach(el => add(el, `${aid}_h-${el.dataset.id}`, { n: el.dataset.n, ll: llOf(el), t: "h", a: aid, host: el.querySelector(".hl-act") || el.querySelector(".hl-b"), iid: el.dataset.id }));
      document.querySelectorAll("li.shop[data-id]").forEach(el => el.dataset.id && add(el, `${aid}_s-${el.dataset.id}`, { n: txt(el.querySelector("b")), ll: llOf(el), t: "s", a: aid, host: el, iid: "s-" + el.dataset.id }));
      document.querySelectorAll("#nearby details.nb[id^='nb-']").forEach(el => add(el, `${aid}_n-${el.id.slice(3)}`, { n: txt(el.querySelector(".nb-h b")), ll: llOf(el), t: "n", a: keyOf(el.dataset.area) || aid, host: el.querySelector(".nb-b"), iid: "n-" + el.id.slice(3) }));
    }
    if (theme) document.querySelectorAll("details.th-sp[id^='sp-']").forEach(el => add(el, `t-${theme}_p-${el.id.slice(3)}`, { n: txt(el.querySelector(".nb-h b")), ll: llOf(el), t: "p", a: keyOf(el.dataset.area), host: el.querySelector(".nb-b"), iid: "p-" + el.id.slice(3) }));
    document.querySelectorAll("[data-sv]").forEach(el => add(el, el.dataset.sv, { n: el.dataset.svn || txt(el.querySelector("b,h3,h2")), ll: llOf(el), t: "x", a: keyOf(el.dataset.sva) || aid, host: el, iid: el.dataset.sv }));
    return out;
  }

  // ---------- ボタン ----------
  let st = load();
  const POP = typeof JJ_POP === "object" && JJ_POP ? JJ_POP : {};
  const its = items();
  function btn(x) {
    const on = !!st.items[x.k];
    return `<button type="button" class="sv-b${on ? " on" : ""}" aria-pressed="${on}" aria-label="${esc(f(T.save_l, { n: x.n }))}">${STAR}<span>${esc(on ? T.saved : T.save)}</span></button>`;
  }
  function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function paint() {
    for (const x of its) {
      const b = x.box && x.box.querySelector(".sv-b");
      if (!b) continue;
      const on = !!st.items[x.k];
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on));
      b.querySelector("span").textContent = on ? T.saved : T.save;
      // 見どころの「回り方に入れる」と同じにする（保存した見どころで回り方ができる）
      const pk = x.t === "h" && x.el.querySelector(".pick input");
      if (pk && pk.checked !== on) { pk.checked = on; pk.dispatchEvent(new Event("change", { bubbles: true })); }
    }
    navLink();
  }
  for (const x of its) {
    if (!x.host) continue;
    const box = document.createElement("div");
    box.className = "sv-act" + (x.t === "h" ? " sv-in" : "");
    const done = fb[x.k + "_helpful"];
    box.innerHTML = btn(x) + `<button type="button" class="sv-h"${done ? " disabled" : ""}>${esc(done ? T.thanks : T.helpful)}</button>`
      + `<button type="button" class="sv-w">${esc(T.wrong)}</button>`;
    box.querySelector(".sv-b").dataset.for = x.k;
    if (x.t === "h") { const pk = x.host.querySelector(".pick"); if (pk) pk.hidden = true; }
    if (POP[x.k] >= 10) {
      const p = document.createElement("span"); p.className = "sv-pop"; p.textContent = T.pop;
      box.prepend(p);
    }
    x.host.appendChild(box); x.box = box;
  }
  // エリアそのもの
  if (main && aid) {
    const h1 = main.querySelector(".ahead h1, h1");
    if (h1) {
      const x = { k: `${aid}_a`, n: areaName(), ll: llOf(main), t: "a", a: aid, el: main };
      const box = document.createElement("div"); box.className = "sv-act sv-area";
      box.innerHTML = btn(x).replace(`<span>${esc(T.save)}</span>`, `<span>${esc(T.area_save)}</span>`);
      box.querySelector(".sv-b").dataset.for = x.k;
      h1.after(box); x.box = box; its.push(x);
    }
  }
  // 「よく保存されている」（10件以上だけ）：一覧の中で前に。条件に合う印（.you）の付いた見どころは、その順を先に保つ
  const byPop = (a, b) => (b.classList.contains("you") - a.classList.contains("you")) || ((POP[b.dataset.svk] || 0) - (POP[a.dataset.svk] || 0));
  if (Object.keys(POP).length) document.querySelectorAll(".hl-grid, ul.shops").forEach(g => {
    const xs = [...g.children].filter(e => e.dataset.svk);
    if (!xs.some(e => POP[e.dataset.svk] >= 10)) return;
    xs.map((e, i) => [e, i]).sort((p, q) => byPop(p[0], q[0]) || p[1] - q[1]).forEach(([e]) => g.appendChild(e));
  });

  const find = el => its.find(x => x.box && x.box.contains(el));
  document.addEventListener("click", e => {
    const b = e.target.closest(".sv-act button"); if (!b) return;
    const x = find(b); if (!x) return;
    if (b.classList.contains("sv-b")) {
      st = load();
      if (st.items[x.k]) { delete st.items[x.k]; toast(T.removed); track("unsave", x.k); }
      else {
        const it = norm({ k: x.k, n: x.n || x.k, a: x.a, an: x.a === aid ? areaName() : "", ll: x.ll, u: page, t: x.t, d: 0, o: Date.now(), at: Date.now() });
        if (it) { st.items[it.k] = it; toast(T.toast, true); track("save", x.k); }
      }
      store(st); paint();
    } else if (b.classList.contains("sv-h")) {
      if (fb[x.k + "_helpful"]) return;
      track("helpful", x.k); fbDone(x.k, "helpful");
      b.textContent = T.thanks; b.disabled = true;
    } else if (b.classList.contains("sv-w")) {
      track("wrong", x.k);
      wrong(x, b);
    }
  });
  // 「情報が違う」：その節の「この内容へのご意見」を、この項目を選んだ状態で開く。節に無ければ、同じ選択肢をその場に出す
  function wrong(x, b) {
    const sec = x.el.closest("section");
    const box = sec && [...sec.querySelectorAll("details.fbx")].pop();
    const iid = keyOf(x.iid);
    if (box && aid && x.a === aid) {
      const sel = box.querySelector(".fb-sel"), fbd = box.querySelector(".fb");
      if (sel) {
        if (![...sel.options].some(o => o.value === iid)) { const o = document.createElement("option"); o.value = iid; o.textContent = x.n; sel.appendChild(o); }
        sel.value = iid; sel.dispatchEvent(new Event("change", { bubbles: true }));
      } else if (fbd) {
        fbd.dataset.k = `${aid}_${iid}`; fbd.classList.remove("sent");
        let w = fbd.querySelector(".sv-which"); if (!w) { w = document.createElement("p"); w.className = "sv-which fine"; fbd.prepend(w); }
        w.textContent = x.n;
      }
      box.open = true;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      const no = box.querySelector('.fb button[data-v="no"]'); if (no) setTimeout(() => no.focus({ preventScroll: true }), 400);
      return;
    }
    let p = x.box.querySelector(".sv-wp");
    if (p) { p.hidden = !p.hidden; return; }
    p = document.createElement("div"); p.className = "sv-wp";
    p.innerHTML = `<p class="fine">${esc(T.w_q)}</p><div>` + ["closed", "hours", "price", "place", "other"].map(r => `<button type="button" data-r="${r}">${esc(T["w_" + r])}</button>`).join("") + "</div>";
    x.box.appendChild(p);
    p.addEventListener("click", e => {
      const r = e.target.closest("button[data-r]"); if (!r) return;
      e.stopPropagation();
      const scope = theme ? `t-${theme}` : x.a || aid;
      const v = r.dataset.r;
      if (!fb[x.k + "_w" + v]) { track(v === "other" ? "fb" : "rep", `${scope}_${iid}_${v === "other" ? "no" : v}`); fbDone(x.k, "w" + v); }
      p.innerHTML = `<p class="fine">${esc(T.thanks)}</p>`; setTimeout(() => { p.hidden = true; }, 1500);
    });
  }

  // ---------- 小さな知らせ・ヘッダーのリンク ----------
  let tt = 0;
  function toast(msg, link) {
    let el = document.getElementById("sv-toast");
    if (!el) { el = document.createElement("div"); el.id = "sv-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.innerHTML = esc(msg) + (link ? ` <a href="${esc(LROOT + "mytrip.html")}">${esc(T.open)} →</a>` : "");
    el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 3200);
  }
  // #sv=<id> で開いたときは、その項目まで送って印を付ける（旅のメモから戻るとき）
  const m = location.hash.match(/^#sv=([a-z0-9_-]+)/);
  if (m) {
    const x = its.find(y => y.k === m[1]);
    if (x) { const d = x.el.closest("details"); if (d) d.open = true; x.el.classList.add("sv-flash"); setTimeout(() => x.el.scrollIntoView({ block: "center" }), 60); }
  }
  addEventListener("storage", e => { if (e.key === K) { st = load(); paint(); } });
  paint();

  function navLink() {
    const n = Object.keys(load().items).length;
    let a = document.querySelector(".sv-nav");
    if (!a) {
      const slot = document.querySelector("header.bar nav.mainnav"); if (!slot) return;
      a = document.createElement("a"); a.className = "sv-nav"; a.href = LROOT + "mytrip.html";
      a.innerHTML = STAR + `<span class="sv-nl">${esc(T.nav)}</span><b class="sv-nn"></b>`;
      slot.appendChild(a);
    }
    a.classList.toggle("has", n > 0);
    a.querySelector(".sv-nn").textContent = n ? String(n) : "";
    a.setAttribute("aria-label", T.nav + (n ? ` (${n})` : ""));
    if (location.pathname.endsWith("/mytrip.html")) a.setAttribute("aria-current", "page");
  }
})();
