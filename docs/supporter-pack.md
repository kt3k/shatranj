# 応援パックのあり方（調査まとめ）

シャトランジのアプリ版で「応援パック」を売るとしたら、どういう形が良いかを Web
で調べてまとめたもの。調査日は 2026 年 11 月。数字は各社の公表値または第三者の
推計で、推計には「推計」と書いている。

## 1. 前提

- ゲームはすべて無料で遊べる。オフラインで動き、サーバーもアカウントもない。
- 「データを一切集めない」と申告している（`static/privacy.html`、
  `app/ios/Sources/PrivacyInfo.xcprivacy`）。
- Web 版（GitHub Pages）は無料で公開している。
- 対象はシャトランジという狭い分野。利用者数より、熱心な人がどれだけ支えてくれるか
  が効く。

## 2. 事例から分かったこと

### 2.1 「応援だけ」では足りない：Overcast

- ポッドキャストアプリ Overcast は 2015 年、アプリを無料にして、任意の月 1
  ドルの 「パトロン」だけで収益を得る形に切り替えた。利用者の 5〜10%
  が払えば以前を上回る という見込みだった。
- 結果は以前の売上を大きく下回り、2016〜2017 年に広告と「広告を消すサブスク」に
  切り替えた。開発者は後者を Overcast で最も成功した形と述べている。
- 切り替え前（2014 年）は、利用者の約 16% が何らかの課金をしていた。

**教訓**:
純粋な善意だけに頼ると、払う人の割合は想像より低い。何か「手元に残るもの」
を付けたほうがよい。

### 2.2 投げ銭は続けて払ってもらえる：Pedometer++

- 歩数計アプリ Pedometer++ は、無料で投げ銭だけの形を早くから採用した。投げ銭は
  設定画面にあり、何度でも払える消費型なので、気前の良い人からは繰り返し入る。
- 開発者の David Smith 自身は投げ銭の実額を公表していない。のちに、一度も投げ銭
  していない新規利用者には広告を出す形に変わった。月 3
  万ドル程度という数字は第三者 の推計で、裏付けはない。

**教訓**:
投げ銭は実装が軽く、続けて払ってもらえる余地がある。ただ、それだけで十分
とは言い切れない。

### 2.3 金額の段階と「お礼の特典」：Apollo

- Reddit クライアントの Apollo は、名前の付いた 5 段階の投げ銭を出していた（Nice
  1 ドル、Kind 3 ドル、Generous 5 ドル、Amazing 10 ドル、Godzilla 20 ドル）。
  価格は国ごとに設定されていた。
- アプリアイコンの着せ替えなどは、応援した人への特典だった。サービス終了時には、
  全アイコンを全員に開放している。

**教訓**: 金額を選べると払いやすい。見た目の特典（アイコンやテーマ）は、強さに
関わらないので反発を招きにくい。

### 2.4 寄付とバッジで回る：Lichess

- Lichess は広告も有料機能も持たず、ほぼ寄付だけで運営している。寄付した人には
  名前の横に「翼」のアイコンが付く。特典は実質これと「支えている満足感」だけ。
- パトロンは他の人に贈ることができ、大会の賞品にもなっている。生涯パトロンも
  ある（利用者の報告では約 200 ポンド）。

**教訓**: 目に見える小さな印（バッジ）は、応援の動機として強く働く。

### 2.5 ゲームの「サポーターパック」：Steam などの例

- インディーゲームのサポーターパックは、ほぼ例外なく「見た目だけで、ゲームを有利
  にしない」と明記している（NIMRODS、Forefront など）。
- 「開発を支えてくれたお礼です」とはっきり書く例が多い（Dawn of Defiance
  など）。
- 事例研究（Into the Radius / CM Games）では次のような点が報告されている。
  - 既存の購入者には、追加の見た目を無料で配った。
  - 説明文に「主な目的は収集品の追加と、開発を支える機会の提供」と書いた。
  - プレイヤーは善意で見た目に投資してくれる、という結論だった。

**教訓**: 見た目だけ、お礼として位置づける、あとから中身が増える、の 3
点が定番。

### 2.6 対比：課金で遊びを制限する例

- 将棋ウォーズは 1 日 3 局まで無料で、それ以上は月額課金。規模は大きいが、
  「金儲け主義」という批判的なレビューもある。
- Chess.com は有料会員と広告が中心。小規模なチェスアプリは広告に頼るものが多い。

**教訓**: シャトランジでは Web
版が無料なので、遊びを制限する課金とは相性が悪い。

### 2.7 どのくらいの人が払うか

- 投げ銭だけを測ったデータは見つからなかった。
- 無料ゲーム全般の課金率は 1.5〜3% 程度という報告が多い。応援パックもこれ以下を
  前提に見積もるのが安全。

## 3. ストアの規約

### Apple（App Store）

- 開発者への投げ銭は、App Store
  のアプリ内課金でしか受け取れない。外部の寄付ページ
  へのリンクは、アプリ内では基本的に使えない（規約 3.1.1）。
- 寄付として集められるのは、Apple に認められた非営利団体だけ（規約 3.2.1）。
  個人開発のアプリは「寄付」ではなく、アプリ内課金の「投げ銭」として扱う。
- 一度買えば終わりの商品（非消費型）を売る場合は、「購入を復元」ボタンが必要。
- 非消費型の商品は、家族共有を有効にできる。いったん有効にすると取り消せない。
  家族の端末では「購入を復元」で受け取ることになる。
- 年間売上 100 万ドル未満なら、Small Business Program に申請すると手数料が 15%
  に下がる。

### Google Play

- デジタルの商品やサービスをアプリ内で売るときは、Google Play の課金システムが
  必須。
- 寄付の扱いは公開情報だけでは確定できない。バッジなど何かを受け取る支払いは、
  通常の課金（手数料あり）として扱われるという報告がある。応援パックは「特典つきの
  商品」として Play の課金で売るのが無難。

## 4. 設計の原則

1. **遊びは全部無料のまま。** 対局、AI の強さ、棋譜、分析は制限しない。
2. **特典は見た目と気持ちだけ。** 強さに関わる要素は売らない。
3. **「お礼」として打ち出す。**
   何を払えば何が手に入るかと、それが開発の支えになる ことを短く正直に書く。
4. **手元に残るものを付ける。** 純粋な善意だけでは払われにくい（Overcast
   の教訓）。
5. **目に見える小さな印を付ける。** バッジなど（Lichess の教訓）。
6. **金額を選べるようにする。** 段階のある投げ銭（Apollo の教訓）。
7. **買った人の特典は、あとから増える。** 新しい見た目を追加したら、既存の購入者
   にも追加料金なしで配る。
8. **Web 版は無料のまま。** Web 版には寄付リンク（GitHub Sponsors など）を置く。
   アプリの特典を Web 版で制限することはしない。
9. **データ収集なしを守る。** 購入の確認は端末内で完結させ、サーバーに送らない。

## 5. シャトランジでの具体案

### 5.1 商品構成

| 商品                       | 種類                                     | 価格の目安                    | 内容                                                                                                                                                       |
| -------------------------- | ---------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 応援パック「宮廷の後援者」 | 非消費型（一度買えば永続、家族共有あり） | 600〜800 円                   | 後援者だけの駒セットと盤のテーマ（今後増えるものも含む）、アプリアイコンの着せ替え、プレイヤー欄の後援者の印、謝辞ページへの記載（希望者のみ、端末内表示） |
| 投げ銭                     | 消費型（何度でも）                       | 160 / 480 / 1,500 円の 3 段階 | 特典なしの純粋な応援。払うたびにお礼のメッセージと、投げ銭の回数を端末内で表示                                                                             |

- 今ある 6 つの駒セットは、すべて無料のまま残す。後援者向けには新しいセットを
  追加する（たとえばエナメル細工、木彫り、ペルシア細密画風など）。
- 投げ銭の段階名は、作品の世界観に合わせた名前にする（例：ナツメヤシ、ミントの
  お茶、絹の絨毯）。

### 5.2 見せ方

- 設定メニューの最後に「応援する」の項目を置く。対局中や起動時には表示しない。
  押しつけがましくしないため。
- 後援者向けの駒セットは、ほかのセットと並べて錠前マーク付きで見せ、押すと
  応援パックの説明を出す。
- 説明文は短く、正直に書く。「ゲームはすべて無料です。応援パックは見た目の特典と
  お礼の印で、アプリの開発と多言語対応を支えます」。
- 「購入を復元」ボタンを同じ画面に置く（Apple の要件）。

### 5.3 実装メモ

- iOS は StoreKit 2、Android は Play Billing Library
  を使う。購入の確認は端末内で 行い、サーバーは持たない。
- gawa にホストメソッドを追加する（例：`iap.products`、`iap.purchase`、
  `iap.restore`、`iap.entitlements`）。ページ側は `host.has` で対応しているか
  確認し、対応していなければ応援の項目を表示しない。
- Web 版には、外部の寄付ページへのリンクだけを置く（アプリ内では表示しない）。
- App Store の「App
  のプライバシー」は「データの収集なし」のまま維持できる見込み。 購入情報は
  Apple または Google が扱い、開発者は受け取らないため。
- 価格は 12 言語の地域ごとに、各ストアの価格表で設定する。

## 6. 未確定の点とリスク

- 投げ銭だけで払う人の割合を測った公開データはなく、売上の見積もりは不確か。
  まずは小さく出して数字を見る。
- Google Play での寄付の扱いは、公開情報だけでは確定できない。出す前に最新の
  ポリシーを確認する。
- 規約は改定されるので、申請前に App Review Guidelines の 3.1.1 と 3.2.1 の現行
  の文面を確認する。
- 後援者向けの駒セットを作り続けられるかどうかが、応援パックの価値を左右する。

## 出典

- [Six Colors: Overcast's 2014 sales numbers](https://sixcolors.com/link/2015/01/overcasts-2014-sales-numbers/)
- [The Next Web: Overcast 2's new business model](https://thenextweb.com/news/overcast-2s-new-business-model-is-a-popularity-litmus-test)
- [MacStories: Overcast 2.0 and the new patronage model](https://www.macstories.net/reviews/overcast-2-0-streaming-chapters-new-patronage-model-and-an-interview-with-marco-arment/)
- [9to5Mac: Overcast 3 in-house ads](https://9to5mac.com/2017/02/21/arment-overcast-3-in-house-ads-new-app-monetization-strategy/)
- [marco.org: Overcast trying ads (2016-09)](https://marco.org/2016/09/)
- [David Smith: Pedometer += 5,000,000](https://www.david-smith.org/blog/2018/04/25/pedometer-plus-equals-5-million/)
- [Joe Cieplinski: Different approaches](https://joecieplinski.com/blog/2015/05/13/different-approaches/)
- [Adapty paywall library: Pedometer++](https://adapty.io/paywall-library/pedometer/)
- [App Pricing Lab: Apollo in-app purchases](https://apppricinglab.com/iap/apple/979274575)
- [MacRumors: Apollo donating proceeds](https://forums.macrumors.com/threads/apollo-reddit-app-donating-all-of-todays-purchase-proceeds-to-animal-shelter.2246687)
- [App Store: Apollo for Reddit](https://apps.apple.com/US/app/id979274575)
- [Lichess blog: Charity? Non-profit? No profit?](https://lichess.org/@/Lichess/blog/charity-non-profit-no-profit/YzRtfRAA)
- [Lichess forum: Lichess Patron vs Chess.com membership](https://www.chess.com/forum/view/general/lichess-patron-vs-chess-com-membership)
- [Lichess forum: patron wings](https://lichess.org/forum/team-l1chess-tools-users-team/what-about-nicer-flags-and-patreon-wings-aka-enlarge-on-hover)
- [Game World Observer: Into the Radius supporter pack case study](https://gameworldobserver.com/2024/05/27/supporter-pack-steam-into-the-radius-case-study)
- [Deku Deals: NIMRODS Supporter Pack](https://www.dekudeals.com/items/nimrods-supporter-pack)
- [Deku Deals: Forefront Supporter Pack](https://www.dekudeals.com/items/forefront-supporter-pack)
- [Deku Deals: Neon Abyss 2 Supporter Pack](https://www.dekudeals.com/items/neon-abyss-2-supporter-pack?platform=all)
- [Epic Games Store: Dawn of Defiance Supporter Pack](https://store.epicgames.com/p/dawn-of-defiance-supporter-pack-9386b3?lang=pl)
- [Game*Spark: 将棋アプリの課金形式](https://www.gamespark.jp/article/2026/06/16/168031.html)
- [app-liv.jp: 将棋ウォーズ レビュー](https://app-liv.jp/89027/)
- [Wayline: Indie dev monetization with in-app purchases](https://www.wayline.io/blog/indie-dev-monetization-in-app-purchases)
- [RevenueCat: Building a tip jar feature](https://www.revenuecat.com/blog/engineering/building-a-tip-jar-feature-with-revenuecat.md)
- [Apple Developer Forums: App Review rejected 3.1.1](https://developer.apple.com/forums/thread/744611)
- [iDrop News: Apple wants a 30% cut from in-app tips](https://www.idropnews.com/news/apple-abruptly-tells-developer-it-wants-a-30-cut-from-in-app-tips/208711)
- [Apple Developer Forums: Donations via app](https://developer.apple.com/forums/thread/712285)
- [Apple Developer Forums: Charity app rejected 3.2.2](https://developer.apple.com/forums/thread/130952)
- [Apple: Supporting Family Sharing in your app](https://developer.apple.com/documentation/storekit/supporting-family-sharing-in-your-app.md)
- [Apple Developer Forums: Restore button with non-consumables](https://developer.apple.com/forums/thread/690348)
- [Apple: App Store Small Business Program](https://developer.apple.com/jp/app-store/small-business-program/)
- [Google Play Console Help: Understanding Google Play's payments policy](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)
- [Google Play: Payments policy](https://play.google.com/about/monetization-ads/payments)
- [Brethorsting: In-app donations](https://brethorsting.onrender.com/blog/2023/10/in-app-donations)
