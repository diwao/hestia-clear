# Hestia Clear

個人ブログや技術記事向けの、シンプルでレスポンシブな Hugo テーマです。
コンパイル済みの CSS を同梱しているため、テーマを使うだけなら Node.js や
Tailwind CSS のセットアップは必要ありません。

[デモサイト](https://diwao.github.io/hestia-clear/) · [English](https://github.com/diwao/hestia-clear/blob/main/README.md) · [リリース](https://github.com/diwao/hestia-clear/releases)

![記事一覧](https://raw.githubusercontent.com/diwao/hestia-clear/main/images/screenshot.jpg)

## 主な機能

- 読みやすさを重視した記事一覧・個別記事ページ
- カテゴリ、タグ、ページネーション、前後の記事へのナビゲーション
- RSS の全文配信（画像・リンクの絶対 URL 化）
- Markdown 画像の遅延読み込みと、取得可能な画像の縦横サイズ指定
- OS 設定に連動するライト・ダークモードと切り替え設定の保存
- ライト・ダーク両対応のシンタックスハイライト、横スクロールに対応した Markdown の表
- 英語・日本語の UI
- プロフィール、SNS、ファビコン、OGP、Google Analytics などの任意設定
- CSS 変数や独自 CSS によるカスタマイズ

## 動作環境

Hugo v0.168.0 以上。Hugo Modules で導入する場合は Go 1.26 以上と Git も必要です。
Hugo はセキュリティ修正版への更新を推奨します。

## インストール

### テーマディレクトリへ配置する方法

新規サイトの場合は以下のように作成します。既存サイトの場合は初めの2行を省略してください。

```sh
hugo new site my-blog
cd my-blog
git clone --branch v0.2.0 https://github.com/diwao/hestia-clear.git themes/hestia-clear
```

サイトの `hugo.toml` を設定します。

```toml
baseURL = "https://example.org/"
title = "My Blog"
theme = "hestia-clear"
defaultContentLanguage = "ja"
mainSections = ["posts"]
```

```sh
hugo new content posts/hello.md
hugo server -D
```

公開前には記事の `draft = false` を設定し、`hugo --minify` でビルドしてください。

### Hugo Modules を使う方法

サイトのモジュールをまだ初期化していない場合は、`hugo mod init <module-path>`
を実行します。その後、`hugo.toml` に以下を追加します。

```toml
[[module.imports]]
path = "github.com/diwao/hestia-clear"
```

```sh
hugo mod get github.com/diwao/hestia-clear@v0.2.0
hugo server
```

`go.mod` と `go.sum` をコミットします。
テーマ利用者は npm、PostCSS、Tailwind CSS のインストールが不要です。

## カテゴリ・タグ

Markdown の front matter に指定します。

```toml
categories = ["Development"]
tags = ["Hugo", "CSS"]
```

カテゴリ一覧は記事数順、タグ一覧はアルファベット順です。記事一覧・個別記事にも
リンクが表示されます。Hugo の設定で taxonomy または term を無効にしたときは
対応するナビゲーション・リンクが非表示になります。

## カラーテーマ

初期表示は OS のライト・ダーク設定に連動します。ヘッダーのアイコンで
反対の配色、OS に一致する配色の固定、システム設定（モニターアイコン）の順に
切り替えられます。手動の選択はブラウザに保存され、ページ表示前に適用されます。
JavaScript を無効にしても OS に連動します（切り替えアイコンは非表示）。

ライトモードのみに固定する場合は以下を指定します。

```toml
[params]
disableDarkMode = true
```

## 画像の読み込み

記事内の最初の Markdown 画像は通常読み込み、2 枚目以降はブラウザ標準の
遅延読み込みを使います。JavaScript や既存 Markdown の修正は不要です。
ページリソース、グローバルアセット、通常の `static/` ディレクトリ内の
ルート相対パスで指定された対応画像は、縦横サイズも自動指定して表示時の
レイアウトのずれを抑えます。外部画像や取得できない画像のサイズは推測しません。
リサイズや形式変換は行わず、RSS の画像 URL も維持します。

自動遅延読み込みを無効にするには、次のように設定します。

```toml
[params]
disableImageLazyLoading = true
```

Hugo で Markdown のブロック属性を有効にしている場合は、個別の画像に指定した
`loading="eager"`、`loading="lazy"` や縦横サイズを優先します。
HTML で直接記述した画像や独自のショートコードは対象外です。

## RSS

投稿記事の概要は `description`、全文は `content:encoded` に出力します。
全文表示に対応する RSS リーダーで記事全体を読めます。
画像とリンクの URL も記事の URL を基準に解決します。
固定ページやカテゴリ・タグ一覧そのものは全体フィードの対象外です。
投稿セクション・配信件数は Hugo の設定で変更できます。

```toml
mainSections = ["posts"]

[services.rss]
limit = 20 # -1（既定値）なら全記事
```

RSS を無効にするには `disableKinds = ["RSS"]` を設定します。

## カスタマイズ

プロフィールや SNS、OGP 画像は任意です。設定しなければ表示されません。
サイトの `hugo.toml` の例です。

```toml
[params]
description = "個人ブログ"
favicon = "images/favicon.ico"
ogImage = "images/share.png"
github = "your-github-username"
x = "your-x-username"

[params.author]
name = "Your name"
profile = "自己紹介"
image = "images/author.png"

[[params.socialLinks]]
label = "Website"
url = "https://example.org/"
```

画像ファイルはサイトの `static/` に配置します。記事の front matter の `image` は
既定の OGP 画像より優先されます。 `x` は旧 `twitter` パラメータより優先されます。
Google Analytics と Programmable Search は設定したときだけ有効です。
全設定例は[英語版 README](https://github.com/diwao/hestia-clear/blob/main/README.md#customization)を参照してください。

### 色の変更

サイト側に `assets/css/custom.css` を作成します。テーマの CSS の後に読み込まれます。

```css
:root {
  --hestia-primary: 15 23 42;
  --hestia-primary-foreground: 255 255 255;
  --hestia-link: 50 115 220;
  --hestia-background: 255 255 255;
  --hestia-footer-background: 15 23 42;
}
```

値は RGB の各数値をスペース区切りで指定します。色を変更するときは文字の
コントラストにも注意してください。全体に指定した変数は両方のモードで有効です。
ダーク専用の色にするには `:root[data-color-theme="dark"]` を使えます（JavaScript 有効時）。
JavaScript 無効時にも対応する場合は OS 設定のメディアクエリも指定してください。

### コードブロック

コードブロックは標準で GitHub / GitHub Dark の Chroma 配色を自動で切り替えます。
Hugo のハイライト設定を使う場合は以下のように設定します。

```toml
[params]
useHugoHighlightSettings = true

[markup.highlight]
noClasses = true
style = "monokai"
```

独自の Hugo 設定を使う場合は Chroma の自動配色切り替えは行いません。
クラスベースの別配色を使う場合は `static/css/chroma.css` をサイト側で上書きできます。

## 旧バージョンからの移行

まずは検証用ブランチでテーマを更新してください。サイト側が他の用途で JavaScript
ビルドを利用していなければ、Tailwind/PostCSS 設定や npm ビルド手順を同時に取り除けます。
独自の Tailwind クラスは通常の CSS として `assets/css/custom.css` などに移してください。

旧テーマに同梱されていた個人用の avatar、favicon、OGP 画像は配布版では削除しています。
必要な場合は以前のテーマからサイトの `static/image/theme/` にコピーし、パスを維持して
`params.author.image`、`params.favicon`、`params.ogImage` を設定してください。
既存の RSS テンプレートなど、サイト側の上書きも確認してから公開してください。

## テーマ開発

テーマの CSS を変更する開発者には Node.js 24.22.1 以上の 24.x 系が必要です。

```sh
npm ci
npm run dev
npm run css:check
npm test
```

`assets/css/main.css` を変更したら `npm run css:build` を実行し、生成された
`assets/css/hestia.css` もコミットしてください。
`exampleSite` がデモサイトのソースです。詳細は[英語版 README](https://github.com/diwao/hestia-clear/blob/main/README.md)を参照してください。

## ライセンス

MIT License
