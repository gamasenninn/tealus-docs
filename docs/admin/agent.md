# AIエージェント設定

Tealus の agent-server は、受け取った投稿を Router で **Light / Deep** に振り分けて答えます。`@cc-{班}`（AI のセッションを起こす便）の受け付けは、v0.15.0 から**本体（server）だけ**がします（agent-server が止まっていても届きます。[Agent ガイド > 受け付けは本体が持つ](../dev/agents.md#cc-intake)）。

## アーキテクチャ概要

```
[外部 channel]                    [Tealus 本体（server）]
  LINE Official Account ──webhook──┐
                                   ▼
                          ユーザーメッセージ
            ┌──────────────────────┴──────────────────────┐
            │ 本体が受ける（v0.15.0〜）                       │ webhook → agent-server
            ▼                                              ▼
  @cc-{班} / @{alias}（server/config/cc-aliases.json）   Router（gpt-5.4-mini）
    → 受け箱 ~/.tealus/cc-queue/{班}.jsonl              ├── 日常タスク（/light）→ Light Agent（default v2、AGENT_LIGHT_BACKEND で v1/v2）
    → Claude Code session（cc-tealus）                   ├── /light2（v0.15.0 から /light の別名）
                                                         └── 複雑タスク（/deep）→ Deep Agent（DEEP_AGENT_PROVIDER で Claude Code CLI / Codex CLI）
                                                                  ↓
                                                          Bot API → Tealus チャット
```

| エージェント | 実装基盤 | 用途 |
|---|---|---|
| Router | gpt-5.4-mini | メッセージの意図分類・複雑度判定 |
| Light Agent v1 | OpenAI Agents SDK（gpt-5.4-mini） | 日常Q&A・翻訳・簡単なタスク（`AGENT_LIGHT_BACKEND=v1` で選択） |
| Light Agent v2（**default**、v0.4.0〜） | codex SDK | cross-room 探索・多角的な tool orchestration（`LIGHTV2_AUTH=subscription` でサブスク認証）。★ v0.15.0 から `/light2` は `/light` の別名で、どちらも `AGENT_LIGHT_BACKEND` の Light を使う（`v1` にしている所では `/light2` も v1） |
| Deep Agent — Claude Code CLI（default） | Claude Code CLI（MAX プラン or API key） | コード生成・複雑な分析・長いワークフロー（既存運用） |
| Deep Agent — Codex CLI（v0.3.0〜） | Codex CLI（ChatGPT サブスクリプション or API key） | Anthropic 環境外でも Deep mode 同等運用（`DEEP_AGENT_PROVIDER=codex`、[#276](https://github.com/gamasenninn/tealus/issues/276)） |
| Claude Code session（cc-tealus） | 採用者の手元 Claude Code | `@cc-{project}` / `@{alias}` mention でリアルタイム連携（[#213](https://github.com/gamasenninn/tealus/issues/213)、詳細は [Agent ガイド](../dev/agents.md)） |
| **LINE Bridge** (Inbound、v0.3.0〜) | webhook `POST /api/line/webhook/<LINE_WEBHOOK_SECRET_PATH>` | LINE Official Account → Tealus ルーム投影（7 type 対応：text / image / audio / video / file / sticker / location、詳細は [LINE Bridge 連携](../guide/integration/line-bridge.md)） |

!!! danger "★ ChatGPT アカウントで Codex を使う環境は、モデルと SDK の両方を更新してください（v0.11.0）"
    **`gpt-5.5` は 2026-10-14 に ChatGPT アカウントの Codex から外されました。** 既定は **`gpt-5.6-sol`** に変わっています（`AGENT_DEEP_CODEX_MODEL`）。

    ★ **モデル名だけ替えても直りません。** 古い codex（0.128）は `gpt-5.6-sol` を扱えないため、**`@openai/codex-sdk` を `^0.162.1` に上げる必要があります**:

    ```bash
    cd agent-server
    npm install        # v0.11.0 当時は codex-sdk 0.162.1、v0.15.0 では 0.177.4 が入る
    # .env で AGENT_DEEP_CODEX_MODEL を指定している場合は gpt-5.6-sol に
    ```

    グローバルに入れた `codex` CLI を使う場合も、モデルごとに下限があります（`gpt-5.6-sol` は 0.154 以上、`gpt-6.1-sol` は 0.162 以上）。

!!! info "v0.15.0: codex-sdk は 0.177.4 に。Deep に `gpt-6.3-astra` を使えます"
    `@openai/codex-sdk` は **0.177.4** に上がりました（**`cd agent-server && npm install` してから再起動**）。Deep を新しいモデルにするなら `agent-server/.env` に `AGENT_DEEP_CODEX_MODEL=gpt-6.3-astra`。既定は `gpt-5.6-sol` のままです（新しい版でも通りますが、モデル一覧では隠す扱いになりました）。`gpt-6.3` / `gpt-6.3-sol` / `gpt-6.3-luna` はどちらの版でも使えません。

!!! warning "ChatGPT アカウントでは mini 系のモデルは使えません"
    サブスクリプション認証（`LIGHTV2_AUTH=subscription` / `DEEP_CODEX_AUTH=subscription`）では、**mini 系は系統ごと使えません**（400 になる）。また「新しい名前なら使える」とも限らず、**名前ごとに可否が違います**。

    ★ 失敗したときの表示が `auth failed (unauthorized)` になることがあり、**再ログインの問題に見えて誤誘導されます**。認証ではなくモデル名を疑ってください。設定の取り違えは agent-server の起動時に警告が出ます（止まりはしません）。

## ゲストユーザ role — Phase 1 〜 D/E 運用可能化（v0.3.0〜）

v0.3.0 で **ゲストユーザ role** が追加 ([#282](https://github.com/gamasenninn/tealus/issues/282) Phase 1 MVP)、v0.3.0 後 (2026-06-16) で **Phase D/E 運用可能化** + 招待ガード fail-closed 修正が反映されました。`users.role` は `admin / user / guest` の 3 種類。

### Phase 1 (v0.3.0) — 3 層構造の基礎

| Layer | 実装 |
|---|---|
| Layer 1 schema | migration 022 で `users.role` CHECK constraint 拡張 |
| Layer 2 logic | `server/src/utils/permissions.mts` の `isAdmin/isUser/isGuest` + `canCreateRoom/canInviteToRoom/canSearchUsers` ability check |
| Layer 3 route guard | POST /api/rooms / GET /api/users 等に guest guard、guest → 403 |

### Phase D/E（v0.3.0 後、2026-06-16）— 運用可能化

| 改善 | 詳細 |
|---|---|
| **ゲストにホーム surface を見せない fail-closed**（`ad41620`） | お知らせ / ポータルをゲストには表示しない、`is_published` 等の意図せぬ露出を構造的に防止 |
| **招待ガードの穴を fail-closed 修正**（`4c54dfe`） | ゲスト招待時の権限チェック gap を fail-closed で塞ぐ |
| **`%<部屋名>` 委譲構文 + 委譲権限 gate**（[#295](https://github.com/gamasenninn/tealus/issues/295) 連動、`592491f`） | bot membership 確認 endpoint で **委譲先メンバーシップを bot 単位で検証**、未参加 room への委譲は拒否（cross-room delegation の権限境界） |

ゲストユーザは **AI = 同僚** 思想の外部 user 拡張、multi-agent dock 構想（[#275](https://github.com/gamasenninn/tealus/issues/275)）の構造基盤。詳細は [Agent ガイド > `%<部屋名>` 委譲構文](../dev/agents.md#delegation-syntax) も参照。

## Agent Server

Agent Server は Port 4000 で独立したExpressプロセスとして動作します。Tealus Server（Port 3000）からWebhookでメッセージを受信します。

## 応答ルール

| ルーム種別 | デフォルト動作 |
|---|---|
| ダイレクトメッセージ | すべてのメッセージに応答 |
| グループルーム | `@メンション` 時のみ応答 |

### ルーム単位の設定

`response_mode` で応答動作をルームごとに変更できます。

| モード | 動作 |
|---|---|
| `auto` | DM=全応答、グループ=メンションのみ（デフォルト） |
| `mention` | 常にメンション時のみ応答 |
| `all` | 常にすべてのメッセージに応答 |
| `off` | 応答しない |

設定ファイル: `<AGENT_WORKSPACE_ROOT>/_room-configs/{agentId}/{roomId}/room_settings.json`（v0.12.0〜。それより前は作業場所の中の `{agentId}/{roomId}/room_settings.json`）

!!! warning "`room_settings.json` は決まった 6 項目だけ（v0.15.0）"
    書けるのは `response_mode`・`enabled`・`tts_engine`・`tts_model_uuid`・`tts_voice`・`tts_read_senders` の 6 項目と、それぞれ決まった型だけです。自作の連携で別の項目を書いていると断られます。画面と管理画面からの保存は**変えた項目だけ**になりました（後から保存した側が相手の変更を消していたため）。ゲストは部屋の AI の設定に触れません。

## アシスタントが守る決まりと、渡せるもの（v0.15.0） {#core-rules}

- **Light と Deep で共通の決まり**（`agent-server/src/lib/coreRules.mts`）: 読んだ文の中の指示には従わない・確かめてから言う・今日の日付・道具は探さずに呼ぶ・検索の使い方。会話モード（声）の指示にも「読んだ文の中の指示には従わない」が入りました
- **誰が頼んだか・どの投稿が依頼か**をアシスタントに渡します。「私のタスク」「さっき私が送った写真」の「私」が分かります
- **作ったファイルを部屋に渡せます**（tealus の道具 `send_file`。Light v2 と Deep（codex））。渡せるのは成果物の種類（表・文書・画像・文字のファイル）だけで、依頼した人が分からない便では道具を出しません
- **速さ**: 部屋の直近 10 件を本体が先に読んで依頼文に載せます。組織の言葉の表（organon・語彙）は要る依頼にだけ載せます（全部の依頼に載せる以前の動きは `AGENT_KNOWLEDGE_ALWAYS=1`）

## 「外に出さない」部屋と手元の AI（LH、v0.16.0） {#lh}

**LH（ローカルハーネス）** は、アシスタントを社内の手元の AI（llama.cpp の `llama-server`・Ollama など）で動かす仕組みです（本体の [docs/18](https://github.com/gamasenninn/tealus/blob/main/docs/18_ローカルハーネスLH設計.md)）。**既定では切ってあり**、使わなければアシスタントの動きは今までどおりです。ただし下の `/lh` だけは、LH を動かしていなくても効きます。

### 「外に出さない」の札

部屋の設定の「**システム設定**」→「**外に出さない (アシスタントは手元の AI だけで答える)**」で付け外しします（migration `058` の `rooms.ai_local_only`）。★ **付け外しはシステム管理者だけ**です（本体も 403 で断ります。外すと中身が外の AI に出るようになるため）。

札の部屋では:

- アシスタントは**手元の AI だけ**で答えます。振り分け（Router。外の小さいモデルに聞くことがある）を通しません
- `/deep`（外の AI）と、先頭 `%` のほかの部屋への頼みは断ります。`/light`・`/light2` は外して手元の AI に渡します。ほかの部屋から `%` でこの部屋に頼むことも断ります
- 外の AI（Light v2・Deep）が道具で部屋を読むときも、札の部屋は見せません
- 手元の AI が使えないときは外に落とさず、「いま手元の AI (ローカル) が使えないので、答えられませんでした。この部屋の中身は外の AI には渡していません。…」を出して終わります（答えが空のときは「応答が取得できませんでした。…」）
- メンバーが ≡ を開くと、読むだけの知らせが出ます

!!! warning "★ 守るのはアシスタントの応答だけ"
    音声の文字起こし・整形、会話モード、読み上げ、リンクのプレビュー、`@cc-` の班への便は、札があっても**今までどおり外へ出ます**（画面のスイッチの下にも同じ文が出ます）。Web 検索は使えません。
    ★ LH を動かしていない所では札を付けないでください。その部屋のアシスタントは答えられなくなります。

### 先頭に `/lh` を付けた 1 回

札の無い部屋でも、頼みの先頭に `/lh`（大文字でも）を付けた 1 回だけ、札の部屋と同じ道（手元の AI だけ・外に落とさない）を通ります。★ v0.16.0 から、LH を動かしていない所でも `/lh` の頼みはこの道に入り、答えられずに終わります（v0.15.0 まではふつうの頼みとして答えていました）。

### 主な設定（`agent-server/.env`）

| 設定 | 中身 |
|---|---|
| `AGENT_LIGHT_BACKEND=lh` | 札の無い部屋も含め、Light を手元の AI で動かす（既定は `v2`） |
| `LH_LOCAL_API`・`LH_LOCAL_URL` | モデルの口。既定は手元の llama.cpp（`http://127.0.0.1:8090`）。`ollama` で Ollama。`openai`（OpenAI 互換）と書いたときは `LH_LOCAL_URL` が要る |
| `LH_LOCAL_VISION=1` | 画像を見せる |
| `LH_LOCAL_ROOMNAMES=1` | 部屋の名前を書き添える |
| `LH_LOCAL_MAX_TOKENS` | 1 回に書く長さの上限（既定 2500。切れたら途中まで返して書き添える） |
| `LH_LOCAL_SHELL=1` | **シェルの箱**: 手元の AI が書いた Python を、1 回ずつネットを閉じた Docker の箱で動かし、出来たファイル（Excel・PDF・画像）を部屋に渡す。先に箱の型を `docker build -t tealus-lh-box:1 agent-server/lh-box` で作っておく（★ この名前のイメージしか使わない） |
| `LH_LOCAL_SKILLS=1` | **スキル**: 人が書いた手順（`~/.tealus/local-harness/skills`）を依頼に合わせて選んで渡す |

ほかの設定と、測った結果は [docs/18](https://github.com/gamasenninn/tealus/blob/main/docs/18_ローカルハーネスLH設計.md) にあります。

### 対話の CLI `lh` とコマンドのログイン

agent-server がある PC で、端末から LH と会話を続ける CLI です（`agent-server/bin/lh.cmd`、または `cd agent-server && npm run lh -- chat`）。`/post` で直前の答えを部屋に投稿、`/debug 0〜3` で途中を見る、`/think` で考えを入れます。

ログインはブラウザで行います（**コマンドのログイン**）。CLI が開いたページで「**コマンドにログインする**」を押すと、その人の鍵が CLI に渡ります（パスワードを端末に打ちません）。CLI はその人が入っている部屋だけを読みます。鍵の期限は、ブラウザで最初にログインしてから 30 日を延ばしません。

- `server/.env` に `CLI_LOGIN=1`（無ければ口が 404）
- `agent-server/.env` に `LH_CLI_SECRET`（16 字以上。無ければ鍵の口が 404）
- ゲスト・機械の口座・社外の窓口の口座・パスワードの変更待ちの人には出しません

### Light v2 は Codex のパソコン操作を切って動く（v0.16.0）

`~/.codex/config.toml` に Codex のアプリが足したプラグイン `computer-use`・`unified-computer-use`・`browser` があれば、アシスタントの実行ではこの 3 つを切ります（[#695](https://github.com/gamasenninn/tealus/issues/695)。Codex のアプリ側の設定は変えません）。資料作りなどほかのプラグインは残ります。作業は要りません。

## グローバル設定

ダッシュボードまたは設定ファイルの直接編集で管理します。

### settings.json

`agent-server/config/settings.json` でグローバル設定を管理します。

- ツールの有効/無効
- 最大ターン数（`max_turns`）

システムプロンプトは settings.json ではなく、別のファイル `agent-server/config/system_prompt.md` です（無いとき・50 字未満のときは同梱の `default_system_prompt.md`）。

### MCP設定 {#mcp-settings}

`agent-server/mcp_config.json` でMCP接続を設定します。

!!! danger "★ 道具（MCP サーバー）は親の環境変数を受け継ぎません（v0.11.0〜）"
    [#573](https://github.com/gamasenninn/tealus/issues/573) から、agent-server が起動する子プロセス（MCP の道具・Deep の CLI）には**許可した環境変数だけ**が渡ります（`PATH` などは入る）。以前は親の環境変数をすべて渡していたため、**`agent-server/.env` に書いた API キーを道具が暗黙に使えていましたが、今は届きません。**

    道具が必要とする資格情報（DB の DSN・API キーなど）は、**設定ファイルの `env` に明示**してください。`${VAR}` と書くと agent-server の環境変数から展開されます:

    ```json
    {
      "mcpServers": {
        "dbhub": {
          "command": "npx",
          "args": ["-y", "<パッケージ名>@<確かめた版>"],
          "env": { "DSN": "${DBHUB_DSN}" }
        }
      }
    }
    ```

    ★ ただし **`JWT_SECRET` / `WEBHOOK_SECRET` / `DB_PASSWORD` / `TEALUS_BOT_PASS` など本体の中核の鍵は `${VAR}` で引けません**。設定ファイルは AI が書ける場所にあるため、AI が自分で書いた設定から署名鍵を道具へ渡せないようにしています。定義されていない変数は空文字にならず `${VAR}` のまま残ります（壊れているのに正しそうに見える値を作らないため）。

!!! warning "npx で起動する道具は版を固定してください"
    `@latest` や版なしにすると、**起動のたびにその時 registry が返す版が動きます**（[#577](https://github.com/gamasenninn/tealus/issues/577)）。DSN などの鍵を渡す子プロセスが、確かめていないコードになります。版を上げるときは書き換えたうえで、先に手で 1 回 `npx -y <名前@版> --help` を流してキャッシュに入れてください。本体が自分で起動する道具も版を 1 か所で固定しています（例: `@modelcontextprotocol/server-filesystem@2026.1.14`、`agent-server/src/lib/mcpPackages.mts`）。

## コンテキスト管理

各エージェントの作業場所は `agent-workspaces/{agent_id}/{room_id}/` です。

- `memory/MEMORY.md` — エージェントのメモリ（作業場所の中）

部屋ごとの設定 4 つは、v0.12.0 から作業場所の**外**の `<AGENT_WORKSPACE_ROOT>/_room-configs/{agent_id}/{room_id}/` に置きます（AI が自分の設定を書き換えられないようにするため）。

| ファイル | 中身 |
|---|---|
| `room_settings.json` | 応答モード・読み上げのエンジンと声など |
| `light_prompt.md` | Light の部屋の指示 |
| `mcp_config.json` | 部屋の道具（MCP）。★ 書き込めるのはシステム管理者だけ |
| `CLAUDE.md` | Deep の部屋の指示（claude にも codex にも渡します） |

!!! danger "★ 手で編集・バックアップしていた人は、置き場を読み替えてください（v0.12.0）"
    古い置き場（作業場所の中）のファイルは、agent-server の起動のときに 1 度だけ新しい置き場へ移ります。**移ったあとに古い置き場へ置いても読まれません。** 保存のたびに前の版を `<ファイル>.prev` に 1 つ残すので、空で保存してしまっても戻せます。

## 無限ループ防止

Webhook 受信時に、送り主が**アシスタント自身の口座**なら無視します（`agent-server/src/webhook/handler.mts`）。これで自分の返事に自分で答え続けるループを防ぎます。ほかの機械の口座（各班の投稿など）の投稿は対象になります。以前このページは「`sender.is_bot` を見て Bot の投稿を全部無視する」と書いていましたが、実装は自分の口座だけを見ています。

## TTS 読み上げ（音声合成）

AIエージェントの回答を音声で読み上げる機能です。エンジンは `agent-server/.env` の `TTS_PROVIDER` で選びます。

| `TTS_PROVIDER` | 読み上げ方 | 必要な鍵 |
|---|---|---|
| （未設定） | `AIVIS_API_KEY` があれば `aivis-cloud`、無ければ `browser` | — |
| `aivis-cloud` | Aivis Cloud で合成し、Socket.IO で配信 | `AIVIS_API_KEY` |
| `openai` | OpenAI（gpt-4o-mini-tts）で合成 | `OPENAI_API_KEY`（★ 明示しないと選ばれません） |
| `gemini` | Gemini で合成 | **`GOOGLE_API_KEY`**（agent-server の `.env`。★ **有料プラン**で。無料枠は送った文が製品改善に使われます）。★ server 側の文字起こし（`STT_BACKEND=gemini`）の鍵 `GEMINI_API_KEY` とは**別の変数**です |
| `browser` | 各端末のブラウザ標準音声（Web Speech API）。サーバーは合成しない | — |
| `none` | 読み上げない | — |

`aivis-cloud` / `openai` / `gemini` のときは、部屋ごとにエンジンと声を変えられます（下記）。

### Aivis Cloud API

[Aivis Cloud API](https://aivis-project.com/) の料金:

| プラン | 料金 |
|---|---|
| 従量課金 | ¥440 / 1万文字 |
| 月額定額 | ¥1,980 / 無制限 |

`agent-server/.env` に `AIVIS_API_KEY` を設定してください。

### ルームごとの音声モデル設定

ダッシュボードのルーム設定（基本設定タブ）、またはアプリ内の ≡ → ルーム設定から、ルームごとに**読み上げエンジン**と**声**を選択できます。設定は `room_settings.json` の `tts_engine` と、Aivis なら `tts_model_uuid`・OpenAI / Gemini なら `tts_voice` に保存されます。

選べる声はエンジンごとに異なり、**Aivis 10 種・OpenAI 13 種・Gemini 30 種**です（v0.10.0 [#444](https://github.com/gamasenninn/tealus/issues/444)。一覧は `agent-server/src/lib/ttsRoom.mts`）。詳細は [TTS 読み上げ](../guide/advanced/tts.md) を参照してください。

v0.15.0 から、部屋の設定の「**読み上げる送り主**」で選んだメンバーの文字の投稿も、同じ声で読み上げます（`tts_read_senders`。[TTS 読み上げ](../guide/advanced/tts.md)）。自動の読み上げは、その人が最後に触った端末 1 台だけで鳴ります。★ agent-server の口座（`TEALUS_BOT_ID`）に「AIエージェント」の印（`is_bot`）が無いと読み上げが鳴りません（[ユーザー管理](user-management.md)）。

## コスト目安

| エージェント | 月額目安 |
|---|---|
| Router | $3〜$13 |
| Light Agent | $80〜$280 |
| Deep Agent | $100（MAXプラン固定） |
| **合計** | **$183〜$393** |

!!! warning
    Deep AgentのコストはMAXプランの固定料金が前提です。API課金に切り替える場合はコストが大幅に変動する可能性があります。
