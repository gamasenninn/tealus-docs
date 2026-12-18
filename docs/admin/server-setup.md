# サーバー構築

## 前提条件

- **Node.js 24 必須**（v0.5.0〜）
- Docker / Docker Compose
- Git

!!! warning "Node 24 未満では `npm install` が hard fail します"
    v0.5.0（[#330](https://github.com/gamasenninn/tealus/issues/330)）でコードベースが全レイヤー TypeScript 化され、サーバー系（server / agent-server / rtc-server）は **`.mts` をビルドせず直接実行**します（`node src/app.mts`、トランスパイル工程なし）。これは Node の native type stripping に依存する構成で、**型注釈をそのまま解釈できない版では起動しません**。

    **検証されているのは Node 24 だけです。** Dockerfile はすべて `node:24` ベース、CI も全ジョブが Node 24 で走っています。

    全 package.json の `engines.node` が `>=24.0.0`、ルート `.npmrc` に `engine-strict=true` が設定されているため、**24 未満では `npm install` 自体が `EBADENGINE` で hard fail** します。これは意図的な設計です — **install が通って起動時に落ちる（＝「入ったのに動かない」で原因に辿り着けない）よりも、入口で止める**方針です（[#210](https://github.com/gamasenninn/tealus/issues/210) 以来の踏襲）。

    Node 24 のインストールには nvm（推奨）または NodeSource パッケージを利用してください。

## 1. リポジトリのクローン

```bash
git clone https://github.com/gamasenninn/tealus.git
cd tealus
```

## 2. Docker 起動（開発用: DB のみ）

```bash
docker-compose up -d
```

以下のサービスが起動します。アプリケーション本体（server / agent-server）はホスト側で `npm run dev` する開発フロー想定です。

| サービス | ポート | 用途 |
|---|---|---|
| PostgreSQL | 5432 | 開発用DB（★ `127.0.0.1` でのみ待ち受け） |
| PostgreSQL | 5433 | テスト用DB（★ `127.0.0.1` でのみ待ち受け） |

## 2.5 Docker フルデプロイ（本番想定）

v0.1.x（[#188](https://github.com/gamasenninn/tealus/issues/188)）から、server / agent-server / rtc-server を含む全サービスを Docker で一括起動できるようになりました。3 構成から運用形態に合わせて選択します。

### 3 つの構成

| 構成 | 起動コマンド | 含まれるサービス | 対応OS |
|---|---|---|---|
| 開発（DB のみ） | `docker-compose up -d` | postgres / postgres_test | Mac / Windows / Linux |
| **フル**（server + agent 含む） | `docker-compose -f docker-compose.full.yml up -d` | postgres + server:3000 + agent-server:4000 | Mac / Windows / Linux |
| + RTC（通話・トランシーバー） | `docker-compose -f docker-compose.full.yml -f docker-compose.rtc.yml up -d` | 上記 + rtc-server:3100 | **Linux のみ** |

!!! warning "★ コードを更新したら `--build` が要ります"
    `docker-compose ... up -d` だけでは**イメージが作り直されず、古いコードのまま起動します**（[#558](https://github.com/gamasenninn/tealus/issues/558)）。更新時は `up -d --build` を使ってください。

!!! info "初回起動時の migration"
    PostgreSQL の initdb は migration を流しません。**server の起動時に実行されます**（[#557](https://github.com/gamasenninn/tealus/issues/557)）ので、初回は server のログで `[migration-check]` を確認してください。

!!! note "Redis は使いません"
    以前このページには Redis が構成に含まれると書いていましたが、**誤りでした**。Redis は初期設計の名残で**一度もコードから使われておらず**、[#466](https://github.com/gamasenninn/tealus/issues/466) で依存ごと削除されています。在席状態は Socket.IO が内部で持ち、LINE の画像の束ね・ログイン試行の制限はいずれもプロセス内のメモリで処理しています（「1 台・1 プロセス」構成が前提）。

!!! info "TTS のみなら rtc-server は不要"
    TTS の配信は Socket.IO で URL を配る形のため、TTS だけ使うなら **+RTC 構成は不要**です。rtc-server が要るのは、WebRTC 通話・トランシーバーを使う場合だけです（読み上げを mediasoup へ流す古い道 `TTS_BROADCAST_MEDIASOUP` は v0.15.0 で消えました）。

### 各 Dockerfile の概要

| サービス | ベースイメージ | 構成 | 主な特徴 |
|---|---|---|---|
| server | `node:24-alpine` | 3 段階 multi-stage（client build → dashboard build → runtime） | client/dist と dashboard/dist を同梱 |
| agent-server | `node:24-alpine` | 単段ビルド | webhook + AI agent のみで軽量 |
| rtc-server | `node:24-bookworm-slim` | 2 段階 multi-stage（builder bookworm-slim → runtime bookworm-slim） | mediasoup の native worker が glibc 必須のため bookworm（Debian）ベース |

!!! note "イメージサイズの記載について"
    以前ここに記載していた最終イメージサイズ（~312MB / ~261MB / ~307MB）は **v0.1.x 当時・Node 20 ベースでの計測値**です。v0.5.0 のベースイメージ更新後は再計測していないため、記載を取り下げています。

### MEDIA_ROOT の bind mount

アップロードファイル（画像・動画・音声）の保存先は環境変数 `MEDIA_ROOT` で指定します。Docker 運用時は **ホスト側の永続パスを bind mount** することで、コンテナ再作成後もファイルが保持されます。

```yaml
# docker-compose.full.yml の例
services:
  server:
    volumes:
      - ./media:/app/media   # ホストの ./media をコンテナ /app/media に bind
    environment:
      MEDIA_ROOT: /app/media
```

### rtc-server が Linux 限定の理由

rtc-server は以下 2 つの理由で Linux ホストでのみ動作します。

1. **mediasoup の native worker が glibc 必須**: musl ベースの Alpine では動作不可のため、Dockerfile も bookworm-slim を使用
2. **`network_mode: host` 必須**: WebRTC の UDP ポート 10000-10100 を NAT 越えなしに公開する必要があり、Docker の host network mode が利用できる Linux 限定

Mac / Windows ホストで通話機能を使いたい場合は、別途 Linux ホストに rtc-server を立てる構成（または開発時は `npm run dev` でホストに直接起動）を検討してください。

!!! warning "★ 通話・トランシーバーの入口は、ログインした部屋のメンバーだけ（v0.12.0）"
    rtc-server は、接続してきた人の鍵で本体に「この部屋のメンバーか」を聞き、メンバーだけを通します。更新したら **rtc-server も再起動**してください。

    - `JWT_SECRET` は本体と同じ値にします（ホストで動かすときは `server/.env` を読みます。Docker では `rtc-server/.env`）
    - rtc-server を**別のマシンやコンテナ**で動かすときは、`TEALUS_API_URL` に本体の URL を入れます。**本体に届かないと、メンバーも全員断られます**
    - 本体の `/rtc` 中継を通さず rtc-server を直接外へ出している構成は、接続が断られないか確かめてください

## 3. サーバーセットアップ

```bash
cd server
npm install
```

### 環境変数の設定

見本の `server/.env.example` をコピーして `server/.env` を作り、本番環境では以下を必ず変更してください。

```bash
cp .env.example .env   # server の中で
```

| 変数 | 説明 | 注意事項 |
|---|---|---|
| `JWT_SECRET` | JWT署名キー | **必ず変更**。推測困難な文字列を設定 |
| `VAPID_PUBLIC_KEY` | Web Push公開鍵 | 下記コマンドで生成 |
| `VAPID_PRIVATE_KEY` | Web Push秘密鍵 | 下記コマンドで生成 |
| `OPENAI_API_KEY` | OpenAI APIキー | 音声文字起こし・スタンプ生成に必要 |
| `DB_PASSWORD` | データベースパスワード | 本番では強力なパスワードに変更 |

#### VAPID鍵の生成

```bash
npx web-push generate-vapid-keys
```

### 主な環境変数 {#all-env}

本体（server）が読む主なものです。**全部は `server/.env.example`** にあります（LINE 連携の `LINE_*` は [LINE Bridge 連携](../guide/integration/line-bridge.md)、スタンプの `STAMP_*`、文字起こしの `STT_*` の細かい設定なども、そちらに説明があります）。

!!! danger "本番運用前の必須変更"
    下表の **「開発用デフォルト」列は localhost 検証用の値** です。**本番ではすべて固有の値に置換してください**。特に `JWT_SECRET` / `DB_PASSWORD` を未変更のまま外部公開した場合、トークン偽造や DB 侵入の対象になります。

| 変数名 | 開発用デフォルト | 説明 |
|---|---|---|
| `PORT` | 3000 | サーバーポート |
| `DB_HOST` | localhost | PostgreSQLホスト |
| `DB_PORT` | 5432 | PostgreSQLポート |
| `DB_NAME` | tealus | データベース名 |
| `DB_USER` | tealus | データベースユーザー |
| `DB_PASSWORD` | **本番では必ず固有値に変更** | データベースパスワード |
| `JWT_SECRET` | **本番では必ず固有値を生成** （`openssl rand -hex 32` 等）| JWT署名シークレット |
| `VAPID_PUBLIC_KEY` | — | Web Push公開鍵（`npx web-push generate-vapid-keys` で生成） |
| `VAPID_PRIVATE_KEY` | — | Web Push秘密鍵（同上） |
| `VAPID_SUBJECT` | `mailto:admin@example.com`（`.env.example`。★ **そのままにしない**） | Web Push の連絡先。★ **実在するメールアドレス（`mailto:`）か `https:` の URL** にしてください。実在しないドメインだと **iPhone への通知が 403（BadJwtToken）で断られます**。未設定・形式違いは起動時に警告が出ます |
| `OPENAI_API_KEY` | — | OpenAI APIキー |
| `MEDIA_ROOT` | `../media`（`.env.example`。server から見て 1 つ上 = リポジトリ直下の `media/`） | アップロードファイル保存先 |
| `AGENT_PORT` | 4000 | エージェントサーバーポート |
| `RTC_PORT` | 3100 | mediasoupシグナリングポート（rtc-server を使う場合） |
| `LOG_LEVEL` | debug（開発） / info（本番） | ログレベル |
| `NODE_ENV` | — | ★ **本番は `production` を推奨**（[#603](https://github.com/gamasenninn/tealus/issues/603)）。`JWT_SECRET` 未設定なら**起動を止める**、Socket.IO の CORS を閉じる、記録の既定を `info` にする。今までどおり `[debug]` 行を残すなら `LOG_LEVEL=debug` も |
| `TRUST_PROXY` | — | ★ **リバースプロキシ（Nginx / Cloudflare 等）の内側で動かすなら設定**（[#362](https://github.com/gamasenninn/tealus/issues/362)）。信頼する前段の IP（例 `loopback`）を入れると、そこから来たときだけ `X-Forwarded-For` を見る。未設定だとログインの回数制限が**全員を前段 1 つの IP として数える**（起動時に警告が出ます） |
| `STT_BACKEND` | `openai` | 文字起こしの経路（[#424](https://github.com/gamasenninn/tealus/issues/424)）。`openai`（`WHISPER_MODEL`）／`local`（自ホスト Qwen3-ASR、`QWEN_WORKER_URL`）／`gemini`（server の `GEMINI_API_KEY` 必須、辞書の語を渡す。★ 読み上げ（agent-server）の `GOOGLE_API_KEY` とは別）。local / gemini が失敗したときは openai に切り替わる |
| `WHISPER_MODEL` | `gpt-4o-mini-transcribe` | ★ **server が読む**。音声文字起こしモデル（[#284](https://github.com/gamasenninn/tealus/issues/284)。`gpt-4o-transcribe` は無音やノイズで業務無線らしい文を作る幻覚が出たため既定から外した） |
| `AGENT_URL` / `RTC_URL` | `http://localhost:{AGENT_PORT / RTC_PORT}` | server が中継する先（[#556](https://github.com/gamasenninn/tealus/issues/556)）。agent-server・rtc-server を**別のホストやコンテナ**で動かすときに指定（★ `/mcp` の中継は v0.15.0 で消え、`MCP_HTTP_URL`・`MCP_HTTP_PORT` は書いても読みません）。★ Docker フルデプロイ（`docker-compose.full.yml`）が設定するのは **`AGENT_URL` だけ**です。rtc-server（`docker-compose.rtc.yml`、`network_mode: host`）を併用するときは、**server コンテナから届くアドレスを `RTC_URL` に**設定してください（コンテナの中の `localhost` はホストではありません） |
| `TRANSCRIPTION_MODE` | — | `organon` を指定すると、文字起こしの**補正段**を organon の知識による文脈補正に替える（補正は OpenAI、`ORGANON_AI_MODEL`、既定 `gpt-5.4-mini`）。★ **STT のエンジンは変わりません**。自ホストの Qwen3-ASR にするなら `STT_BACKEND=local` も設定する（v0.5.0、[#326](https://github.com/gamasenninn/tealus/issues/326)） |
| `TRANSCRIPTION_ROOM_EXAMPLES` | 未設定（off） | `1` で、部屋ごとに最近人が直した文字起こしから例を選び、補正段（`TRANSCRIPTION_MODE=organon`）の指示の前に載せる（v0.13.0、本体 docs/15）。例はその部屋の補正にだけ使い、1 日 1 回選び直す。人の直しが 20 便未満の部屋には載せない。★ **server が読む**（agent-server ではありません） |
| `CC_INTAKE` | （v0.15.0 から不要） | v0.15.0 から、`@cc-{班}` の受け付け（受け箱への書き込みと `/agent-api/cc-queue/*`・`/agent-api/agent/cc-projects`）は**設定によらず本体が持ちます**（[#650](https://github.com/gamasenninn/tealus/issues/650)、本体 docs/14）。書いてあっても害はありません。★ `CC_*` の設定（`CC_QUEUE_DIR`・`CC_SKIP_SENDER_IDS`・`CC_ACK_TTL_MS` など）と別名 `cc-aliases.json` は本体の側（`server/.env`・`server/config/`）に置きます。**`agent-server/.env` に書いていた `CC_*` は warn が出ないので、手で `server/.env` へ写してください**（写さないと受け箱の場所が既定に戻り、その班には何も届かなくなります） |
| `RLS_CONTEXT` ほか | 未設定（口座 1 つ） | **RLS を効かせるとき（任意）だけ**書く: `RLS_CONTEXT=1`・`DB_OWNER_USER`/`DB_OWNER_PASSWORD`（表の持ち主。migrate はこの口座で）・`DB_SYSTEM_USER`/`DB_SYSTEM_PASSWORD`（人のいない仕事用、必須）・`DB_AGENT_USER`（agent-server 用の口座の**名前だけ**。migrate が権限を渡すのに読む）。あわせて `DB_USER`/`DB_PASSWORD` を本体用の口座（`tealus_app`）に替え、agent-server の側は `agent-server/.env` の `DB_USER`/`DB_PASSWORD` を替える（v0.15.0、[#673](https://github.com/gamasenninn/tealus/issues/673)、[下](#rls)） |
| `MONITOR_TERMS_DIR` | 未設定 | [モニター画面](../guide/advanced/monitor.md)の言葉のつながりの図に使う organon の entries の置き場（v0.15.0）。無ければ図は出ません |
| `LINE_IMAGESET_FLUSH_MS` | **60000** | LINE の複数画像同時送信（imageSet）を 1 メッセージに束ねる待ち時間。全枚が揃えば即投稿、揃わなければ**最後の 1 枚から**この時間で届いた分だけ投稿（v0.7.0 [#353](https://github.com/gamasenninn/tealus/issues/353)、既定 15 秒 → 60 秒 [#552](https://github.com/gamasenninn/tealus/issues/552)） |
| `APP_PASS_KEY_DIR` | `~/.tealus/app-pass` | アプリの通行証と「Tealus でログイン」の鍵 `<ホスト名>.key`（16 進 1 行、32 バイト以上）の置き場。鍵を置かなければどちらも出ません（v0.12.0、[アプリの通行証](app-pass.md#key-file)） |
| `APP_LOGIN_TARGETS` | 空（だれにも出さない） | 「Tealus でログイン」を出してよい相手と戻り先。相手の origin と戻り先のパスを縦棒でつなぎ、カンマで並べる（書き方は [アプリの通行証 > 相手と戻り先](app-pass.md#login-targets)）。崩れた行は黙って捨てる。変えたら再起動（[#648](https://github.com/gamasenninn/tealus/issues/648)） |
| `PUSH_STALE_DAYS` | 30 | この日数のあいだ端末から登録し直されないプッシュの宛先を、1 日ごとに外す（印だけ。開き直せば戻る。その人のいちばん新しい有効な宛先は外さない。v0.12.0） |
| `PUSH_INACTIVE_DELETE_DAYS` | 90 | 無効になってからこの日数たったプッシュの宛先の行を、毎日消す（v0.12.0） |
| `TEALUS_LOG_DIR` | `server/logs` | 本体の記録の置き場 |
| `APP_TIMEZONE` | `Asia/Tokyo` | 履歴の API が添える `created_at_local` の時間帯（[#485](https://github.com/gamasenninn/tealus/issues/485)。AI が UTC を書き写さないため） |
| `CC_QUEUE_DIR` / `CC_ALIASES_FILE` | `~/.tealus/cc-queue` / `server/config/cc-aliases.json` | `@cc-` の受け箱の置き場と、別名の設定ファイル（v0.15.0 から本体だけが読む） |
| `LINE_IMAGESET_MAX_WAIT_MS` | 300000 | 同じ束ねの**最初の 1 枚から**の上限（5 分）。画像が届き続けても、ここで区切って投稿する（[#552](https://github.com/gamasenninn/tealus/issues/552)） |

### DBマイグレーション

```bash
npm run migrate
```

マイグレーションは `server/src/db/migrations/` 内の連番SQLファイル（**001〜057**）が順に実行されます。適用済みの記録は DB の **`schema_migrations` テーブル**（台帳）に残ります（[#406](https://github.com/gamasenninn/tealus/issues/406)）。

!!! danger "★ 更新するときは、必ず migrate を**再起動の前**に"
    v0.11.0 以降、**`034` を流さずにサーバーを再起動すると、ログインそのものが失敗します**（認証の問い合わせが新しい列を読むため）。プッシュの送信も止まります。v0.12.0 の `042`（パスワードの変更の印）も、認証が読む列です。v0.12.0 からは、未適用の migration があると本体は名前と `npm run migrate` を出して起動しません（v0.13.0 は `046`〜`050` の 5 本、v0.14.0 は `051`・`052` の 2 本、v0.15.0 は `053`〜`057` の 5 本）。

    更新の正しい順序は「コード取得 → 各パッケージで `npm install`（server・agent-server・rtc-server・dashboard。★ client の `npm install` はその場で本番ビルドするので `--ignore-scripts` を付ける）→ **migrate** → 本体の再起動 → **client のビルド**（`npm run build`）」です。v0.14.0 からは、client を本体より先にビルドしないでください（タスクの「元の会話」が本体の新しい値に頼るため）。★ v0.14.0 では server の `npm install` を `--omit=dev` の環境でも入れ直します（`n3` が実行時の依存に移り、入っていないと起動直後に落ちます）。★ `npm run dev`（nodemon）で動かしていると、`git pull` の時点で再起動がかかり、migrate の前なので止まります。migrate のあと、手で起動し直してください。★ v0.15.0 では server に依存（`heic-decode`）が増えたので、server の `npm install` を飛ばすと本体が起動しません。agent-server（codex-sdk 0.177.4）・rtc-server（mediasoup 3.34.1）も入れ直して再起動します。手順の本文は本体リポジトリの [upgrade-guide.md](https://github.com/gamasenninn/tealus/blob/main/docs/upgrade-guide.md) にあります。

!!! warning "★ パッケージごとにフォルダを写して動かしている所は `shared/` も写す（v0.15.0）"
    v0.15.0 から、server・client・agent-server・rtc-server・courier が共有する部品（敬称・BOM 除去・Android の案内・役職語の表）がリポジトリ直下の **`shared/`** に入りました（[#690](https://github.com/gamasenninn/tealus/issues/690)）。`git pull` やタグの取得ならそのまま動きますが、**自前の Dockerfile やコピーのスクリプトでパッケージのフォルダだけを写している所は `shared/` も写してください**。無いと `ERR_MODULE_NOT_FOUND` で起動しません。同梱の Dockerfile（server・agent-server・rtc-server）は直してあります。

### RLS（任意、v0.15.0） {#rls}

migration `053`〜`055` で、**部屋に入っていない人には DB が行を見せない・書かせない**決まり（Row Level Security）を張れるようになりました（[#673](https://github.com/gamasenninn/tealus/issues/673)・[#674](https://github.com/gamasenninn/tealus/issues/674)、本体 docs/17）。

- **効かせるのは任意です。** DB の口座が 1 つのまま（今までどおり）なら、053〜055 を流しても動きは何も変わりません（表の持ち主・全権の口座には決まりが効かないため）
- 効かせるときは、本体用の 2 つと agent-server 用の 1 つ、計 3 つの口座を作り、`RLS_CONTEXT=1` などを書いて migrate をもう一度流します。手順と戻し方は upgrade-guide の「RLS を効かせる（任意）」にあります
- ★ 本体のほかに、**持ち主でない DB の口座**（集計・バックアップなど）を自分で作っている所は、053 のあと、その口座から 20 表の行が見えなくなります（pg_dump も断られます）。持ち主の口座を使うか、その口座に BYPASSRLS を付けてください

!!! danger "★ 台帳より前から動かしている DB は、`--baseline-through` が要ります"
    台帳（`schema_migrations`）が導入される前から動かしている DB には適用済みの記録がないため、**通常の `npm run migrate` は止まります**。このとき案内に出る `--baseline`（上限なし）を打つと、**まだ流していない migration まで「適用済み」として記録され、静かに壊れます**（[#500](https://github.com/gamasenninn/tealus/issues/500)）。

    **どこまで適用済みかを指定して記録し、残りは通常実行で流します。** 例えば v0.9.0 相当（`026` まで適用済み）の DB では:

    ```bash
    cd server
    npm run migrate -- --baseline-through 026_message_form_type.sql   # ここまでを「適用済み」と記録（流さない）
    npm run migrate                                                   # 027 以降が実際に流れる
    ```

!!! warning "★ v0.12.0 から、未適用の migration があると本体は起動しません"
    起動ログに `[migration-check] ★ 未適用の migration が N 件あるので起動しません: <ファイル名>` と `cd server && npm run migrate を実行してから、もう一度起動してください` が出て終わります。migrate を流してから起動し直してください。正常なら `[migration-check] 未適用の migration は 0 件` が出ます。

    ただし、台帳（`schema_migrations`）が無い DB や、DB に届かないときは確かめられないので、`[migration-check] 未適用かどうかを確かめられないまま起動します` を出して起動します。このときは以前と同じく**起動はするが機能だけが欠けます**（例: 辞書テーブルが無いと辞書育成画面が 500）。**起動ログの `[migration-check]` / `[build-check]`** を必ず確認してください。

!!! warning "managed PostgreSQL 環境での注意"
    migration 021 は `pg_trgm` extension を要求します。`CREATE EXTENSION` 権限がない managed PostgreSQL 環境（一部のクラウド DB）では migration が失敗するため、運用前に extension 作成権限を確認してください。

### サーバー起動

```bash
npm run dev    # 開発モード（nodemon で自動再起動）
npm start      # 本番モード
```

サーバーは `http://localhost:3000` で起動します。

## 4. クライアントセットアップ

```bash
cd client
npm install
npm run dev
```

クライアントは `http://localhost:5173` で起動します。Viteのプロキシ設定により `/api/*` と `/socket.io` は自動的にサーバーに転送されます。

### 本番ビルド

```bash
cd client
npm run build
```

`dist/` ディレクトリにビルド成果物が生成されます。

## 5. 初回ユーザー登録

ブラウザで `http://localhost:5173` を開いても、初期状態ではユーザーが存在しません。APIで管理者ユーザーを登録します。

!!! warning "パスワードについて"
    下記の `password123` は **localhost 検証用のサンプル値** です。本番運用では必ず強固なパスワード（12 文字以上、英数記号混在）に置き換えてください。

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"login_id":"admin","display_name":"管理者","password":"password123"}'
```

!!! info "最初のユーザーは自動的に admin"
    v0.2.1（[#211](https://github.com/gamasenninn/tealus/issues/211)）から、**最初の非 Bot ユーザー**（`is_bot=false` の COUNT が 0 の状態で `register` を呼んだユーザー）が自動的に `admin` role で作成されます。Mattermost / Rocket.Chat / GitLab 標準の OSS first-user-admin パターンです。

!!! danger "★ この curl が通るのは 1 回だけです"
    **自己登録は「人の利用者が 0 人のとき」しか開いていません**（[#469](https://github.com/gamasenninn/tealus/issues/469)）。1 人でも登録済みだと、同じ curl は **403** を返します。以前このページは「2 人目以降もこの方法で」と読める書き方をしていましたが、**その手順では作れません**。

    **2 人目以降は、管理者でログインして `/admin` のユーザー管理から作成**してください。Bot ユーザーも同じ画面で作れます（DB を直接編集する必要はありません）。

以降はログイン画面からユーザーIDとパスワードでログインできます。

## 6. AIエージェントサーバー（オプション）

AI機能を使用する場合は、エージェントサーバーも起動します。

```bash
cd agent-server
npm install
npm run dev
```

エージェントサーバーは `http://localhost:4000` で起動します。

!!! warning "★ 更新のあと最初の起動は、tealus-mcp の取得で遅くなります"
    本体の agent-server は tealus-mcp を **v0.22.0** に固定して起動します（v0.14.0〜。v0.13.0 は v0.20.0、v0.12.0 は v0.17.0）。版が上がったあとの最初の起動は npx のダウンロードで遅いので、先に次を**最後まで** 1 回流してください。途中で止めるとキャッシュが欠けたまま残り、**AI の道具が全部つながりません**。

    ```bash
    npx -y github:gamasenninn/tealus-mcp#v0.22.0 < /dev/null   # Git Bash / Linux / Mac
    cmd /c "npx -y github:gamasenninn/tealus-mcp#v0.22.0 < NUL"  # PowerShell 5.1（< が使えないため）
    docker exec tealus_agent_server_prod npx -y github:gamasenninn/tealus-mcp#v0.22.0 < /dev/null   # Docker（ホストで流してもコンテナには効きません）
    ```

### エージェント環境変数

`agent-server/.env` に以下を設定します。

| 変数名 | 説明 |
|---|---|
| `TEALUS_API_URL` | Tealus本体のURL（例: `http://localhost:3000`） |
| **`TEALUS_BOT_ID`** | Bot ユーザーのログイン ID（★ `TEALUS_USER_ID` ではありません） |
| **`TEALUS_BOT_PASS`** | Bot ユーザーのパスワード（★ `TEALUS_PASSWORD` ではありません） |
| **`JWT_SECRET`** | **本体と同じ値**。agent-server も同じトークンで認証するため必須 |
| `WEBHOOK_SECRET` | webhook の署名検証用。**本体の Webhook 登録に入れた secret と同じ値**（[#478](https://github.com/gamasenninn/tealus/issues/478)） |
| `OPENAI_API_KEY` | OpenAI APIキー |
| `AGENT_WORKSPACE_ROOT` | ワークスペースのパス |
| `AIVIS_API_KEY` | Aivis Cloud API キー（TTS 音声合成用） |
| `AIVIS_MODEL_UUID` | デフォルト音声モデル UUID（デフォルト: 凛音エル） |
| `TTS_ENABLED` | TTS 読み上げの有効/無効（`"false"` で無効化、デフォルト: 有効） |
| `TTS_MAX_LENGTH` | 読み上げ最大文字数（デフォルト: 500） |
| `ORGANON_INJECT` | organon の `sql_mapping` を agent prompt に注入（**default OFF の opt-in**、v0.4.0 [#304](https://github.com/gamasenninn/tealus/issues/304)。旧 `INJECT_ORGANON_POLYSEME` は廃止・fallback 無し） |
| `ORGANON_REPO_PATH` | organon repo の path override |
| `VOCAB_INJECT` | 業務語彙辞書（別名→正規名）を Light / Deep の prompt にも注入し、画像 OCR・帳票読み取りの表記揺れを正規化（**default OFF の opt-in**、v0.5.0 [#315](https://github.com/gamasenninn/tealus/issues/315)） |
| `DEEP_TIMEOUT` | Deep agent のタイムアウト（**default 480000 = 8 分**、v0.5.0 [#314](https://github.com/gamasenninn/tealus/issues/314) で 5 分から延長） |
| `QUEUE_TASK_TIMEOUT` | キュー投入タスクのタイムアウト（**default 540000 = 9 分**、同 [#314](https://github.com/gamasenninn/tealus/issues/314)） |
| `CC_*` | ★ v0.15.0 から agent-server は読みません（`CC_INTAKE`・`CC_SKIP_SENDER_IDS`・`CC_ACK_TTL_MS` など）。本体の `server/.env` に書きます（[上の表](#all-env)） |
| `AGENT_KNOWLEDGE_ALWAYS` | `1` で、組織の言葉の表を全部の依頼に載せる（v0.15.0 より前の動き）。既定は、要る依頼にだけ載せる |
| `OPENAI_IMAGE_MODEL` | 画像生成モデルの上書き（default `gpt-image-1`、v0.5.0 [#313](https://github.com/gamasenninn/tealus/issues/313)）。★ 読むのは agent-server ではなく**子の tealus-mcp**（`generate_and_send_image`）。agent-server の `.env` に書けば tealus-mcp に届きます（本体 `db890c7` 以降、agent-server の再起動後から）。**v0.12.0 から届きます**（v0.11.1 以前は子に渡す許可一覧に無く、書いても届きません。[#573](https://github.com/gamasenninn/tealus/issues/573)） |
| `TAVILY_API_KEY` | Web 検索の道具（Tavily）の鍵。`.env` に置き、部屋の `mcp_config.json` の `env` で `${TAVILY_API_KEY}` と引きます（[#573](https://github.com/gamasenninn/tealus/issues/573) 以後） |
| `ENABLE_CROSS_ROOM_DELEGATION` | `true` で、部屋をまたいで仕事を頼める（先頭が `%<部屋> <頼みごと>` の投稿、[#292](https://github.com/gamasenninn/tealus/issues/292)）。既定はオフ |

!!! danger "★ 以前このページは逆のことを書いていました"
    「`TEALUS_USER_ID` / `TEALUS_PASSWORD` を推奨、旧名 `TEALUS_BOT_ID` / `TEALUS_BOT_PASS` は fallback」と書いていましたが、**誤りです**。

    **agent-server が読むのは `TEALUS_BOT_ID` / `TEALUS_BOT_PASS` だけ**で、`TEALUS_USER_ID` / `TEALUS_PASSWORD` を書いても読まれません（`agent-server/src/config.mts`）。表のとおりに設定すると **bot がログインできず、エージェントが黙って応答しない**状態になります。

    紛らわしいのは、agent-server が**子プロセス（Deep / Light v2 の CLI や MCP の道具）へ渡すときに `TEALUS_USER_ID` / `TEALUS_PASSWORD` という名前に置き換えている**ことです。そちらは MCP クライアント側の名前で、**`agent-server/.env` に書く名前とは別物**です。

## 7. 本番デプロイ

### Nginx設定例

PWA・ダッシュボード・メディアは **server（:3000）が配信**します。agent-server・rtc-server へも server が中継するので、Nginx からの転送先は **すべて :3000** です。

```nginx
server {
    listen 443 ssl http2;
    server_name tealus.example.com;

    ssl_certificate     /etc/letsencrypt/live/tealus.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/tealus.example.com/privkey.pem;

    # PWA（client/dist は server が配信する）
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;   # TRUST_PROXY=loopback と組で要る
    }

    # REST API
    location /api/ {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;   # 本体が見るのはこちら（X-Real-IP は読まない）
    }

    # Socket.IO（WebSocket upgrade 必須）
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    # cc-queue のストリーム — 別マシンの Claude Code をつなぐ場合だけ必要（#214）
    # つなぎっぱなしの NDJSON なので buffering off と長い read timeout が要る
    location /agent-api/cc-queue/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_buffering off;
        proxy_read_timeout 3600s;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # agent-server（server が中継）
    location /agent-api/ {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # rtc-server（通話・トランシーバー、WebSocket upgrade 必須）
    location /rtc/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    # 管理者ダッシュボード
    location /system/ {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
    }

    # メディア（server 経由で配信する）
    location /media/ {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
    }
}

server {
    listen 80;
    server_name tealus.example.com;
    return 301 https://$host$request_uri;
}
```

!!! danger "★ `/media/` を Nginx から直接配信（`alias`）しないでください"
    以前この例は `/media/` をディスクから直接配信していました。v0.11.0 から、**削除した投稿・部屋の添付は server が 404 を返します**（[#601](https://github.com/gamasenninn/tealus/issues/601) [#602](https://github.com/gamasenninn/tealus/issues/602)）。Nginx が直接配ると**この判定を通らず、消したはずの添付がリンクで開けてしまいます**。

    ★ さらに、server は添付に **CSP sandbox** を付けて返します（アップロードされた HTML などを、本体とは別のオリジンとして開くため。PDF を除く）。直接配るとこれも付かず、**アップロードされた HTML が本体と同じオリジンで動きます**。

!!! warning "旧版の例にあった不足"
    以前の例には `/agent-api/`（cc-queue の `proxy_buffering off` を含む）・`/rtc/`・`/system/` がありませんでした。そのとおりに設定すると、ダッシュボード・通話・別マシンの Claude Code 連携が動きません。プロキシの内側で動かすときは [`TRUST_PROXY`](#all-env) も設定してください。

### Cloudflare + NAS構成（参考）

NAS 上で運用する場合、所有ドメイン（例: `your-domain.example`）を Cloudflare 経由で NAS に接続する構成が便利です。

| サブドメイン例 | 用途 | 転送先 |
|---|---|---|
| `app.your-domain.example` | Tealus PWA | localhost:3000 |
| （不要） | ダッシュボード | 本番は server が `/system` で配信（`app.…/system`）。`localhost:5174` は開発用の dev server |
| （不要） | Agent Server | 本体が `/agent-api` で中継するので、4000 を外へ出す必要はありません |

Cloudflare Free プランでも SSL 自動発行・基本的な DDoS 緩和・CDN・オリジン IP 隠蔽が利用できますが、**業務利用では帯域・WAF ルール・Bot 対策など要件に応じて Pro / Business プランを検討**してください。

!!! warning "WebRTCポート"
    音声・ビデオ通話（mediasoup）を使用する場合、UDPポート **10000〜10100** をルーターで開放する必要があります。
