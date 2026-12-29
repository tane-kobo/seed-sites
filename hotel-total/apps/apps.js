// 検索窓：services.json の intents と照らして、一番合うものを1〜3件出す（build_apps.py が書き出す。手で直さない）
(() => {
  const $ = (s) => document.querySelector(s);
  const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().trim();
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
  const ascii = (s) => /^[\x00-\x7f]*$/.test(s);
  function score(e, q, toks) {
    let best = 0, hits = 0;
    for (const k of e.i) {
      let s = 0;
      if (q === k) s = 10;
      else if (k.length >= 2 && q.includes(k)) s = 4 + k.length / 10;
      else if (toks.some((t) => t === k)) s = 5;
      else if (q.length >= (ascii(q) ? 3 : 2) && k.startsWith(q)) s = 3;
      else if (q.length >= (ascii(q) ? 4 : 2) && k.includes(q)) s = 2;
      if (s) { hits++; best = Math.max(best, s); }
    }
    if (!best && q.length >= 3 && e.n.includes(q)) best = 3;
    return best ? best + Math.min(hits, 4) * 0.2 : 0;
  }
  function find(raw) {
    const q = norm(raw);
    if (!q) return [];
    const toks = q.split(/[\s,、。・/]+/).filter(Boolean);
    const r = APPS.map((e, ix) => ({ e, ix, s: score(e, q, toks) })).filter((x) => x.s > 0);
    r.sort((a, b) => b.s - a.s || a.ix - b.ix);
    if (!r.length) return [];
    const top = r[0].s;
    return r.filter((x) => x.s >= top * 0.55).slice(0, 3).map((x) => x.e);
  }
  const ans = $("#ans");
  function show(raw, fromUser) {
    const q = String(raw || "").trim().slice(0, 80);
    ans.textContent = "";
    if (!q) { ans.hidden = true; return; }
    const hits = find(q);
    if (!hits.length) {
      const p = document.createElement("p");
      p.className = "nomatch";
      p.textContent = fmt(AT.none, { q });
      const a = document.createElement("a");
      a.className = "go"; a.target = "_blank"; a.rel = "nofollow noopener";
      a.href = "https://www.google.com/maps";
      a.textContent = fmt(AT.gm, { q });
      a.dataset.goatcounterClick = "/hotel-total/out/google-maps-nomatch";
      a.addEventListener("click", () => { a.href = GMS + encodeURIComponent(q); });
      ans.append(p, a);
      if (fromUser && typeof signal === "function") signal("app_intent", "nomatch");
    } else {
      hits.forEach((e, n) => {
        const src = document.getElementById("s-" + e.id);
        if (!src) return;
        const c = src.cloneNode(true);
        c.removeAttribute("id");
        c.classList.add(n === 0 ? "top" : "alt");
        const lab = document.createElement("p");
        lab.className = "lab";
        lab.textContent = n === 0 ? AT.best : AT.also;
        c.prepend(lab);
        if (e.s) {
          const go = c.querySelector("a.go");
          go.textContent = fmt(AT.search_on, { q, n: e.b });
          go.addEventListener("click", () => { go.href = e.s.replace("{q}", encodeURIComponent(q)); });
        }
        ans.append(c);
      });
      if (hits.some((e) => e.s)) {
        const s = document.createElement("p");
        s.className = "sent"; s.textContent = AT.sent;
        ans.append(s);
      }
      const slug = (hits[0].i.find(ascii) || hits[0].id).replace(/\s+/g, "-");
      if (fromUser && typeof signal === "function") signal("app_intent", slug);
    }
    ans.hidden = false;
  }
  const inp = $("#aq");
  $("#af").addEventListener("submit", (ev) => { ev.preventDefault(); show(inp.value, true); inp.blur(); ans.scrollIntoView({ block: "start", behavior: "smooth" }); });
  let t = null;
  inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => show(inp.value, false), 250); });
  document.querySelectorAll(".qchips .chip").forEach((b) => b.addEventListener("click", () => {
    inp.value = b.dataset.q; show(b.dataset.q, true);
  }));
  // 入力が落ち着いたら（2秒）数える：signal.js の signalLater を使う
  inp.addEventListener("input", () => {
    if (typeof signalLater !== "function") return;
    signalLater(() => { const h = find(inp.value); if (h.length) signal("app_intent", (h[0].i.find(ascii) || h[0].id).replace(/\s+/g, "-")); });
  });
  const u = new URLSearchParams(location.search).get("q");
  if (u) { inp.value = u; show(u, false); }
})();
