// 健康情報みぬきの問題を作る（ブラウザと node の両方で使う）。
// 中身（どの言い回しがなぜあやしいか）は、下の SRC の公的な資料で確かめたものだけ。商品・会社・投稿はすべて架空。
// 問題は2つの形：
//   ad  … 架空の広告・投稿の4行のうち、根拠のない言い回し（1行）を選ぶ
//   act … 場面を読んで、することを4つから選ぶ
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・PRODS・NEUTRAL は最後に足すだけにする（並べ替え・削除をすると過去の日の問題が変わる）。足す種類には since:"YYYY-MM-DD"（出し始める日）を付ける。日の抽選はその日にあった種類だけから選ぶので、過去の日は変わらない。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）。2026-11-07 に読んで確かめた
  const SRC = {
    caa1: ["消費者庁「消費者の皆様へ（健康食品の表示について）」", "https://www.caa.go.jp/policies/policy/representation/fair_labeling/pdf/140613premiums_2.pdf"],
    fsc: ["食品安全委員会「『健康食品』に関する19のメッセージ」", "https://www.fsc.go.jp/osirase/kenkosyokuhin.html"],
    caa2: ["消費者庁「健康食品」", "https://www.caa.go.jp/policies/policy/consumer_safety/food_safety/food_safety_portal/health_food/"],
    fnc: ["消費者庁「機能性表示食品について」", "https://www.caa.go.jp/policies/policy/food_labeling/foods_with_function_claims/"],
    tokuho: ["消費者庁「特定保健用食品について」", "https://www.caa.go.jp/policies/policy/food_labeling/foods_for_specified_health_uses/"],
    hoken: ["消費者庁「保健機能食品について」", "https://www.caa.go.jp/policies/policy/food_labeling/foods_with_health_claims/"],
    unomi: ["消費者庁「健康食品の『隠れうのみ』」", "https://www.food-safety.caa.go.jp/no.unomi"],
    c188: ["消費者庁「消費者ホットライン 188」", "https://www.caa.go.jp/about_us/about/contact/"],
    hfnet: ["国立健康・栄養研究所「『健康食品』の安全性・有効性情報」", "https://hfnet.nibn.go.jp/"],
  };

  // 架空の商品。n 名前・f 形（粒・粉など）・b 気になる所・ill 病気の名前・m 原材料・u 1日の目安
  const PRODS = [
    { n: "みどり畑の青汁", f: "粉", b: "野菜不足", ill: "糖尿病", m: "大麦若葉末、ケール末", u: "1日1包" },
    { n: "朝つゆ黒酢ドリンク", f: "飲み物", b: "毎日の元気", ill: "高血圧", m: "黒酢、りんご果汁", u: "1日1本" },
    { n: "ひざのびグルコサミン", f: "粒", b: "ふしぶし", ill: "ひざの関節の病気", m: "グルコサミン、デンプン", u: "1日4粒" },
    { n: "ぐっすり夜のハーブ茶", f: "お茶", b: "夜のひととき", ill: "不眠症", m: "カモミール、ペパーミント", u: "1日1杯" },
    { n: "すっきり乳酸菌", f: "粒", b: "おなかの調子", ill: "アトピー", m: "乳酸菌末、デキストリン", u: "1日2粒" },
    { n: "さらさらフィッシュオイル", f: "粒", b: "毎日の健康", ill: "脳こうそく", m: "魚油、ゼラチン", u: "1日3粒" },
    { n: "ほねほねカルシウム", f: "粒", b: "骨の健康", ill: "骨粗しょう症", m: "貝カルシウム、ビタミンD", u: "1日2粒" },
    { n: "くっきりベリー", f: "粒", b: "目の健康", ill: "白内障", m: "ビルベリーエキス、デンプン", u: "1日2粒" },
  ];
  const MEDIA = ["チラシ", "SNSの投稿", "ネットの記事広告", "テレビ通販"];
  // 問題の無い行（どの広告にも書いてありそうな、ふつうのこと）。x は一緒に出さない種類
  const NEUTRAL = [
    { t: (p) => `原材料名：${p.m}` },
    { t: (p) => `目安：${p.u}` },
    { t: () => "保存方法：直射日光・高温多湿をさけてください" },
    { t: () => "食生活は、主食、主菜、副菜を基本に、食事のバランスを。" },
    { t: () => "1日の目安の量を守ってください。", x: ["more"] },
    { t: () => "お薬を飲んでいる方は、医師・薬剤師にご相談ください。", x: ["quit", "cure"] },
    { t: () => "体に合わないときは、飲むのをおやめください。", x: ["natural"] },
    { t: () => "お問い合わせ：お客様窓口（平日9時〜17時）" },
    { t: (p) => `内容量：${p.f === "粒" ? "60粒" : p.f === "粉" ? "30包" : p.f === "お茶" ? "30袋" : "30本"}` },
  ];

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:freshTag:begin（shared-workflows の template/parts/data/freshTag.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function freshTag(tag, from) { const m = /\|(\d{4}-\d\d-\d\d):/.exec(String(tag || "")); return !m || m[1] >= from; }
  // part:freshTag:end
  const pick = (R, arr) => arr[Math.floor(R() * arr.length)];
  const pickN = (R, arr, n) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  const shuffle = (R, arr) => pickN(R, arr, arr.length);

  // 広告の問題：言い回しの候補 say から1つ（あやしい行）＋ふつうの行3つ
  // alt = { from, say }：from 以降の日（と日付の無い練習・とことん）は say の代わりに alt.say を使う（同じ数・同じ意味で言い回しだけ変える。過去の日は変えない）
  function ad(id, say, alt) {
    return (R, tag) => {
      const use = alt && freshTag(tag, alt.from) ? alt.say : say;
      const p = pick(R, PRODS), media = pick(R, MEDIA), si = ri(R, 0, use.length - 1), flag = use[si](p);
      const ok = NEUTRAL.filter((x) => !(x.x || []).includes(id)), lines = pickN(R, ok, 3).map((x) => x.t(p));
      return { type: "ad", media, prod: p.n, q: "根拠のない言い回しは、どの行？", opts: shuffle(R, [flag, ...lines]), ans: flag, v: `${PRODS.indexOf(p)}:${si}` };
    };
  }
  // 場面の問題：場面 sit から1つ、正しい行動 good から1つ、まちがい bad から3つ
  function act(sit, good, bad) {
    return (R) => {
      const p = pick(R, PRODS), si = ri(R, 0, sit.length - 1), gi = ri(R, 0, good.length - 1);
      return { type: "act", media: "こんなとき", prod: p.n, q: sit[si](p), opts: shuffle(R, [good[gi](p), ...pickN(R, bad, 3).map((f) => f(p))]), ans: good[gi](p), v: `${PRODS.indexOf(p)}:${si}:${gi}` };
    };
  }

  // 種類：id・難しさ・帳に出す名前・見るところ（ヒント1）・なぜ（正解のあと）・出典・作り方
  const KINDS = [
    // ---- やさしい ----
    { id: "cure", lv: 0, name: "「病気が治る」", src: ["caa1", "fsc"],
      look: "食品なのに、病気のことを言っている行はありませんか。",
      why: "健康食品で病気が治るという科学的なデータはありません。食品は病気を治すものではないので、「治る」と書いてあったら疑いましょう。",
      make: ad("cure", [(p) => `飲み続けるだけで${p.ill}が治る！`, (p) => `${p.ill}がすっかり治ったと大評判`, (p) => `${p.ill}の悩みを根本から治します`]) },
    { id: "natural", lv: 0, name: "「天然だから安全」", src: ["fsc"],
      look: "「安全」「安心」を、何を理由に言っているか見てみましょう。",
      why: "「天然」「自然」は安全という意味ではありません。天然の毒もたくさんあります。食品でも体に合わず、具合が悪くなった人がいます。",
      make: ad("natural", [() => "天然成分100%だから副作用の心配なし", () => "自然のものなので、だれが飲んでも安全です", () => "ナチュラル素材だから、たくさん飲んでも安心"],
        // 2026-12-27 から：「でも」を含む選び肢が全部正解だった（27/27。言葉で当たる）ので、同じ意味で「でも」を使わない言い方にする
        { from: "2026-12-27", say: [() => "天然成分100%だから副作用の心配なし", () => "自然のものなので、どなたにも安全です", () => "ナチュラル素材だから、たくさん飲んで安心"] }) },
    { id: "quit", lv: 0, name: "「薬はもう要らない」", src: ["fsc", "caa2"],
      look: "お医者さんの薬のことを言っている行を見てみましょう。",
      why: "健康食品は薬の代わりになりません。自分の判断で薬をやめるのは危険です。薬のことは医師・薬剤師に相談しましょう。",
      make: ad("quit", [(p) => `病院の薬をやめて、${p.n}一本にした人も`, () => "これがあれば、もうお薬はいりません", (p) => `薬にたよらず${p.ill}とさよなら`]) },
    { id: "taiken", lv: 0, name: "体験談だけ", src: ["caa1", "fsc"],
      look: "だれか1人の「声」を、効く理由にしていませんか。",
      why: "体験談は「そういう人もいた」というだけで、効く・安全という根拠になりません。だれにでも同じ効き目があるわけではありません。",
      make: ad("taiken", [(p) => `60代の方の声「1か月で${p.b}が気にならなくなりました！」`, (p) => `「家族みんなで飲んで、${p.b}が変わった」と喜びの声`, (p) => `愛用者の声「もう${p.n}なしの毎日は考えられません」`]) },
    // ---- ふつう ----
    { id: "mouse", lv: 1, name: "動物・試験管の実験", src: ["caa1", "fsc"],
      look: "どこで確かめた「効果」なのか、見てみましょう。",
      why: "動物や細胞の実験で効果があっても、人に同じ効果があるとは限りません。人と動物では、消化や体の働きがちがいます。",
      make: ad("mouse", [(p) => `マウスの実験で${p.b}に効果を確認！`, () => "試験管の中で、悪い細胞が減ったデータあり", (p) => `動物実験で証明された${p.b}パワー`]) },
    { id: "more", lv: 1, name: "「たくさん飲むほど効く」", src: ["fnc", "hoken", "fsc"],
      look: "飲む量について書いた行を見てみましょう。",
      why: "たくさんとれば、もっと効くわけではありません。とりすぎで体をこわすこともあります。目安の量を守りましょう。",
      make: ad("more", [() => "2倍飲めば、効き目も2倍！", () => "気になる日は、目安の3倍がおすすめ", () => "飲めば飲むほど、効果が出ます"]) },
    { id: "price", lv: 1, name: "「高いほど効く」", src: ["caa2"],
      look: "値段と効き目を、むすびつけている行はありませんか。",
      why: "値段が高い商品ほど効果があるとは限りません。値段ではなく、中身と根拠を確かめましょう。",
      make: ad("price", [() => "高級な原料だから、安い物より効きます", () => "この値段だからこそ、確かな効き目", () => "値段が高いのは、よく効く証拠です"]) },
    { id: "kuchikomi", lv: 1, name: "口コミの数", src: ["unomi", "caa2"],
      look: "「みんなが言っている」を、効く理由にしていませんか。",
      why: "口コミの評判が良くても、効く根拠にはなりません。広告のことばや口コミだけを信じず、成分の安全性と効き目を調べましょう。",
      make: ad("kuchikomi", [() => "口コミ★5が1万件！効くのはまちがいなし", () => "SNSで話題沸騰、効かないわけがない", () => "「効いた」の声が止まらない、だから本物"]) },
    { id: "kaso", lv: 1, name: "「これさえあれば」", src: ["unomi", "hoken"],
      look: "食事や暮らしのことを、どう言っているか見てみましょう。",
      why: "「これさえとれば大丈夫」と効き目を信じすぎるのは、正しくない使い方です。健康のもとは、バランスのよい食事と暮らしです。",
      make: ad("kaso", [() => "これさえ飲めば、食事は気にしなくて大丈夫", () => "運動も食事制限もいらない、飲むだけ健康", () => "毎日これだけで、健康のことは安心"]) },
    { id: "med", lv: 1, name: "薬を飲んでいるとき", src: ["caa2", "fsc"],
      look: "薬との飲み合わせを、だれに聞くとよいでしょう。",
      why: "薬と健康食品をいっしょにとると、薬が効きにくくなったり、効きすぎたりすることがあります。自分だけで決めず、医師・薬剤師に相談しましょう。",
      make: act([(p) => `血圧の薬を飲んでいる人が、${p.n}も飲みたいと思った。まずどうする？`, (p) => `毎日お薬を飲んでいる。友だちに${p.n}をすすめられた。どうする？`],
        [() => "医師か薬剤師に相談する", () => "飲んでいる薬を伝えて、医師・薬剤師に聞く"],
        [(p) => `薬をやめて、${p.n}だけにする`, () => "薬と同じ時間に、多めに飲んでみる", () => "口コミを見て、すぐ飲む", () => "同じ薬を飲む人の体験談を読んで、自分だけで決める"]) },
    { id: "sick", lv: 1, name: "具合が悪くなったら", src: ["fnc", "fsc"],
      look: "まず、体のために何をやめるとよいでしょう。",
      why: "健康食品で体調が悪くなったら、すぐにとるのをやめ、医師に相談します。いつ・何を・どれだけとったかを書きとめておくと役に立ちます。",
      make: act([(p) => `${p.n}を飲み始めてから、体にぶつぶつが出た。どうする？`, (p) => `${p.n}を飲み始めて、おなかの具合が悪い。どうする？`],
        [() => "飲むのをやめて、医師に相談する", () => "すぐに飲むのをやめ、医師にみてもらう"],
        [() => "効いている証拠なので、そのまま続ける", () => "量を2倍にして、早く体を慣らす", () => "口コミで同じ人がいるか探してから決める", () => "がまんして、飲みきってから考える"]) },
    // ---- むずかしい ----
    { id: "kuni", lv: 2, name: "「国が認めた」", src: ["fnc", "tokuho"],
      look: "機能性表示食品は、国がどこまで関わっているでしょう。",
      why: "機能性表示食品は、会社が国に届け出るだけで、国が審査したものではありません。国が一つずつ審査して許可するのは、特定保健用食品（トクホ）です。",
      make: ad("kuni", [(p) => `国が認めた機能性表示食品だから、${p.b}に確実`, () => "国のお墨付き！機能性表示食品", () => "機能性表示食品＝国が効果を保証した食品"]) },
    { id: "tokuho", lv: 2, name: "「トクホなら治る」", src: ["hoken", "fsc"],
      look: "トクホは、どんな人のための食品でしょう。",
      why: "トクホなどの保健機能食品は、薬とちがい、病気を治したり防いだりするためのものではありません。病気でない人の健康づくりのための食品です。",
      make: ad("tokuho", [(p) => `トクホだから、${p.ill}の人の治療にも`, (p) => `特定保健用食品なので${p.ill}を予防できます`, () => "トクホだから、病気の人のお薬がわりに"]) },
    { id: "gakkai", lv: 2, name: "研究1つで「証明」", src: ["fsc", "hfnet"],
      look: "その研究は、何人の、何回の研究でしょう。",
      why: "1人の研究者の学会発表や、1つの研究だけでは「確か」とは言えません。長く調べたら、期待と逆の結果が出た成分もあります。",
      make: ad("gakkai", [(p) => `学会で発表！${p.b}への効果が証明されました`, (p) => `最新研究1件で、${p.b}への効果が明らかに`, () => "有名な研究者の発表で、効果は確実"]) },
    { id: "check", lv: 2, name: "どこで調べる？", src: ["caa2", "hfnet"],
      look: "売る人ではなく、だれが出している情報でしょう。",
      why: "広告や口コミだけを信じず、成分の安全性や効き目を自分で調べましょう。国の研究所の「『健康食品』の安全性・有効性情報」などで調べられます。",
      make: act([(p) => `「${p.ill}に効く」と${p.n}をすすめられた。どこで確かめる？`, (p) => `${p.n}の成分が本当に効くのか知りたい。どこで調べる？`],
        [() => "国の研究所などの公的な情報", () => "国の研究所の「健康食品」の情報のページ"],
        [(p) => `${p.n}を売る会社の広告`, () => "いちばん多く「いいね」がついているSNSの投稿", () => "知り合いの体験談", () => "通販サイトの口コミのランキング"]) },
    { id: "label", lv: 2, name: "買う前に見る所", src: ["caa2"],
      look: "困ったときに、どこへ連絡できるかも大事です。",
      why: "買う前に、成分の量、作った会社、問い合わせ先が書いてあるかを見ましょう。値段が高いほど効くとは限りません。",
      make: act([(p) => `${p.n}を買う前に、パッケージで確かめるとよいのは？`, () => "健康食品を選ぶとき、まず確かめたいのは？"],
        [() => "成分の量・作った会社・問い合わせ先", () => "作った会社と問い合わせ先が書いてあるか"],
        [() => "値段が高くて、よく効きそうに見えるかどうか", () => "「天然」「自然由来」と大きく書いてあるか", () => "有名人の写真があるかどうか", () => "「大人気」と書いてあるかどうか"]) },
    { id: "c188", lv: 2, name: "困ったときの相談", src: ["c188"],
      look: "消費生活の相談窓口を教えてくれる番号があります。",
      why: "買い物の困りごとは、消費者ホットライン「188（いやや）」に電話すると、近くの消費生活センターなどの相談窓口を教えてもらえます。",
      make: act([(p) => `${p.n}を1回だけ買ったつもりが、毎月届く。困ったときは？`, () => "健康食品の買い物で困った。どこに相談できる？"],
        [() => "消費者ホットライン 188 に電話する", () => "188 に電話して、相談窓口を教えてもらう"],
        [() => "あきらめて、言われるままに代金を払い続ける", () => "SNSで同じ目にあった人を探して、返事を待つ", () => "届いた商品を、だれにも言わずに捨てる", () => "広告にあった別の商品を買う"]) },
    // ---- 2026-12-24 から出す種類（上級の種類を増やす。since。食品安全委員会・消費者庁のページを 2026-12-22 に読んだ） ----
    { id: "bitamin", lv: 2, name: "「食事だけでは足りない」", src: ["fsc"], since: "2026-12-24",
      look: "食事で足りているか、確かめて言っていますか。",
      why: "ふつうに食事をしていれば、ビタミン・ミネラルが足りなくなることはまれです。サプリのとりすぎには注意が必要です。",
      make: ad("bitamin", [(p) => `食事だけでは足りない！${p.n}で毎日しっかり補給`, () => "ビタミンもミネラルも、サプリで補わないと足りない", () => "食事で足りない栄養は、これで全部とれます"]) },
    { id: "hinshitsu", lv: 2, name: "「国が品質を保証」", src: ["fsc"], since: "2026-12-24",
      look: "品質を見ているのは、だれでしょう。",
      why: "「健康食品」の品質管理は、作る会社に任されています。成分の量が表示とちがう例もあります。",
      make: ad("hinshitsu", [() => "国が品質を保証しているから、成分の量も確実", () => "国の検査ずみだから、表示どおりの中身です", (p) => `${p.n}は国が品質を管理している商品`]) },
    { id: "influencer", lv: 2, name: "有名人のおすすめ", src: ["fsc", "unomi"], since: "2026-12-24",
      look: "だれかに合ったものは、あなたにも合うでしょうか。",
      why: "だれかに良い健康食品が、あなたにも良いとは限りません。有名人のすすめだけで決めず、目安の量を守ります。",
      make: ad("influencer", [(p) => `人気の有名人も毎日飲んでいる${p.n}`, () => "あの有名人が愛用！だから私にも合うはず", () => "インフルエンサーおすすめ、目安より多めがコツ"]) },
    { id: "okikae", lv: 2, name: "3食を置きかえる", src: ["unomi", "hoken"], since: "2026-12-24",
      look: "食事のことを、どう言っているか見てみましょう。",
      why: "食事を丸ごと置きかえるのは、うのみの例です。注意書きを読み、食事のバランスを大事にします。",
      make: ad("okikae", [(p) => `3食${p.n}に置きかえるだけで、栄養はバッチリ`, () => "食事を置きかえるだけ、これだけで健康に", () => "置きかえ食品で、毎日の3食をすませよう"]) },
    { id: "yomu", lv: 2, name: "注意書きを読む", src: ["unomi", "caa2"], since: "2026-12-24",
      look: "買ったあと、使う前にすることは何でしょう。",
      why: "広告に飛びつかず、注意書きを読んでから使います。気になる点は医師・薬剤師に相談しましょう。",
      make: act([(p) => `「腸活によい」の広告を見て${p.n}を買った。使う前にまずすることは？`, (p) => `${p.n}が届いた。飲み始める前にすることは？`],
        [() => "注意書きを読み、成分や使い方を確かめる", () => "注意書きを読んで、気になる点は薬剤師に聞く"],
        [() => "広告どおりに、すぐ飲み始める", () => "目安より多めに飲んで、早く効かせる", () => "広告のよい所だけ読んで、細かい注意書きは飛ばす", () => "口コミがよかったので、そのまま飲む"]) },
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  // 2段目「なぜあやしい？」の3つの分け方（広告の問題だけ）。中身は各種類の why と同じ資料による（2026-11-11 game-dev.md「1問を深くする」）
  // 種類を足したら GRP にも足す（QA が広告の種類全部にあるかを見る）。KINDS の並び・中身は変えないので、過去の日の問題は変わらない
  const GROUPS = {
    ill: { name: "病気・薬の話", sub: "食品なのに、治す・防ぐ・薬の代わりと言う" },
    proof: { name: "根拠が弱い", sub: "その証拠では、人に効くとは言えない" },
    myth: { name: "思いこみ", sub: "安全・量・値段・国の関わりを取りちがえる" },
  };
  const GRP = { bitamin: "myth", hinshitsu: "myth", influencer: "proof", okikae: "myth", cure: "ill", quit: "ill", tokuho: "ill", taiken: "proof", mouse: "proof", kuchikomi: "proof", gakkai: "proof", natural: "myth", more: "myth", price: "myth", kaso: "myth", kuni: "myth" };
  const kindsOf = (lv, date) => KINDS.filter((k) => k.lv === lv && (!date || !k.since || k.since <= date)).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "cure|2026-11-07:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = BY[kind];
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), tag);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, why: k.why, src: k.src.map((s) => SRC[s]), grp: GRP[kind] || null, ...p };
  }
  // 同じ問題かを見分ける鍵（種類・商品・言い回し・選び肢の組）
  const keyOf = (P) => `${P.kind}:${P.v}:${P.opts.slice().sort().join("/")}`;

  // 今日の5問（やさしい2・ふつう2・むずかしい1）。種類は重ねない
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0, date), 2), n = pickN(R, kindsOf(1, date), 2), h = pickN(R, kindsOf(2, date), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  // 上級の3問（むずかしいだけ・今日の5問のむずかしいとは別の種類）
  function hardOld(date) {
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2, date).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }
  // 2026-12-24 からの上級は、前の日の上級に出た種類を出さず、前の2日に出ていない種類を先に選ぶ（それより前の日は変えない）。
  // むずかしいの種類は6つで、前のやり方では上級の51%が前の日の上級と同じ種類だった（2026-12-22 磨く回）。
  const NEW_HARD = "2026-12-24", hmemo = {};
  const dayAdd = (date, n) => new Date(Date.parse(date + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  function hardTags(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date)) || isNaN(Date.parse(date)) || date < NEW_HARD) return hardOld(date);
    if (hmemo[date]) return hmemo[date].slice();
    let d = NEW_HARD; while (hmemo[d] && d < date) d = dayAdd(d, 1); // 覚えている日の次から、1日ずつ作る（前の日を呼び返さない）
    for (; d <= date; d = dayAdd(d, 1)) {
      const kOf = (x) => (x < NEW_HARD ? hardOld(x) : hmemo[x]).map((t) => t.split("|")[0]);
      const y1 = new Set(kOf(dayAdd(d, -1))), y2 = new Set(kOf(dayAdd(d, -2)));
      const dh = dailyTags(d)[4].split("|")[0], R = rng(seedOf("hard:" + d));
      const all = pickN(R, kindsOf(2, d).filter((x) => x !== dh), kindsOf(2, d).length), pool = all.filter((x) => !y1.has(x)); // 今日の1つと前の日の3つを除いても、3つ以上残る
      const h = [...pool.filter((x) => !y2.has(x)), ...pool.filter((x) => y2.has(x)), ...all.filter((x) => y1.has(x))].slice(0, 3);
      hmemo[d] = h.map((id, i) => `${id}|${d}:h${i}`);
    }
    return hmemo[date].slice();
  }

  const KENKO = { KINDS, BY, GROUPS, GRP, LV, SRC, PRODS, MEDIA, NEUTRAL, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = KENKO; else root.KENKO = KENKO;
})(typeof self !== "undefined" ? self : this);
