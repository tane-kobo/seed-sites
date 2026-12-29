// 旅の人の条件（だれと・年代・住んでいる地域・好きなこと）。scripts/build_pages.py が各サイトに配る。手で直すのは data/design/profile.js
// 保存するのはこの端末の localStorage だけ。送るのは「だれと_年代_地域」の大まかな組み合わせを、1回の訪問につき1回、匿名の件数として（signal）。
// 使い方：PROFILE.get() で読む。変わると document に "profilechange" が届く。ページは並べ替え・強調だけに使い、何も隠さない。
const PROFILE = (() => {
  const KEY = "jtt_profile_v1";
  const L = (document.documentElement.lang || "en").startsWith("ja") ? "ja" : "en";
  const TX = {
    ja: { open: "旅の条件", title: "旅の条件", party: "同行者", kids: "子どもの年齢", age: "主な旅行者の年代", region: "住んでいる国・地域", interests: "興味のあること",
      save: "保存", clear: "消す", note: "この端末にだけ保存します。条件に合わせて表示の順番を変えます。", set: "条件：",
      p: { solo: "ひとり", couple: "ふたり", friends: "友人と", family: "家族（子ども連れ）", seniors: "高齢の家族と", business: "仕事で" },
      k: { baby: "赤ちゃん", u6: "6歳未満", "6to12": "6〜12歳" }, a: { "18-29": "18〜29歳", "30-49": "30〜49歳", "50-64": "50〜64歳", "65+": "65歳以上" },
      i: { food: "食べ歩き", shopping: "買い物", nightlife: "夜遊び", history: "歴史・文化", nature: "自然", onsen: "温泉", anime: "アニメ・ポップカルチャー", theme: "テーマパーク" } },
    en: { open: "Your trip", title: "Your trip", party: "Traveling as", kids: "Kids' ages", age: "Main traveler's age", region: "Home country / region", interests: "Interests",
      save: "Save", clear: "Clear", note: "Saved on this device only. Used to put the most relevant information first.", set: "Trip: ",
      p: { solo: "Solo", couple: "Couple", friends: "Friends", family: "Family with kids", seniors: "With seniors", business: "Business" },
      k: { baby: "Baby", u6: "Under 6", "6to12": "6–12" }, a: { "18-29": "18–29", "30-49": "30–49", "50-64": "50–64", "65+": "65+" },
      i: { food: "Food", shopping: "Shopping", nightlife: "Nightlife", history: "History & culture", nature: "Nature", onsen: "Onsen", anime: "Anime & pop culture", theme: "Theme parks" } } }[L];
  // 地域の一覧（visitor_profiles.json の分類があればページが PROFILE_REGIONS で差し替える）
  const REG = (typeof PROFILE_REGIONS !== "undefined" && PROFILE_REGIONS) || [
    ["kr", "Korea"], ["tw", "Taiwan"], ["cn", "China"], ["hk", "Hong Kong"], ["us", "USA"], ["th", "Thailand"], ["au", "Australia"], ["ph", "Philippines"],
    ["sg", "Singapore"], ["vn", "Vietnam"], ["ca", "Canada"], ["id", "Indonesia"], ["my", "Malaysia"], ["uk", "UK"], ["fr", "France"], ["de", "Germany"], ["other", "Other"]];
  const get = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const put = p => {
    try { p ? localStorage.setItem(KEY, JSON.stringify(p)) : localStorage.removeItem(KEY); } catch (e) {}
    document.dispatchEvent(new CustomEvent("profilechange", { detail: p }));
    if (p && typeof signal === "function") {
      try { if (!sessionStorage.getItem(KEY + "_sent")) { sessionStorage.setItem(KEY + "_sent", 1); signal("profile", [p.party || "na", p.age || "na", p.region || "na"].join("_")); } } catch (e) {}
    }
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const chips = (name, obj, multi, cur) => `<div class="pf-g" data-n="${name}" data-m="${multi ? 1 : 0}">` +
    Object.entries(obj).map(([k, v]) => `<button type="button" data-v="${k}" class="chip${(multi ? (cur || []).includes(k) : cur === k) ? " on" : ""}">${esc(v)}</button>`).join("") + "</div>";
  function label(p) {
    if (!p || !p.party) return TX.open;
    return TX.p[p.party] + (p.age ? " · " + TX.a[p.age] : "");
  }
  function open() {
    const p = get() || {};
    let d = document.getElementById("pfdlg");
    if (!d) { d = document.createElement("dialog"); d.id = "pfdlg"; d.className = "pf"; document.body.appendChild(d); }
    d.innerHTML = `<form method="dialog"><h2>${esc(TX.title)}</h2>
<p class="pl">${esc(TX.party)}</p>${chips("party", TX.p, false, p.party)}
<div class="pf-kids"${p.party === "family" ? "" : " hidden"}><p class="pl">${esc(TX.kids)}</p>${chips("kids", TX.k, true, p.kids)}</div>
<p class="pl">${esc(TX.age)}</p>${chips("age", TX.a, false, p.age)}
<p class="pl">${esc(TX.region)}</p><select name="region"><option value="">—</option>${REG.map(([k, v]) => `<option value="${k}"${p.region === k ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>
<p class="pl">${esc(TX.interests)}</p>${chips("interests", TX.i, true, p.interests)}
<p class="fine">${esc(TX.note)}</p>
<div class="pf-act"><button class="btn" value="save">${esc(TX.save)}</button> <button class="btn ghost" value="clear">${esc(TX.clear)}</button></div></form>`;
    d.querySelectorAll(".pf-g").forEach(g => g.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      if (g.dataset.m === "1") b.classList.toggle("on"); else g.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b && !x.classList.contains("on")));
      if (g.dataset.n === "party") d.querySelector(".pf-kids").hidden = !g.querySelector('[data-v="family"].on');
    }));
    // 地域を選んで、好きなことがまだ空なら、その地域の旅行者がよくしたこと（観光庁の調査）を初期値にする（変えられる）
    d.querySelector("select").addEventListener("change", e => {
      const v = typeof VP !== "undefined" && VP[e.target.value], g = d.querySelector('.pf-g[data-n="interests"]');
      if (!v || g.querySelector(".on")) return;
      (v.int || []).forEach(k => { const b = g.querySelector(`[data-v="${k}"]`); if (b) b.classList.add("on"); });
    });
    d.onclose = () => {
      if (d.returnValue === "clear") { put(null); return; }
      if (d.returnValue !== "save") return;
      const one = n => (d.querySelector(`.pf-g[data-n="${n}"] .on`) || {}).dataset?.v || "";
      const many = n => [...d.querySelectorAll(`.pf-g[data-n="${n}"] .on`)].map(x => x.dataset.v);
      put({ party: one("party"), kids: one("party") === "family" ? many("kids") : [], age: one("age"), region: d.querySelector("select").value, interests: many("interests") });
    };
    d.showModal();
  }
  function mount() {
    const bar = document.querySelector("header.bar .in"); if (!bar || document.getElementById("pfbtn")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "pfbtn"; b.className = "pfbtn";
    const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.6 3.8-5.6 7.5-5.6s6.7 2 7.5 5.6"/></svg>';
    const SH = document.documentElement.lang === "ja" ? "旅の条件" : "Trip";   // 狭い画面での短い名前（アイコンだけにしない）
    const show = p => { b.innerHTML = ICON + "<span></span>" + `<em class="pfs">${SH}</em>`; b.querySelector("span").textContent = label(p); b.setAttribute("aria-label", label(p)); b.classList.toggle("set", !!(p && p.party)); };
    show(get());
    b.addEventListener("click", open);
    const slot = document.getElementById("pfslot");
    if (slot) slot.replaceWith(b); else { const lang = bar.querySelector("details.lang"); bar.insertBefore(b, lang || null); }
    document.addEventListener("profilechange", e => show(e.detail));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  return { get, set: put, open, T: TX };
})();
