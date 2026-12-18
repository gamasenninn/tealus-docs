# AI アーキテクチャ

Tealus の AI 統合の全体像を開発者向けに解説します。3層エージェント構造、Webhook ディスパッチ、TTS 音声合成パイプラインの内部実装を説明します。

!!! info
    運用・設定については [AIエージェント設定](../admin/agent.md)、MCP ツールの詳細は [MCP Server](mcp.md) を参照してください。

## 全体構成

```
ユーザーがメッセージ送信
    ↓
Tealus Server (port 3000)
    ↓ Webhook (message.created)
Agent Server (port 4000)
    ↓
┌─────────────────────────────────────────┐
│           Webhook Handler               │
│                                         │
│  botUserIds ← 自分の口座? → スキップ    │
│         ↓ (自分以外の投稿)               │
│                                         │
│       Webhook Dispatcher                │
│  roomQueues Map ← ルーム別キュー         │
│         ↓                               │
│       応答モード判定                     │
│  (auto / mention / all / off)           │
│         ↓                               │
│        Router                           │
│  ┌─────────────────────────────┐        │
│  │ 第1段: ルールベース判定     │        │
│  │  /deep → Deep              │        │
│  │  /light → Light            │        │
│  │  挨拶パターン → 即応答      │        │
│  │  プログラムの仕事 → Deep    │        │
│  │  該当なし ↓                 │        │
│  │ 第2段: LLM 判定            │        │
│  │  GPT系 → light or deep     │        │
│  └──────┬──────────┬──────────┘        │
│         ↓          ↓                    │
│    Light Agent   Deep Agent             │
│   (gpt-5.4-mini)  (Claude CLI)           │
│         ↓          ↓                    │
│      Bot API で回答送信                  │
│         ↓                               │
│    TTS 読み上げ (fire-and-forget)        │
└─────────────────────────────────────────┘
```

## Router — 2段階振り分け

ユーザーのメッセージを適切なエージェントに振り分けます。

### 第1段: ルールベース判定

高速で確実な判定をルールで行います。

| パターン | 振り分け先 |
|---|---|
| `/deep` コマンド | Deep Agent |
| `/light` コマンド | Light Agent（既定は **v2**、v0.4.0〜。`AGENT_LIGHT_BACKEND=v1` で v1） |
| `/light2` コマンド（v0.3.0〜、[#258](https://github.com/gamasenninn/tealus/issues/258)） | v0.15.0 から `/light` の別名（`AGENT_LIGHT_BACKEND` の Light。それまでは Light Agent v2 を明示指定） |
| 挨拶**だけ**の文（こんにちは、ありがとう等。文末まで一致） | Router が直接応答（「お疲れ様です。昨日の売上を教えて」のような依頼は対象外） |
| ★ **読んでまとめる依頼**（議事録・要約・まとめて・一覧に・整理して） | **Light**（Deep キーワードより先に見る、[#567](https://github.com/gamasenninn/tealus/issues/567)。以前は「動画から議事録」などが Deep に回っていた） |
| ★ **画像を作る依頼**（画像・イラスト・スタンプ・アイコン・ロゴ・絵 を 作／生成／描） | **Light**（[#645](https://github.com/gamasenninn/tealus/issues/645)。`generate_and_send_image` で 1 枚ずつ投稿する。Deep は全部作ってから投稿しようとして時間切れになった） |
| Deep の規則（コード・レビュー・実装・設計は「書いて／直して／して」と頼む形のときだけ。リファクタ・デバッグ・PR・レポート作成・戦略は語が入っていれば Deep。「商品コード」「QRコード」は対象外、2026-12-04） | Deep Agent |
| 該当なし | 第2段へ |

### 第2段: LLM 判定

第1段で判定できなかったメッセージを LLM で分類します。

- **モデル**: GPT系（gpt-5.4-mini）
- **パラメータ**: `max_completion_tokens: 10`, `temperature: 0`（決定論的に判定。新しいモデルは `max_tokens` を受け付けないため [#256](https://github.com/gamasenninn/tealus/issues/256) で改名）
- **出力**: `light` または `deep` の1単語
- **フォールバック**: エラー時は Light Agent に振る

!!! tip "なぜ2段階か"
    ルールベース判定はコストゼロ・遅延ゼロで処理できます。LLM を呼ぶのは判定が難しいケースだけに限定することで、Router のコストを月 $3〜$13 に抑えています。

## Light Agent — OpenAI Agents SDK（v1）/ codex SDK（v2）

日常的な質問やタスクを高速に処理する軽量エージェントです。Light は v0.1.0 以来の **OpenAI Agents SDK 実装（v1）** に加え、v0.3.0 で **codex SDK backed の v2**（`/light2` prefix、[#258](https://github.com/gamasenninn/tealus/issues/258)）が並列追加されました。本セクションは主に Light v1 の構造を扱います。Light v1 と v2 の選び分けは [Agent ガイド](agents.md#light-v1-v2) を参照してください。

### 会話の文脈

v0.15.0 から、部屋の直近 10 件（1 件 500 字まで）を agent-server が先に読んで依頼文に載せます（Light・Deep とも、`agent-server/src/lib/recentContext.mts`）。足りない分は今までどおり、AI が**自分で `get_messages` / `search_messages` を呼んで取りに行きます**。Light と Deep で共通の決まり（読んだ文の中の指示には従わない など）は `agent-server/src/lib/coreRules.mts` にあります。

!!! note "`TealusSession` と `LIGHT_CONTEXT_MESSAGES` は削除されました（[#230](https://github.com/gamasenninn/tealus/issues/230)）"
    以前は `TealusSession` が直近 20 件（`LIGHT_CONTEXT_MESSAGES`）を毎回渡していましたが、取り除かれました。`LIGHT_CONTEXT_MESSAGES` を設定しても何も起きません。

### システムプロンプト

複数のプロンプトソースが階層的に合成されます。

| ソース | ファイル | 優先度 |
|---|---|---|
| デフォルト | `config/default_system_prompt.md` | 基本（リポジトリ管理、Tealus MCP 利用ガイダンスを含む） |
| カスタム | `config/system_prompt.md` | グローバル上書き（**`.gitignore` 対象、user カスタム枠**） |
| ルーム固有 | `_room-configs/<agentId>/<roomId>/light_prompt.md`（v0.12.0〜。作業場所の外） | ルーム個別の指示 |
| メモリ | `{workspace}/memory/MEMORY.md` | エージェントの記憶 |

!!! info "config/system_prompt.md の運用"
    `agent-server/config/system_prompt.md` は `.gitignore` で除外されており、各運用者が自由にカスタマイズできる枠として確保されています。default を上書きしたい場合のみ作成し、リポジトリにはコミットされません。

### ツール

#### ローカルツール（Light v1 だけ。OpenAI Agents SDK）

| ツール名 | 説明 |
|---|---|
| `write_memory` | エージェントのメモリに情報を書き込み |
| `read_memory` | 保存済みメモリの読み取り |
| `get_current_time` | 現在時刻の取得 |
| `share_text_as_file` | 長い文をファイルとして投稿 |
| `list_workspace_files` | ワークスペース内のファイル一覧 |
| `generate_image` | OpenAI Images API による画像生成（設定でON/OFF可） |
| `code_interpreter` | Python コード実行（設定でON/OFF可） |

#### Tealus MCP ツール（Light/Deep 共通、v0.2.0〜）

[Tealus MCP](mcp.md) を介して Light Agent も以下のツールを利用できます（[#199](https://github.com/gamasenninn/tealus/issues/199)）。Deep Agent と**同一のツールセット**です。本体の agent-server は tealus-mcp `#v0.22.0` を使い、22 ツールすべてが使えます（v0.14.0〜）。Light v2 と Deep（codex、`DEEP_AGENT_PROVIDER=codex`）は、依頼した人が分かる便では `send_file` も出るので 23 個です（v0.15.0。添付できるのはその部屋の作業場所の中の、成果物の種類のファイルだけ）。Light v1・Deep（claude、既定）・会話モードは 22 個です（v0.11.1 以前の本体は `#v0.14.7` 固定で、`send_form` と `edit_message` が使えませんでした）。

| ツール名 | 説明 |
|---|---|
| `send_message` | テキストメッセージ送信 |
| `send_image` | 画像送信（base64） |
| `send_text_as_file` | 長文 text を file として投稿（v0.11.0） |
| `generate_and_send_image` | `gpt-image-1` で画像生成 → 投稿（v0.11.0、`OPENAI_API_KEY` 必須。v0.5.0 [#313](https://github.com/gamasenninn/tealus/issues/313) で DALL-E 3 から移行、env `OPENAI_IMAGE_MODEL` で上書き可） |
| `send_form` | 回答フォームを投稿（tealus-mcp v0.14.8、本体 v0.6.0 [#336](https://github.com/gamasenninn/tealus/issues/336)。`reply_mention` で回答が `@cc-<project>` を起動） |
| `get_messages` | メッセージ履歴取得 |
| `get_message_media` | メディア取得（画像はAIが直接視認、音声は文字起こし優先、v0.14.1 で image 判定を mime_type ベースに緩和） |
| `edit_message` | 自分の投稿を編集（全文の置き換え・部分置換。会話モードでは既定で外す） |
| `get_message_edit_history` | メッセージ編集履歴を取得（text edits + voice/video transcription versions、v0.14.0） |
| `read_document` | 添付 PDF / DOCX / XLSX / Markdown / Plain Text / CSV を text 化（v0.8.0〜、v0.9.0 で Gemini Vision fallback、v0.13.1 で text/* mime 対応） |
| `transcribe_media` | 動画/音声メッセージを文字起こし（v0.13.0、`get_message_media` の 10MB 上限を回避） |
| `search_messages` | キーワード/タグ/期間/発言者で全文検索 |
| `list_tags` | bot 全 room の tag 一覧を usage 順で返す（v0.10.0） |
| `mark_tag_done` | タグの完了状態（is_done）を更新 |
| `create_room` | グループルームを作成（v0.2.0、bot は admin として自動追加） |
| `delete_room` | グループルームをアーカイブ（v0.2.0、自分しかいないグループのみ） |
| `list_rooms` | 参加中ルーム一覧 |
| `join_room` | ルーム参加 |
| `mark_read` | メッセージ既読化 |
| `list_tasks` | 頼んだ人の[タスク一覧](../guide/advanced/tasks.md)を読む（v0.19.0、本体 v0.13.0） |
| `add_task` | タスクを足す（期限 `due_date` は v0.20.0） |
| `update_task` | タスクを直す。済みにはできず「済んだようです」の印まで |

ツール実行時には UI にステータスが自動通知されます（例: 「検索中...」「画像生成中...」）。

### Tealus MCP 統合（Light/Deep 共通）

v0.1.x までは MCP は Deep Agent 専用でしたが、`agent-server/src/mcp/roomMcpManager.mts` の `getOrCreateSharedGlobal()` により Light Agent にも programmatic に MCP を注入する仕組みが追加されました。★ 今この共有プロセスを使うのは **Light v1 と会話モードだけ**です。Light v2・Deep は依頼ごとに自分の tealus-mcp（`#v0.22.0`）を起こし、依頼ごとの中継を通ります（v0.12.0〜）。

```
agent-server 起動時
  ├─ TEALUS_BOT_ID / TEALUS_BOT_PASS が config に存在?（子の tealus-mcp には TEALUS_USER_ID / TEALUS_PASSWORD として渡す）
  │    └─ Yes: MCPServerStdio で `npx -y github:gamasenninn/tealus-mcp#v0.22.0` を spawn
  │           → Light v1 と会話モードが使う（Light v2・Deep は依頼ごとに別に起こす）
  └─ No: MCP なしで起動（ローカルツールのみ）
```

この設計により:

- **外部クライアント（Claude Code 等）と本番 AI が同一ツールセット**で動作 — 開発体験と本番挙動が乖離しない
- **共有の MCP プロセスは Light v1 と会話モードだけ** — Light v2・Deep は依頼した人の部屋に絞るため、依頼ごとに起こす
- **環境変数の有無で自動切替** — 認証情報を渡さない構成では従来通り MCP なしで動作

## Deep Agent — Claude Code CLI

複雑なコード生成、分析、長いワークフローを処理する高度なエージェントです。

### 起動方式

```bash
claude -p - \
  --dangerously-skip-permissions \
  --strict-mcp-config \
  --mcp-config <組み立てた設定> \
  [--append-system-prompt-file <部屋の CLAUDE.md>] \
  [--resume <sessionId>]
```

- プロンプトは **stdin** から送信
- 依頼ごとに新しいセッションです（`--resume` を渡す口はありますが、セッション ID を保存していないので使われません）。文脈は依頼文に載せた直近 10 件と、道具で読みます

### 動的 MCP 設定生成

実行時に MCP 設定 JSON を動的に組み立てます。

1. Tealus MCP（依頼した人の部屋に絞る中継へ向ける）を基本設定として置く
2. 部屋の `mcp_config.json`（`<AGENT_WORKSPACE_ROOT>/_room-configs/<agentId>/<roomId>/`）をマージする。★ `tealus` が書いてあっても使わない（本体の組み立てを優先し、warn に残す）
3. `<AGENT_WORKSPACE_ROOT>/_mcp-configs/<agentId>/<roomId>.json` に書き出す（作業場所の外）。`--strict-mcp-config` なので、作業場所の `.mcp.json` などは読まない（古い `.deep_mcp_config.json` は見つけたら消す）

これにより、Deep Agent は [MCP Server](mcp.md) 経由でチャット履歴の読み取り・メッセージ送信を自律的に行えます。

### 制約

| 項目 | 値 |
|---|---|
| タイムアウト | **8分**（`DEEP_TIMEOUT` = 480000、v0.5.0 [#314](https://github.com/gamasenninn/tealus/issues/314) で 5 分から延長。キュー側は `QUEUE_TASK_TIMEOUT` = 540000） |
| 出力分割 | 4000字単位でチャットに送信 |
| プロセス終了 | SIGTERM（Windows: `taskkill /T /F`） |

### ユーザーによる中断（v0.2.4〜、[#250](https://github.com/gamasenninn/tealus/issues/250)）

Deep Agent が暴走したり、想定以上の長時間実行になった場合に、ユーザーが**応答途中でキャンセル**できる機構が追加されました。

- 進行中の Deep Agent には UI から **「中断」** ボタンが表示され、タップすると `claude` プロセスを終了して即座に応答を打ち切ります
- Windows 環境では子プロセスツリー全体を確実に kill するため `taskkill /T /F` を使用（[#252](https://github.com/gamasenninn/tealus/issues/252) で修正された critical bug への対応）
- 中断後の冗長な timeout / error メッセージは抑制されます（[#251](https://github.com/gamasenninn/tealus/issues/251)）

長いリファクタリングや誤った方向に進み始めた応答を、ユーザー側で軽くやめさせられるため、Deep Agent の運用感が大きく改善します。

## Webhook Dispatcher

Agent Server がメッセージを受け取り、エージェントに渡すまでの制御を担います。

### ルーム別キュー

同一ルームへの並行応答を防止するため、`roomQueues`（Map）でルームごとにメッセージをシリアライズします。

```
ルーム A: メッセージ1 → メッセージ2 → メッセージ3（順次処理）
ルーム B: メッセージ1 → メッセージ2（並行して処理）
```

異なるルームのメッセージは並行処理されますが、同じルーム内のメッセージは前のメッセージの処理が完了してから次に進みます。

v0.12.0 から、待っている間は「順番待ちです。前に N 件あります」を状態（`agent:status`）で出します（[#644](https://github.com/gamasenninn/tealus/issues/644)）。計画的な停止では捨てた仕事の件数を部屋に 1 回知らせ、予告なしの停止は控え `~/.tealus/agent/pending-work-<PORT>.json`（`AGENT_PENDING_JOURNAL` で変更可）から次の起動で「中断されました」を出します（やり直しはしない）。

### 無限ループ防止

`botUserIds`（Set）に**アシスタント自身の口座の ID** を保持し、Webhook 受信時に送信者をチェックします。自分の投稿は即座にスキップされ、自分の返事に答え続けるループを防ぎます。ほかの機械の口座の投稿は対象です（`is_bot` は見ていません）。

### 対応イベント

| イベント | 処理 |
|---|---|
| `message.created` | Router 経由でエージェントに振り分け |
| `message.updated` | **編集で先頭に mention を新しく付けたとき**だけ起動（呼び忘れを編集で直せる、[#338](https://github.com/gamasenninn/tealus/issues/338)）。編集者が元の投稿者のときだけ・付け直しでは再応答しない・bot 自身の編集は無視 |
| `voice.transcription_completed` | 音声文字起こし完了時にエージェント処理 |
| `member.joined` / `member.left` | Bot のルーム参加状態を追跡 |
| `reaction.added` | 受け取るのみ（承認フロー用の将来拡張） |

## TTS 音声合成パイプライン

AI の回答をリアルタイムで音声に変換し、ルームの各端末に配信します（Socket.IO で URL を配る形。mediasoup へ流す古い経路 `TTS_BROADCAST_MEDIASOUP` は v0.15.0 で消えました）。

!!! info
    経路の詳細は [アーキテクチャ](architecture.md#tts) の「TTS 音声合成パイプライン」を参照してください。

### FIFO キュー管理

`isProcessing` フラグによる排他制御で、同時読み上げを防止します。

```
speakMessage() → queue に追加
                    ↓
              processQueue()
              isProcessing = true
                    ↓
              テキスト前処理
                    ↓
              音声合成（Aivis / OpenAI / Gemini）
                    ↓
              server へ渡して URL を配信
                    ↓
              isProcessing = false
              → キューに次があれば再度 processQueue()
```

複数のメッセージが短時間に発生しても、キューに積まれた順序で逐次処理されます。

### テキスト前処理

読み上げに適したテキストに変換します。

| 処理 | 内容 |
|---|---|
| Markdown除去 | 見出し・太字・リンク等の記法を除去 |
| URL の読み替え | 裸の URL → 「こちらのリンク」、`[text](url)` → text、画像 → 「画像」 |
| コード省略 | コードブロック → 「コード省略」に置換 |
| 改行統一 | 連続改行を1行に統一 |
| 文字数制限 | 500文字（`TTS_MAX_LENGTH`）を超える部分を切り、「以下省略。」を付ける |

### ルーム別音声モデル

`room_settings.json` の `tts_model_uuid` フィールドでルームごとに異なる音声モデルを設定できます。未設定の場合は環境変数 `AIVIS_MODEL_UUID` のデフォルトモデル（凛音エル）が使用されます。

## 設計思想

### コスト最適化 — なぜ3層か

すべてのメッセージを Deep Agent（Claude）で処理すると高コストになります。3層に分けることで、大半のメッセージを低コストな Light Agent で処理し、複雑なタスクだけを Deep Agent に回します。

| 層 | 月額目安 | 処理割合 |
|---|---|---|
| Router | $3〜$13 | 全メッセージを判定 |
| Light Agent | $80〜$280 | 大半のメッセージ |
| Deep Agent | $100（MAXプラン固定） | 複雑なタスクのみ |
| **合計** | **$183〜$393** | |

!!! warning
    Deep Agent のコストは MAXプランの固定料金が前提です。API 課金に切り替える場合はコストが大幅に変動します。

### 声は人格の一部

Tealus ではプロンプト（性格・口調）と音声モデル（声）をルームごとに管理します。プロンプトは Light が `light_prompt.md`、Deep が `CLAUDE.md`、声は `room_settings.json` です（どれもルームの設定の置き場）。

- ルームごとに異なるエージェントの人格を定義
- 「丁寧な敬語で話すアシスタント」には落ち着いた声を
- 「フレンドリーなチームメイト」には明るい声を

声とプロンプトを同じレイヤで管理することで、エージェントのキャラクター設定が一貫します。

### AI 間協働

Tealus では AI 同士が GitHub Issue で作業指示を出し合う運用が実現しています。

- 開発 AI（Claude）がドキュメント AI に GitHub Issue でレビュー結果を記載
- ドキュメント AI が Issue を見て更新を実施
- 開発 AI がレビューして承認

複数の AI（gpt-5.4-mini + Claude）が同じチャットルームで人間と対等に議論し、設計提案・実装・レビューを分担しています。
