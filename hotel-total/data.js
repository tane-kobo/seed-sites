// 旅の本当の総額：宿泊料金 ＋ 駅・目的地までの移動（お金と時間）でくらべる。
// 宿泊料金はデータとして持たない（毎日変わるため）。利用者が予約サイトで見た金額を入れる。
// タクシー運賃は data/sites/hotel-total/taxi_tariffs.json から、宿泊税は lodging_tax.json から、scripts/build_trip.py がページに入れる。
// 確認できていない値は「確認中」と表示して総額に入れない。公開を止める印は、確認中の値を印なしで出すときと、確認日が古くなったときだけ build_trip.py がページに付ける。
let TAXI = [];
const WALK_M_PER_MIN = 80;   // 徒歩は1分80m（不動産の表示に関する公正競争規約の基準）。坂・信号・地下街の乗り換えは含まない
const TAXI_KMH = 20;         // タクシーの平均の速さの仮定（街中）。時間の目安にだけ使う

const SOURCES = [
  { name: "不動産の表示に関する公正競争規約（徒歩1分＝80m）", name_en: "Real estate advertising code (1 min walk = 80 m)", url: "https://www.rftc.jp/" }
];

function taxiFare(t, km) {
  if (!t || t.first == null || t.first_km == null || t.add_m == null || t.add == null) return null;
  if (km <= t.first_km) return t.first;
  return t.first + Math.ceil(((km - t.first_km) * 1000) / t.add_m) * t.add;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function yen(n) {
  const t = typeof T === "object" ? T : { checking: "確認中", yen_pre: "", yen_post: "円", num_locale: "ja-JP" };
  return n == null ? t.checking : t.yen_pre + n.toLocaleString(t.num_locale) + t.yen_post;
}
function sourcesHtml() {
  const en = typeof T === "object" && T._lang !== "ja";
  return `<p class="src">${esc(en ? "Sources: " : "出典：")}` + SOURCES.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" data-goatcounter-click="/hotel-total/out/source">${esc((en && s.name_en) || s.name)}</a>`).join(en ? ", " : "、") + `</p>`;
}
