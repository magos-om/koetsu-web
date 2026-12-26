# 校閲AI ｜ パスワード対応版

利用者はアプリのパスワードでログインします。Vercelのアカウントは管理者だけで運用できます。権限のないリクエストは、画面を開くときと、原稿をDifyに送る直前の両方で拒否します。Difyのワークフロー、APIキー、校閲ルールはこれまでの設定を使います。

## 今のプロジェクトを更新する

### 1. パスワードを用意する

パスワード管理アプリで、利用者ごとに異なるランダムな英数字を作成します。1人あたり20〜128文字、推奨は32文字です。氏名やメールアドレスは入力不要です。原稿用のパスワードに、DifyのAPIキーや他のサービスのパスワードを流用しないでください。

全員で1つを共有する場合は1行だけ設定します。登録したパスワードを知る人は誰でもログインできるので、個別に利用を停止する場合は1人に1つずつ配布してください。

### 2. VercelにSecretを追加する

対象プロジェクトの **Settings → Environment Variables** から次の1件を追加して **Save** を押します。

| 項目 | 設定 |
|---|---|
| Type | **Secret** |
| Key | **`KOETSU_PASSWORDS`**（末尾は複数形の S） |
| Value | 1行目に1人目のパスワード、改行して2行目に2人目のパスワードという形で入力 |
| Environment | **Production** |

- **1つの環境変数に全員分を入れます。** 値に名前、引用符、カンマ、変数名を付けないでください。改行は実際の改行を使います。
- 空行は無視します。1行でも20文字未満または128文字を超える値がある場合や、パスワードが未設定の場合はログインを停止します。
- 既存の `DIFY_API_KEY` と接続先はそのまま使います。ソースコード、GitHub、チャットにはパスワードを書き込みません。
- [VercelのSecret](https://vercel.com/docs/environment-variables/sensitive-environment-variables)は保存後に値が表示されません。誰に何を渡したかは管理者のパスワード管理アプリで保管し、本人へ安全な経路で渡します。
- この時点で旧版を再デプロイする必要はありません。先に保護範囲を緩めないでください。

### 3. GitHubでまとめて更新する

1. 更新用ZIPを展開します。直下に `app` と `lib` がある `koetsu-ai` フォルダを使います。Finderで名前が `koetsu-ai 2` などになった場合は、別の空の場所で解凍し直してください。
2. 自分のリポジトリの **Code** タブを開きます。いちばん上の階層から **Add file → Upload files** に進み、解凍した **koetsu-ai フォルダごと** ドラッグします。
3. 一覧に `koetsu-ai/app/api/session/route.js`、`koetsu-ai/lib/access.mjs`、`koetsu-ai/app/api/proofread/route.js`、`koetsu-ai/app/Editor.jsx` があることを確認します。`koetsu-ai/koetsu-ai/` という二重の階層になっていたら戻ってやり直してください。
4. **Commit changes** で自分のリポジトリの `main` に反映します。GitHub連携が有効ならVercelのビルドが始まります。Vercelの **Root Directory** は `koetsu-ai` です。
5. **Deployments** で今のコミットが **Production / Ready** になるのを待ちます。古いデプロイの Redeploy を押すと古いコードでビルドされます。パスワードが未設定の状態でビルドした場合は、設定後に今回のコミットを再デプロイしてください。

### 4. 本番の保護と配布を確認する

1. まず管理者として新しい画面を開き、青い校閲AIのパスワード欄を確認します。ログイン後、架空の原稿で校閲をテストします。
2. **Settings → Deployment Protection** の **Vercel Authentication** が **All Deployments** の場合、本番でもVercelへのログインが先に表示されます。管理方針が許す場合は、新版の認証を確認した後で **Standard Protection** を選びます。これで本番ドメインはアプリのパスワードで利用でき、旧デプロイ固有のURLやプレビューにはVercelの認証が残ります。[Vercelの保護範囲](https://vercel.com/docs/deployment-protection)
3. **旧版にも注意してください。** 古い公開URLが残っていると、パスワード機能がない旧版から校閲を実行できる場合があります。旧版への共有リンク、保護の例外、古い本番エイリアスを確認し、ログアウトしたプライベートウインドウで旧版を直接利用できないことを確かめます。
4. 利用者に渡すのは **Production の Domains に表示された本番ドメイン** です。管理画面、個別のビルドURL、アクセス制限を迂回する共有リンクは配布しません。
5. プライベートウインドウで本番ドメインを開き、①アプリのパスワードが求められる、②誤入力は拒否される、③正しいパスワードで原稿欄が開く、④ログアウト後は再ログインが必要、の4点を確認します。

Vercelの有料機能 Password Protection の追加契約は不要です。すでに同機能や組織のアクセス制御が有効な場合は、管理者と保護範囲を確認してください。Dify側のIPポリシーは今回の変更で操作しません。

## 利用者を追加・停止する

`KOETSU_PASSWORDS` の値を、現在許可するパスワードだけの一覧に更新し、最新のパスワード対応版を再デプロイします。新しい本番環境では削除したパスワードと、そのパスワードで発行したCookieが無効になります。過去のデプロイには以前の環境変数が残るため、旧版の保護も確認してください。[環境変数と再デプロイ](https://vercel.com/docs/environment-variables/managing-environment-variables)

- ログインの有効期限は認証から12時間です。操作を続けても期限は延長されません。Cookieは本番で Secure、HttpOnly、SameSite=Lax を指定します。ログアウトはブラウザからCookieを削除します。紛失・漏えい時は該当パスワードを変更し、最新のコードで再デプロイします。
- この方式が確認するのはパスワードの所持です。メールアドレスの本人確認、利用者別の履歴、個別の利用権限はありません。共用端末では作業後に必ずログアウトしてください。
- 同じサーバーでの短時間の連続試行を制限しています。複数のサーバーにまたがる試行も制限する場合は、Vercel の **Firewall → Configure → New Rule** で `POST /api/session` に IP ごとの Rate Limit を設定できます。同じ社内ネットワークから多数の人がログインする場合は上限に余裕を持たせます。[WAFの設定と料金](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)

## 画面と校閲

- 見出し、ボタン、アイコンは濃い青と白を基調にしています。
- 通常の指摘は赤いマーカー、要確認は黄色いマーカーです。右欄に訂正案と理由を表示します。マーカーと右欄の選択は連動します。
- 通常の「修正」は即時反映します。要確認は「修正を反映」で確定します。訂正案がない場合は内容を入力してから確定します。
- 校閲中はボタンと右欄にリングを表示します。端末が動きを減らす設定のときは段階的に動きます。
- 本文を直接編集すると旧結果が消えます。原稿と結果は画面内で保持するため、閉じる前やログアウト前に必要な文章をコピーしてください。
- 「校閲する」を押すと原稿はアプリのサーバーを経由してDifyに送信されます。原稿の扱いはDifyとモデル提供元の設定にも従います。オフラインの「お試し版」はサンプル専用で、パスワード認証や外部通信は行いません。

## 困ったとき

| 表示・状況 | 対処 |
|---|---|
| ログインの設定が完了していません | `KOETSU_PASSWORDS` の末尾の S、1行の文字数、Production、設定後の再デプロイを確認 |
| Vercelのログインが求められる | 本番ドメインを開いているか、Deployment Protection の範囲を確認 |
| ログイン画面が表示されない | ログイン済みCookieがないプライベートウインドウで、最新コミットの本番URLを開く |
| 校閲時のDify接続先 HTTP 401 | Difyのアプリ用APIキー、接続先URL、Vercelからの接続に適用するIPポリシーを確認 |
| 校閲時のDify接続先 HTTP 403 | DifyのバックエンドサービスAPIの状態、権限、利用プランを確認 |
| 「校閲結果を読み取れません」 | 公開したワークフローの終了ノードで `text.corrections` が返るかを確認 |
| ビルドで tailwindcss エラー | `koetsu-ai/postcss.config.mjs` が存在するか確認 |

## 新規設置と開発

既存のGitHubフォークに追加する場合は上記手順に従います。新規の場合も `koetsu-ai` フォルダごとリポジトリ直下に配置し、Vercelで Next.js と Root Directory `koetsu-ai` を選びます。アプリ本体は独立して動作します。

Difyの「校閲AI_json」を公開し、該当アプリのAPIキーを `DIFY_API_KEY` としてサーバーに設定します。接続先は既定で `https://api.dify.ai/v1` です。独自の接続先を使う場合は `DIFY_API_BASE_URL` を設定します。キーとパスワードには `NEXT_PUBLIC_` を付けないでください。[Difyのアプリ用APIキー](https://docs.dify.ai/ja/api-reference/guides/get-started)

Node.js 24で確認しています。ローカルでは `.env.example` を `.env.local` にコピーし、開発用の値を設定してから `npm ci`、`npm run dev` を実行します。複数の値はダブルクォートで囲んだ1つの複数行文字列で設定できます。テストは `npm test`、本番ビルドは `npm run build` です。`.env.local` はGitHubにアップロードしないでください。

サーバーは `POST /api/session` でログインし、`DELETE /api/session` でログアウトします。`POST /api/proofread` は認証後に最大10,000字を `inputs.target_text` としてワークフローに渡します。応答は `workflow_finished.data.outputs.text.corrections` です。`confirmed` は通常、`needs_review` は要確認、`correction` の空文字は削除、null は訂正案なしです。
