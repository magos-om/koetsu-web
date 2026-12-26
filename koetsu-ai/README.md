# 校閲AI｜Difyカスタムフロントエンド

Difyのワークフロー「校閲AI_json」に接続するNext.jsアプリです。原稿は左、訂正案と理由は右に表示します。校閲の判断には添付のワークフローの出力を使います。

## 画像の「方法1」でVercelに配置する

このフォルダだけで起動できます。Difyの「カスタムフロントエンド」は設置手順を案内する画面です。作業はGitHubとVercelで行い、配置後はVercelのURLで校閲画面を開きます。

1. **Difyで接続するアプリを確認する**  
   「校閲AI_json」でワークフローの対象バージョンを公開し、「APIアクセス」でこのアプリのAPIキーを発行します。既に公開済みなら、そのアプリを使えます。キーはGitHubに保存しないでください。[DifyのAPIキー管理](https://docs.dify.ai/en/api-reference/guides/get-started)
2. **GitHubにコードを置く**  
   ZIPを展開します。画像の「Dify-WebClient」から[公式クライアント](https://github.com/langgenius/webapp-text-generator)をフォークした場合は、リポジトリの直下に今回の `koetsu-ai` フォルダを丸ごと追加します。独立したNext.jsプロジェクトなので、既存ファイルの個別の書き換えは不要です。新規の非公開リポジトリを使う場合も同じ配置にできます。社内用のコードは非公開リポジトリで管理してください。
3. **Vercelでビルド対象を指定する**  
   [Vercelのインポート画面](https://vercel.com/new)からリポジトリを選びます。**Root Directory は今回の package.json があるフォルダ**です。下表から設定を選んでください。Framework Preset は **Next.js**、ビルドコマンドと出力先は標準設定です。[Vercelのディレクトリ設定](https://vercel.com/docs/monorepos)
4. **利用者を制限する**  
   初回はキーを未設定のまま配置して、画面とアクセス制限を確認できます。このアプリにはログイン機能がありません。公開URLにアクセスできる人はサーバー経由で校閲を実行できます。社内用では、キーを入れる前に Vercel の Settings → Deployment Protection で、本番ドメインを含む保護範囲を設定してください。利用プランによっては All Deployments を選べません。本番URLをログアウト状態で開いて保護を確認してください。[Vercelの公開範囲と保護設定](https://vercel.com/docs/deployment-protection)
5. **Vercelにキーを設定して再デプロイする**  
   Settings → Environment Variables で、保護した環境に下表の変数を登録します。値に引用符は不要です。Deployments から Redeploy し、発行されたURLを開いてください。
6. **接続を確認する**  
   まず架空の原稿を入力し、「校閲する」を押します。指摘がある場合は、該当箇所にマーカーが付き、右にカードが並びます。Dify側の実行履歴でも該当のワークフローが実行されたことを確認できます。

### リポジトリの配置とRoot Directory

| GitHub上のファイル | VercelのRoot Directory |
| --- | --- |
| `koetsu-ai/package.json` がある。フォークの場合もこちら | `koetsu-ai` |
| 新規リポジトリの直下に、このフォルダの中身を置いた | 既定のリポジトリ直下（`./`） |

フォークの直下にある公式テンプレートの `package.json` を選ぶと、標準画面が表示されます。今回の `package.json` の `name` は `koetsu-ai` です。

### 環境変数

| 変数 | 設定する内容 |
| --- | --- |
| `DIFY_API_KEY` | **必須**。対象のワークフローアプリ専用のAPIキー。サーバーでだけ使用します。 |
| `NEXT_PUBLIC_API_URL` | 省略可。Dify Cloudでは既定値の `https://api.dify.ai/v1` で動作します。 |
| `DIFY_API_BASE_URL` | 省略可。独自の接続先をサーバー側で設定する場合に `https://自社のホスト名/v1` を指定します。こちらが優先されます。 |

画像にある `NEXT_PUBLIC_APP_KEY` と `NEXT_PUBLIC_APP_ID` はこのプロジェクトでは使いません。対象アプリはAPIキーで決まり、サーバーがワークフローを呼び出します。キーの名前に `NEXT_PUBLIC_` を付けないでください。[Next.jsの環境変数](https://nextjs.org/docs/pages/guides/environment-variables)

## 校閲と修正

- 「校閲する」を押した時だけ、最大10,000字の原稿をサーバーからDifyへ送信します。Difyと接続先モデルのデータ取扱設定は利用前に確認してください。
- 本文のマーカーを選ぶと対応するカードが表示され、カードを選ぶと原稿内の該当箇所に移動します。画面幅が600px未満のときは原稿の下に指摘を表示します。
- 緑の通常指摘は「修正」で反映します。黄色の「要確認」はポップアップで原文・訂正案・理由を確認し、「修正を反映」を押した時だけ反映します。「キャンセル」、閉じるボタン、Escキーで原稿を変更せずに戻れます。
- APIが訂正案を返さなかった場合は、ポップアップで確認した表現を入力します。APIが削除を指定した場合は「削除」と表示します。
- 修正後は残った指摘の位置を更新します。原文と位置が一致しない指摘や、修正箇所と重なった指摘は、誤置換を防ぐため理由だけ確認できます。
- 原稿欄を直接編集すると以前の結果が消えます。変更後にもう一度「校閲する」を押してください。原稿はページ内でのみ保持するため、画面を閉じたり再読み込みしたりする前に、必要な文章をコピーしてください。

## 手元で接続する場合

Node.js 24 と npm で動作確認しています。`koetsu-ai` で以下を実行し、作成した `.env.local` に `DIFY_API_KEY` の値を設定してください。

```sh
cp .env.example .env.local
npm ci
npm run dev
```

[ローカルの校閲画面](http://127.0.0.1:3000)を開きます。環境変数を変更したら起動し直してください。テストと本番ビルドは `npm test` と `npm run build` で実行できます。テストではDifyへ送信しません。

## ワークフローとの接続仕様

ブラウザから同一サイトの `/api/proofread` に送ります。サーバーは [Difyのワークフロー実行API](https://docs.dify.ai/en/api-reference/workflow-runs/run-workflow) に `inputs.target_text` を渡し、[ストリーミング応答](https://docs.dify.ai/en/api-reference/guides/streaming)の `workflow_finished.data.outputs.text.corrections` を読みます。終了ノードの出力名は `text`、型はオブジェクトです。

| JSONの項目 | 扱い |
| --- | --- |
| `status` | `confirmed` は通常、`needs_review` は要確認 |
| `original`、`correction` | 原文と訂正案。`""` は削除、`null` は案なし |
| `start_index`、`end_index` | 0始まり、終了位置を含まない文字位置。Pythonの文字位置をブラウザ用に変換してから原文と照合 |
| `type`、`reason` | 指摘の種類と理由。右のカードに表示 |

サーバーの接続処理は `lib/dify.mjs`、判定と置換処理は `lib/review.mjs`、画面は `app/Editor.jsx` と `app/globals.css` にあります。添付のDifyワークフロー自体を変更する必要はありません。
