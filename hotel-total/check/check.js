// 宿の便利さチェック（check/）。手で直すのはこのファイル。データは scripts/build_check.py が data/ に作る。
// 入れた場所・部屋の情報はこのブラウザの中だけで使い、外へは送らない（送るのはエリアと結論の分類の件数だけ）。
(() => {
  "use strict";
  const U = CK_UI, L = CK_LANG, $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (t, o) => String(t).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");
  const WALK = 80 / 1.3;           // 直線 1 m あたり：道のりは直線の 1.3 倍、80 m/分
  const WAIT = 3;                   // 最初に乗るときの待ち（分）
  const ORIGIN_R = 1500, END_R = 1200, DIRECT_R = 2500;
  const S = { meta: null, rail: null, g: null, area: null, map: null, pin: null, method: "map", st: null, mode: "hotel", touched: false, short: [] };

  function dist(a1, o1, a2, o2) {
    const k = Math.cos((a1 + a2) / 2 * Math.PI / 180);
    return Math.hypot((a1 - a2) * 111320, (o1 - o2) * 111320 * k);
  }
  const walkMin = m => m / WALK;
  const mins = v => Math.max(1, Math.round(v));
  const fmtMin = v => fmt(U.min, { n: mins(v) });
  function fmtRange(a, b) {
    const x = mins(a), y = mins(b);
    return x === y ? fmtMin(a) : (L === "ja" ? `${x}〜${y}分` : `${x}–${y} min`);
  }

  // ---------- 名前（英語版はローマ字） ----------
  function stName(n, op) {
    if (L === "ja") return n;
    const m = S.meta.names_en;
    return (op && m[`${n}@${op}`]) || m[n] || n;
  }
  function opName(op) { return (L === "ja" ? S.meta.ops_ja[op] : S.meta.ops_en[op]) || op; }
  function lineName(li) {
    const [oi, ln] = S.rail.lines[li], op = S.rail.ops[oi];
    let name;
    if (L === "en") name = S.meta.lines_en[`${op}|${ln}`] || ln;
    else { const m = ln.match(/[(（](.+?)[)）]/); name = m ? m[1] : ln.replace(/^\d+号線/, ""); }
    const o = opName(op);
    return name.startsWith(o) || name.startsWith(o.replace(/[（(].*$/, "")) ? name : `${o} ${name}`.trim();
  }

  // ---------- 鉄道のつながり ----------
  function prepGraph(r) {
    const N = r.nodes.length / 4, name = new Int32Array(N), line = new Int32Array(N), lat = new Float64Array(N), lon = new Float64Array(N);
    for (let i = 0; i < N; i++) { name[i] = r.nodes[i * 4]; line[i] = r.nodes[i * 4 + 1]; lat[i] = r.nodes[i * 4 + 2] / 1e5; lon[i] = r.nodes[i * 4 + 3] / 1e5; }
    const adj = Array.from({ length: N }, () => []);
    for (let k = 0; k < r.edges.length; k += 3) {
      const a = r.edges[k], b = r.edges[k + 1], d = r.edges[k + 2];
      if (r.lines[line[a]][2] === "s") continue;   // 新幹線は使わない（特急料金がかかり、近距離の目安には向かない）
      const [v, dw] = r.speed[r.lines[line[a]][2]];
      const t = d / 1000 / v * 60 + dw;
      adj[a].push([b, t, 0]); adj[b].push([a, t, 0]);
    }
    // 快速・特急（追加料金なし）の停車駅どうしの区間と、路線の名前だけが変わる直通（scripts/rail_time.py が rail.json に足す）
    if (r.exp) for (let k = 0; k < r.exp.length; k += 3) { const a = r.exp[k], b = r.exp[k + 1], t = r.exp[k + 2] / 10; adj[a].push([b, t, 0]); adj[b].push([a, t, 0]); }
    if (r.thr) for (let k = 0; k < r.thr.length; k += 2) { const a = r.thr[k], b = r.thr[k + 1]; adj[a].push([b, 0, 0]); adj[b].push([a, 0, 0]); }
    for (let k = 0; k < r.xfer.length; k += 4) {
      const a = r.xfer[k], b = r.xfer[k + 1], t = r.xfer[k + 2] / 10, g = r.xfer[k + 3];
      adj[a].push([b, t, 1 + g]); adj[b].push([a, t, 1 + g]);
    }
    const grid = new Map(), key = (a, o) => `${Math.floor(a / 0.01)},${Math.floor(o / 0.012)}`;
    for (let i = 0; i < N; i++) { const k = key(lat[i], lon[i]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
    return { N, name, line, lat, lon, adj, grid, key };
  }
  function near(a, o, R) {
    const G = S.g, out = [], ga = Math.floor(a / 0.01), go = Math.floor(o / 0.012), sa = Math.ceil(R / 1100) + 1, so = Math.ceil(R / 1000) + 1;
    for (let i = -sa; i <= sa; i++) for (let j = -so; j <= so; j++) {
      const c = G.grid.get(`${ga + i},${go + j}`); if (!c) continue;
      for (const n of c) { const d = dist(a, o, G.lat[n], G.lon[n]); if (d <= R) out.push([n, d]); }
    }
    return out.sort((x, y) => x[1] - y[1]);
  }
  // 二分ヒープの Dijkstra（出発点は「歩き＋待ち」を足した複数の駅）
  function dijkstra(srcs) {
    const G = S.g, D = new Float64Array(G.N).fill(Infinity), P = new Int32Array(G.N).fill(-1), PT = new Int8Array(G.N);
    const h = [];
    const push = (d, n) => { h.push([d, n]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
    const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
    for (const [n, c] of srcs) if (c < D[n]) { D[n] = c; push(c, n); }
    while (h.length) {
      const [d, u] = pop();
      if (d > D[u] || d > 240) continue;
      for (const [v, w, t] of G.adj[u]) { const nd = d + w; if (nd < D[v]) { D[v] = nd; P[v] = u; PT[v] = t; push(nd, v); } }
    }
    return { D, P, PT };
  }
  // 1つの出発点から、行き先ごとの「最善の時間と経路」
  function solve(o, dests) {
    const srcs = near(o.lat, o.lon, ORIGIN_R).map(([n, d]) => [n, (o.fixed && o.fixed.has(n) ? o.fixedMin : walkMin(d)) + WAIT]);
    if (o.fixed) for (const n of o.fixed) if (!srcs.some(x => x[0] === n)) srcs.push([n, o.fixedMin + WAIT]);
    if (!srcs.length) near(o.lat, o.lon, 4000).slice(0, 12).forEach(([n, d]) => srcs.push([n, walkMin(d) + WAIT]));
    const R = dijkstra(srcs), G = S.g;
    const srcWalk = new Map(srcs.map(([n, c]) => [n, c - WAIT]));
    return dests.map(ds => {
      let best = { t: Infinity };
      const dd = dist(o.lat, o.lon, ds.lat, ds.lon);
      if (dd <= DIRECT_R) best = { t: walkMin(dd), direct: true };
      for (const [n, d] of near(ds.lat, ds.lon, END_R)) {
        const t = R.D[n] + walkMin(d);
        if (t < best.t) best = { t, end: n, endWalk: walkMin(d) };
      }
      if (best.end !== undefined) {
        const path = []; let n = best.end;
        while (n !== -1) { path.unshift([n, R.PT[n]]); n = R.P[n]; }
        best.path = path; best.startWalk = srcWalk.get(path[0][0]) ?? 0;
      }
      return best;
    });
  }
  // 経路を人の読める手順にする
  function steps(b) {
    if (b.direct) return { list: [fmt(U.rt_direct, { min: mins(b.t) })], lines: [], stations: [] };
    if (!b.path) return { list: [U.rt_none], lines: [], stations: [] };
    const G = S.g, out = [], usedLines = [], stations = [];
    out.push(fmt(U.rt_walk, { min: mins(b.startWalk) }));
    let i = 0; const p = b.path;
    while (i < p.length) {
      let j = i;
      while (j + 1 < p.length && p[j + 1][1] === 0) j++;
      const a = p[i][0], z = p[j][0], ln = G.line[a];
      const nm = n => stName(S.rail.names[G.name[n]], S.rail.ops[S.rail.lines[G.line[n]][0]]);
      if (j > i) {
        let t = 0; for (let k = i + 1; k <= j; k++) { const e = G.adj[p[k - 1][0]].find(x => x[0] === p[k][0] && x[2] === 0); t += e ? e[1] : 0; }
        let s = fmt(U.rt_ride, { line: lineName(ln), a: nm(a), b: nm(z), n: j - i, min: mins(t) });
        out.push(s); usedLines.push(ln); stations.push(S.rail.names[G.name[a]], S.rail.names[G.name[z]]);
      }
      if (j + 1 < p.length) {
        const nx = p[j + 1], e = G.adj[z].find(x => x[0] === nx[0] && x[2] > 0);
        let s = fmt(U.rt_xfer, { st: nm(z), min: mins(e ? e[1] : 6) });
        if (nx[1] === 2) s += ` <span class="w">(${esc(U.rt_gate)})</span>`;
        out.push(s);
      }
      i = j + 1;
    }
    if (b.endWalk >= 0.5) out.push(fmt(U.rt_walk, { min: mins(b.endWalk) }));
    return { list: out, lines: usedLines, stations };
  }
  // 最寄りの駅（同じ名前で 400 m 以内はまとめる）
  function nearestStations(o, R = ORIGIN_R) {
    const G = S.g, groups = [];
    for (const [n, d] of near(o.lat, o.lon, R)) {
      const nm = S.rail.names[G.name[n]];
      let g = groups.find(x => x.n === nm && dist(x.lat, x.lon, G.lat[n], G.lon[n]) < 400);
      if (!g) { g = { n: nm, d, lat: G.lat[n], lon: G.lon[n], nodes: [], op: S.rail.ops[S.rail.lines[G.line[n]][0]] }; groups.push(g); }
      g.nodes.push(n);
    }
    return groups;
  }

  // ---------- 地図 ----------
  const W = 640, MAP_R = 1400;
  function proj(c) {
    const k = Math.cos(c[0] * Math.PI / 180), s = (W / 2) / MAP_R;
    return { f: (a, o) => [W / 2 + (o - c[1]) * 111320 * k * s, W / 2 - (a - c[0]) * 111320 * s], inv: (x, y) => [c[0] - (y - W / 2) / (111320 * s), c[1] + (x - W / 2) / (111320 * k * s)], s };
  }
  function drawMap() {
    const box = $("mapw"), m = S.map;
    if (!m) { box.innerHTML = ""; return; }
    const P = proj(m.base), parts = [`<rect width="${W}" height="${W}" class="bg"/>`];
    for (const r of [20 * WALK, 10 * WALK]) parts.push(`<circle cx="${W / 2}" cy="${W / 2}" r="${(r * P.s).toFixed(1)}" class="ring"/>`);
    const rp = { s: [], j: [], o: [] };
    for (const [t, d] of m.rail) {
      let x = 0, y = 0; const pts = [];
      for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; const q = P.f(y / 1e5, x / 1e5); pts.push(q[0].toFixed(0) + " " + q[1].toFixed(0)); }
      (t === "1" ? rp.s : t === "2" ? rp.j : rp.o).push("M" + pts.join(" "));
    }
    for (const k of ["o", "j", "s"]) if (rp[k].length) parts.push(`<path d="${rp[k].join("")}" class="r${k}"/>`);
    const lmset = new Set(S.area.lm.map(x => x.n + Math.round(x.lat * 1000)));
    const boxes = [], dots = [], labels = [];
    const free = (x0, y0, x1, y1) => x0 > 4 && y0 > 4 && x1 < W - 4 && y1 < W - 4 && boxes.every(b => x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3]);
    const rank = s => s[0] === S.area.base.n && dist(s[1], s[2], m.base[0], m.base[1]) < 50 ? 0 : lmset.has(s[0] + Math.round(s[1] * 1000)) ? 1 : 2;
    const sts = m.st.slice().sort((a, b) => rank(a) - rank(b) || dist(a[1], a[2], m.base[0], m.base[1]) - dist(b[1], b[2], m.base[0], m.base[1]));
    for (const s of sts) {
      const [x, y] = P.f(s[1], s[2]); if (x < 8 || y < 8 || x > W - 8 || y > W - 8) continue;
      const rk = rank(s), rad = rk === 0 ? 9 : rk === 1 ? 6.5 : 4.5, cls = rk === 0 ? "sb" : rk === 1 ? "sl" : "st";
      boxes.push([x - rad, y - rad, x + rad, y + rad]);
      dots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rad}" class="${cls}"/>`);
      const name = stName(s[0], s[3][0]), fs = rk === 0 ? 16 : rk === 1 ? 13.5 : 11.5;
      const w = [...name].reduce((a, ch) => a + fs * (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.6), 0);
      for (const [dx, dy, anc] of [[rad + 4, fs * .35, "start"], [-rad - 4, fs * .35, "end"], [0, -rad - 5, "middle"], [0, rad + fs, "middle"]]) {
        const x0 = x + dx - (anc === "end" ? w : anc === "middle" ? w / 2 : 0), y0 = y + dy - fs * .85;
        if (free(x0, y0, x0 + w, y0 + fs * 1.1)) { boxes.push([x0, y0, x0 + w, y0 + fs * 1.1]); labels.push(`<text x="${(x + dx).toFixed(0)}" y="${(y + dy).toFixed(0)}" text-anchor="${anc}" class="l${cls[1]}">${esc(name)}</text>`); break; }
      }
    }
    parts.push(...dots, ...labels);
    let off = "";
    if (S.pin) {
      const [x, y] = P.f(S.pin.lat, S.pin.lon), r = S.pin.r * P.s;
      if (x >= 0 && y >= 0 && x <= W && y <= W) {
        if (r > 0) parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" class="unc"/>`);
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" class="pin"/>`);
      } else {
        const ang = Math.atan2(y - W / 2, x - W / 2), ex = W / 2 + Math.cos(ang) * (W / 2 - 24), ey = W / 2 + Math.sin(ang) * (W / 2 - 24);
        parts.push(`<g transform="translate(${ex.toFixed(0)} ${ey.toFixed(0)}) rotate(${(ang * 180 / Math.PI + 90).toFixed(0)})"><path d="M0 -16L12 8L0 2L-12 8Z" class="arr"/></g>`);
        off = `<div class="off">${esc(fmt(U.off_map, { km: (dist(S.pin.lat, S.pin.lon, m.base[0], m.base[1]) / 1000).toFixed(1) }))}</div>`;
      }
    }
    parts.push(`<g class="sc"><path d="M20 ${W - 22}v6h${(500 * P.s).toFixed(0)}v-6"/><text x="20" y="${W - 32}">500 m</text></g>`);
    box.innerHTML = `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="${esc(L === "ja" ? S.area.ja : S.area.en)}">${parts.join("")}</svg>${off}`;
    box.querySelector("svg").addEventListener("click", ev => {
      const svg = ev.currentTarget, pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const q = pt.matrixTransform(svg.getScreenCTM().inverse()), [a, o] = P.inv(q.x, q.y);
      S.method = "map"; S.st = null; setPin(a, o, true);
    });
  }

  // ---------- 入力 ----------
  function parseLoc(txt) {
    const t = String(txt || "").trim(); let m;
    const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination|center)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i, /^\s*\(?(-?\d{1,2}\.\d+)\s*[,，\s]\s*(-?\d{2,3}\.\d+)\)?\s*$/];
    for (const p of pats) if ((m = t.match(p))) { const a = +m[1], o = +m[2]; if (a > 20 && a < 46 && o > 122 && o < 154) return [a, o]; }
    return null;
  }
  function areaById(id) { return S.meta.areas.find(a => a.id === id); }
  function nearestArea(a, o) { let b = null, bd = Infinity; for (const x of S.meta.areas) { const d = dist(a, o, x.base.lat, x.base.lon); if (d < bd) { bd = d; b = x; } } return [b, bd]; }
  function fillAreas(reg, sel) {
    const as = S.meta.areas.filter(a => a.r === reg);
    $("area").innerHTML = as.map(a => `<option value="${a.id}">${esc(L === "ja" ? a.ja : a.en)}</option>`).join("");
    if (sel) $("area").value = sel;
  }
  async function setArea(id, keepPin) {
    const a = areaById(id) || S.meta.areas[0];
    S.area = a; $("reg").value = a.r; fillAreas(a.r, a.id);
    try { S.map = await (await fetch(`data/map/${a.id}.json`)).json(); } catch (e) { S.map = null; }
    if (!keepPin) S.pin = null;
    fillStations();
    drawMap(); run();
  }
  function fillStations() {
    if (!S.g || !S.area) return;
    const seen = new Set(), opts = [];
    for (const [n] of near(S.area.base.lat, S.area.base.lon, 6000)) {
      const k = S.rail.names[S.g.name[n]], v = stName(k, S.rail.ops[S.rail.lines[S.g.line[n]][0]]);
      if (!seen.has(v)) { seen.add(v); opts.push(`<option value="${esc(v)}">`); }
    }
    $("stl").innerHTML = opts.join("");
  }
  async function setPin(a, o, user) {
    const r = +(document.querySelector("input[name=unc]:checked") || {}).value || 0;
    S.pin = { lat: a, lon: o, r: S.method === "st" ? S.pin.r : r };
    if (user) S.touched = true;
    const [na, nd] = nearestArea(a, o);
    if (na && na.id !== S.area.id && dist(a, o, S.area.base.lat, S.area.base.lon) > 3000 && nd < dist(a, o, S.area.base.lat, S.area.base.lon) - 500) { await setArea(na.id, true); return; }
    drawMap(); run();
  }
  function lookupStation(q) {
    q = q.trim().toLowerCase().replace(/\s*(station|駅)$/, ""); if (!q) return null;
    let best = null, bd = Infinity;
    for (let n = 0; n < S.g.N; n++) {
      const k = S.rail.names[S.g.name[n]], en = (S.meta.names_en[k] || "").toLowerCase();
      if (k.toLowerCase() === q || en === q || stName(k, S.rail.ops[S.rail.lines[S.g.line[n]][0]]).toLowerCase() === q) {
        const d = dist(S.area.base.lat, S.area.base.lon, S.g.lat[n], S.g.lon[n]); if (d < bd) { bd = d; best = n; }
      }
    }
    return best;
  }

  // ---------- 計算と表示 ----------
  function samples() {
    const p = S.pin, out = [];
    if (!p.r) return [{ lat: p.lat, lon: p.lon }];
    const k = Math.cos(p.lat * Math.PI / 180);
    if (S.method !== "st") out.push({ lat: p.lat, lon: p.lon });
    for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; out.push({ lat: p.lat + Math.sin(t) * p.r / 111320, lon: p.lon + Math.cos(t) * p.r / (111320 * k) }); }
    if (S.method === "st") for (const s of out) { s.fixed = S.st.nodes; s.fixedMin = S.st.min; }
    return out;
  }
  function destList() {
    const a = S.area, out = [], seen = new Set();
    const add = (d) => { const k = d.n + Math.round(d.lat * 1000); if (seen.has(k)) return; seen.add(k); out.push(d); };
    add({ lat: a.base.lat, lon: a.base.lon, n: a.base.n, label: L === "ja" ? a.ja : a.en, kind: "base", op: a.base.ops[0] });
    for (const l of a.lm) add({ lat: l.lat, lon: l.lon, n: l.n, label: L === "ja" ? l.ja : l.en, kind: "lm" });
    const nArea = out.length;
    const others = S.meta.areas.filter(x => x.r === a.r && x.major && x.id !== a.id && dist(x.base.lat, x.base.lon, a.base.lat, a.base.lon) < 60000)
      .sort((x, y) => dist(x.base.lat, x.base.lon, a.base.lat, a.base.lon) - dist(y.base.lat, y.base.lon, a.base.lat, a.base.lon)).slice(0, 6);
    for (const x of others) add({ lat: x.base.lat, lon: x.base.lon, n: x.base.n, label: L === "ja" ? x.ja : x.en, kind: "area", op: x.base.ops[0], id: x.id });
    return { all: out, nArea };
  }
  const H = s => fmt(U.hr, { n: s });
  function run() {
    const res = $("res");
    if (!S.g || !S.area) { res.innerHTML = `<p class="empty">${esc(U.loading)}</p>`; return; }
    if (!S.pin) { res.innerHTML = `<p class="empty">${esc(U.empty)}</p>`; updateUrl(); return; }
    const { all, nArea } = destList();
    const smp = samples();
    const per = smp.map(o => solve(o, all));
    const base = solve({ lat: S.area.base.lat, lon: S.area.base.lon }, all);
    // 代表の点（範囲のまん中）を選ぶ
    const sums = per.map(r => r.slice(0, nArea).reduce((s, b) => s + Math.min(b.t, 240), 0));
    const order = sums.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
    const mid = order[Math.floor(order.length / 2)][1], typ = per[mid], o = smp[mid];
    const center = { lat: S.pin.lat, lon: S.pin.lon };
    // 最寄り駅
    let groups = nearestStations(center).slice(0, 5);
    let nearWalk, nearName;
    if (S.method === "st") { nearWalk = S.st.min; nearName = stName(S.st.name, S.st.op); }
    else if (groups.length) { nearWalk = walkMin(groups[0].d); nearName = stName(groups[0].n, groups[0].op); }
    const farAll = smp.map(s => { const g = near(s.lat, s.lon, 4000)[0]; return g ? g[1] : 9999; });
    const nearestM = Math.min(...farAll);
    // 徒歩10分以内の路線
    const lines10 = new Set();
    const g10 = S.method === "st" ? nearestStations(center, 10 * WALK + S.pin.r) : groups.filter(g => walkMin(g.d) <= 10);
    if (S.method === "st" && S.st.min <= 10) S.st.nodes.forEach(n => lines10.add(S.g.line[n]));
    for (const g of g10) for (const n of g.nodes) if (S.method !== "st" || walkMin(Math.max(0, g.d - S.pin.r)) <= 10) lines10.add(S.g.line[n]);
    // 名所までの差（基準の駅に泊まった場合と比べて）
    const dIdx = [...Array(nArea).keys()];
    const deltaOf = r => dIdx.reduce((s, i) => s + (Math.min(r[i].t, 240) - Math.min(base[i].t, 240)), 0) / nArea;
    const delta = deltaOf(typ), deltas = per.map(deltaOf), dMin = Math.min(...deltas), dMax = Math.max(...deltas);
    const spread = Math.max(...dIdx.map(i => Math.max(...per.map(r => r[i].t)) - Math.min(...per.map(r => r[i].t))));
    const maxArea = Math.max(...dIdx.map(i => typ[i].t));
    // 結論
    const pts = (nearWalk <= 8 ? 0 : nearWalk <= 15 ? 1 : 2) + (delta <= 5 ? 0 : delta <= 15 ? 1 : 2) + (lines10.size >= 2 ? 0 : lines10.size === 1 ? 1 : 2);
    let v = pts <= 1 ? "good" : pts <= 3 ? "ok" : "bad";
    if (nearWalk > 20 || nearestM > 2000) v = "bad";
    const pros = [], cons = [];
    if (nearWalk <= 5) pros.push(fmt(U.p_walk, { min: mins(nearWalk), st: nearName }));
    if (lines10.size >= 3) pros.push(fmt(U.p_lines, { n: lines10.size }));
    if (maxArea <= 20) pros.push(fmt(U.p_sights, { min: mins(maxArea) }));
    if (nearestM > 2000) cons.push(U.c_far);
    if (!lines10.size) cons.push(U.c_none);
    else if (lines10.size === 1) cons.push(fmt(U.c_one, { line: lineName([...lines10][0]) }));
    if (nearWalk > 10 && lines10.size) cons.push(fmt(U.c_walk, { min: mins(nearWalk), st: nearName }));
    const baseName = stName(S.area.base.n, S.area.base.ops[0]);
    if (delta >= 10) cons.push(fmt(U.c_add, { min: mins(delta), base: baseName }));
    if (spread >= 8) cons.push(fmt(U.c_range, { min: mins(spread) }));
    const trips = Math.max(1, +$("trips").value || 3), nights = Math.max(1, +$("nights").value || 2), rate = 0;
    const ranged = S.pin.r > 0 && dMax - dMin >= 1;
    const dTxt = ranged ? fmtRange(Math.max(0, dMin), Math.max(0, dMax)) : fmtMin(Math.max(0, delta));
    const hrs = x => (Math.max(0, x) * trips * nights / 60).toFixed(1);
    const hTxt = ranged ? (hrs(dMin) === hrs(dMax) ? H(hrs(dMin)) : `${hrs(dMin)}–${hrs(dMax)} ${L === "ja" ? "時間" : "h"}`) : H(hrs(delta));
    let vs = delta >= 2 ? fmt(U.vs, { base: esc(baseName), d: esc(dTxt), h: esc(hTxt) }) : fmt(U.vs_less, { base: esc(baseName), d: esc(dTxt) });
    if (rate && delta >= 2) vs += `<br>${fmt(U.yen_cost, { rate: rate.toLocaleString(), cost: Math.round(Math.max(0, delta) * trips * nights / 60 * rate / 100) * 100 > 0 ? (Math.round(delta * trips * nights / 60 * rate / 100) * 100).toLocaleString() : "0" })}`;
    const vLabel = (() => {
      const vs2 = new Set(per.map((r, i) => {
        const nw = S.method === "st" ? S.st.min : (() => { const g = near(smp[i].lat, smp[i].lon, ORIGIN_R)[0]; return g ? walkMin(g[1]) : 99; })();
        const p2 = (nw <= 8 ? 0 : nw <= 15 ? 1 : 2) + (deltas[i] <= 5 ? 0 : deltas[i] <= 15 ? 1 : 2) + (lines10.size >= 2 ? 0 : lines10.size === 1 ? 1 : 2);
        return (nw > 20 || farAll[i] > 2000) ? "bad" : p2 <= 1 ? "good" : p2 <= 3 ? "ok" : "bad";
      }));
      const ordr = ["good", "ok", "bad"].filter(x => vs2.has(x));
      return ordr.length > 1 ? `${U.v[ordr[0]]} – ${U.v[ordr[ordr.length - 1]]}` : U.v[v];
    })();
    const roomLine = roomSummary();
    let h = `<div class="vd ${v}"><div class="vl">${esc(U.v_h)}</div><div class="vv">${esc(vLabel)}</div><p>${vs}</p>${roomLine ? `<p>${roomLine}</p>` : ""}
<div class="ckpc">${pros.length ? `<div class="ckpro"><h3>${esc(U.pros)}</h3><ul>${pros.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}${cons.length ? `<div class="ckcon"><h3>${esc(U.cons)}</h3><ul>${cons.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}</div></div>`;
    if (S.short.length > 1) h += shortHtml(center);
    // 最寄りの駅の表
    h += `<h2>${esc(U.near_h)}</h2>`;
    if (S.method === "st") h += `<p>${esc(fmt(U.p_walk, { min: S.st.min, st: nearName }))} (${L === "ja" ? "掲載どおり" : "as listed"})</p>`;
    if (groups.length) {
      h += `<table class="tbl"><thead><tr><th>${L === "ja" ? "駅" : "Station"}</th><th>${L === "ja" ? "徒歩" : "Walk"}</th><th>${L === "ja" ? "距離" : "Distance"}</th><th>${esc(U.lines)}</th></tr></thead><tbody>`;
      for (const g of groups) {
        const ls = [...new Set(g.nodes.map(n => S.g.line[n]))].map(lineName);
        const wm = S.pin.r ? fmtRange(walkMin(Math.max(0, g.d - S.pin.r)), walkMin(g.d + S.pin.r)) : fmtMin(walkMin(g.d));
        h += `<tr><td class="n">${esc(stName(g.n, g.op))}</td><td>${esc(wm)}</td><td>${esc(fmt(U.dist, { m: Math.round(g.d / 10) * 10 }))}</td><td>${ls.map(esc).join("<br>")}</td></tr>`;
      }
      h += `</tbody></table>`;
    } else h += `<p class="w">${esc(U.c_none)}</p>`;
    // 行き先ごと
    const usedLines = new Set(), usedSt = new Set();
    const card = (d, i) => {
      const b = typ[i], st = steps(b), lo = Math.min(...per.map(r => r[i].t)), hi = Math.max(...per.map(r => r[i].t));
      st.lines.forEach(l => usedLines.add(l)); st.stations.forEach(s => usedSt.add(s));
      const tt = b.t === Infinity ? "—" : (S.pin.r ? fmtRange(lo, hi) : fmtMin(b.t));
      const bt = base[i].t, diff = b.t - bt;
      const cmp = d.kind === "base" ? "" : `<div class="cmp">${esc(fmt(U.rt_base, { base: baseName }))}: ${esc(fmtMin(bt))}${diff >= 2 ? ` <span class="plus">+${mins(diff)}</span>` : ""}</div>`;
      const gm = `https://www.google.com/maps/dir/?api=1&origin=${o.lat.toFixed(5)},${o.lon.toFixed(5)}&destination=${d.lat},${d.lon}&travelmode=transit`;
      const tag = d.kind === "base" ? `<span class="tag">${esc(U.base_tag)}</span>` : "";
      return `<li class="rt"><div class="top"><b>${esc(d.label)}${tag}</b><span class="t">${L === "ja" ? "約" : "~"}${esc(tt)}</span></div>${cmp}<ol>${st.list.map(x => `<li>${x.includes("<span") ? x : esc(x)}</li>`).join("")}</ol><a class="gm" href="${esc(gm)}" target="_blank" rel="noopener" data-goatcounter-click="/hotel-total/out/check-gmaps">${esc(U.rt_gm)} ↗</a></li>`;
    };
    h += `<h2>${esc(U.rt_h)}</h2><ul class="rts">${all.slice(0, nArea).map((d, i) => card(d, i)).join("")}</ul>`;
    if (all.length > nArea) h += `<h3>${esc(U.rt_area)}</h3><ul class="rts">${all.slice(nArea).map((d, k) => card(d, nArea + k)).join("")}</ul>`;
    // 落とし穴（使う駅・路線に関係するもの）
    groups.slice(0, 2).forEach(g => usedSt.add(g.n));
    const lineNames = new Set([...usedLines].map(l => S.rail.lines[l][1]));
    const pits = S.meta.pitfalls.filter(p => (p.stations || []).some(s => usedSt.has(s)) && ((p.lines || []).length === 0 || p.lines.some(l => { const ln = l.split("|").pop(); return [...lineNames].some(x => x.includes(ln) || ln.includes(x)); }) || p.kind === "transfer")).slice(0, 4);
    if (pits.length) h += `<h2>${esc(U.pit_h)}</h2><ul class="pits">${pits.map(p => `<li><b>${esc(L === "ja" ? p.title_ja : p.title_en)}</b><p>${esc(L === "ja" ? p.how_ja : p.how_en)}</p>${p.source_url ? `<a href="${esc(p.source_url)}" target="_blank" rel="noopener" class="src">${L === "ja" ? "出典" : "Source"} ↗</a>` : ""}</li>`).join("")}</ul>`;
    if (S.mode === "rental") h += rentalHtml();
    h += `<p><a class="btn" href="${L === "ja" ? "../area/" : "../en/area/"}${S.area.id}.html">${esc(U.area_page)}: ${esc(L === "ja" ? S.area.ja : S.area.en)} →</a></p>`;
    res.innerHTML = h;
    updateUrl();
    if (S.touched && typeof signal === "function") { signal("check", `${S.area.id}_${v}`); signal("check_mode", S.mode); }
  }
  // 都市のページで選んだ候補のエリア（?areas=a,b,c）の中心駅から、この場所までの距離（直線×1.3 ÷ 80m/分の目安）
  function shortHtml(c) {
    const xs = S.short.map(areaById).filter(Boolean).map(a => ({ a, d: dist(c.lat, c.lon, a.base.lat, a.base.lon) }));
    const near = xs.reduce((m, x) => (x.d < m.d ? x : m), xs[0]);
    const li = ({ a, d }) => {
      const st = stName(a.base.n, a.base.ops[0]), nm = L === "ja" ? a.ja : a.en;
      const t = d <= 10 * WALK ? fmt(U.sh_in, { min: fmtMin(walkMin(d)), st }) : d <= 2000 ? fmt(U.sh_walk, { min: fmtMin(walkMin(d)), st }) : fmt(U.sh_far, { km: (d / 1000).toFixed(1), st });
      return `<li${near.a === a ? ' class="near"' : ""}><b>${esc(nm)}</b>${near.a === a ? ` <span class="tag">${esc(U.sh_near)}</span>` : ""}<br>${esc(t)}</li>`;
    };
    return `<div class="ckshort"><h3>${esc(U.sh_h)}</h3><ol>${xs.map(li).join("")}</ol></div>`;
  }
  function rentalHtml() {
    const M = S.meta, d = M.checked;
    const li = it => {
      const [t, b] = it[L];
      const st = it.st === "ok" ? `<span class="st ok">${esc(fmt(U.st_ok, { d }))}</span>` : it.st === "data" ? `<span class="st">${esc(U.st_data)}</span>` : `<span class="st">${esc(U.st_tip)}</span>`;
      let extra = "";
      if (it.id === "tax") {
        const tx = S.area.tax.map(id => M.tax[id]).filter(Boolean);
        extra = `<p><b>${esc(U.rent_tax)}:</b> ${tx.length ? tx.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(L === "ja" ? x.ja : x.en)}</a>`).join("、") : "—"} · <a href="${L === "ja" ? "../area/" : "../en/area/"}${S.area.id}.html#tax">${esc(U.area_page)}</a></p>`;
        if (S.area.tax.includes("tokyo")) extra += `<p>${esc(U.rent_tax_tokyo)}</p>`;
      }
      if (it.id === "luggage") extra = `<p><b>${esc(U.rent_lug)}:</b> ${M.luggage.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(L === "ja" ? x.ja : x.en)}</a>`).join(" · ")} <span class="src">(${L === "ja" ? "リンク確認中" : "links not yet verified"})</span></p>`;
      return `<li><b>${esc(t)}</b> ${st}<p>${esc(b)}</p>${extra}${it.src ? `<a class="src" href="${esc(it.src)}" target="_blank" rel="noopener">${L === "ja" ? "観光庁 民泊制度ポータル" : "Japan Tourism Agency minpaku portal"} ↗</a>` : ""}</li>`;
    };
    return `<h2 id="rental">${esc(U.rent_h)}</h2><p>${esc(U.rent_lead)}</p><ul class="rent">${M.rental.map(li).join("")}</ul>`;
  }

  // ---------- 部屋の中身 ----------
  const NOW_Y = 2026;
  function roomFlags() {
    const g = id => $(id).value, n = id => +$(id).value || 0;
    const b = n("rb"), r = n("rr"), sz = n("rs"), gu = Math.max(1, n("rg") || 1), pr = n("rp");
    const out = [];   // [class, text]
    if (b > 1900 && b <= NOW_Y) {
      const y = NOW_Y - b;
      out.push(["", r > b ? fmt(U.f_age_r, { y, b, r }) : fmt(U.f_age, { y, b })]);
      if (y <= 10) out.push(["g", fmt(U.f_new, { y })]);
      else if (y >= 25) out.push(["w", r > b && r >= NOW_Y - 10 ? fmt(U.f_oldr, { r }) : fmt(U.f_old, { y })]);
    }
    if (sz > 0) {
      const pp = sz / gu; out.push(["", fmt(U.f_pp, { v: pp.toFixed(1) })]);
      if (pp < 7) out.push(["w", U.f_tight]); else if (pp > 10) out.push(["g", U.f_roomy]);
      if (pr > 0) out.push(["", fmt(U.f_ppm, { v: Math.round(pr / sz).toLocaleString() })]);
    }
    const bath = g("rbath"), bed = g("rbed");
    if (bath === "unit" && gu >= 2) out.push(["w", U.f_unit]);
    if (bath === "daiyoku") out.push(["", U.f_daiyoku]);
    if (bath === "shared") out.push(["w", U.f_shared]);
    if (bed === "semi" && gu >= 2) out.push(["w", U.f_semi2]);
    if (bed === "double" && gu >= 2) out.push(["", U.f_double2]);
    if (bed === "futon") out.push(["", U.f_futon]);
    if (g("rwin") === "no") out.push(["w", U.f_nowin]);
    if (g("rsmoke") === "nonroom") out.push(["w", U.f_smoke]);
    if (g("rsmoke") === "smoking") out.push(["w", U.f_smroom]);
    if (g("relev") === "no") out.push(["w", U.f_noelev]);
    return out;
  }
  function roomSummary() {
    const f = roomFlags(); if (!f.length) return "";
    const first = f.filter(x => x[0] === "").slice(0, 2).map(x => x[1]);
    const warns = f.filter(x => x[0] === "w").length;
    return `<b>${esc(U.rm_out)}:</b> ${esc(first.join(" · "))}${warns ? ` · <span class="w">${warns} ⚠</span>` : ""}`;
  }
  function drawRoom() {
    const f = roomFlags();
    $("room").innerHTML = f.length ? `<h3>${esc(U.rm_out)}</h3><ul class="flags">${f.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join("")}</ul>` : "";
  }

  // ---------- URL ----------
  function updateUrl() {
    const q = new URLSearchParams();
    if (S.area) q.set("area", S.area.id);
    if (S.pin) { q.set("lat", S.pin.lat.toFixed(5)); q.set("lon", S.pin.lon.toFixed(5)); if (S.pin.r) q.set("r", Math.round(S.pin.r)); }
    if (S.mode === "rental") q.set("mode", "rental");
    if (S.short.length) q.set("areas", S.short.join(","));
    try { history.replaceState(null, "", `${location.pathname}?${q}`); } catch (e) {}
  }

  // ---------- 始まり ----------
  function setTab(t) {
    document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", String(b.dataset.t === t)));
    document.querySelectorAll(".tp").forEach(p => { p.hidden = p.dataset.p !== t; });
    $("uncw").hidden = t === "st";
  }
  async function init() {
    $("res").innerHTML = `<p class="empty">${esc(U.loading)}</p>`;
    const [meta, rail] = await Promise.all([fetch("data/meta.json").then(r => r.json()), fetch("data/rail.json").then(r => r.json())]);
    S.meta = meta; S.rail = rail; S.g = prepGraph(rail);
    const q = new URLSearchParams(location.search);
    S.mode = q.get("mode") === "rental" ? "rental" : "hotel";
    S.short = (q.get("areas") || "").split(",").filter(id => areaById(id)).slice(0, 5);
    document.querySelector(`input[name=mode][value=${S.mode}]`).checked = true;
    $("maphint").textContent = S.mode === "rental" ? U.map_help_r : U.map_help;
    const lat = parseFloat(q.get("lat")), lon = parseFloat(q.get("lon")), r = parseInt(q.get("r") || "0", 10);
    let aid = q.get("area");
    if (!areaById(aid)) aid = Number.isFinite(lat) && Number.isFinite(lon) ? nearestArea(lat, lon)[0].id : (L === "ja" ? "namba" : "namba");
    if ([250, 500].includes(r)) document.querySelector(`input[name=unc][value="${r}"]`).checked = true;
    await setArea(aid, false);
    if (Number.isFinite(lat) && Number.isFinite(lon)) { S.pin = { lat, lon, r: [0, 250, 500].includes(r) ? r : 0 }; S.touched = true; drawMap(); run(); }
    drawRoom();
  }
  $("reg").addEventListener("change", e => { const a = S.meta.areas.find(x => x.r === e.target.value); if (a) setArea(a.id, false); });
  $("area").addEventListener("change", e => setArea(e.target.value, false));
  document.querySelectorAll("input[name=mode]").forEach(i => i.addEventListener("change", () => {
    S.mode = document.querySelector("input[name=mode]:checked").value; S.touched = true;
    $("maphint").textContent = S.mode === "rental" ? U.map_help_r : U.map_help;
    if (S.mode === "rental" && !+(document.querySelector("input[name=unc]:checked").value)) document.querySelector('input[name=unc][value="250"]').checked = true, S.pin && (S.pin.r = 250), drawMap();
    run();
  }));
  document.querySelectorAll("input[name=unc]").forEach(i => i.addEventListener("change", () => { if (S.pin && S.method !== "st") { S.pin.r = +i.value; drawMap(); run(); } }));
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => setTab(b.dataset.t)));
  const doLink = () => {
    const p = parseLoc($("lk").value); $("lkerr").hidden = !!p;
    if (p) { S.method = "link"; S.st = null; setPin(p[0], p[1], true); }
  };
  $("lkb").addEventListener("click", doLink);
  $("lk").addEventListener("keydown", e => { if (e.key === "Enter") doLink(); });
  const doSt = () => {
    if (!S.g) return;
    const n = lookupStation($("stn").value); $("sterr").hidden = n !== null;
    if (n === null) return;
    const nm = S.rail.names[S.g.name[n]], m = Math.max(0, Math.min(60, +$("stm").value || 0));
    const nodes = new Set(near(S.g.lat[n], S.g.lon[n], 400).filter(([k]) => S.rail.names[S.g.name[k]] === nm).map(([k]) => k));
    S.method = "st"; S.st = { name: nm, op: S.rail.ops[S.rail.lines[S.g.line[n]][0]], nodes, min: m };
    S.pin = { lat: S.g.lat[n], lon: S.g.lon[n], r: m * WALK };
    setPin(S.g.lat[n], S.g.lon[n], true);
  };
  $("stb").addEventListener("click", doSt);
  $("stn").addEventListener("keydown", e => { if (e.key === "Enter") doSt(); });
  ["trips", "nights"].forEach(id => $(id).addEventListener("input", () => { if (S.pin) run(); }));
  document.querySelectorAll("#rmw input, #rmw select").forEach(el => el.addEventListener("input", () => { drawRoom(); if (S.pin) run(); }));
  $("decq").addEventListener("input", e => {
    const q = e.target.value.trim().toLowerCase();
    document.querySelectorAll("#dec dl>div").forEach(d => { d.hidden = q && !d.dataset.q.includes(q) && !d.textContent.toLowerCase().includes(q); });
  });
  init().catch(e => { $("res").innerHTML = `<p class="err">${esc(String(e))}</p>`; });
})();
