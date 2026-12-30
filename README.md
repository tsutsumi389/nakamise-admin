# nakamise-admin

運営スタッフの画面です。出店の申込と商品を審査し、店舗、カテゴリ、スタッフを管理し、注文を調べ、お客さまと店舗の相談、商品の通報、レビュー、モールのクーポン、売上の分析、全店舗の商品の売れ筋、出店者への支払い、会計の記録、送ったメールの記録を扱います。登録したメールアドレスの人だけが使えます。

ログインは [nakamise-identity](https://github.com/tsutsumi389/nakamise-identity) に任せます。画面を配る小さなサーバーがログインを保ち、APIの要求にトークンを付けて渡します。トークンはブラウザーに渡しません。
「すべての端末からログアウト」を押すと、ほかの端末と画面のログインも終わります。パスワードを変えたときも同じです。

## 開発

[nakamise-platform](https://github.com/tsutsumi389/nakamise-platform) で `make up` を実行してから、次を実行します。

```sh
npm ci
npm run dev
```

http://127.0.0.1:5173 で開きます。先に http://127.0.0.1:13002 でログインしておくと、そのまま使えます。確認は `make check` です。

## 起動に必要な環境変数

| 名前 | 内容 |
|---|---|
| `PUBLIC_URL` | ブラウザーで開くURL。identity に登録したものと同じにする |
| `IDENTITY_URL` | identity の場所 |
| `API_URL` | API の入口 |
| `CLIENT_SECRET` | identity に登録した、この画面の秘密の値 |

ほかに `PORT`（既定は 8080）、`IMAGE_SOURCES`（画像を読み込んでよい場所。既定は `https:`）があります。

## 決まり

- 色、文字、余白は `src/shared/tokens.css` の変数で決めます。購入画面と同じ値です。
- `src/shared/` は nakamise-seller-portal と nakamise-admin で同じ中身にします。片方を直したら、もう片方にも写します。
- 書体は LINE Seed JP（SIL Open Font License 1.1）です。自分のサーバーから配ります。
- 注文の画面には、お客さまの届け先が出ます。開くと、誰がどの注文を見たかが order の操作の記録に残ります。探す画面には届け先を出さず、入れた電話番号もURLに残しません。
- メニューとボタンは役割に合わせて出しますが、守るのは各サービスです。画面で隠すことを、権限の代わりにしません。
- 入るには二段階認証が要ります。設定の画面へは、ログインの途中で identity が移します。
