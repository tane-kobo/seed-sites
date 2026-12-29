// 旅の本当の総額：宿泊料金 ＋ 駅・目的地までの移動（お金と時間）でくらべる。
// 宿泊料金はデータとして持たない（毎日変わるため）。利用者が予約サイトで見た金額を入れる。
// 2026-12-29 確認：東京・大阪の運賃は各タクシー協会の案内、徒歩80mは表示規約施行規則 第9条(9)。京都は公式の額を開けず未確認（null のまま）。
// 外へのリンク：楽天トラベル・じゃらんは開けた。Google マップ・Booking.com の検索結果は自動の確認では中身を読めなかった。

// タクシー運賃（普通車・距離制の上限運賃の目安）。値が null の地域は「確認中」と表示し、運賃を直接入れてもらう。
// first_km: 初乗り距離、first: 初乗り運賃、add_m: 加算距離、add: 加算運賃。時間距離併用（渋滞・信号待ち）と深夜割増は含めない。
const TAXI = [
  { id: "tokyo", name: "東京23区・武蔵野市・三鷹市", first_km: 1.0, first: 500, add_m: 232, add: 100, checked: "2026-12-29",
    note: "東京ハイヤー・タクシー協会の案内にある普通車の上限運賃" },
  { id: "osaka", name: "大阪市域", first_km: 1.2, first: 600, add_m: 231, add: 100, checked: "2026-12-29",
    note: "2025年11月5日改定。大阪タクシー協会の案内にある普通車の上限運賃。会社によって異なる場合があります" },
  { id: "kyoto", name: "京都市域", first_km: null, first: null, add_m: null, add: null, checked: null,
    note: "2025年8月6日に改定。新しい額は未確認" }
];
const WALK_M_PER_MIN = 80;   // 徒歩は1分80m（不動産の表示に関する公正競争規約の基準）。坂・信号・地下街の乗り換えは含まない
const TAXI_KMH = 20;         // タクシーの平均の速さの仮定（街中）。時間の目安にだけ使う

const SOURCES = [
  { name: "東京ハイヤー・タクシー協会（東京の運賃）", url: "https://www.taxi-tokyo.or.jp/call/pricelist.html" },
  { name: "大阪タクシー協会（大阪の運賃）", url: "https://www.osakataxi.or.jp/fare/" },
  { name: "不動産の表示に関する公正競争規約・施行規則（徒歩1分＝80m）", url: "https://www.rftc.jp/koseikyosokiyaku/" }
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
