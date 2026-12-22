# アーキテクチャ

## システム全体構成 — Phase 4 中盤

![Phase 4 中盤 アーキテクチャ](../images/phase4-architecture.svg)

Phase 4 中盤 (2026-05) の構成図。Light v1 / Light v2 (codex SDK backed) / Deep agent の 3 tier、cc-tealus bridge、HTTP transport (cross-machine 構成、`/mcp` proxy) を含む完成 phase。詳細な component 説明は本 page 以降を参照。★ 図の `/mcp` proxy（HTTP transport の中継）は v0.15.0 で消えました（今は stdio + `TEALUS_API_URL` でつなぐ。[MCP Server](mcp.md)）。

!!! note "図は 2026-05 時点のスナップショットです"
    サービス構成そのものは現在も同じですが、図中の細部にはその後変わったものがあります。**MCP ツールは 22**（tealus-mcp v0.19.0 以降、[MCP Server](mcp.md)）、**コードは全レイヤー TypeScript 化**され `.mts` を直接実行する構成（下記「実行モデル」）、**画像生成は `gpt-image-1`** です。

## Tealus ↔ organon 接続層（v0.3.0〜）

![Tealus と organon の接続層](../images/tealus-organon-architecture.svg)

v0.3.0 (2026-06-01) で **organon polyseme.sql_mapping auto inject pipeline** が追加され、Tealus 本体と [tealus-organon](https://github.com/gamasenninn/tealus-organon) repo（Layer 3 data 担体、private）の **間接接続** が標準化されました（[#276](https://github.com/gamasenninn/tealus/issues/276) follow-up、本体 commit `8f28279`）。

- 接続方式: `agent-server/src/lib/organonContext.mts` が **per-request `fs.readFileSync`** で organon repo の polyseme entries を読み込み、system prompt に inject（v0.7.0 [#349](https://github.com/gamasenninn/tealus/issues/349) から `sql_mapping` ブロックのみに限定）
- 双方向同期: 必要なし。organon-side が entries を蓄積するだけで全 agent が自動反映（agent-server restart 不要）。★ v0.15.0 から通常の依頼では要りそうな依頼だけに載せる（`AGENT_KNOWLEDGE_ALWAYS=1` で毎回）
- env: ★ **`ORGANON_INJECT=true`（default OFF の opt-in、[#304](https://github.com/gamasenninn/tealus/issues/304)）** / `ORGANON_REPO_PATH` で path override / 不在時は稼働継続 + 起動ログに WARN（[#347](https://github.com/gamasenninn/tealus/issues/347)）
    - 旧 `INJECT_ORGANON_POLYSEME`（default ON）は**廃止・fallback 無し**。詳細は [Agent ガイド](agents.md#organon-polyseme-inject) を参照

詳細な architecture は [organic ontology 概念設計](../concepts/organic-ontology.md) を参照。Codex Deep agent + Light v1/v2 すべての agent path で **5/16 4 round → 0 round transition** が N=2 evidence として再現された **「組織記憶辞書が動作する道具に転化した」** v0.3.0 release narrative の core 技術構成です。

!!! info "RTC Server はオプショナル"
    RTC Server は **通話・トランシーバー**で利用されます。TTS 配信は Socket.IO で URL を配る形のため、TTS のみ利用するなら RTC Server なしで動作します（mediasoup へ流す古い経路は v0.15.0 で消えました）。Mac / Windows ホスト含めた幅広い環境で立ち上げやすくなりました。

### 詳細 ASCII reference

SVG 図の構造を grep 可能な形で残した詳細 reference (基本 service 構成、port、proxy 関係):

```
┌─────────────────────────────────────────────────┐
│                   クライアント                     │
│         React 19 + Vite + PWA + Zustand          │
│              http://localhost:5173                │
└───────────────┬─────────────────┬────────────────┘
                │ REST API        │ WebSocket
                │ /api/*          │ /socket.io
                ▼                 ▼
┌─────────────────────────────────────────────────┐
│                 Tealus Server                    │
│          Node.js + Express + Socket.IO           │
│              http://localhost:3000                │
│                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────┐ │
│  │ Routes   │ │ Socket   │ │ Middleware       │ │
│  │ (REST)   │ │ Handlers │ │ (Auth/Upload)    │ │
│  └────┬─────┘ └────┬─────┘ └──────────────────┘ │
│       │             │                            │
│  ┌────▼─────────────▼────┐  ┌─────────────────┐ │
│  │     PostgreSQL 16     │  │ 在席・見ている部屋 │ │
│  │      (RLS有効)        │  │ (プロセス内の Map、│ │
│  │     :5432             │  │  Socket.IO の中)  │ │
│  └───────────────────────┘  └─────────────────┘ │
└──────────┬──────────────────────┬────────────────┘
           │ Webhook              │ Proxy（通話）
           ▼                      ▼
┌──────────────────┐   ┌──────────────────────────┐
│  Agent Server    │   │  RTC Server (オプショナル) │
│  (AI エージェント) │   │  (mediasoup SFU)          │
│  :4000           │   │  :3100                     │
└──────────────────┘   └──────────────────────────┘
```

## 実行モデル — TypeScript のまま実行する（v0.5.0〜）

v0.5.0（[#330](https://github.com/gamasenninn/tealus/issues/330)）で全レイヤーが TypeScript 化されました。**サーバー系にビルド工程はありません。**

| レイヤー | 拡張子 | 実行 / 配信 |
|---|---|---|
| server / agent-server / rtc-server | `.mts` | **ビルドせず直接実行**（どれも `npm start`。中身は server が `node src/app.mts`、agent-server が `node src/index.mts`、rtc-server が `node server.mts`）。Node の native type stripping が型注釈を落としながら実行します |
| client / dashboard | `.ts` / `.tsx` | `vite build` で `dist/` を生成し、server が静的配信 |
| CLI（`scripts/`） | `.ts` | `node scripts/tealus-cli.ts` で直接実行 |

この構成には 2 つの帰結があります。

- **Node 24 が必須**です。型注釈をそのまま解釈できない版では起動しません（[サーバー構築 > 前提条件](../admin/server-setup.md)）
- **型検査は実行時に行われません。** `tsc --noEmit` を別工程（`npm run typecheck`、CI の各ジョブ）で回します。型エラーがあってもサーバー自体は起動しうる、という点に注意してください

!!! info "更新時の注意"
    サーバー系はビルド不要ですが、**client / dashboard は `npm run build` が必要**です。再ビルドを忘れると古い画面が配信され続けます（v0.7.0 では、これが原因で更新検知そのものが入らない、という事故が起きます）。起動時の `[build-check]` ログで成果物の有無を確認できます。

!!! warning "★ PWA 更新検知を触るときの地雷"
    更新検知（[#356](https://github.com/gamasenninn/tealus/issues/356)）は、ビルド時に生成される `dist/version.json` と、バンドルに焼き込まれた同じ ID を突き合わせて判定します。

    **`vite.config.js` の `globIgnores` から `version.json` を外すと、更新検知が黙って死にます。** precache 対象に入ってしまうと常に古い ID が返るためです。エラーにはならず、バナーが出なくなるだけなので気づけません。同様に `/api/*` が precache 対象外かつ navigateFallback の除外に入っていることも、検知が成立する前提条件です。

## コンポーネント構成

### フロントエンド（client/）

| ディレクトリ | 役割 |
|---|---|
| `components/auth/` | ログイン画面 |
| `components/home/` | ホーム画面 |
| `components/room-list/` | トーク一覧・ルーム作成 |
| `components/chat/` | チャット本体（吹き出し・入力・設定・メンバー一覧） |
| `components/call/` | 通話UI（mediasoup） |
| `components/media/` | 画像グリッド・ビューア・ギャラリー |
| `components/admin/` | 管理者ダッシュボード |
| `components/multi/` | マルチトーク（複数ルーム並列） |
| `components/search/` | 全文検索 |
| `components/stamp/` | AIスタンプ生成・送信 |
| `components/share/` | PWA Share Target |
| `hooks/` | カスタムフック（Socket同期・通話・スクロール等） |
| `stores/` | Zustand状態管理（auth・message・room） |
| `services/` | API/Socket.IO/Pushクライアント |

### バックエンド（server/）

| ディレクトリ | 役割 |
|---|---|
| `routes/` | REST APIルート定義（24 ファイル ＋ `routes/admin/` 11 ファイル） |
| `socket/handlers/` | Socket.IOイベントハンドラ（message・read・typing・call） |
| `middleware/` | JWT認証・ファイルアップロード |
| `services/` | プッシュ通知・サムネイル生成等のビジネスロジック |
| `db/` | DB接続・マイグレーション（001〜058、台帳 `schema_migrations`）。★ 未適用があると本体は名前と `npm run migrate` を出して起動しない（v0.12.0〜。台帳が無い・DB に届かないときは判定せずに起動） |
| `utils/` | ユーティリティ |

### AIエージェント（agent-server/）

| ディレクトリ | 役割 |
|---|---|
| `agents/` | Light/Deep エージェント実装 |
| `webhook/` | Webhookディスパッチャー・ハンドラ |
| `mcp/` | MCPマネージャー |
| `context/` | セッション・設定マネージャー |
| `memory/` | ファイルベースメモリ |

### 配達役（courier/、v0.13.0）

`@cc-{班}` の便を、herdr の中で動く Claude Code のセッションに届ける**別のパッケージ・別のプロセス**です（本体 docs/12）。本体・agent-server とは独立していて、起こさなければ動きません。受け箱（`~/.tealus/cc-queue/`）を読み、id だけを打ち込み、鼓動 `courier` を本体へ送ります。詳しくは [Agent ガイド > 配達役](agents.md#courier)。

## データベース設計

### コアテーブル

| テーブル | 役割 |
|---|---|
| `users` | ユーザー（ユーザーID・表示名・アバター・ロール）。管理者がパスワードを入れ直した時刻 `password_changed_at`（056、v0.15.0。それより前の鍵は断る） |
| `rooms` | トークルーム（direct/group）。モニターに出さない印 `hide_from_monitor`（057、v0.15.0） |
| `room_members` | ルーム参加者（ロール: admin/member）。`hidden_at` = 自分の一覧から隠した時刻（046、v0.13.0） |
| `messages` | メッセージ（テキスト・画像・動画・音声・スタンプ・システム） |
| `message_media` | 添付ファイル（ファイルパス・MIME・サムネイル） |
| `room_read_cursors` | 既読カーソル（一覧用の未読数管理） |
| `message_reads` | 既読記録（チャット画面の既読数表示） |
| `push_subscriptions` | プッシュ通知購読 |

### 拡張テーブル

| テーブル | 役割 |
|---|---|
| `voice_transcriptions` | 音声文字起こし（OpenAI 文字起こし API 連携、default `gpt-4o-mini-transcribe`、env `WHISPER_MODEL` で切替可） |
| `tags` / `message_tags` | タグ・TODO機能 |
| `tasks` | [タスク一覧](../guide/advanced/tasks.md)（047〜052、v0.13.0〜）。持ち主・括りの部屋・題・ひとこと・区分・状態・元の投稿・「済んだようです」の印・会社全体の通し番号 `number`・期限 `due_date`（日付だけ）・保留にした日 `held_at`（051、保留は区分の 5 つ目）・部屋の人への共有 `shared`（052） |
| `stamp_packs` / `stamps` | AIスタンプ |
| `webhooks` | Webhook設定 |
| `agent_contexts` | AIエージェントセッション |

### Row Level Security（RLS） {#rls}

v0.15.0 の migration `053`〜`055` で、**20 表**に「部屋に入っていない人には行を見せない・書かせない」決まりを張りました（[#673](https://github.com/gamasenninn/tealus/issues/673)・[#674](https://github.com/gamasenninn/tealus/issues/674)、本体 docs/17）。`app.current_user_id` で利用者を識別します。

- ★ **効くのは、口座を分けて `RLS_CONTEXT=1` にしたときだけ**です（任意）。表の持ち主・全権の口座には決まりが効かないので、DB の口座が 1 つのまま（今までどおり）なら動きは変わりません
- 効かせるときは、表の持ち主（`DB_OWNER_USER`）・人のいない仕事用（`DB_SYSTEM_USER`）・agent-server 用（`DB_AGENT_USER`。読むのは 9 表・書くのは `agent_contexts` だけ）の口座を分けます（[サーバー構築 > RLS](../admin/server-setup.md#rls)）
- 利用者なし（ログインの前の口）には、公開済みのお知らせも見せません（`055`）
- 以前この節は「`messages`・`room_members`・`message_reads` に RLS が有効」と書いていましたが、001 の古い決まりは本体が口座 1 つで動いていたため効いていませんでした。053 で外して張り直しています

## 認証フロー

```
POST /api/auth/login { login_id, password }
    ↓ bcryptで検証
JWT発行（ペイロード: id, login_id, auth_at。期限 7 日）
    ↓
Authorization: Bearer <token>
    ↓ middleware/auth.mts で検証
req.user にユーザー情報を設定
```

Socket.IO接続時も `handshake.auth.token` でJWTを検証します。

## TTS 音声合成パイプライン {#tts}

AIエージェントの回答は、**音声の URL を Socket.IO で配り、各端末が取りに行く**形で読み上げます。rtc-server なしで動作します。

!!! note "mediasoup へ流す古い経路は v0.15.0 で消えました"
    以前は `TTS_BROADCAST_MEDIASOUP=true` で、mediasoup の PlainTransport（ffmpeg → Opus RTP）へ音声を注入する legacy 経路を選べました。v0.15.0 で、この設定と rtc-server の `tts-speak`・`tts-reader`（`TTS_READER_*`）・声の見本 `tts-sample-all` を消しました。書いてあっても読みません。影響を受けるのは専用の受信機（トランシーバーゲート）を使っていた環境だけです。あわせて、rtc-server の入口 `/ws` の「同じマシンから直接なら鍵なしで通す」例外も消えました。

### 経路: URL を Socket.IO で配信

[#189](https://github.com/gamasenninn/tealus/issues/189) で入った経路です。v0.15.0 から、自動の読み上げは**その人が最後に触った端末 1 台**だけで鳴り、部屋の設定 `tts_read_senders` で選んだ人の投稿も読みます（本体 docs/07 §3.4）。

```
agent-server: speakMessage(roomId, text)
  → テキスト前処理（Markdown除去・URL省略・500文字制限）
  → 部屋の設定でエンジンを決める（Aivis / OpenAI / Gemini、#444）→ 音声バイナリ
  → server の POST /api/bot/tts-audio に音声を渡す（メモリに 5 分保持）
      └── Socket.IO emit `tts:audio` { url: /api/bot/tts-audio/:id }（room broadcast）
          → 各 client が URL から取得して <audio> 要素で再生
              └── Web Audio API GainNode で音量補正（1.0 超のブースト可能）

TTS_PROVIDER=browser: 合成せず POST /api/bot/tts-speak → Socket.IO `tts:speak`
  → 各 client の Web Speech API が読み上げる（DB に書かない）
```

!!! note "以前の記述の誤り"
    以前この節は「`tts:audio` で WAV を binary blob として配信」と書いていましたが、実装は**音声の URL を配り、各端末が取りに行く**形です。

| メリット | 内容 |
|---|---|
| rtc-server 不要 | Mac / Windows ホストでも追加サービスなしで動作 |
| ホスト制約なし | mediasoup の C++ 拡張ビルドが不要 |
| 実装が単純 | Socket.IO では URL を配るだけ（各端末が音声を取りに行く） |
| 音量補正が柔軟 | Web Audio API GainNode で `<audio>.volume` の上限 1.0 を超える音量に対応（[#198](https://github.com/gamasenninn/tealus/issues/198)） |

## 本体の設計書

機能ごとの設計と、その判断の理由（実測・やめたこと・受け入れた穴）は本体リポジトリの `docs/` にあります。新しい機能に手を入れる前に、該当するものを読んでください。

| 設計書 | 内容 |
|---|---|
| [05_実装ノート_不変条件と落とし穴.md](https://github.com/gamasenninn/tealus/blob/main/docs/05_実装ノート_不変条件と落とし穴.md) | 壊してはいけない約束（`JWT_SECRET` の必須化・エラーの返し方など） |
| [06_ルームトリガー設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/06_ルームトリガー設計.md) | 条件で定型メッセージを投稿する（[ルームトリガーと見張り](../admin/automation.md)） |
| [07_投稿経路と付随処理.md](https://github.com/gamasenninn/tealus/blob/main/docs/07_投稿経路と付随処理.md) | 投稿の経路（socket / REST / bot / voice / LINE）と、投稿のあとに走る処理 |
| [08_会話モード設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/08_会話モード設計.md) | AI と音声で話す（[会話モード](../guide/advanced/voice-chat.md)） |
| [09_見張り設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/09_見張り設計.md) | 来るはずのものが来ないときに知らせる |
| [11_アプリの通行証.md](https://github.com/gamasenninn/tealus/blob/main/docs/11_アプリの通行証.md) | 部屋のアプリの前のベーシック認証を通行証で飛ばす・「Tealus でログイン」（[アプリの通行証](../admin/app-pass.md)） |
| [12_配達役設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/12_配達役設計.md) | `@cc-` の便を herdr の中のセッションへ中央から届ける（[配達役](agents.md#courier)） |
| [14_CCブリッジを本体へ.md](https://github.com/gamasenninn/tealus/blob/main/docs/14_CCブリッジを本体へ.md) | `@cc-` の受け付けを本体で持つ（v0.15.0 から設定によらず本体だけ。[受け付けは本体が持つ](agents.md#cc-intake)） |
| [15_部屋の直し例で補正する.md](https://github.com/gamasenninn/tealus/blob/main/docs/15_部屋の直し例で補正する.md) | 部屋の「人が直した例」を文字起こしの補正に載せる（[辞書](../admin/dictionary.md)） |
| [16_タスク一覧設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/16_タスク一覧設計.md) | 会話から AI がまとめた「人のやること」の一覧（[タスク一覧](../guide/advanced/tasks.md)） |
| [17_RLSを効かせる.md](https://github.com/gamasenninn/tealus/blob/main/docs/17_RLSを効かせる.md) | 部屋に入っていない人には DB が行を見せない（[RLS](#rls)、任意） |
| [18_ローカルハーネスLH設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/18_ローカルハーネスLH設計.md) | アシスタントを社内の手元の AI で動かすローカルハーネス（LH）。v0.16.0 で「外に出さない」部屋の札・`/lh`・`AGENT_LIGHT_BACKEND=lh`・シェルの箱・スキル・対話の CLI `lh`（既定は切ってある。[外に出さない部屋](../admin/agent.md#lh)） |
| [19_モニター画面設計.md](https://github.com/gamasenninn/tealus/blob/main/docs/19_モニター画面設計.md) | 入っている部屋の投稿が流れる壁の画面（[モニター画面](../guide/advanced/monitor.md)） |
