// 道具箱のデータ（発送方法・手数料）。数値はすべて公式の案内で確かめてから公開する。
// 2026-12-29 確認。未確認のもの：封筒20円・シール5円、ラクマの手数料の変動、端数の扱い、Yahoo!のヤマト系の送料（12/28改定後の額が読めないため null）、名前に（未確認）のある検索リンク。
// size: 寸法の条件（cm）。box: 専用の箱・封筒の内寸（縦・横・厚さ）。maxSum: 3辺合計。maxLong: 長辺。maxThick: 厚さ。kg: 重さの上限。
// price: 送料（円）。extra: 箱・封筒・シール代（円）。
const CHECKED = "2026-12-29";
// 販売手数料（販売価格に対する割合）と、端数の扱い。売上の振込手数料（円）。
const FEE_RATE = 0.10;
const FEE_ROUND = "floor"; // 1円未満の扱い（floor=切り捨て）
const PAYOUT_FEE = 200;
// 売り先ごとの販売手数料（手取り比較用）。
const PLATFORMS = [
  { name: "メルカリ", rate: 0.10, note: "" },
  { name: "ラクマ", rate: null, note: "手数料は未確認" },
  { name: "Yahoo!オークション", rate: 0.10, note: "特定のカテゴリは手数料が異なります" }
];
// 一括検索のリンク。{q} に品名が入る。各リンクが目的のページ（売れた商品・落札相場など）を開くか確かめる。
// kinds: その品物の種類のときだけ出す（無ければ常に出す）。id: アクセス計測の名前。
const SEARCH = [
  { modes: ["sell"], group: "売れた価格", id: "mercari", name: "メルカリ（開いて「売り切れ」で絞る）", url: "https://jp.mercari.com/search?keyword={q}&status=sold_out" },
  { modes: ["sell"], group: "売れた価格", id: "rakuma", name: "ラクマ（売り切れ）", url: "https://fril.jp/s?query={q}&transaction=soldout" },
  { modes: ["sell"], group: "売れた価格", id: "yahooauc", name: "ヤフオク（落札相場）", url: "https://auctions.yahoo.co.jp/closedsearch/closedsearch?p={q}" },
  { modes: ["sell"], group: "売れた価格", id: "paypayfleamarket", name: "Yahoo!フリマ", url: "https://paypayfleamarket.yahoo.co.jp/search/{q}" },
  { modes: ["sell"], group: "売れた価格", id: "snkrdunk", name: "スニダン", url: "https://snkrdunk.com/search?keywords={q}", kinds: ["スニーカー"] },
  { group: "新品の価格", id: "amazon", name: "Amazon（未確認）", url: "https://www.amazon.co.jp/s?k={q}", aff: "amazon" },
  { group: "新品の価格", id: "rakuten", name: "楽天市場", url: "https://search.rakuten.co.jp/search/mall/{q}/", aff: "rakuten" },
  { group: "新品の価格", id: "yshopping", name: "Yahoo!ショッピング", url: "https://shopping.yahoo.co.jp/search?p={q}" },
  { group: "新品の価格", id: "kakaku", name: "価格.com", url: "https://search.kakaku.com/{q}/", kinds: ["ゲーム機・家電", "その他"] },
  { group: "中古店の価格", id: "surugaya", name: "駿河屋", url: "https://www.suruga-ya.jp/search?search_word={q}", kinds: ["ゲーム機・家電", "本・CD・ソフト", "トレカ・グッズ", "その他"] },
  { group: "中古店の価格", id: "bookoff", name: "ブックオフ", url: "https://shopping.bookoff.co.jp/search/keyword/{q}", kinds: ["本・CD・ソフト", "ゲーム機・家電", "その他"] },
  { group: "中古店の価格", id: "hardoff", name: "ハードオフ（オフモール）", url: "https://netmall.hardoff.co.jp/search/?q={q}", kinds: ["ゲーム機・家電", "その他"] },
  { group: "中古店の価格", id: "2ndstreet", name: "セカンドストリート（未確認）", url: "https://www.2ndstreet.jp/search?keyword={q}", kinds: ["服・バッグ・靴", "ブランド品", "スニーカー"] },
  { group: "中古店の価格", id: "komehyo", name: "コメ兵", url: "https://komehyo.jp/search/?q={q}", kinds: ["ブランド品", "香水・化粧品"] },
  { modes: ["sell"], group: "海外の価格（英語の品名で）", id: "ebay", name: "eBay（売れた商品・未確認）", url: "https://www.ebay.com/sch/i.html?_nkw={q}&LH_Sold=1&LH_Complete=1" },
  // 買う人向け：いま出品されているもの
  { modes: ["buy"], group: "フリマ・オークションで出品中", id: "b-mercari", name: "メルカリ（販売中）", url: "https://jp.mercari.com/search?keyword={q}&status=on_sale" },
  { modes: ["buy"], group: "フリマ・オークションで出品中", id: "b-rakuma", name: "ラクマ", url: "https://fril.jp/s?query={q}" },
  { modes: ["buy"], group: "フリマ・オークションで出品中", id: "b-paypayfleamarket", name: "Yahoo!フリマ", url: "https://paypayfleamarket.yahoo.co.jp/search/{q}" },
  { modes: ["buy"], group: "フリマ・オークションで出品中", id: "b-yahooauc", name: "ヤフオク（出品中・未確認）", url: "https://auctions.yahoo.co.jp/search/search?p={q}" },
  { modes: ["buy"], group: "フリマ・オークションで出品中", id: "b-snkrdunk", name: "スニダン", url: "https://snkrdunk.com/search?keywords={q}", kinds: ["スニーカー"] },
  { modes: ["buy"], group: "相場の確認（売れた価格）", id: "b-mercari-sold", name: "メルカリ（開いて「売り切れ」で絞る）", url: "https://jp.mercari.com/search?keyword={q}&status=sold_out" },
  { modes: ["buy"], group: "相場の確認（売れた価格）", id: "b-yahooauc-sold", name: "ヤフオク（落札相場）", url: "https://auctions.yahoo.co.jp/closedsearch/closedsearch?p={q}" }
];
// 買う人向けの、種類ごとの確認ポイント
const BUY_TIPS = [
  { kind: "ゲーム機・家電", tip: "型番とモデル（旧型・新型）、動作確認の有無、付属品、メーカー保証が残っているか。新品の価格と比べて差が小さければ新品も検討" },
  { kind: "香水・化粧品", tip: "容量と残量、開封の有無、購入時期と保管状態。使用期限のあるものは製造時期も聞く" },
  { kind: "服・バッグ・靴", tip: "表記サイズだけでなく実寸、素材、汚れの写真。ブランド品は購入場所や付属品（箱・保存袋）" },
  { kind: "ブランド品", tip: "正規店での購入を示すもの（レシート・保証書）、付属品、シリアル。相場より大幅に安いものは慎重に" },
  { kind: "本・CD・ソフト", tip: "巻数・版、書き込みや日焼け、ディスクの傷、特典や帯の有無" },
  { kind: "共通", tip: "送料込みかどうかで総額が変わる。出品者の評価と、発送までの日数も見る" }
];
const KINDS = ["その他", "ゲーム機・家電", "服・バッグ・靴", "ブランド品", "スニーカー", "香水・化粧品", "本・CD・ソフト", "トレカ・グッズ"];
// アフィリエイト（紹介料）。空欄なら普通のリンク。入れると、そのリンクに「PR」と表示する（広告であることを示す決まり）。
const AFFILIATE = { amazon: "", rakuten: "" };
function affUrl(x, url) {
  if (x.aff === "amazon" && AFFILIATE.amazon) return url + "&tag=" + encodeURIComponent(AFFILIATE.amazon);
  if (x.aff === "rakuten" && AFFILIATE.rakuten) return "https://hb.afl.rakuten.co.jp/hgc/" + encodeURIComponent(AFFILIATE.rakuten) + "/?pc=" + encodeURIComponent(url);
  return url;
}
function isAff(x) { return !!(x.aff && AFFILIATE[x.aff]); }
// 品物の種類ごとの、検索を正確にするコツ
const TIPS = [
  { kind: "ゲーム機・家電", tip: "型番やモデル名を足す（有機ELモデル、Lite など）。限定デザインは、その名前も足す" },
  { kind: "香水・化粧品", tip: "ブランド名＋商品名＋容量（50ml など）。残量が少ないと安くなるので、状態の近いものを見る" },
  { kind: "服・バッグ・靴", tip: "ブランド名＋品名＋サイズ。型番やシーズンが分かれば足す" },
  { kind: "本・CD・ソフト", tip: "題名＋巻数や版。裏の番号（ISBN・JAN）で探すと確実" },
  { kind: "トレカ・グッズ", tip: "作品名＋キャラクター名＋カード番号や弾の名前" }
];
// 出典。料金はメルカリが決めているためメルカリの案内、寸法の決まりは各配送会社、手数料は各売り先の公式の案内。
// 確かめるときは、トップページではなく、その数字が書かれているページのURLに直す。
const SOURCES = [
  { name: "メルカリ（手数料）", url: "https://help.jp.mercari.com/guide/articles/65/" },
  { name: "メルカリ（ネコポス）", url: "https://help.jp.mercari.com/guide/articles/134/" },
  { name: "メルカリ（宅急便コンパクト）", url: "https://help.jp.mercari.com/guide/articles/135/" },
  { name: "メルカリ（宅急便）", url: "https://help.jp.mercari.com/guide/articles/136/" },
  { name: "メルカリ（ゆうパケット）", url: "https://help.jp.mercari.com/guide/articles/176/" },
  { name: "メルカリ（ゆうパック）", url: "https://help.jp.mercari.com/guide/articles/177/" },
  { name: "メルカリ（ゆうパケットプラス）", url: "https://help.jp.mercari.com/guide/articles/816/" },
  { name: "メルカリ（ゆうパケットポスト）", url: "https://help.jp.mercari.com/guide/articles/834/" },
  { name: "メルカリ（ゆうパケットポストmini）", url: "https://help.jp.mercari.com/guide/articles/1479/" },
  { name: "ラクマ（かんたんラクマパック）", url: "https://fril.jp/ts/kantanrakumapack/" },
  { name: "Yahoo!オークション（落札システム利用料）", url: "https://support.yahoo-net.jp/PccAuctions/s/article/H000005317" },
  { name: "Yahoo!オークション（おてがる配送）", url: "https://auctions.yahoo.co.jp/guide/deliver/" }
];
const METHODS = [
  { pf: "メルカリ", group: "らくらくメルカリ便", name: "ネコポス", maxSum: 60, maxLong: 34, maxThick: 3, kg: 1, price: 210, extra: 0, note: "厚さ3cm以内の薄い荷物" },
  { pf: "メルカリ", group: "らくらくメルカリ便", name: "宅急便コンパクト", box: [25, 20, 5], kg: null, price: 450, extra: 70, note: "専用BOX（外寸25×20×5cm。入る大きさは少し小さめ）" },
  { pf: "メルカリ", group: "ゆうゆうメルカリ便", name: "ゆうパケットポストmini", box: [21.1, 16.8, 3], kg: 2, price: 160, extra: 20, note: "専用封筒（内寸21.1×16.8cm・厚さ3cmが目安）。封筒代20円は未確認" },
  { pf: "メルカリ", group: "ゆうゆうメルカリ便", name: "ゆうパケットポスト", maxSum: 60, maxLong: 34, maxThick: 3, kg: 2, price: 215, extra: 5, note: "発送用シールを貼り、郵便ポストに入るもの。シール代5円は未確認" },
  { pf: "メルカリ", group: "ゆうゆうメルカリ便", name: "ゆうパケット", maxSum: 60, maxLong: 34, maxThick: 3, kg: 1, price: 230, extra: 0, note: "厚さ3cm以内" },
  { pf: "メルカリ", group: "ゆうゆうメルカリ便", name: "ゆうパケットプラス", box: [24, 17, 7], kg: 2, price: 455, extra: 65, note: "専用箱（24×17×7cm）に入るもの" },
  ...[[60, 2, 750], [80, 5, 850], [100, 10, 1050], [120, 15, 1200], [140, 20, 1450], [160, 25, 1700], [180, 30, 2100], [200, 30, 2500]]
    .map(([s, kg, p]) => ({ pf: "メルカリ", group: "らくらくメルカリ便", name: `宅急便 ${s}サイズ`, maxSum: s, kg, price: p, extra: 0, note: `3辺合計${s}cm以内・${kg}kgまで` })),
  ...[[60, 750], [80, 870], [100, 1070], [120, 1200], [140, 1450], [160, 1700], [170, 1900]]
    .map(([s, p]) => ({ pf: "メルカリ", group: "ゆうゆうメルカリ便", name: `ゆうパック ${s}サイズ`, maxSum: s, kg: 25, price: p, extra: 0, note: `3辺合計${s}cm以内・25kgまで` }))
,
  // ラクマ（かんたんラクマパック）とヤフオク（おてがる配送）。price が null の間は「確認中」と表示。
  ...[["ラクマ", "かんたんラクマパック", 200, 430, [650, 750, 1050], [700, 800, 1150]],
    ["Yahoo!オークション", "おてがる配送", 215, null, [null, null, null], [750, 850, 1050]]].flatMap(([pf, g, packet, compact, yamato, post]) => [
    { pf, group: g, name: "ゆうパケット", maxSum: 60, maxLong: 34, maxThick: 3, kg: 1, price: packet, extra: 0, note: "厚さ3cm以内" },
    { pf, group: g, name: "宅急便コンパクト", box: [25, 20, 5], kg: null, price: compact, extra: 70, note: "専用BOX（外寸25×20×5cm）に入るもの" },
    ...[[60, 2], [80, 5], [100, 10]].map(([s, kg], i) => ({ pf, group: g, name: `宅急便 ${s}サイズ`, maxSum: s, kg, price: yamato[i], extra: 0, note: `3辺合計${s}cm以内・${kg}kgまで` })),
    ...[60, 80, 100].map((s, i) => ({ pf, group: g, name: `ゆうパック ${s}サイズ`, maxSum: s, kg: 25, price: post[i], extra: 0, note: `3辺合計${s}cm以内・25kgまで` }))
  ])
];

// 寸法（cm）と重さ（kg）から、送れるかを判定する
function fits(m, dims, kg) {
  const [L, W, H] = [...dims].sort((a, b) => b - a);
  if (m.kg != null && kg > m.kg) return false;
  if (m.box) {
    const [a, b, c] = [...m.box].sort((x, y) => y - x);
    return L <= a && W <= b && H <= c;
  }
  if (m.maxSum != null && L + W + H > m.maxSum) return false;
  if (m.maxLong != null && L > m.maxLong) return false;
  if (m.maxThick != null && H > m.maxThick) return false;
  return true;
}
function fee(price, rate = FEE_RATE) { const f = price * rate; return FEE_ROUND === "floor" ? Math.floor(f) : Math.round(f); }
function copyBtn(id) {
  const t = document.getElementById(id); navigator.clipboard?.writeText(t.value ?? t.textContent).then(
    () => { const b = document.querySelector(`[data-copy="${id}"]`); if (b) { b.textContent = "コピーしました"; setTimeout(() => b.textContent = "コピー", 1500); } },
    () => { t.select?.(); });
}
document.addEventListener("click", e => { const id = e.target.dataset?.copy; if (id) copyBtn(id); });
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function total(m) { return m.price == null ? null : m.price + m.extra; }
function byTotal(a, b) { return (total(a) ?? 1e9) - (total(b) ?? 1e9); }
function pfOptions(sel) { return [...new Set(METHODS.map(m => m.pf))].map(p => `<option${p === sel ? " selected" : ""}>${esc(p)}</option>`).join(""); }
function rows(list) {
  return list.map(m => `<tr><td>${esc(m.name)}<br><small>${esc(m.group)}</small></td><td>${esc(m.note)}</td><td class="n">${m.kg == null ? "制限なし" : m.kg + "kg"}</td><td class="n">${total(m) == null ? "確認中" : `<b>${total(m)}円</b>${m.extra ? `<br><small>送料${m.price}＋資材${m.extra}</small>` : ""}`}</td></tr>`).join("");
}
function table(list) {
  return `<table><thead><tr><th>方法</th><th>条件</th><th>重さ</th><th>合計</th></tr></thead><tbody>${rows(list)}</tbody></table>`;
}
function sourcesHtml() {
  return `<p class="src">確認日：${esc(CHECKED)}。送料や条件は変わることがあります。最新は公式の案内で確かめてください。<br>出典：` +
    SOURCES.map(s => `<a href="${esc(s.url)}" rel="nofollow noopener" target="_blank">${esc(s.name)}</a>`).join("、") + `</p>`;
}
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-sources]").forEach(e => { e.innerHTML = sourcesHtml(); });
  document.querySelectorAll("[data-table]").forEach(e => {
    const f = e.dataset.table;
    const pick = { all: () => true, thin: m => m.maxThick === 3 || (m.box && Math.min(...m.box) <= 3), small: m => m.box && !m.maxSum }[f] || (() => true);
    e.innerHTML = [...new Set(METHODS.map(m => m.pf))].map(p => `<h3>${esc(p)}</h3>` + table(METHODS.filter(m => m.pf === p).filter(pick).sort(byTotal))).join("");
  });
});
