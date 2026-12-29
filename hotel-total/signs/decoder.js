// scripts/build_signs.py が作る（手で直さない）。貼り付けた文章はこの端末の中だけで調べる
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const JP = "\\u3040-\\u30ff\\u3400-\\u9fff\\uff66-\\uff9f";
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // 1語ごとの正規表現（iso=true の1文字は、前後に日本語の文字がないときだけ。英字の語は単語の区切りで）
  const RX = SIGNS.map(t => {
    const parts = [t.j, ...(t.v || [])].sort((a, b) => b.length - a.length).map(v => {
      let p = reEsc(v);
      if (/^[\x00-\x7f]+$/.test(v)) p = `(?<![A-Za-z])${p}(?![A-Za-z])`;
      else if (t.iso) p = `(?<![${JP}])${p}(?![${JP}])`;
      return p;
    });
    return new RegExp(parts.join("|"), "g");
  });
  function decode(text) {
    const hits = [];
    RX.forEach((rx, i) => { rx.lastIndex = 0; let m; while ((m = rx.exec(text)) && m[0]) hits.push({ s: m.index, e: m.index + m[0].length, i }); });
    hits.sort((a, b) => (b.e - b.s) - (a.e - a.s) || a.s - b.s);   // 長い一致を優先（jp-listing-decoder と同じ）
    const taken = [], used = new Array(text.length).fill(false);
    for (const h of hits) { let free = true; for (let k = h.s; k < h.e; k++) if (used[k]) { free = false; break; } if (free) { taken.push(h); for (let k = h.s; k < h.e; k++) used[k] = true; } }
    return taken.sort((a, b) => a.s - b.s);
  }
  function run() {
    const text = $("t").value, hits = decode(text);
    let out = "", pos = 0;
    for (const h of hits) { const t = SIGNS[h.i]; out += esc(text.slice(pos, h.s)) + `<mark class="c-${t.c}" title="${esc(t.m)}">${esc(text.slice(h.s, h.e))}</mark>`; pos = h.e; }
    out += esc(text.slice(pos));
    $("view").innerHTML = text.trim() ? out.replace(/\n/g, "<br>") : "";
    const uniq = [...new Map(hits.map(h => [SIGNS[h.i].s, { t: SIGNS[h.i], w: text.slice(h.s, h.e) }])).values()];
    $("sum").textContent = !text.trim() ? "" : uniq.length ? SIGN_UI.found.replace("{n}", uniq.length).replace("{s}", uniq.length > 1 ? "s" : "") : SIGN_UI.none;
    $("hits").innerHTML = uniq.map(({ t, w }) => `<li class="c-${t.c}"><div class="hk"><b lang="ja">${esc(w)}</b><small><span lang="ja">${esc(t.k)}</span> · ${esc(t.r)}</small></div>` +
      `<div class="hm"><strong>${esc(t.m)}</strong><p>${esc(t.d)}</p><a href="t/${t.s}.html">${SIGN_UI.open} →</a></div></li>`).join("");
    if (text !== SIGN_SAMPLE && typeof signalLater === "function") signalLater(() => { uniq.forEach(u => signal("sign", u.t.s)); if (text.trim() && !uniq.length) signal("sign", "none"); });
  }
  $("t").addEventListener("input", run);
  $("sample").addEventListener("click", () => { $("t").value = SIGN_SAMPLE; run(); });
  $("clear").addEventListener("click", () => { $("t").value = ""; run(); $("t").focus(); });
  const q = new URLSearchParams(location.search).get("q");
  $("t").value = q ? q.slice(0, 500) : SIGN_SAMPLE; run();
  // 場所ごとの絞り込み
  let cat = "";
  function filt() {
    const f = $("f").value.trim().toLowerCase();
    document.querySelectorAll("section.cat").forEach(sec => {
      let n = 0;
      sec.querySelectorAll("li").forEach(li => { const ok = !f || li.dataset.q.includes(f) || li.textContent.includes($("f").value.trim()); li.hidden = !ok; if (ok) n++; });
      sec.hidden = (cat && sec.dataset.cat !== cat) || n === 0;
    });
  }
  document.querySelectorAll(".filters .chip").forEach(b => b.addEventListener("click", () => {
    cat = b.dataset.cat; document.querySelectorAll(".filters .chip").forEach(x => x.classList.toggle("on", x === b)); filt();
  }));
  $("f").addEventListener("input", filt);
})();
