// Japan Listing Decoder: dictionary of words used in Japanese flea-market and auction listings.
// The meanings are language knowledge (they do not change like prices), so there is no monthly re-check.
// Links checked 2026-12-29. Entries labelled "(link not checked)" refused or hid their content from the automated check.
//
// GLOSSARY fields:
//   p: regular expression source that finds the word in a listing (variants included). Longest matches win.
//   jp: the word as usually written. en: short English. m: what it really means for a buyer.
//   lvl: "warn" (read before you buy), "note" (worth knowing), "ok" (good sign). sec: section for the glossary page.
const GLOSSARY = [
  // --- Condition grades shown by Mercari (fixed choices) ---
  { p: "新品[、・]?未使用", jp: "新品、未使用", en: "New, unused", m: "The highest condition grade on Mercari. Still worth checking the photos for the box and seals.", lvl: "ok", sec: "Condition" },
  { p: "未使用に近い", jp: "未使用に近い", en: "Like new", m: "Second grade. Usually opened or used once or twice. Not the same as new.", lvl: "note", sec: "Condition" },
  { p: "目立った傷や汚れなし", jp: "目立った傷や汚れなし", en: "No noticeable scratches or stains", m: "Third grade: normal used item. Small marks you would not notice at a glance can still exist.", lvl: "note", sec: "Condition" },
  { p: "やや傷や汚れあり", jp: "やや傷や汚れあり", en: "Some scratches or stains", m: "Fourth grade. Look for close-up photos of the marks before buying.", lvl: "warn", sec: "Condition" },
  { p: "(?<!やや)傷や汚れあり", jp: "傷や汚れあり", en: "Scratches or stains", m: "Fifth grade. Visible damage. Ask or check photos for where and how bad.", lvl: "warn", sec: "Condition" },
  { p: "全体的に状態が悪い", jp: "全体的に状態が悪い", en: "Poor overall condition", m: "Lowest grade. Expect heavy wear or damage.", lvl: "warn", sec: "Condition" },
  // --- Condition words written by sellers ---
  { p: "極美品", jp: "極美品", en: "Excellent condition (seller's word)", m: "The seller's own description. There is no common standard; trust the photos more than the word.", lvl: "note", sec: "Condition" },
  { p: "(?<!極)美品", jp: "美品", en: "Good condition (seller's word)", m: "Literally 'beautiful item'. Subjective; it does not mean unused.", lvl: "note", sec: "Condition" },
  { p: "ジャンク品?|ジャンク扱い", jp: "ジャンク", en: "Junk / for parts", m: "Sold as-is. It may not work at all, and the seller expects no complaints or returns. Only buy if you accept that.", lvl: "warn", sec: "Condition" },
  { p: "動作未確認", jp: "動作未確認", en: "Not tested", m: "The seller has not checked whether it works. In practice, treat it close to junk.", lvl: "warn", sec: "Condition" },
  { p: "通電(確認)?のみ", jp: "通電確認のみ", en: "Only checked that it powers on", m: "It turns on, but the functions were not tested.", lvl: "warn", sec: "Condition" },
  { p: "動作確認済み?|動作品", jp: "動作確認済み", en: "Tested, works", m: "The seller says they checked it works. Ask what exactly was tested if it matters.", lvl: "ok", sec: "Condition" },
  { p: "現状(品|渡し|販売)", jp: "現状品", en: "Sold as-is", m: "Sold in its current state, with no guarantee. Often used together with junk.", lvl: "warn", sec: "Condition" },
  { p: "訳あり", jp: "訳あり", en: "Has an issue (reason given)", m: "There is a reason it is cheap. Find the reason in the description before buying.", lvl: "warn", sec: "Condition" },
  { p: "難あり", jp: "難あり", en: "Has a flaw", m: "A defect is admitted. Look for what it is.", lvl: "warn", sec: "Condition" },
  { p: "使用感(あり|有り)?", jp: "使用感あり", en: "Shows signs of use", m: "Visible wear from normal use.", lvl: "note", sec: "Condition" },
  { p: "経年劣化|経年(による)?", jp: "経年劣化", en: "Age-related wear", m: "Yellowing, fading, hardening or stickiness from age, not from damage.", lvl: "note", sec: "Condition" },
  { p: "日焼け", jp: "日焼け", en: "Sun fading / yellowing", m: "Common on books, boxes and fabric.", lvl: "note", sec: "Condition" },
  { p: "黄ばみ", jp: "黄ばみ", en: "Yellowing", m: "Common on white plastic and fabric.", lvl: "note", sec: "Condition" },
  { p: "色褪せ|色あせ", jp: "色褪せ", en: "Color fading", m: "", lvl: "note", sec: "Condition" },
  { p: "毛玉", jp: "毛玉", en: "Pilling", m: "Small fabric balls on clothes.", lvl: "note", sec: "Condition" },
  { p: "スレ(?!ンダー|ッド)|擦れ", jp: "スレ", en: "Scuffs / rubbing", m: "", lvl: "note", sec: "Condition" },
  { p: "欠品(あり)?", jp: "欠品", en: "Missing parts", m: "Something that should come with it is missing. Find out what.", lvl: "warn", sec: "Condition" },
  { p: "本体のみ", jp: "本体のみ", en: "Main unit only", m: "No box, cables, manual or other accessories.", lvl: "warn", sec: "Contents" },
  { p: "箱(なし|無し)", jp: "箱なし", en: "No box", m: "", lvl: "note", sec: "Contents" },
  { p: "箱(あり|有り|付き)", jp: "箱あり", en: "With box", m: "", lvl: "ok", sec: "Contents" },
  { p: "付属品(完備|全て|すべて)", jp: "付属品完備", en: "All accessories included", m: "", lvl: "ok", sec: "Contents" },
  { p: "説明書(なし|無し)", jp: "説明書なし", en: "No manual", m: "", lvl: "note", sec: "Contents" },
  { p: "未開封", jp: "未開封", en: "Unopened / sealed", m: "Never opened. For cards and games, check that the shrink wrap is shown.", lvl: "ok", sec: "Contents" },
  { p: "開封済み?", jp: "開封済み", en: "Opened", m: "", lvl: "note", sec: "Contents" },
  { p: "シュリンク(付き|あり|有り)", jp: "シュリンク付き", en: "Shrink-wrapped", m: "Factory shrink wrap still on.", lvl: "ok", sec: "Contents" },
  { p: "試着のみ", jp: "試着のみ", en: "Only tried on", m: "Clothes tried on but not worn out.", lvl: "note", sec: "Contents" },
  { p: "数回(使用|着用)", jp: "数回使用", en: "Used a few times", m: "", lvl: "note", sec: "Contents" },
  { p: "自宅保管", jp: "自宅保管", en: "Stored at home", m: "Kept at home, not in controlled storage. Small marks or smells are possible.", lvl: "note", sec: "Contents" },
  { p: "素人保管", jp: "素人保管", en: "Stored by an amateur", m: "The seller warns that storage was not careful. Do not expect mint condition.", lvl: "warn", sec: "Contents" },
  { p: "喫煙者", jp: "喫煙者", en: "Smoker", m: "Usually '喫煙者なし' (no smokers at home). If the listing does not say, smell is possible.", lvl: "note", sec: "Contents" },
  { p: "(?<!カー)ペット(?!ボトル)", jp: "ペット", en: "Pets", m: "Usually 'ペットなし' (no pets at home).", lvl: "note", sec: "Contents" },
  { p: "正規品|本物", jp: "正規品", en: "Genuine (seller's claim)", m: "A claim by the seller. Look for receipts, serial numbers or the shop where it was bought.", lvl: "note", sec: "Contents" },
  { p: "鑑定(済み|品)", jp: "鑑定済み", en: "Authenticated / graded", m: "Check who authenticated it (for cards, the grading company and grade).", lvl: "note", sec: "Contents" },
  { p: "国内正規品", jp: "国内正規品", en: "Official Japan-market product", m: "Bought through the official channel in Japan.", lvl: "ok", sec: "Contents" },
  { p: "並行輸入品?", jp: "並行輸入品", en: "Parallel import", m: "Imported outside the official channel. Warranty and packaging may differ.", lvl: "note", sec: "Contents" },
  // --- Listing rules and status ---
  { p: "[^\\s、。【】]{1,12}様専用|【専用】|専用(出品|ページ)", jp: "〇〇様専用", en: "Reserved for a specific buyer", m: "The item is held for one person. Do not buy it; it will be canceled. (Note: 専用 after a product name, like iPhone専用, just means \"made for\".)", lvl: "warn", sec: "Listing rules" },
  { p: "即購入(禁止|NG|不可|ご遠慮)", jp: "即購入禁止", en: "Do not buy without commenting first", m: "The seller wants a comment before you buy. Buying straight away can get the order canceled. Through a proxy, this is hard to do.", lvl: "warn", sec: "Listing rules" },
  { p: "即購入(可|OK|歓迎|大歓迎)", jp: "即購入可", en: "You can buy straight away", m: "No need to comment first. Good for buying through a proxy.", lvl: "ok", sec: "Listing rules" },
  { p: "プロフ(ィール)?(必読|をお読み)", jp: "プロフ必読", en: "Read the seller's profile first", m: "The seller has rules in their profile (for example, comment first, no overseas buyers). Read it before buying.", lvl: "warn", sec: "Listing rules" },
  { p: "コメント(必須|下さい|ください)", jp: "コメント必須", en: "Comment required before buying", m: "", lvl: "warn", sec: "Listing rules" },
  { p: "値下げ(交渉)?(不可|お断り|NG)", jp: "値下げ不可", en: "No price negotiation", m: "", lvl: "note", sec: "Listing rules" },
  { p: "(お)?値下げ(交渉)?(可|OK|歓迎)", jp: "値下げ可", en: "Price negotiable", m: "", lvl: "ok", sec: "Listing rules" },
  { p: "早い者勝ち", jp: "早い者勝ち", en: "First come, first served", m: "", lvl: "note", sec: "Listing rules" },
  { p: "ノークレーム[・\\s]?ノーリターン|NCNR", jp: "ノークレーム・ノーリターン", en: "No claims, no returns", m: "The seller will not accept complaints or returns. Common with junk items.", lvl: "warn", sec: "Listing rules" },
  { p: "返品(不可|できません|お断り)", jp: "返品不可", en: "No returns", m: "", lvl: "warn", sec: "Listing rules" },
  { p: "神経質な方は(ご遠慮|購入を?お控え)", jp: "神経質な方はご遠慮ください", en: "Not for picky buyers", m: "Expect small flaws the seller considers acceptable.", lvl: "warn", sec: "Listing rules" },
  { p: "写真が全て", jp: "写真が全てです", en: "The photos show everything", m: "What you see is what you get. The seller will not answer for things not in the photos.", lvl: "warn", sec: "Listing rules" },
  { p: "素人採寸", jp: "素人採寸", en: "Measured by an amateur", m: "Measurements are approximate.", lvl: "note", sec: "Listing rules" },
  { p: "まとめ売り", jp: "まとめ売り", en: "Sold as a bundle", m: "Several items sold together.", lvl: "note", sec: "Listing rules" },
  { p: "バラ売り(不可|はしません|NG)", jp: "バラ売り不可", en: "Not sold separately", m: "", lvl: "note", sec: "Listing rules" },
  { p: "バラ売り(可|OK)?", jp: "バラ売り", en: "Sold individually", m: "", lvl: "note", sec: "Listing rules" },
  { p: "同梱", jp: "同梱", en: "Combined shipping", m: "", lvl: "note", sec: "Listing rules" },
  { p: "引退品", jp: "引退品", en: "From a collector who is quitting", m: "Often a whole collection sold at once.", lvl: "note", sec: "Listing rules" },
  { p: "廃(盤|番)", jp: "廃盤", en: "Discontinued", m: "", lvl: "note", sec: "Item types" },
  { p: "(?<!非)限定(品|版|色|モデル)?", jp: "限定", en: "Limited edition", m: "", lvl: "note", sec: "Item types" },
  { p: "日本限定", jp: "日本限定", en: "Japan exclusive", m: "", lvl: "note", sec: "Item types" },
  { p: "非売品", jp: "非売品", en: "Not for sale (promotional item)", m: "Given away at events or campaigns, not sold in shops.", lvl: "note", sec: "Item types" },
  { p: "当選品", jp: "当選品", en: "Prize from a lottery or campaign", m: "", lvl: "note", sec: "Item types" },
  { p: "再販", jp: "再販", en: "Re-release", m: "Not the original release.", lvl: "note", sec: "Item types" },
  { p: "初版", jp: "初版", en: "First printing / first edition", m: "", lvl: "note", sec: "Item types" },
  // --- Shipping ---
  { p: "送料込み?", jp: "送料込み", en: "Shipping included", m: "Domestic shipping inside Japan is included in the price. International shipping is not.", lvl: "ok", sec: "Shipping" },
  { p: "着払い", jp: "着払い", en: "Buyer pays shipping on arrival", m: "Domestic shipping is paid when it arrives. With a proxy, the proxy pays it and charges you.", lvl: "warn", sec: "Shipping" },
  { p: "匿名配送", jp: "匿名配送", en: "Anonymous shipping", m: "Names and addresses are hidden from both sides. Normal on Mercari, and tracked.", lvl: "ok", sec: "Shipping" },
  { p: "らくらくメルカリ便|ゆうゆうメルカリ便", jp: "らくらくメルカリ便", en: "Mercari's tracked shipping", m: "Mercari's own shipping with tracking.", lvl: "ok", sec: "Shipping" },
  { p: "普通郵便|定形外(郵便)?", jp: "定形外郵便", en: "Regular mail without tracking", m: "No tracking and no compensation if lost.", lvl: "warn", sec: "Shipping" },
  { p: "追跡(なし|無し)", jp: "追跡なし", en: "No tracking", m: "", lvl: "warn", sec: "Shipping" },
  { p: "簡易(梱包|包装)", jp: "簡易梱包", en: "Minimal packing", m: "Risky for fragile items.", lvl: "warn", sec: "Shipping" },
  // --- Auctions (Yahoo! Auctions) ---
  { p: "即決(価格)?", jp: "即決", en: "Buy-it-now price", m: "", lvl: "note", sec: "Auctions" },
  { p: "自動延長", jp: "自動延長", en: "Auction end time extends with late bids", m: "", lvl: "note", sec: "Auctions" },
  { p: "新規(の方|様)?(お断り|入札不可|は?削除)", jp: "新規お断り", en: "No bidders with new accounts", m: "Proxy accounts usually have good feedback, but check the rule.", lvl: "warn", sec: "Auctions" },
  { p: "評価(の)?(悪い|低い)方", jp: "評価の悪い方お断り", en: "No bidders with bad feedback", m: "", lvl: "note", sec: "Auctions" },
  { p: "1円(スタート|開始)", jp: "1円スタート", en: "Starts at 1 yen", m: "The final price is set by bidding.", lvl: "note", sec: "Auctions" },
  // --- Trading cards ---
  { p: "初期傷", jp: "初期傷", en: "Factory flaws", m: "Marks that were there when the pack was opened (print lines, edge roughness).", lvl: "note", sec: "Trading cards" },
  { p: "白欠け", jp: "白欠け", en: "White edge chips (whitening)", m: "White spots on the edges of the card back. Affects grading.", lvl: "warn", sec: "Trading cards" },
  { p: "サーチ済み?", jp: "サーチ済み", en: "Packs may have been searched", m: "Packs may have been weighed or checked, and the good cards removed. Avoid for loose packs.", lvl: "warn", sec: "Trading cards" },
  { p: "旧裏(面)?", jp: "旧裏", en: "Old-back Pokémon cards", m: "Pokémon cards with the original back design (before the change to the current back).", lvl: "note", sec: "Trading cards" },
  { p: "プロモ(?!ーション)", jp: "プロモ", en: "Promo card", m: "", lvl: "note", sec: "Trading cards" },
  { p: "(トップ)?ローダー", jp: "ローダー", en: "Toploader", m: "Rigid card holder.", lvl: "note", sec: "Trading cards" },
  { p: "スリーブ", jp: "スリーブ", en: "Card sleeve", m: "", lvl: "note", sec: "Trading cards" },
  { p: "未開封BOX|未開封ボックス", jp: "未開封BOX", en: "Sealed booster box", m: "", lvl: "ok", sec: "Trading cards" },
  // --- Clothes ---
  { p: "着丈", jp: "着丈", en: "Body length", m: "", lvl: "note", sec: "Clothes" },
  { p: "身幅", jp: "身幅", en: "Chest width (laid flat)", m: "Measured flat across; double it for the circumference.", lvl: "note", sec: "Clothes" },
  { p: "肩幅", jp: "肩幅", en: "Shoulder width", m: "", lvl: "note", sec: "Clothes" },
  { p: "袖丈", jp: "袖丈", en: "Sleeve length", m: "", lvl: "note", sec: "Clothes" },
  { p: "フリーサイズ", jp: "フリーサイズ", en: "One size", m: "Japanese one-size often fits smaller than Western sizes.", lvl: "note", sec: "Clothes" }
];

// Words to add to a Japanese search. en: what you want. jp: what to type.
const QUALIFIERS = [
  { en: "Unopened / sealed", jp: "未開封" }, { en: "New", jp: "新品" }, { en: "Unused", jp: "未使用" },
  { en: "With box", jp: "箱あり" }, { en: "All accessories", jp: "付属品完備" }, { en: "Tested, works", jp: "動作確認済み" },
  { en: "Japan exclusive", jp: "日本限定" }, { en: "Limited edition", jp: "限定" }, { en: "Discontinued", jp: "廃盤" },
  { en: "First edition", jp: "初版" }, { en: "Not for sale (promo)", jp: "非売品" }, { en: "Bundle / lot", jp: "まとめ売り" },
  { en: "For parts / junk", jp: "ジャンク" }, { en: "Vintage (Showa era)", jp: "昭和レトロ" }, { en: "Signed", jp: "サイン入り" }
];

// Category word lists (Japanese names to search with).
const CATEGORIES = {
  tools: [
    { en: "Pull saw, double-edged", jp: "両刃鋸", r: "ryōba nokogiri" }, { en: "Pull saw with back (fine joinery)", jp: "胴付き鋸", r: "dōtsuki nokogiri" },
    { en: "Saw (general)", jp: "のこぎり", r: "nokogiri" }, { en: "Hand plane", jp: "鉋", r: "kanna" }, { en: "Chisel", jp: "鑿", r: "nomi" },
    { en: "Carpenter's hammer", jp: "玄能", r: "gennō" }, { en: "Whetstone", jp: "砥石", r: "toishi" }, { en: "Ink line", jp: "墨壺", r: "sumitsubo" },
    { en: "Carpenter's square", jp: "曲尺", r: "sashigane" }, { en: "Marking knife", jp: "切出し", r: "kiridashi" }, { en: "Small knife", jp: "小刀", r: "kogatana" },
    { en: "Replacement blade", jp: "替刃", r: "kaeba" }
  ],
  stationery: [
    { en: "Fountain pen", jp: "万年筆", r: "mannenhitsu" }, { en: "Ballpoint pen", jp: "ボールペン", r: "bōrupen" }, { en: "Mechanical pencil", jp: "シャープペン", r: "shāpu pen" },
    { en: "Refill", jp: "替芯", r: "kaeshin" }, { en: "Bottled ink", jp: "ボトルインク", r: "botoru inku" }, { en: "Notebook", jp: "ノート", r: "nōto" },
    { en: "Planner / diary", jp: "手帳", r: "techō" }, { en: "Washi tape", jp: "マスキングテープ", r: "masukingu tēpu" },
    { en: "Limited color", jp: "限定色", r: "gentei-shoku" }, { en: "Discontinued color", jp: "廃番色", r: "haiban-shoku" },
    { en: "Extra fine nib (EF)", jp: "極細", r: "gokuboso" }, { en: "Fine nib (F)", jp: "細字", r: "hosoji" }, { en: "Medium nib (M)", jp: "中字", r: "chūji" }
  ],
  cards: [
    { en: "Pokémon cards", jp: "ポケモンカード", r: "pokemon kādo" }, { en: "Sealed booster box", jp: "未開封BOX", r: "" }, { en: "With shrink wrap", jp: "シュリンク付き", r: "" },
    { en: "Promo card", jp: "プロモ", r: "puromo" }, { en: "Old-back cards", jp: "旧裏", r: "kyūura" }, { en: "Graded (e.g. PSA)", jp: "鑑定品", r: "kanteihin" },
    { en: "Collection from a quitting collector", jp: "引退品", r: "intaihin" }, { en: "Holo / foil", jp: "キラ", r: "kira" }, { en: "Bundle / lot", jp: "まとめ売り", r: "matome-uri" }
  ]
};

// Where to search (Japanese keyword in {q}). Buying itself is done through a proxy service.
const SEARCH = [
  { id: "mercari", name: "Mercari Japan", url: "https://jp.mercari.com/search?keyword={q}" },
  { id: "yahooauc", name: "Yahoo! Auctions Japan (link not checked)",url: "https://auctions.yahoo.co.jp/search/search?p={q}" },
  { id: "rakuma", name: "Rakuma", url: "https://fril.jp/s?query={q}" }
];
const PROXIES = [
  { id: "buyee", name: "Buyee (link not checked)", url: "https://buyee.jp/" },
  { id: "zenmarket", name: "ZenMarket (link not checked)", url: "https://zenmarket.jp/" },
  { id: "fromjapan", name: "FROM JAPAN (link not checked)", url: "https://www.fromjapan.co.jp/" },
  { id: "neokyo", name: "Neokyo (link not checked)", url: "https://neokyo.com/" },
  { id: "remambo", name: "Remambo", url: "https://remambo.jp/" }
];
// Affiliate IDs (empty = plain links). When set, links are marked "Ad".
const AFFILIATE = {};

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function outLinks(q) {
  const e = encodeURIComponent(q);
  return `<p class="grp">Search Japanese sites</p><div class="chips">` +
    SEARCH.map(s => `<a class="chip" href="${esc(s.url.replace("{q}", e))}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/jp-listing-decoder/out/${esc(s.id)}">${esc(s.name)}</a>`).join("") +
    `</div><p class="grp">Buy through a proxy service (paste the Japanese keyword in its search)</p><div class="chips">` +
    PROXIES.map(s => `<a class="chip" href="${esc(s.url)}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/jp-listing-decoder/out/${esc(s.id)}">${esc(s.name)}</a>`).join("") + `</div>`;
}
function copyText(text, btn) {
  navigator.clipboard?.writeText(text).then(() => { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => btn.textContent = t, 1500); }, () => {});
}
