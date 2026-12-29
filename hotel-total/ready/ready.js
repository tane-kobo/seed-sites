// scripts/build_ready.py が作る（手で直さない）。答えとチェックは localStorage にだけ保存する
(() => {
  const $ = id => document.getElementById(id), KEY = "ready.v1";
  let S = { p: { visa: "", ap: "", len: "", style: [] }, done: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.p && s.done) S = s; } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const form = $("prof"), items = [...document.querySelectorAll("li.it")];
  // フォームへ復元
  form.querySelectorAll("input").forEach(i => { i.checked = i.name === "style" ? S.p.style.includes(i.value) : S.p[i.name] === i.value; });
  items.forEach(li => { li.querySelector("input[type=checkbox]").checked = !!S.done[li.dataset.id]; });
  function visible(li) {
    const P = S.p, d = li.dataset;
    if (d.len && !(P.len && d.len.split(" ").includes(P.len))) return false;
    if (d.visa && !(P.visa && d.visa.split(" ").includes(P.visa))) return false;
    if (d.style && !P.style.some(s => d.style.split(" ").includes(s))) return false;
    return true;
  }
  function apply() {
    let n = 0, dn = 0;
    items.forEach(li => {
      const v = visible(li); li.hidden = !v;
      const c = li.querySelector("input[type=checkbox]").checked; li.classList.toggle("done", c);
      li.classList.toggle("hot", li.dataset.id === "visa" && (S.p.visa === "need" || S.p.visa === "unsure"));
      if (v) { n++; if (c) dn++; }
    });
    document.querySelectorAll("section.ph").forEach(sec => {
      const vis = [...sec.querySelectorAll("li.it")].filter(li => !li.hidden);
      sec.hidden = !vis.length;
      sec.querySelector(".pc").textContent = vis.length ? `${vis.filter(li => li.classList.contains("done")).length}/${vis.length}` : "";
    });
    $("pt").textContent = READY_UI.progress.replace("{d}", dn).replace("{n}", n);
    const pct = n ? Math.round(dn / n * 100) : 0;
    $("pf").style.width = pct + "%"; document.querySelector(".pg").setAttribute("aria-valuenow", pct);
    // 空港の欄
    const box = $("apbox");
    if (box) {
      const src = document.querySelector(`#apsrc .ap[data-ap="${S.p.ap}"]`);
      box.innerHTML = src ? src.outerHTML.replace(" hidden", "") : "";
      if (src) { const li = box.closest("li.it"); if (li && !li.dataset.auto) { li.querySelector("details").open = true; li.dataset.auto = "1"; } }
    }
  }
  form.addEventListener("change", () => {
    const f = new FormData(form);
    S.p = { visa: f.get("visa") || "", ap: f.get("ap") || "", len: f.get("len") || "", style: f.getAll("style") };
    save(); apply();
    if (typeof signalLater === "function") signalLater(() => signal("ready", [S.p.visa || "x", S.p.ap || "x", S.p.len || "x", S.p.style.sort().join("_") || "x"].join("-")));
  });
  items.forEach(li => li.querySelector("input[type=checkbox]").addEventListener("change", e => {
    if (e.target.checked) S.done[li.dataset.id] = 1; else delete S.done[li.dataset.id];
    save(); apply();
  }));
  $("reset").addEventListener("click", () => { S.done = {}; items.forEach(li => li.querySelector("input[type=checkbox]").checked = false); save(); apply(); });
  // 文字でコピー
  function asText() {
    const out = [READY_UI.copy_head, ""];
    document.querySelectorAll("section.ph").forEach(sec => {
      if (sec.hidden) return;
      out.push("■ " + READY_UI.phases[sec.id.slice(3)]);
      sec.querySelectorAll("li.it").forEach(li => {
        if (li.hidden) return;
        const t = li.querySelector(".tt").textContent, how = li.querySelectorAll(".ib > p")[1];
        out.push(`${li.classList.contains("done") ? "[x]" : "[ ]"} ${t}`);
        if (how) out.push("    " + how.textContent.replace(/\s+/g, " ").trim());
        li.querySelectorAll(".srcs a").forEach(a => out.push("    " + a.href));
      });
      out.push("");
    });
    out.push(location.href.split("#")[0] + "  (" + READY_UI.checked + ")");
    return out.join("\n");
  }
  $("copy").addEventListener("click", async () => {
    const t = asText(); let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = t; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove();
    }
    if (ok) { $("copy").textContent = READY_UI.copied; setTimeout(() => $("copy").textContent = READY_UI.copy, 1800); }
    if (typeof signal === "function") signal("ready_action", "copy");
  });
  // 印刷：閉じた項目も中身ごと印刷する
  let opened = [];
  addEventListener("beforeprint", () => { opened = [...document.querySelectorAll("li.it details:not([open])")]; opened.forEach(d => d.open = true); });
  addEventListener("afterprint", () => { opened.forEach(d => d.open = false); opened = []; });
  $("print").addEventListener("click", () => { if (typeof signal === "function") signal("ready_action", "print"); print(); });
  apply();
})();
