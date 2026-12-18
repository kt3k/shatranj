# shatranj をネイティブアプリに埋め込む

## iOS アプリを Xcode なしで実機に入れる

GitHub Actions の `ios app` ワークフローが、main への push と手動実行 (Actions →
ios app → Run workflow) のたびに署名なしの `Shatranj.ipa` を成果物として作る (30
日保存)。PC (Windows / Mac) のサイドロードツールで 自分の Apple ID
で署名して入れる。

1. 実行結果ページの Artifacts から `Shatranj-ipa-<commit>` をダウンロードし、
   展開して `Shatranj.ipa` を取り出す。
2. [Sideloadly](https://sideloadly.io/) (または AltStore) を入れる。Windows では
   Apple のサイトから iTunes と iCloud を入れておく (Microsoft Store
   版は不可のことがある)。
3. iPhone を USB で接続して「このコンピュータを信頼」。
4. Sideloadly に IPA をドラッグし、Apple ID を入れて Start。
5. iPhone で「設定 → プライバシーとセキュリティ → デベロッパモード」をオン (iOS
   16 以降、要再起動)、「設定 → 一般 → VPN とデバイス管理」で開発元を信頼。

無料の Apple ID では 7 日で起動できなくなるので、同じ IPA で再署名する
(ビルドし直す必要はない)。同時に入れられるのは 3 アプリまで。Apple ID
をサードパーティのツールに渡すことになるので、気になる場合は検証用の Apple ID
を使う。

## Android アプリを入れる

GitHub Actions の `android app` ワークフローが、main への push と手動実行
(Actions → android app → Run workflow) のたびにデバッグ署名の `Shatranj.apk`
を成果物として作る (30 日保存)。

1. 実行結果ページの Artifacts から `Shatranj-apk-<commit>` をダウンロードし、
   展開して `Shatranj.apk` を取り出す。
2. Android 端末で APK を開き、「この提供元のアプリを許可」してインストールする
   (PC からなら `adb install Shatranj.apk`)。

デバッグ署名の鍵は CI の実行ごとに変わるので、新しい APK
で上書きできないときは一度アンインストールする (棋譜も消えるので、先に
「すべて書き出す」で PGN を保存しておく)。Google Play
に出すときはリリース署名の鍵を Secrets に置いて `assembleRelease` /
`bundleRelease` にする。

## Android アプリをローカルでビルドする

[`app/android`](../app/android) は gawa を使った最小のアプリシェル (Kotlin、
minSdk 24 / targetSdk 36)。gawa の Android ライブラリは
`app/android/gradle.properties` の `gawaRevision` のコミットを初回ビルド時に
`app/android/.gawa/` へ clone してソースからビルドする。この `gawaRevision`、
web の `deno.json` の `gawa`、iOS の `project.yml` の `revision`
は同じコミットに する。`deno task check`
がずれを失敗させ、`deno task bump-gawa <sha>` が三つを 書き換える。必要なもの:
JDK 17 と Android SDK (Android Studio に付属)。

```sh
deno install && deno task build      # dist/ を作る
cd app/android && ./gradlew assembleDebug
adb install app/build/outputs/apk/debug/app-debug.apk
```

Android Studio で `app/android` を開いてもよい。デバッグビルドは PC の Chrome の
`chrome://inspect` から WebView を検証できる。

アプリシェルが実装していること: `WebViewAssetLoader` で
`https://appassets.androidplatform.net/` から配信、`files.save`
(キャッシュに書いて 共有シート)、`share.link`
(共有シート)、`<input type="file">` のファイル選択、 戻るボタン (WebView
の履歴を戻り、最初の画面ならアプリを閉じる)、edge-to-edge
(システムバーと切り欠きの分は WebView
の外側に余白を取る)、レンダラーが落ちたときの 再生成、ライト / ダークのテーマ
(ページの `prefers-color-scheme` に反映)。

## アプリアイコン

元データは [`design/app-icon.svg`](../design/app-icon.svg)
(円城バグダードと盤)。 各サイズはこれから作っている:

| 用途       | ファイル                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| iOS        | `app/ios/Sources/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png` (1024px、アルファなし。Xcode が各サイズを生成) |
| Android 8+ | `res/drawable/ic_launcher_{background,foreground,monochrome}.xml` (アダプティブアイコン。前景は中央 66dp に収める)   |
| Android 7  | `res/mipmap/ic_launcher.xml`                                                                                         |
| Web        | `static/favicon.svg`、`static/apple-touch-icon.png` (180px)                                                          |

デザインを変えたら上のすべてを作り直す (PNG は SVG をブラウザで描画して
書き出し、アルファチャンネルを外す)。

## App Store へのリリース（Mac なし）

`.github/workflows/ios-release.yml`（Actions → ios release → Run workflow）が、
署名付きでアーカイブして App Store Connect にアップロードする。数分〜30 分ほどで
TestFlight
に表示され、そこから実機で確認したり、審査に提出するビルドとして選べる。

- ランナーは `macos-26`（Xcode 26 / iOS 26 SDK。2026 年 4
  月以降のアップロード要件）。
- 署名は Xcode のクラウド署名で、証明書とプロファイルは API
  キーで自動作成・再利用 する。リポジトリには証明書を置かない。
- ビルド番号は `<実行番号>.<再実行回数>` で、実行ごとに必ず増える。
- 「version」入力で App Store に表示するバージョンを指定できる（空なら
  `app/ios/project.yml` の `MARKETING_VERSION`）。

必要なリポジトリの Secrets:

| Secret          | 内容                                                            |
| --------------- | --------------------------------------------------------------- |
| `ASC_KEY_ID`    | App Store Connect API のチームキーの Key ID（アクセスは Admin） |
| `ASC_ISSUER_ID` | Issuer ID                                                       |
| `ASC_KEY_P8`    | `AuthKey_<Key ID>.p8` の中身                                    |
| `APPLE_TEAM_ID` | Team ID                                                         |

事前に、Identifiers に `io.github.kt3k.shatranj` を登録し、App Store Connect で
そのバンドル ID のアプリを作成しておく。

## Google Play へのリリース

Google Play の配信は、アップロード鍵で署名した AAB と、鍵なしの認証 (Workload
Identity Federation) で行う。認証まわりの設定は
[kt3kstudio/iac](https://github.com/kt3kstudio/iac) の Terraform が作り、
このリポジトリの Actions 変数 `PLAY_WORKLOAD_IDENTITY_PROVIDER`・
`PLAY_SERVICE_ACCOUNT`・`PLAY_PACKAGE_NAME` に書き込む。サービスアカウントを
使えるのは main で動くワークフローだけ。

| ワークフロー      | すること                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `android release` | 署名済み `Shatranj.aab` をビルドして成果物に残す。トラックを選ぶとそこへアップロード                  |
| `play listing`    | Play 用スクリーンショット・グラフィックを作り、`store/play-listing.json` の掲載文と一緒にアップロード |

どちらも Actions → ワークフロー → Run workflow で手動実行する。`play listing` は
`commit` を付けないと Google の検証だけで何も変えない。

アップロード鍵 (一度だけ作る。なくすと Play Console で鍵のリセット申請が要る):

```sh
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -i upload.jks | pbcopy   # ANDROID_KEYSTORE_BASE64 に貼る
```

| Secret                      | 中身                              |
| --------------------------- | --------------------------------- |
| `ANDROID_KEYSTORE_BASE64`   | `upload.jks` を base64 にしたもの |
| `ANDROID_KEYSTORE_PASSWORD` | キーストアのパスワード            |
| `ANDROID_KEY_ALIAS`         | `upload`                          |
| `ANDROID_KEY_PASSWORD`      | 鍵のパスワード                    |

順番:

1. Play Console でアプリを作る。
2. iac で `terraform apply` し、出力のサービスアカウントを Play Console の
   「ユーザーと権限」で招待する (このアプリだけ、リリースと掲載情報の編集)。
3. `android release` (トラック `none`) の `Shatranj.aab` を、最初の 1 回だけ
   Play Console から手でアップロードする (API は最初の 1 件を受け付けない)。
4. 以降は `android release` でトラックを選ぶ / `play listing` を流す。
5. API がない項目 (コンテンツのレーティング、アプリのコンテンツ、国と価格) は
   [`play-store-listing.md`](play-store-listing.md) の回答で Console に入れる。

ローカルからは
`PLAY_ACCESS_TOKEN=$(gcloud auth print-access-token
--impersonate-service-account=<メール>) deno task play listing`
でも動く
(自分のアカウントにそのサービスアカウントのトークン作成者ロールが要る)。

## ストア用スクリーンショット

`deno task screenshots` で、ストア用のスクリーンショットを英語・日本語で各 5
枚、 `store-screenshots/` に書き出す（git 管理外）。`deno task screenshots ios`
/ `android` でストアごとにも作れる。

| フォルダ     | サイズ    | App Store Connect の枠                                |
| ------------ | --------- | ----------------------------------------------------- |
| `iPhone-6.3` | 1206×2622 | iPhone with Dynamic Island (medium display)。**必須** |
| `iPhone-6.9` | 1320×2868 | iPhone with Dynamic Island (large display)。任意      |
| `iPad-13`    | 2064×2752 | iPad 13-inch display。iPad 対応なので**必須**         |

| フォルダ        | サイズ                     | Google Play の枠                         |
| --------------- | -------------------------- | ---------------------------------------- |
| `Play-phone`    | 1242×2208 (9:16)           | スマートフォン                           |
| `Play-tablet`   | 1440×2560 (9:16)           | 7 インチ・10 インチタブレット (同じ画像) |
| `Play-graphics` | 1024×500 (言語別)・512×512 | フィーチャーグラフィック・アプリアイコン |

`deno task screenshots phone63-ja`
のように、機種（`phone63`・`phone`・`ipad`・`play`・`tablet`）と 言語を 1
組だけ指定もできる。画像は PNG で、アルファチャンネルなし（Apple の要件）。

- Web 版をビルドし、エンジン同士の対局（シード固定で毎回同じ）を作り、アプリ内
  として動かした画面（偽の gawa ホストで棋譜を保持）を撮って、見出しを付ける。
- 必要なもの：Playwright 用の
  Chromium（`deno run -A npm:playwright@1.63.0 install
  chromium`）、日本語の見出し用に
  Noto CJK フォント（例：`apt-get install
  fonts-noto-cjk`）。
- 見出しは `scripts/store_screenshots.ts` の `CAPTIONS`、掲載文の下書きは
  [`app-store-listing.md`](app-store-listing.md)。

## iOS アプリを実機で動かす

[`app/ios`](../app/ios) は gawa を使った最小のアプリシェル (XcodeGen +
SwiftUI)。必要なもの: Mac と Xcode、iOS 15 以上の iPhone (iOS 16
以降はデベロッパモードをオン)、Apple ID (無料の Personal Team
でも自分の端末なら可。署名は 7 日で失効)。

```sh
brew install xcodegen deno
deno install && deno task build      # dist/ を作る
cd app/ios && xcodegen generate && open Shatranj.xcodeproj
```

Xcode の Signing & Capabilities で Team を選び、Bundle Identifier
を自分用に変えてから実機を選んで Run。初回は iPhone の「設定 → 一般 → VPN
とデバイス管理」で開発元を信頼する。デバッグ時は Mac の Safari の
「開発」メニューから Web インスペクタが使える。

`deno task build` の成果物 `dist/` を iOS / Android アプリに同梱し、WebView
で表示するための要件。一般論は
[native-webview-html-embedding.md](native-webview-html-embedding.md) を参照。

## Web 側で対応済み

| 項目                 | 対応                                                                                                                                                       |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 外部 CDN 依存        | Web フォントは Fontsource から `dist/fonts/` に同梱 (`fonts.css`)。外部への通信はない                                                                      |
| `confirm` / `prompt` | `<dialog>` による自前 UI に置換 (WKWebView は `WKUIDelegate` 未実装だと `confirm` が常に false)                                                            |
| 共有リンク           | アプリ内オリジン (独自スキーム / `file:` / `appassets.androidplatform.net`) から開かれているときは公開 URL `https://kt3k.github.io/shatranj/` を基準にする |
| PGN 保存・リンク共有 | アプリシェルがあればメッセージで依頼する (下記)。なければ従来どおり `<a download>` / クリップボード                                                        |
| セーフエリア         | `viewport-fit=cover` + `env(safe-area-inset-*)`。ヘッダー・本文・トースト・ダイアログが余白を取る                                                          |
| CSP                  | `index.html` に `script-src 'self'` などの CSP。インラインスクリプト・`on*` 属性はなし (テーマ初期化は `theme.js`)                                         |
| 戻る操作             | ダイアログと棋譜の閲覧モードは History API のエントリを持つ。「戻る」でダイアログが閉じ、閲覧モードから元の対局に戻る                                      |

## アプリシェルが必ず実装すること

### 1. アプリ内オリジンから配信し、オリジンを固定する

- Android: `WebViewAssetLoader` で
  `https://appassets.androidplatform.net/assets/www/index.html`
- iOS: `WKURLSchemeHandler` で `app://localhost/index.html` (スキーム名は任意)
- `file://` は不可。`main.js` は `type="module"`、AI は module Worker
  (`new Worker(new URL("./worker.js", import.meta.url), { type: "module" })`)
  なので、同一オリジン配信と `.js` の正しい MIME (`text/javascript`) が必須。
- 対局状態は `localStorage`、棋譜は IndexedDB
  に保存される。どちらもオリジン単位なので、
  **リリース後にスキーム・ホスト・パスを変えると全データが見えなくなる**。

### 2. gawa ブリッジとホストメソッド

ネイティブとの通信には [gawa](https://github.com/kt3k/gawa) を使う。版は
`deno.json` の `gawa`、`app/android/gradle.properties` の `gawaRevision`、
`app/ios/project.yml` の `revision` で同じコミットに固定する
(`deno task check`、 書き換えは `deno task bump-gawa <sha>`)。アプリは
`GawaBridge` を WebView に取り付け、`src/ui/host.ts` の `HostMethods`
を実装する。メソッドとイベントの型は [`schema/host.json`](../schema/host.json)
に書き、ピンしたコミットの `schema/generate.ts` で生成する
(`deno task gen`)。`records.get` (`string | null`)、`files.takeOpened`
(`OpenedFile[]`)、イベント `files.opened` (データなし)
もそのスキーマに含まれる。 生成先は
`src/ui/host.gen.ts`、`app/ios/Sources/HostTypes.swift`、
`app/android/.../HostTypes.kt` で、CI は再生成して差分がないことを見る。
送信元オリジンの検証とメインフレーム限定は gawa が行う。

| メソッド           | パラメータ                 | アプリ側の処理                                                                       |
| ------------------ | -------------------------- | ------------------------------------------------------------------------------------ |
| `files.save`       | `name`, `mimeType`, `text` | 一時ファイルに書き出し、共有シート / `ACTION_SEND` (または「ファイルに保存」) を開く |
| `share.link`       | `url`, `title`             | 共有シート / `ACTION_SEND` (`text/plain`) を開く                                     |
| `records.list`     | なし                       | 保存している棋譜 (JSON 文字列) をすべて返す                                          |
| `records.put`      | `id`, `json`               | 棋譜を 1 件保存 (同じ `id` は上書き)。`id` は `[A-Za-z0-9_-]{1,64}`                  |
| `records.delete`   | `id`                       | 棋譜を 1 件削除                                                                      |
| `records.get`      | `id`                       | その棋譜の JSON 文字列を返す。無ければ null。`id` の規則は `records.delete` と同じ   |
| `files.takeOpened` | なし                       | 「このアプリで開く」で受け取った PGN (`name`, `text`) を返して空にする               |

イベント `files.opened` (データなし): PGN を受け取ったらページに知らせる。
ページは起動時と受信時に `files.takeOpened` を呼び、棋譜に取り込む。

**棋譜の保存先**: アプリでは棋譜をアプリ自身の保存領域に置く (iOS は Application
Support/records、Android は filesDir/records に 1 件 1 ファイル)。 WebView の
IndexedDB はシステムに消されうるため使わない。以前の版が IndexedDB
に残した棋譜は、初回起動時にネイティブ側へ移して IndexedDB から消す。ページは
`host.has("records.list")` で切り替える。`true` ならアプリの保存領域、`false`
なら IndexedDB、`null` (`gawa.methods` を返さない古いシェル) なら `records.list`
を呼び、`unknown_method` なら IndexedDB のまま。`records.get` は
`host.has("records.get")` が `true` のときだけ使い、そうでなければ一覧から
探す。ブラウザ版 (ブリッジなし) は従来どおり IndexedDB。
アプリ内では文言も「この端末に保存」「PGN を書き出す」など (`@app` 付きの訳語)
に切り替わる。

ブリッジがない場合、ページはブラウザ用の処理にフォールバックするが、WebView では
PGN のダウンロードが動かない。

iOS の実装は [`app/ios`](../app/ios) を参照。

### 3. Android: ファイル選択

PGN の読み込みは `<input type="file">`。Android は
`WebChromeClient.onShowFileChooser` を実装しないとタップしても何も起きない
(`ActivityResultContracts.GetMultipleContents` などで `ValueCallback` に返す)。
iOS は追加実装不要。

### 4. 外部リンクへの遷移

自オリジン以外へのナビゲーションはシステムブラウザに渡す (Android
`shouldOverrideUrlLoading`、iOS `decidePolicyFor navigationAction`)。

### 5. Android: 戻るボタン

`OnBackPressedCallback` で `webView.canGoBack()` なら `webView.goBack()`、
そうでなければ既定の動作 (アプリを閉じる) にする。ページ側はダイアログと
閲覧モードを履歴エントリにしているので、これだけで「戻る」が期待どおり
ダイアログを閉じ、閲覧中の棋譜から対局に戻る。

### 6. エッジ・トゥ・エッジ

WebView を画面全体に広げる (iOS は safe area を無視して配置、Android は
targetSdk 35 の既定動作)。余白はページ側の `env(safe-area-inset-*)`
が取る。Android の WebView で `env()` が 0 になる場合は、WebView を
`WindowInsets` の内側に配置する。

## 推奨 (未対応)

- 共有リンクの Universal Links / App Links 化:
  `https://kt3k.github.io/shatranj/#g=…` をアプリで開き、ハッシュを WebView の
  URL に付けて読み込む (`hashchange` で受け取れる)。
- 棋譜のバックアップ (iCloud / Google ドライブ)。

## ストア申請に関わるもの

| 項目                     | 場所                                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| プライバシーポリシー     | `static/privacy.html` → `https://kt3k.github.io/shatranj/privacy.html` (App Store Connect / Play Console に登録する URL)                                     |
| ライセンス表記           | ビルド時に `scripts/licenses.ts` が `dist/licenses.html` を生成 (フォント・CSS は `node_modules` から、npm 外のものは `licenses/`)。ルール画面の下からリンク |
| プライバシーマニフェスト | `app/ios/Sources/PrivacyInfo.xcprivacy` (追跡なし・収集データなし・理由の申告が必要な API の使用なし)                                                        |
| 暗号化の申告             | `ITSAppUsesNonExemptEncryption: false` (`app/ios/project.yml`)                                                                                               |
| PGN を開く               | iOS は `CFBundleDocumentTypes` / `UTImportedTypeDeclarations` (`.pgn`)、Android は `VIEW` / `SEND` の intent-filter                                          |

App Store の「App のプライバシー」は「データの収集なし」。審査メモには「完全
オフラインで動作し、外部コードを読み込まず、ログインは不要」と書く。
