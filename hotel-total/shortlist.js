// 都市のページの「候補」：エリアを複数選んで、くらべて、地図で位置を見て、宿探しへ渡す。手で直すのはこのファイル。
// 使うもの（scripts/build_trip.py がページに入れる）：PRD（エリアの点と事実）、PRT（言葉）、SLM（名所・空港）、Leaflet（vendor/leaflet/）。
// 並び順は PRIO_JS が "ranked" の知らせで渡す。選んだ候補はこの端末（localStorage の jtt_short_<都市>）にだけ保存する。
(() => {
  "use strict";
  const S = document.getElementById("prio"), RK = document.getElementById("rk");
  if (!S || !RK || typeof PRD === "undefined") return;
  const T = PRT, city = S.dataset.city, K = "jtt_short_" + city, MAXN = 5, JA = document.documentElement.lang === "ja";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const f = (s, o) => String(s || "").replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
  const D = {};
  PRD.forEach(d => { if (d.x) D[d.i] = d; });
  let st = { ids: [], edited: false };
  try { const v = JSON.parse(localStorage.getItem(K)); if (v && Array.isArray(v.ids)) st = { ids: v.ids.filter(i => D[i]).slice(0, MAXN), edited: !!v.edited }; } catch (e) {}
  let R = { rows: [], w: {}, any: false }, open = false, sent = false, timer = 0, note = "";
  const bar = document.getElementById("slbar"), box = document.getElementById("slcmp");
  const fitOf = i => { const r = R.rows.find(x => x.i === i); return r && r.m !== null && r.m !== undefined ? r.m : null; };
  const save = () => { try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) {} };

  // ---------- 候補の出し入れ ----------
  function toggle(i) {
    if (!D[i]) return;
    st.edited = true; note = "";
    if (st.ids.includes(i)) st.ids = st.ids.filter(x => x !== i);
    else if (st.ids.length >= MAXN) note = T.sl_max;
    else st.ids = [...st.ids, i];
    save();
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!sent && st.ids.length && typeof signal === "function") { sent = true; signal("shortlist", city + "_" + st.ids.slice().sort().join("-")); }
    }, 2000);
    paint();
  }
  function onRank(d) {
    R = d;
    if (!st.edited) st.ids = d.any ? d.rows.filter(r => D[r.i]).slice(0, 3).map(r => r.i) : [];
    paint();
  }

  // ---------- 一覧のボタンと、候補のバー ----------
  function btnHtml(i) {
    const on = st.ids.includes(i);
    return `<button type="button" class="slb${on ? " on" : ""}" data-sl="${esc(i)}" aria-pressed="${on}">${esc(on ? T.sl_in : T.sl_add)}</button>`;
  }
  function paintList() {
    RK.querySelectorAll("#prlist li[data-i]").forEach(li => {
      const i = li.dataset.i; if (!D[i]) return;
      const old = li.querySelector(":scope > .slb");
      const tmp = document.createElement("div"); tmp.innerHTML = btnHtml(i);
      if (old) old.replaceWith(tmp.firstChild); else li.appendChild(tmp.firstChild);
      li.classList.toggle("in", st.ids.includes(i));
    });
  }
  function paintBar() {
    const n = st.ids.length;
    if (!R.rows.length) { bar.hidden = true; document.body.classList.remove("has-slbar"); return; }
    bar.hidden = false; document.body.classList.add("has-slbar");
    bar.classList.toggle("empty", !n); document.body.classList.toggle("slbar-empty", !n);
    const chips = st.ids.map(i => `<li><button type="button" class="slchip" data-sl="${esc(i)}" aria-label="${esc(D[i].n)} ×">${esc(D[i].n)}<span aria-hidden="true">×</span></button></li>`).join("");
    const go = n >= 2 ? `<button type="button" class="btn slgo">${esc(f(open ? T.sl_view : T.sl_cmp, { n }))}</button>`
      : `<p class="slhint">${esc(n ? T.sl_more : T.sl_empty)}</p>`;
    bar.innerHTML = `<div class="slhead"><b>${esc(T.sl_h)}</b><span class="slcount">${n}/${MAXN}</span></div>`
      + (note ? `<p class="slnote warn">${esc(note)}</p>` : (!st.edited && n ? `<p class="slnote">${esc(T.sl_top3)}</p>` : ""))
      + (n ? `<ul class="slchips">${chips}</ul>` : "") + go;
  }
  function paint() {
    paintList(); paintBar(); paintMap(); paintMini();
    if (open) drawCompare();
  }

  // ---------- くらべる ----------
  const best = vals => {
    const ok = vals.filter(v => v !== null && v !== undefined);
    if (ok.length < 2) return new Set();
    const mx = Math.max(...ok), mn = Math.min(...ok);
    if (mx === mn) return new Set();
    return new Set(vals.map((v, j) => (v === mx ? j : -1)).filter(j => j >= 0));
  };
  function rowsOf(A) {
    const w = R.w || {};
    const night = (w.lively || 0) > (w.quiet || 0) ? "lively" : (w.quiet || 0) > 0 ? "quiet" : null;
    const nv = d => d.s.quiet >= 0.8 ? T.slc_q : d.s.quiet <= 0.2 ? T.slc_l : T.slc_m;
    const shin = d => d.s.shin >= 0.8 ? T.slc_shin_y : d.s.shin >= 0.6 ? T.slc_shin_m : T.slc_shin_n;
    return [
      R.any && { k: "fit", l: T.slc_fit, v: A.map(d => { const p = Math.round((fitOf(d.i) || 0) * 100); return `<b>${p}%</b><span class="prbar"><i style="width:${p}%"></i></span>`; }), s: A.map(d => fitOf(d.i)) },
      A.some(d => d.px || d.hp) && { k: "px", l: T.ag_hotel_px, v: A.map(d => d.hp ? `<span class="hp">${esc(d.hp)}</span>` : d.px ? `<span class="px">${"¥".repeat(d.px)}<span class="dim">${"¥".repeat(3 - d.px)}</span></span><br><small>${esc(T["px_" + d.px])}</small>` : "—"), s: A.map(() => null) },
      { k: "walk", l: T.slc_walk, v: A.map(d => esc(d.x.wk)), s: A.map(d => d.x.wk) },
      { k: "air", l: T.slc_air, v: A.map(d => `${esc(d.s.air >= 0.8 ? T.slc_air_y : T.slc_air_n)}<br>${esc(shin(d))}`), s: A.map(d => d.s.air + d.s.shin) },
      { k: "tr", l: T.slc_tr, v: A.map(d => esc(d.x.lg ? f(T.slc_tr_n, { n: d.x.lg }) : T.slc_tr_0) + (d.x.gt ? `<br><small>${esc(T.slc_tr_g)}</small>` : "")), s: A.map(d => -(d.x.lg + (d.x.gt ? 1 : 0))) },
      { k: "night", l: T.slc_night, v: A.map(d => esc(nv(d))), s: night ? A.map(d => d.s[night]) : A.map(() => null) },
      { k: "tax", l: T.slc_tax, v: A.map(d => esc(d.x.tx)), s: A.map(d => (d.x.txn === null || d.x.txn === undefined ? null : -d.x.txn)) },
      { k: "w10", l: T.slc_w10, v: A.map(d => esc(d.x.w10)), s: A.map(d => d.x.w10) },
      { k: "char", l: T.slc_char, v: A.map(d => esc(d.x.vt.join(JA ? "・" : " · ") || "—")), s: A.map(() => null) },
    ].filter(Boolean);
  }
  // 結論の1行：候補の中でいちばん良い項目（選んだ条件に関係の深いものを先に）
  const VF = [
    ["fit", d => fitOf(d.i), 0], ["walk", d => d.x.wk, 1], ["w10", d => d.x.w10, 1], ["air", d => d.s.air, 0.8], ["shin", d => d.s.shin, 0.8],
    ["tr", d => -(d.x.lg + (d.x.gt ? 1 : 0)), -99], ["quiet", d => d.s.quiet, 0.8], ["lively", d => d.s.lively, 0.8], ["food", d => d.s.food, 0.8],
    ["shop", d => d.s.shop, 0.8], ["trad", d => d.s.trad, 0.8], ["cheap", d => d.s.cheap, 0.8],
    ["tax", d => (d.x.txn === null || d.x.txn === undefined ? null : -d.x.txn), -1e9],
  ];
  function verdict(A) {
    const w = R.w || {};
    const wt = k => (k === "fit" ? -1 : (w[k] || 0) + (k === "w10" ? (w.few || 0) : 0) + (k === "tr" ? (w.kids || 0) : 0));
    const per = A.map(() => []);
    for (const [k, fn, min] of VF) {
      if (k === "fit" && !R.any) continue;
      const vals = A.map(fn), b = best(vals);
      if (b.size && b.size < A.length) b.forEach(j => { if (vals[j] >= min) per[j].push(k); });
    }
    const and = JA ? "・" : " and ";
    return A.map((d, j) => {
      const ks = per[j].filter(k => k !== "fit").sort((a, b) => wt(b) - wt(a)).slice(0, 2);
      const top = per[j].includes("fit");
      const txt = ks.length ? f(T.sv_best, { x: ks.map(k => T["sv_" + k]).join(and) }) : T.sv_none;
      return `<li><span class="sln">${j + 1}</span><b>${esc(d.n)}</b>${top ? `<span class="bestb">${esc(T.sv_top)}</span>` : ""}<span class="svt">${esc(txt)}</span></li>`;
    }).join("");
  }
  function svgMap(A) {
    const all = Object.values(D), lat0 = A.reduce((t, d) => t + d.x.ll[0], 0) / A.length, k = Math.cos(lat0 * Math.PI / 180);
    const P = d => [d.x.ll[1] * k, -d.x.ll[0]];
    const ps = A.map(P), xs = ps.map(p => p[0]), ys = ps.map(p => p[1]);
    const W = Math.round(Math.max(340, Math.min(1200, box.clientWidth - 36))), H = Math.round(Math.min(360, W * 0.62)), pad = W < 500 ? 56 : 80;
    let sx = Math.max(...xs) - Math.min(...xs), sy = Math.max(...ys) - Math.min(...ys);
    const minSpan = 0.02; if (sx < minSpan) sx = minSpan; if (sy < minSpan * 0.6) sy = minSpan * 0.6;
    const sc = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const tx = p => [W / 2 + (p[0] - cx) * sc, H / 2 + (p[1] - cy) * sc];
    let h = `<svg class="cmap slmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T.slc_map)}"><rect width="${W}" height="${H}" rx="14" class="bg"/>`;
    for (const d of all) {
      if (A.includes(d)) continue;
      const [x, y] = tx(P(d)); if (x < 6 || y < 6 || x > W - 6 || y > H - 6) continue;
      h += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="cother"><title>${esc(d.n)}</title></circle>`;
    }
    // 徒歩10分（800m）の円
    const mPerDeg = 111320, r800 = (T.walk10_m || 615) / mPerDeg * sc;
    A.forEach((d, j) => {
      const [x, y] = tx(P(d));
      const anchor = x > W * 0.62 ? "end" : "start", dx = anchor === "end" ? -14 : 14;
      h += `<a href="../area/${esc(d.i)}.html"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(10, r800).toFixed(1)}" class="cring"/>`
        + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" class="cpt"/><text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" class="cnum">${j + 1}</text>`
        + `<text x="${(x + dx).toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="${anchor}" class="cl">${esc(d.n)}</text></a>`;
    });
    // 縮尺
    const kmPx = 1000 / mPerDeg * sc; let km = [0.5, 1, 2, 5, 10, 20].find(v => v * kmPx >= 60) || 20;
    h += `<g class="scale"><line x1="20" y1="${H - 20}" x2="${(20 + km * kmPx).toFixed(1)}" y2="${H - 20}"/><text x="20" y="${H - 28}">${esc(f(T.slc_scale, { n: km }))}</text></g>`;
    return h + "</svg>";
  }
  // ---------- 地図の代わり（タイルを読めないとき・スマホの一覧の上の小さな地図）：全エリアを点と名前で。名前は枠からはみ出さず、重ならないように置く ----------
  function allSvg(W, H) {
    const all = Object.values(D); if (all.length < 2) return "";
    const lat0 = all.reduce((t, d) => t + d.x.ll[0], 0) / all.length, k = Math.cos(lat0 * Math.PI / 180);
    const Pll = ll => [ll[1] * k, -ll[0]], P = d => Pll(d.x.ll);
    // 遠く離れたエリア（空港のそばなど）は縮尺の計算から外し、枠の端に寄せる
    const ps = all.map(P), cx0 = ps.reduce((t, p) => t + p[0], 0) / ps.length, cy0 = ps.reduce((t, p) => t + p[1], 0) / ps.length;
    const dd = ps.map(p => Math.hypot(p[0] - cx0, p[1] - cy0)), med = dd.slice().sort((a, b) => a - b)[Math.floor(dd.length / 2)] || 0.01;
    const core = ps.filter((p, j) => dd[j] <= med * 2.5), xs = core.map(p => p[0]), ys = core.map(p => p[1]);
    const pad = W < 500 ? 34 : 48, fs = W < 500 ? 12 : 13;
    const sx = Math.max(Math.max(...xs) - Math.min(...xs), 0.01), sy = Math.max(Math.max(...ys) - Math.min(...ys), 0.008);
    const sc = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const proj = p => [W / 2 + (p[0] - cx) * sc, H / 2 + (p[1] - cy) * sc];
    const tw = s => [...s].reduce((t, ch) => t + (ch.charCodeAt(0) > 0x2e80 ? fs : fs * 0.56), 0);
    let h = `<svg class="cmap slmap allmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T.slc_map)}"><rect width="${W}" height="${H}" rx="12" class="bg"/>`, lab = "", lines = "";
    // 線路（geo.json から。JR・新幹線は濃く、私鉄・地下鉄は薄く）
    const RL = typeof SLM !== "undefined" && SLM.rail && SLM.rail.r ? SLM.rail : null;
    if (RL) {
      const paths = { s: "", j: "", o: "" };
      for (const [cl, a] of RL.r) {
        let d = "";
        for (let j = 0; j < a.length; j += 2) {
          const [x, y] = proj(Pll([RL.o[0] + a[j] / 1000, RL.o[1] + a[j + 1] / 1000]));
          d += (j ? "L" : "M") + x.toFixed(0) + " " + y.toFixed(0);
        }
        paths[cl] += d;
      }
      for (const cl of ["o", "j", "s"]) if (paths[cl]) h += `<path d="${paths[cl]}" class="rr r${cl}"/>`;
    }
    const pts = all.map(d => { const [x, y] = proj(P(d)); return { d, x: clamp(x, 14, W - 14), y: clamp(y, 14, H - 14) }; });
    const boxes = pts.map(q => [q.x - 7, q.y - 7, q.x + 7, q.y + 7]), on = new Set(st.ids), top = new Set(R.rows.filter(r => D[r.i] && r.m !== null).slice(0, 3).map(r => r.i));
    const hit = (x0, y0, w, hh, self) => boxes.some(b => b !== self && x0 < b[2] && x0 + w > b[0] && y0 < b[3] && y0 + hh > b[1]);
    // 主な駅（都市の玄関口）：四角で
    stShown = false;
    if (RL && RL.st) for (const s of RL.st) {
      const [x, y] = proj(Pll(s.ll)); if (x < 8 || y < 8 || x > W - 8 || y > H - 8) continue;
      if (pts.some(q => Math.hypot(q.x - x, q.y - y) < 12)) continue;   // エリアの点と重なるなら描かない（凡例も出さない）
      stShown = true;
      h += `<rect x="${(x - 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" width="12" height="12" rx="2" class="cst"><title>${esc(s.n)}</title></rect>`;
      boxes.push([x - 7, y - 7, x + 7, y + 7]);
    }
    pts.sort((a, b) => (on.has(b.d.i) - on.has(a.d.i)) || (top.has(b.d.i) - top.has(a.d.i)) || (b.d.x.term ? 1 : 0) - (a.d.x.term ? 1 : 0));
    for (const [qi, q] of pts.entries()) {
      const hh = fs + 4, short = q.d.n.split(/ [&/] |・|／/)[0], self = boxes[all.indexOf(q.d)];
      let put = null, nm = q.d.n, w = 0;
      // 近い位置から順に試し、離れた位置に置くときは点と名前を細い線で結ぶ。置けなければ短い名前で同じことをする
      search: for (const name of short !== q.d.n ? [q.d.n, short] : [q.d.n]) {
        w = tw(name) + 6;
        for (const r of [9, 22, 38, 56, 78]) {
          const tries = [[q.x + r, q.y - hh / 2, "start"], [q.x - r - w, q.y - hh / 2, "end"], [q.x - w / 2, q.y - r - hh, "middle"], [q.x - w / 2, q.y + r, "middle"],
            [q.x + r * 0.7, q.y - r * 0.7 - hh, "start"], [q.x + r * 0.7, q.y + r * 0.7, "start"], [q.x - r * 0.7 - w, q.y - r * 0.7 - hh, "end"], [q.x - r * 0.7 - w, q.y + r * 0.7, "end"]];
          for (const [x0, y0, an] of tries) {
            if (x0 < 2 || y0 < 2 || x0 + w > W - 2 || y0 + hh > H - 2) continue;
            if (hit(x0, y0, w, hh, self)) continue;
            put = [x0, y0, an, r]; nm = name; break search;
          }
        }
      }
      const cls = on.has(q.d.i) ? " on" : top.has(q.d.i) ? " top" : "";
      h += `<a href="../area/${esc(q.d.i)}.html"><circle cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${cls ? 7 : 5.5}" class="cpt${cls}"><title>${esc(q.d.n)}</title></circle></a>`;
      if (put) {
        boxes.push([put[0], put[1], put[0] + w, put[1] + hh]);
        const tx = put[2] === "start" ? put[0] + 3 : put[2] === "end" ? put[0] + w - 3 : put[0] + w / 2;
        if (put[3] > 9) {
          const lx = clamp(q.x, put[0], put[0] + w), ly = clamp(q.y, put[1], put[1] + hh);
          lines += `<line x1="${q.x.toFixed(1)}" y1="${q.y.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" class="cld"/>`;
        }
        lab += `<a href="../area/${esc(q.d.i)}.html"><text x="${tx.toFixed(1)}" y="${(put[1] + hh - 4).toFixed(1)}" text-anchor="${put[2]}" class="cl${cls}" style="font-size:${fs}px">${esc(nm)}</text></a>`;
      }
    }
    return h + lines + lab + "</svg>";
  }
  function paintMini() {
    const el = document.getElementById("rkmini"); if (!el) return;
    el.innerHTML = allSvg(Math.max(320, Math.min(720, el.clientWidth || 360)), Object.keys(D).length > 12 ? 320 : 230);
  }
  function drawCompare() {
    const A = st.ids.map(i => D[i]).filter(Boolean);
    if (A.length < 2) { box.innerHTML = `<h2 id="slcmp-h">${esc(T.slc_h)}</h2><p>${esc(T.sl_more)}</p>`; return; }
    const rows = rowsOf(A);
    const body = rows.map(r => {
      const b = best(r.s);
      return `<tr class="rlab"><th colspan="${A.length}" scope="colgroup">${esc(r.l)}</th></tr><tr>${r.v.map((v, j) => `<td class="${b.has(j) ? "best" : ""}">${v}${b.has(j) ? `<span class="bestb">${esc(T.slc_best)}</span>` : ""}</td>`).join("")}</tr>`;
    }).join("");
    const head2 = `<tr>${A.map((d, j) => `<th scope="col"><span class="sln">${j + 1}</span><a href="../area/${esc(d.i)}.html">${esc(d.n)}</a><small>${esc(d.e || "")}</small></th>`).join("")}</tr>`;
    const chk = RK.dataset.check;
    const hotels = A.map((d, j) => `<li><span class="sln">${j + 1}</span><div class="slhn"><b>${esc(d.n)}</b><small>${esc(f(T.slc_near, { st: d.x.st }))}</small></div>`
      + `<div class="outs"><a class="out" href="${esc(d.x.hb)}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/hotel-total/out/booking-short">${esc(T.slc_hb)}</a>`
      + `<a class="out" href="${esc(d.x.hg)}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/hotel-total/out/gmaps-hotels-short">${esc(T.slc_hg)}</a></div></li>`).join("");
    box.innerHTML = `<div class="slctop"><h2 id="slcmp-h">${esc(T.slc_h)}</h2><button type="button" class="chip ghost slclose">${esc(T.slc_close)}</button></div>`
      + `<p class="fine">${esc(T.slc_p)}</p>`
      + `<h3>${esc(T.slc_sum)}</h3><ol class="slverd">${verdict(A)}</ol>`
      + `<div class="scroll"><table class="tb sltb"><thead>${head2}</thead><tbody>${body}</tbody></table></div>`
      + `<h3>${esc(T.slc_map)}</h3>${svgMap(A)}`
      + `<h3>${esc(T.slc_hot)}</h3><p class="fine">${esc(T.slc_hot_p)}</p><ul class="slhot">${hotels}</ul>`
      + (chk ? `<div class="slchk"><p>${esc(T.slc_chk_p)}</p><a class="btn" href="${esc(chk)}?area=${encodeURIComponent(A[0].i)}&areas=${encodeURIComponent(A.map(d => d.i).join(","))}" data-goatcounter-click="/hotel-total/ev/cta/short-check">${esc(T.slc_chk)} →</a></div>` : "")
      + `<p class="fine">${esc(T.slc_rule)}</p>`;
  }
  function openCompare() {
    open = true; box.hidden = false; drawCompare(); paintBar();
    box.scrollIntoView({ behavior: "smooth", block: "start" });
    if (typeof signal === "function") signal("shortlist_cmp", city + "_" + st.ids.length);
  }

  // ---------- 地図（Leaflet・OpenStreetMap のタイル） ----------
  let map = null, layers = {}, failed = 0, stShown = false;
  const mq = window.matchMedia("(max-width: 960px)");
  function initMap() {
    if (map || failed >= 6) return;
    if (typeof window.L === "undefined") { failed = 6; const el = document.getElementById("rkmap"); if (el) { el.classList.add("off"); el.innerHTML = allSvg(Math.max(320, el.clientWidth || 480), fbH()); } paintMap(); return; }
    const Lf = window.L, el = document.getElementById("rkmap");
    map = Lf.map(el, { scrollWheelZoom: false, maxZoom: 17, zoomSnap: 0.5 });
    Lf.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 17, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    }).on("tileerror", () => { if (++failed === 6) fallback(); }).addTo(map);
    const pts = [];
    for (const d of Object.values(D)) {
      const c = Lf.circle(d.x.ll, { radius: T.walk10_m || 615, weight: 1, className: "rk-c" }).addTo(map);
      const m = Lf.circleMarker(d.x.ll, { radius: 6, weight: 2, className: "rk-m" + (d.x.term ? " term" : "") }).addTo(map);
      m.bindTooltip(esc(d.n), { permanent: true, direction: "right", offset: [7, 0], className: "rk-lbl" + (d.x.term ? " term" : "") });
      const pop = () => popupHtml(d);
      const po = { maxWidth: 280, autoPanPaddingTopLeft: [56, 16] }; c.bindPopup(pop, po); m.bindPopup(pop, po);
      layers[d.i] = { c, m };
      pts.push(d.x.ll);
    }
    for (const x of (typeof SLM !== "undefined" ? SLM.lm : [])) {
      Lf.circleMarker(x.ll, { radius: 3.5, weight: 1, className: "rk-lm", interactive: true }).bindTooltip(esc(x.n), { className: "rk-lmt", direction: "top" }).addTo(map);
    }
    for (const x of (typeof SLM !== "undefined" ? SLM.air : [])) {
      Lf.marker(x.ll, { icon: Lf.divIcon({ className: "rk-air", html: "<span>✈</span>", iconSize: [24, 24] }) }).bindTooltip(esc(x.n), { direction: "top" }).addTo(map);
    }
    // 空港の近くなど、離れたエリアで地図が引きすぎないように、中心から遠いもの（中央値の2.5倍超）は最初の範囲から外す
    const cy = pts.reduce((t, p) => t + p[0], 0) / pts.length, cx = pts.reduce((t, p) => t + p[1], 0) / pts.length;
    const dd = pts.map(p => Math.hypot(p[0] - cy, (p[1] - cx) * Math.cos(cy * Math.PI / 180))), med = dd.slice().sort((a, b) => a - b)[Math.floor(dd.length / 2)];
    const core = pts.filter((p, k) => dd[k] <= med * 2.5);
    map.fitBounds(core.length >= 3 ? core : pts, { padding: [24, 24] });
    map.on("zoomend moveend", () => paintMap());
    paintMap();
  }
  // タイルが読めない（通信が弱い・つながらない）ときは、地図の代わりに点と名前だけの図を出す
  const fbH = () => (mq.matches ? 420 : Math.max(380, Math.min(720, innerHeight - 250)));
  function fallback() {
    const el = document.getElementById("rkmap"); if (!el) return;
    try { map.remove(); } catch (e) {}
    map = null; layers = {};
    el.classList.add("off"); el.innerHTML = allSvg(Math.max(320, el.clientWidth || 480), fbH());
    paintMap();
  }
  function popupHtml(d) {
    const p = fitOf(d.i), g = Object.values(d.g || {}).slice(0, 2), b = Object.values(d.b || {}).slice(0, 1);
    return `<div class="rkpop"><b>${esc(d.n)}</b>${d.e ? `<p class="expl">${esc(d.e)}</p>` : ""}`
      + (p !== null ? `<p class="prm">${Math.round(p * 100)}% ${esc(T.pr_match)}</p>` : "")
      + (g.length ? `<ul class="pro">${g.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + (b.length ? `<ul class="con">${b.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "")
      + `<div class="rkpa">${btnHtml(d.i)}<a href="../area/${esc(d.i)}.html">${esc(T.map_open)} →</a></div></div>`;
  }
  function paintMap() {
    const lg = RK.querySelector(".rk-legend");
    if (lg) {
      const air = (typeof SLM !== "undefined" ? SLM.air : []).map(x => f(T.map_air1, { n: x.n, km: x.km, dir: x.dir }));
      const stn = failed >= 6 && stShown && typeof SLM !== "undefined" && SLM.rail && SLM.rail.st && SLM.rail.st[0] ? `<span class="lgst"><i></i>${esc(SLM.rail.st[0].n)}</span> ` : "";
      lg.innerHTML = failed >= 6 ? stn : esc(R.any ? T.map_legend : T.map_legend0)
        + (air.length ? (failed >= 6 ? "" : " ") + esc(f(T.map_air, { list: air.join(JA ? "、" : ", ") })) : "");
    }
    if (!map) return;
    const ms = R.rows.filter(r => D[r.i] && r.m !== null).map(r => r.m), mn = Math.min(...ms, 1), mx = Math.max(...ms, 0);
    const lab = new Set([...st.ids, ...R.rows.slice(0, 8).map(r => r.i)]);
    for (const [i, { c, m }] of Object.entries(layers)) {
      const fm = fitOf(i), t = fm === null || mx <= mn ? 0.35 : (fm - mn) / (mx - mn), on = st.ids.includes(i);
      c.setStyle({ fillOpacity: 0.08 + 0.42 * t, opacity: on ? 1 : 0.5, weight: on ? 3 : 1 });
      const el = c.getElement(); if (el) el.classList.toggle("on", on);
      const me = m.getElement(); if (me) me.classList.toggle("on", on);
      const tt = m.getTooltip(); const te = tt && tt.getElement();
      if (te) te.classList.toggle("on", on);
    }
    declutter(lab);
  }
  // 名前が重なるときだけ、優先度の低い名前を隠す（拡大すると全部出る）。点は常に出す
  function declutter(lab) {
    if (!map) return;
    const ids = Object.keys(layers).sort((a, b) => (st.ids.includes(b) - st.ids.includes(a)) || (lab.has(b) - lab.has(a)) || ((D[b].x.term ? 1 : 0) - (D[a].x.term ? 1 : 0)));
    const placed = [], M = map.getContainer().getBoundingClientRect();
    for (const i of ids) {
      const tt = layers[i].m.getTooltip(), te = tt && tt.getElement(); if (!te) continue;
      te.classList.remove("dim");
      let ok = null;
      for (const [dir, off] of [["right", [7, 0]], ["left", [-7, 0]], ["top", [0, -7]], ["bottom", [0, 7]]]) {
        tt.options.direction = dir; tt.options.offset = off; tt.update();
        const r = te.getBoundingClientRect();
        if (r.left >= M.left + 2 && r.right <= M.right - 2 && r.top >= M.top + 2 && r.bottom <= M.bottom - 2 && !placed.some(p => r.left < p.right && r.right > p.left && r.top < p.bottom && r.bottom > p.top)) { ok = r; break; }
      }
      if (ok) placed.push(ok); else te.classList.add("dim");
    }
  }
  function setView(v) {
    RK.dataset.view = v;
    RK.querySelectorAll(".rk-tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.v === v)));
    if (v === "map") { initMap(); if (map) setTimeout(() => map && map.invalidateSize(), 50); }
    if (failed >= 6 && v === "map") { const el = document.getElementById("rkmap"); if (el && el.classList.contains("off")) el.innerHTML = allSvg(Math.max(320, el.clientWidth || 360), fbH()); }
  }

  // ---------- 操作 ----------
  RK.addEventListener("click", e => {
    const b = e.target.closest("[data-sl]");
    if (b) { e.preventDefault(); const i = b.dataset.sl; toggle(i); if (b.closest(".leaflet-popup") && b.isConnected) b.outerHTML = btnHtml(i); return; }
    if (e.target.closest(".slgo")) { open ? box.scrollIntoView({ behavior: "smooth", block: "start" }) : openCompare(); return; }
    const t = e.target.closest(".rk-tab"); if (t) setView(t.dataset.v);
  });
  box.addEventListener("click", e => { if (e.target.closest(".slclose")) { open = false; box.hidden = true; paintBar(); RK.scrollIntoView({ block: "start" }); } });
  S.addEventListener("ranked", e => onRank(e.detail));
  // くらべる表が見えている間は、スマホの下のバーを隠す（表を隠さないように）
  if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(x => bar.classList.toggle("away", x.isIntersecting))).observe(box);
  setView("list");
  // パソコンの幅では、一覧の横に地図を最初から出す（スマホでは「地図」を押したときだけ読み込む）
  const deskInit = () => { if (!mq.matches) { initMap(); if (map) setTimeout(() => map && map.invalidateSize(), 50); } };
  if (mq.addEventListener) mq.addEventListener("change", deskInit);
  if (window.PRANK) onRank(window.PRANK);
  deskInit();
})();
