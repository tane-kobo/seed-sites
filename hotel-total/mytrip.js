// Jimoto Japan：旅のメモ（mytrip.html）。保存した項目をエリアごと・日ごとに並べ、メモ・地図・書き出し・共有リンク・印刷。docs/TRIP_UGC.md
// scripts/trip_mytrip.py が data/sites/hotel-total/mytrip.js に写す。手で直すのはこのファイル。save.js（JJTrip）を先に読む。
// すべてこの端末の中で動く。共有リンクは、一覧をアドレスの # の後ろに入れるだけ（# の後ろはどのサーバーにも送られない）。
(() => {
  "use strict";
  const R = document.getElementById("mytrip"), J = window.JJTrip;
  if (!R || !J) return;
  const JA = J.JA;
  const TX = {
    ja: { empty: "まだ保存した項目はありません。エリアやテーマのページで「☆ 保存」を押すと、ここに集まります。",
      start: "行き先を探す", unplanned: "日にち未定", day: "{n}日目", add_day: "日を足す", rm_day: "最後の日を外す", note_ph: "メモ（予約番号などは書かないでください。この端末にだけ保存されます）",
      up: "上へ", down: "下へ", del: "外す", move: "日にち", route: "この日の経路を Google マップで",
      clear_q: "保存した項目とメモをすべて消します。よろしいですか？", imp_ok: "{n}件を読み込みました", imp_bad: "読み込めませんでした（Jimoto Japan で書き出したファイルを選んでください）",
      copy: "コピー", copied: "コピーしました", shared_h: "共有された旅のメモ（{n}件）", shared_add: "自分の旅のメモに加える", shared_close: "閉じる",
      shared_ok: "{n}件を加えました", map_h: "地図", map_none: "位置の分かる項目を保存すると、ここに地図が出ます。", count: "{n}件", other: "そのほか",
      kind_h: "見どころ", kind_s: "店", kind_n: "周辺", kind_p: "テーマのスポット", kind_a: "エリア", kind_x: "" },
    en: { empty: "Nothing saved yet. Tap \u201c\u2606 Save\u201d on an area, a sight or a shop and it will appear here.",
      start: "Find a destination", unplanned: "Not scheduled", day: "Day {n}", add_day: "Add a day", rm_day: "Remove last day", note_ph: "Notes (don't add booking numbers \u2014 saved on this device only)",
      up: "Move up", down: "Move down", del: "Remove", move: "Day", route: "Route for this day in Google Maps",
      clear_q: "Delete all saved items and notes?", imp_ok: "Imported {n} items", imp_bad: "Couldn't read that file (choose a file exported from Jimoto Japan).",
      copy: "Copy", copied: "Copied", shared_h: "A shared trip ({n} items)", shared_add: "Add to my trip", shared_close: "Close",
      shared_ok: "Added {n} items", map_h: "Map", map_none: "Save places with a location and they will appear on this map.", count: "{n} items", other: "Other",
      kind_h: "Sight", kind_s: "Shop", kind_n: "Nearby", kind_p: "Theme spot", kind_a: "Area", kind_x: "" },
  };
  const T = TX[JA ? "ja" : "en"];
  const f = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAYC = ["#6b7785", "#d1495b", "#2e86ab", "#3b9c5a", "#e08e0b", "#7a5195", "#00897b", "#c2185b", "#5d4037", "#455a64", "#ef6c00", "#1565c0", "#558b2f", "#6a1b9a", "#ad1457"];
  let st = J.load(), view = (() => { try { return localStorage.getItem("jj_trip_view") || "area"; } catch (e) { return "area"; } })();
  const $ = s => R.querySelector(s);
  const list = $("#mt-list"), mapBox = $("#mt-map");
  const href = x => (J.okPath(x.u) ? J.LROOT + x.u : J.LROOT + "index.html") + (x.t === "p" ? "#sp-" + (x.k.split("_p-")[1] || "") : x.u ? "#sv=" + x.k : "");
  const save = () => { J.store(st); };
  const all = () => Object.values(st.items);
  const dayItems = d => all().filter(x => x.d === d).sort((a, b) => a.o - b.o || a.at - b.at);

  // ---------- 一覧 ----------
  function row(x, n) {
    const opts = [`<option value="0"${x.d === 0 ? " selected" : ""}>${esc(T.unplanned)}</option>`]
      .concat(Array.from({ length: st.days }, (_, i) => `<option value="${i + 1}"${x.d === i + 1 ? " selected" : ""}>${esc(f(T.day, { n: i + 1 }))}</option>`)).join("");
    const kind = T["kind_" + x.t] || "";
    return `<li class="mt-it" draggable="true" data-k="${esc(x.k)}" style="--dc:${DAYC[x.d % DAYC.length]}">`
      + `<div class="mt-top"><span class="mt-n">${n}</span><div class="mt-name"><a href="${esc(href(x))}">${esc(x.n)}</a>`
      + `<small>${esc([kind, view === "day" ? x.an : ""].filter(Boolean).join(" · "))}</small></div>`
      + `<div class="mt-ctl"><select data-act="day" aria-label="${esc(T.move)}">${opts}</select>`
      + (view === "day" ? `<button type="button" class="mt-ib" data-act="up" aria-label="${esc(T.up)}">↑</button><button type="button" class="mt-ib" data-act="down" aria-label="${esc(T.down)}">↓</button>` : "")
      + `<button type="button" class="mt-ib mt-del" data-act="del" aria-label="${esc(T.del)}">×</button></div></div>`
      + `<textarea class="mt-note" data-act="note" rows="${x.m ? 2 : 1}" maxlength="500" placeholder="${esc(T.note_ph)}" aria-label="${esc(T.note_ph)}">${esc(x.m)}</textarea>`
      + `<p class="mt-pnote">${esc(x.m)}</p></li>`;
  }
  function routeUrl(xs) {
    const pts = xs.filter(x => x.ll).map(x => x.ll.join(","));
    if (pts.length < 2) return "";
    const u = new URL("https://www.google.com/maps/dir/");
    u.searchParams.set("api", "1"); u.searchParams.set("origin", pts[0]); u.searchParams.set("destination", pts[pts.length - 1]);
    if (pts.length > 2) u.searchParams.set("waypoints", pts.slice(1, -1).slice(0, 8).join("|"));
    return u.toString();
  }
  function render() {
    const xs = all();
    R.classList.toggle("is-empty", !xs.length);
    $("#mt-count").textContent = xs.length ? f(T.count, { n: xs.length }) : "";
    R.querySelectorAll(".mt-tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.v === view)));
    if (!xs.length) { list.innerHTML = `<div class="mt-empty"><p>${esc(T.empty)}</p><a class="btn" href="${esc(J.LROOT + "cities.html")}">${esc(T.start)} →</a></div>`; drawMap(); return; }
    let h = "", n = 0;
    if (view === "area") {
      const groups = {};
      for (const x of xs.sort((a, b) => a.at - b.at)) { const g = x.an || (x.t === "p" ? T.kind_p : T.other); (groups[g] = groups[g] || []).push(x); }
      for (const [g, ys] of Object.entries(groups)) {
        h += `<section class="mt-g"><h2>${esc(g)} <small>${esc(f(T.count, { n: ys.length }))}</small></h2><ol class="mt-ol">` + ys.map(x => row(x, ++n)).join("") + "</ol></section>";
      }
    } else {
      for (let d = 1; d <= st.days; d++) {
        const ys = dayItems(d), ru = routeUrl(ys);
        h += `<section class="mt-g mt-dayg" data-day="${d}" style="--dc:${DAYC[d % DAYC.length]}"><h2><i class="mt-dot"></i>${esc(f(T.day, { n: d }))} <small>${esc(f(T.count, { n: ys.length }))}</small></h2>`
          + `<ol class="mt-ol mt-drop" data-day="${d}">` + ys.map(x => row(x, ++n)).join("") + "</ol>"
          + (ru ? `<p class="mt-route"><a class="mini" href="${esc(ru)}" target="_blank" rel="noopener" data-goatcounter-click="/hotel-total/out/gmaps-mytrip">${esc(T.route)} →</a></p>` : "") + "</section>";
      }
      const un = dayItems(0);
      if (un.length) h += `<section class="mt-g mt-dayg" data-day="0"><h2>${esc(T.unplanned)} <small>${esc(f(T.count, { n: un.length }))}</small></h2><ol class="mt-ol mt-drop" data-day="0">` + un.map(x => row(x, ++n)).join("") + "</ol></section>";
      h += `<p class="mt-days"><button type="button" class="chip" data-act="addday">+ ${esc(T.add_day)}</button>`
        + (st.days > 1 && !dayItems(st.days).length ? ` <button type="button" class="chip ghost" data-act="rmday">${esc(T.rm_day)}</button>` : "") + "</p>";
    }
    list.innerHTML = h;
    drawMap();
  }

  // ---------- 操作 ----------
  const itemOf = el => { const li = el.closest(".mt-it"); return li && st.items[li.dataset.k]; };
  function renumber(d) { dayItems(d).forEach((x, i) => { x.o = i; }); }
  list.addEventListener("click", e => {
    const b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT" || b.tagName === "TEXTAREA") return;
    const a = b.dataset.act;
    if (a === "addday") { st.days = Math.min(14, st.days + 1); save(); render(); return; }
    if (a === "rmday") { st.days = Math.max(1, st.days - 1); save(); render(); return; }
    const x = itemOf(b); if (!x) return;
    if (a === "del") { delete st.items[x.k]; J.track("unsave", x.k); }
    if (a === "up" || a === "down") {
      renumber(x.d);
      const ys = dayItems(x.d), i = ys.indexOf(x), j = a === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= ys.length) return;
      [ys[i].o, ys[j].o] = [ys[j].o, ys[i].o];
    }
    save(); render();
    if (a === "up" || a === "down") { const nb = list.querySelector(`.mt-it[data-k="${CSS.escape(x.k)}"] [data-act="${a}"]`); if (nb) nb.focus(); }
  });
  list.addEventListener("change", e => {
    const s = e.target.closest('select[data-act="day"]'); if (!s) return;
    const x = itemOf(s); if (!x) return;
    const d = parseInt(s.value, 10) || 0;
    x.o = dayItems(d).length + 1; x.d = d; save(); render();
  });
  let nt = 0;
  list.addEventListener("input", e => {
    const t = e.target.closest("textarea.mt-note"); if (!t) return;
    const x = itemOf(t); if (!x) return;
    x.m = J.clean(t.value, 500);
    const p = t.nextElementSibling; if (p && p.classList.contains("mt-pnote")) p.textContent = x.m;
    clearTimeout(nt); nt = setTimeout(save, 300);
  });
  list.addEventListener("focusout", e => { if (e.target.closest("textarea.mt-note")) { clearTimeout(nt); save(); } });
  // ドラッグで日を移す・並べ替える（パソコン）。スマホは日にちの欄と ↑↓ で
  let drag = null;
  list.addEventListener("dragstart", e => { const li = e.target.closest && e.target.closest(".mt-it"); if (!li) return; drag = li.dataset.k; li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", drag); } catch (er) {} });
  list.addEventListener("dragend", e => { const li = e.target.closest && e.target.closest(".mt-it"); if (li) li.classList.remove("dragging"); drag = null; });
  list.addEventListener("dragover", e => { if (drag && e.target.closest(".mt-dayg")) e.preventDefault(); });
  list.addEventListener("drop", e => {
    const zone = e.target.closest(".mt-dayg"); if (!drag || !zone) return;
    e.preventDefault();
    const x = st.items[drag]; if (!x) return;
    const d = parseInt(zone.dataset.day, 10) || 0, before = e.target.closest(".mt-it");
    x.d = d;
    const ys = dayItems(d).filter(y => y !== x);
    const at = before ? ys.indexOf(st.items[before.dataset.k]) : -1;
    ys.splice(at < 0 ? ys.length : at, 0, x);
    ys.forEach((y, i) => { y.o = i; });
    save(); render();
  });
  R.querySelectorAll(".mt-tab").forEach(b => b.addEventListener("click", () => { view = b.dataset.v; try { localStorage.setItem("jj_trip_view", view); } catch (e) {} render(); }));

  // ---------- 書き出し・読み込み ----------
  const pack = withNotes => all().map(x => ({ k: x.k, n: x.n, a: x.a, an: x.an, ll: x.ll, u: x.u, t: x.t, d: x.d, o: x.o, m: withNotes ? x.m : "", at: x.at }));
  const msg = $("#mt-msg");
  $("#mt-exp").addEventListener("click", () => {
    const body = JSON.stringify({ app: "jimoto-japan-trip", v: 1, days: st.days, items: pack(true) }, null, 1);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    a.download = "jimoto-trip-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    J.track("trip", "export");
  });
  $("#mt-imp").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    if (file.size > 1000000) { msg.textContent = T.imp_bad; return; }
    const r = new FileReader();
    r.onload = () => {
      try {
        const v = JSON.parse(String(r.result));
        if (!v || v.app !== "jimoto-japan-trip" || !Array.isArray(v.items)) throw new Error("bad");
        st = J.load(); const n = J.merge(st, v.items, v.days); save(); render();
        msg.textContent = f(T.imp_ok, { n }); J.track("trip", "import");
      } catch (er) { msg.textContent = T.imp_bad; }
      e.target.value = "";
    };
    r.readAsText(file);
  });
  // 共有リンク：[id, 名前, エリア, エリア名, 緯度, 経度, ページ, 種類, 日, 順, メモ] を JSON → UTF-8 → base64url にして # の後ろへ
  const b64e = s => { const u = new TextEncoder().encode(s); let b = ""; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const b64d = s => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/")); return new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))); };
  function shareUrl(withNotes) {
    const rows = pack(withNotes).map(x => [x.k, x.n, x.a, x.an, x.ll ? x.ll[0] : 0, x.ll ? x.ll[1] : 0, x.u, x.t, x.d, x.o, x.m || ""]);
    return location.href.split("#")[0] + "#s=" + b64e(JSON.stringify({ v: 1, d: st.days, i: rows }));
  }
  function unpack(s) {
    const v = JSON.parse(b64d(s));
    if (!v || v.v !== 1 || !Array.isArray(v.i)) throw new Error("bad");
    return { days: v.d, items: v.i.slice(0, 300).map(r => Array.isArray(r) ? { k: r[0], n: r[1], a: r[2], an: r[3], ll: r[4] ? [r[4], r[5]] : null, u: r[6], t: r[7], d: r[8], o: r[9], m: r[10], at: Date.now() } : null).filter(Boolean) };
  }
  const shBox = $("#mt-sharebox");
  function showShare() { $("#mt-shurl").value = shareUrl($("#mt-shn").checked); shBox.hidden = false; }
  $("#mt-share").addEventListener("click", () => { showShare(); J.track("trip", "share"); });
  $("#mt-shn").addEventListener("change", showShare);
  $("#mt-copy").addEventListener("click", () => {
    const out = $("#mt-shurl"); out.select();
    const done = () => { $("#mt-copy").textContent = T.copied; setTimeout(() => { $("#mt-copy").textContent = T.copy; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(out.value).then(done, () => { document.execCommand("copy"); done(); }); else { document.execCommand("copy"); done(); }
  });
  $("#mt-print").addEventListener("click", () => { J.track("trip", "print"); print(); });
  $("#mt-clear").addEventListener("click", () => { if (!confirm(T.clear_q)) return; st.items = {}; st.days = 3; save(); render(); });

  // 共有リンクで開いたとき：一覧を見せて、加えるかを選んでもらう（勝手に加えない）
  function sharedIn() {
    const m = location.hash.match(/^#s=([A-Za-z0-9_-]+)$/), box = $("#mt-shared");
    if (!m) { box.hidden = true; return; }
    let v; try { v = unpack(m[1]); } catch (e) { box.hidden = true; return; }
    const xs = v.items.map(J.norm).filter(Boolean);
    if (!xs.length) { box.hidden = true; return; }
    box.innerHTML = `<h2>${esc(f(T.shared_h, { n: xs.length }))}</h2><ol>` + xs.map(x => `<li><a href="${esc(href(x))}">${esc(x.n)}</a> <small>${esc([x.an, x.d ? f(T.day, { n: x.d }) : ""].filter(Boolean).join(" · "))}</small>${x.m ? `<p>${esc(x.m)}</p>` : ""}</li>`).join("") + "</ol>"
      + `<p class="mt-shact"><button type="button" class="btn" id="mt-shadd">${esc(T.shared_add)}</button> <button type="button" class="chip ghost" id="mt-shx">${esc(T.shared_close)}</button></p>`;
    box.hidden = false;
    const close = () => { box.hidden = true; history.replaceState(null, "", location.pathname + location.search); };
    box.querySelector("#mt-shadd").addEventListener("click", () => { st = J.load(); const n = J.merge(st, xs, v.days); save(); render(); close(); msg.textContent = f(T.shared_ok, { n }); J.track("trip", "share_add"); });
    box.querySelector("#mt-shx").addEventListener("click", close);
  }

  // ---------- 地図（Leaflet・OpenStreetMap。読めないときは点と名前の図。印刷も図） ----------
  let map = null, layer = null, failed = false;
  function svgMap(ps) {
    const W = Math.max(320, Math.min(900, R.clientWidth || 600)), H = Math.round(Math.min(420, W * 0.66)), pad = 34;
    const lat0 = ps.reduce((t, x) => t + x.ll[0], 0) / ps.length, k = Math.cos(lat0 * Math.PI / 180);
    const P = x => [x.ll[1] * k, -x.ll[0]], xs = ps.map(P);
    const minx = Math.min(...xs.map(p => p[0])), maxx = Math.max(...xs.map(p => p[0])), miny = Math.min(...xs.map(p => p[1])), maxy = Math.max(...xs.map(p => p[1]));
    const sx = Math.max(maxx - minx, 0.01), sy = Math.max(maxy - miny, 0.008), sc = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
    const tx = p => [W / 2 + (p[0] - (minx + maxx) / 2) * sc, H / 2 + (p[1] - (miny + maxy) / 2) * sc];
    let h = `<svg class="mt-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T.map_h)}"><rect width="${W}" height="${H}" rx="12" class="bg"/>`;
    ps.forEach((x, i) => {
      const [a, b] = tx(P(x)), right = a < W * 0.62;
      h += `<g><circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="10" style="fill:${DAYC[x.d % DAYC.length]};stroke:#fff;stroke-width:2"/><text x="${a.toFixed(1)}" y="${(b + 4).toFixed(1)}" text-anchor="middle" class="mt-sn" style="fill:#fff;stroke:none;font-size:11px;font-weight:800">${x._n}</text>`
        + `<text x="${(a + (right ? 14 : -14)).toFixed(1)}" y="${(b + 4).toFixed(1)}" text-anchor="${right ? "start" : "end"}" class="mt-sl">${esc(x.n.slice(0, 18))}</text></g>`;
    });
    return h + "</svg>";
  }
  function drawMap() {
    // 一覧と同じ番号
    const ps = [...list.querySelectorAll(".mt-it")].map((li, i) => { const x = st.items[li.dataset.k]; if (x) x._n = i + 1; return x; }).filter(x => x && x.ll);
    const cap = $("#mt-mapnote"), fb = $("#mt-svgmap");
    if (!ps.length) { mapBox.hidden = true; fb.innerHTML = ""; cap.textContent = all().length ? T.map_none : ""; return; }
    cap.textContent = "";
    fb.innerHTML = svgMap(ps);
    if (failed || typeof window.L === "undefined") { mapBox.hidden = true; fb.classList.add("show"); return; }
    mapBox.hidden = false; fb.classList.remove("show");
    const Lf = window.L;
    if (!map) {
      map = Lf.map(mapBox, { scrollWheelZoom: false, maxZoom: 17 });
      let errs = 0, ok = 0;
      const off = () => { if (failed || !map) return; failed = true; try { map.remove(); } catch (e) {} map = null; layer = null; drawMap(); };
      Lf.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors' })
        .on("tileload", () => { ok++; }).on("tileerror", () => { if (++errs >= 6 && !ok) off(); }).addTo(map);
      setTimeout(() => { if (!ok && errs) off(); }, 4000);   // 地図のタイルが読めない（通信が弱い・つながらない）ときは、点と名前の図に
    }
    if (layer) layer.remove();
    layer = Lf.layerGroup().addTo(map);
    const ll = [];
    ps.forEach(x => {
      const m = Lf.marker(x.ll, { title: x.n, icon: Lf.divIcon({ className: "mt-pin", html: `<span style="background:${DAYC[x.d % DAYC.length]}">${x._n}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) });
      m.bindPopup(() => { const d = document.createElement("div"), a = document.createElement("a"); a.href = href(x); a.textContent = x.n; d.appendChild(a); return d; });
      m.addTo(layer); ll.push(x.ll);
    });
    if (ll.length === 1) map.setView(ll[0], 15); else map.fitBounds(ll, { padding: [30, 30], maxZoom: 15 });
    setTimeout(() => map && map.invalidateSize(), 60);
  }

  addEventListener("storage", e => { if (e.key === "jj_trip_v1") { st = J.load(); render(); } });
  addEventListener("hashchange", sharedIn);
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (map) drawMap(); }, 250); });
  render(); sharedIn();
})();
