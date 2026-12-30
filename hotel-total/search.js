// Jimoto Japan：サイト内検索（ヘッダーの検索ボタン → その場で結果。Enter で search.html?q=）。docs/TRIP_UGC.md
// scripts/trip_search.py が data/sites/hotel-total/search.js に写す。手で直すのはこのファイル。
// 索引は search/<lang>-core.json（開いたときに読む）と search/<lang>-deep.json（打ち始めたときに読む）。
// 送るもの（匿名）：検索の言葉（40字まで）と件数の区分（0・1〜3・4以上）、押した結果の種類だけ。
// メールアドレス・URL・6桁以上の数字・電話番号の形を含む言葉は送らない。Do Not Track・GPC の端末からは何も送らない。
(() => {
  "use strict";
  const SCRIPT = document.currentScript;
  const ROOT = SCRIPT ? new URL(".", SCRIPT.src).href : new URL("./", location.href).href;
  const JA = document.documentElement.lang === "ja", LANG = JA ? "ja" : "en", LROOT = ROOT + (JA ? "" : "en/");
  const TX = {
    ja: { btn: "検索", ph: "地名・見どころ・店・名物で検索", close: "閉じる", all: "すべての結果を見る", none: "見つかりませんでした。",
      logged: "この言葉を記録しました。今後のページづくりの参考にします。", related: "近い言葉の候補", hint: "地名・駅名・見どころ・店・名物で探せます。ひらがな・ローマ字でも探せます。",
      loading: "読み込み中…", n: "{n}件",
      ty: { c: "都市", a: "エリア", w: "地元の色が濃い街", l: "宿の近くの名所", h: "見どころ", s: "店", n: "周辺・日帰り", f: "名物", e: "行事", t: "テーマ", p: "テーマのスポット", m: "季節の特集" } },
    en: { btn: "Search", ph: "Search places, sights, shops, food", close: "Close", all: "See all results", none: "No results.",
      logged: "We've noted this search and will use it when deciding what to add next.", related: "Did you mean", hint: "Search by place, station, sight, shop or dish. Japanese and romaji both work.",
      loading: "Loading…", n: "{n} results",
      ty: { c: "Cities", a: "Areas", w: "Characterful neighbourhoods", l: "Landmarks near stays", h: "Sights", s: "Shops", n: "Nearby & day trips", f: "Local food", e: "Events", t: "Themes", p: "Theme spots", m: "Seasons" } },
  };
  const T = TX[LANG], ORDER = ["c", "a", "w", "l", "h", "s", "n", "f", "e", "t", "p", "m"];
  const TYN = { c: "city", a: "area", w: "town", l: "landmark", h: "sight", s: "shop", n: "nearby", f: "food", e: "event", t: "theme", p: "themespot", m: "season" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  // build_trip.norm と同じ正規化
  const LONG = /([おこそとのほもよろごぞどぼぽょ])[うお]|([うくすつぬふむゆるぐずづぶぷゅ])う|([えけせてねへめれげぜでべぺ])い/g;
  const norm = s => String(s || "").normalize("NFKC").toLowerCase().replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s\-・･'’.,()（）ー]/g, "").replace(LONG, (m, a, b, c) => a || b || c).replace(LONG, (m, a, b, c) => a || b || c);

  // ---------- 索引（必要になったときに読む） ----------
  const IDX = { core: null, deep: null }, wait = {};
  function load(part) {
    if (IDX[part]) return Promise.resolve(IDX[part]);
    if (!wait[part]) wait[part] = fetch(ROOT + "search/" + LANG + "-" + part + ".json").then(r => r.ok ? r.json() : []).catch(() => []).then(xs => (IDX[part] = (xs || []).map(x => ({ t: x[0], n: x[1], s: x[2], u: x[3], k: String(x[4] || "").split("|") }))));
    return wait[part];
  }
  function find(q, per) {
    const v = norm(q); if (!v) return { v, groups: [], total: 0 };
    const all = (IDX.core || []).concat(IDX.deep || []);
    const hit = [];
    for (const x of all) {
      let s = 0;
      for (const k of x.k) { if (!k) continue; if (k === v) { s = 4; break; } if (k.startsWith(v)) s = Math.max(s, 3); else if (k.includes(v)) s = Math.max(s, v.length >= 2 ? 2 : 1); }
      if (s) hit.push([s, x]);
    }
    hit.sort((a, b) => b[0] - a[0] || ORDER.indexOf(a[1].t) - ORDER.indexOf(b[1].t) || a[1].n.length - b[1].n.length);
    const seen = new Set(), by = {};
    for (const [, x] of hit) { const id = x.t + x.u; if (seen.has(id)) continue; seen.add(id); (by[x.t] = by[x.t] || []).push(x); }
    const groups = ORDER.filter(t => by[t]).map(t => ({ t, xs: by[t].slice(0, per), n: by[t].length }));
    return { v, groups, total: seen.size };
  }
  // 見つからないとき：文字の2つ組の重なりで近い名前
  function related(q) {
    const v = norm(q); if (v.length < 2) return [];
    const bg = s => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
    const a = bg(v), out = [];
    for (const x of (IDX.core || []).concat(IDX.deep || [])) {
      let best = 0;
      for (const k of x.k) { if (!k || Math.abs(k.length - v.length) > 6) continue; const b = bg(k); let n = 0; a.forEach(g => { if (b.has(g)) n++; }); best = Math.max(best, (2 * n) / (a.size + b.size || 1)); }
      if (best >= 0.4) out.push([best, x]);
    }
    return out.sort((p, q2) => q2[0] - p[0]).slice(0, 5).map(p => p[1]);
  }

  // ---------- 匿名の記録 ----------
  const dnt = () => navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  const clean = q => String(q || "").normalize("NFKC").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40);
  const unsafe = q => /@|https?:|www\.|\.(com|net|org|jp|io)\b|\d{6,}|\d{2,4}[-\s()]\d{2,4}[-\s]\d{3,4}|\+\d{6,}/.test(q.replace(/(\d)[\s-](?=\d)/g, "$1-"));
  const sent = new Set();
  function logQuery(q, total) {
    const t = clean(q);
    if (!t || (t.length < 2 && /^[\x00-\x7f]*$/.test(t)) || unsafe(t) || dnt() || sent.has(t)) return false;
    if (!(window.goatcounter && window.goatcounter.count)) return false;
    sent.add(t);
    const b = total === 0 ? "0" : total <= 3 ? "1" : "4";
    window.goatcounter.count({ path: "/hotel-total/req/s" + b + "/" + encodeURIComponent(t), event: true });
    return true;
  }
  const pick = t => { if (!dnt() && typeof signal === "function") signal("search_pick", TYN[t] || "x"); };

  // ---------- 描く ----------
  const href = u => LROOT + u;
  function groupsHtml(r, more) {
    return r.groups.map(g => `<section class="js-g"><h3>${esc(T.ty[g.t] || g.t)}${more && g.n > g.xs.length ? ` <small>${esc(f(T.n, { n: g.n }))}</small>` : ""}</h3><ul>`
      + g.xs.map(x => `<li><a href="${esc(href(x.u))}" data-t="${esc(x.t)}"><b>${esc(x.n)}</b>${x.s ? `<span>${esc(x.s)}</span>` : ""}</a></li>`).join("") + "</ul></section>").join("");
  }
  function noneHtml(q, logged) {
    const rel = related(q);
    return `<div class="js-none"><p><b>${esc(T.none)}</b>${logged ? " " + esc(T.logged) : ""}</p>`
      + (rel.length ? `<p class="js-rel">${esc(T.related)}：` + rel.map(x => `<a href="${esc(href(x.u))}" data-t="${esc(x.t)}">${esc(x.n)}</a>`).join("") + "</p>" : "") + "</div>";
  }

  // ---------- ヘッダーの検索 ----------
  const SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const nav = document.querySelector("header.bar nav.mainnav");
  let panel = null, inp = null, out = null, tm = 0, logT = 0, last = { q: "", total: -1 };
  function openPanel() {
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "jjs"; panel.className = "jjs"; panel.hidden = true;
      panel.innerHTML = `<form class="jjs-f" role="search" action="${esc(LROOT + "search.html")}" method="get">${SVG}<input type="search" name="q" id="jjs-q" placeholder="${esc(T.ph)}" aria-label="${esc(T.btn)}" autocomplete="off" enterkeyhint="search">`
        + `<button type="button" class="jjs-x" aria-label="${esc(T.close)}">×</button></form><div class="jjs-r" aria-live="polite"><p class="fine">${esc(T.hint)}</p></div>`;
      document.body.appendChild(panel);
      inp = panel.querySelector("input"); out = panel.querySelector(".jjs-r");
      inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 120); });
      panel.querySelector(".jjs-f").addEventListener("submit", e => { if (!inp.value.trim()) { e.preventDefault(); return; } clearTimeout(logT); last = { q: "", total: -1 }; });   // 記録は結果のページで1回だけ
      panel.querySelector(".jjs-x").addEventListener("click", closePanel);
      panel.addEventListener("click", e => { const a = e.target.closest("a[data-t]"); if (a) { flush(); pick(a.dataset.t); } });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && panel && !panel.hidden) closePanel(); });
      document.addEventListener("click", e => { if (panel && !panel.hidden && !panel.contains(e.target) && !e.target.closest(".jjs-b")) closePanel(); });
    }
    panel.hidden = false; btn.setAttribute("aria-expanded", "true");
    load("core"); inp.focus();
  }
  function closePanel() { if (!panel) return; flush(); panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
  async function run() {
    const q = inp.value;
    if (!norm(q)) { out.innerHTML = `<p class="fine">${esc(T.hint)}</p>`; return; }
    if (!IDX.core || !IDX.deep) { out.innerHTML = `<p class="fine">${esc(T.loading)}</p>`; await Promise.all([load("core"), load("deep")]); if (q !== inp.value) return; }
    const r = find(q, 4);
    last = { q, total: r.total };
    out.innerHTML = r.total ? groupsHtml(r, false) + `<p class="jjs-all"><a href="${esc(LROOT + "search.html?q=" + encodeURIComponent(q))}">${esc(T.all)}（${esc(f(T.n, { n: r.total }))}）→</a></p>` : noneHtml(q, false);
    clearTimeout(logT); logT = setTimeout(() => flush(), 1500);   // 打ち終わってから記録する（途中の文字は送らない）
  }
  function flush() {
    clearTimeout(logT);
    if (!last.q || last.total < 0) return;
    const ok = logQuery(last.q, last.total);
    if (ok && last.total === 0 && out && panel && !panel.hidden) out.innerHTML = noneHtml(last.q, true);
    last = { q: "", total: -1 };
  }
  let btn = null;
  if (nav && !document.getElementById("srp")) {
    btn = document.createElement("button");
    btn.type = "button"; btn.className = "jjs-b"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "jjs");
    btn.innerHTML = SVG + `<span class="jjs-bl">${esc(T.btn)}</span>`;
    btn.setAttribute("aria-label", T.btn);
    nav.appendChild(btn);
    btn.addEventListener("click", () => (panel && !panel.hidden ? closePanel() : openPanel()));
    btn.addEventListener("pointerenter", () => load("core"), { once: true });
    addEventListener("pagehide", flush);
  }

  // ---------- 結果のページ（search.html?q=） ----------
  const srp = document.getElementById("srp");
  if (srp) {
    const q0 = new URLSearchParams(location.search).get("q") || "", sq = document.getElementById("srp-q"), box = document.getElementById("srp-r");
    sq.value = q0;
    const show = async (q, final) => {
      if (!norm(q)) { box.innerHTML = `<p class="fine">${esc(T.hint)}</p>`; return; }
      box.innerHTML = `<p class="fine">${esc(T.loading)}</p>`;
      await Promise.all([load("core"), load("deep")]);
      const r = find(q, 30);
      const logged = final ? logQuery(q, r.total) : false;
      box.innerHTML = r.total ? `<p class="srp-n">${esc(f(T.n, { n: r.total }))}</p>` + groupsHtml(r, true) : noneHtml(q, logged);
    };
    show(q0, true);
    let t2 = 0;
    sq.addEventListener("input", () => { clearTimeout(t2); t2 = setTimeout(() => show(sq.value, false), 150); });
    box.addEventListener("click", e => { const a = e.target.closest("a[data-t]"); if (a) pick(a.dataset.t); });
  }
})();
