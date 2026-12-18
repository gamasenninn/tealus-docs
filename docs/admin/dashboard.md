# ダッシュボード

Tealus のシステムダッシュボード（`/system`）は、管理者がエージェントの設定やシステムの状態を管理するための画面です。

## アクセス

- URL: `/system` パスからアクセス
- 認証: 専用のログイン画面（「Tealus Dashboard システム管理（管理者専用）」）に、アプリと同じユーザーID・パスワードを入れます（admin ロール必須）

<figure markdown>
  ![「Tealus Dashboard システム管理（管理者専用）」のログイン画面。ユーザーID・パスワードの欄と「ログイン」](../images/screens/system-login.png){ .screenshot }
  <figcaption>/system のログイン画面</figcaption>
</figure>

## 管理画面は 2 つあります

!!! warning "★ `/system` と `/admin` は別の画面です"
    以前このページは、アクセスログ・ログビューアを `/system` の画面として書いていましたが、**誤りでした**。利用者・Webhook・辞書・アクセスログは、アプリ内の **`/admin`（管理ダッシュボード）** にあります。

| 画面 | 開き方 | 中身 |
|---|---|---|
| **システムダッシュボード**（`/system`） | URL で直接 | 概要 ／ エージェント管理・エージェント設定 ／ ルーム管理（ルームごとの設定） ／ モニタリング（リアルタイム・応答ログ・**サーバーログ**） |
| **管理ダッシュボード**（`/admin`） | アプリの下のタブ **「設定」 → 「管理ダッシュボード」**（v0.13.0 までのタブの名前は「プロフィール」） | ユーザー ／ Webhook ／ ポータル（ホームのリンク） ／ **アクセスログ** ／ **辞書育成** ／ **削除された投稿**（v0.12.0） ／ **AIの班**（v0.13.0） |

どちらも admin ロールが必要です。

### システムダッシュボード（`/system`）の画面 {#system}

左の帯に「**概要**」「**エージェント**」「**モニタリング**」の 3 つが並びます。

- **概要**: エージェント・ルーム・ユーザー・Webhook の数と、エージェントの応答の数（今日・今週・全部）・平均応答時間、ルーム別応答回数。★ ルームの数は、**ログインした人が入っている部屋の数**です（全体の数ではありません）
- **ルーム管理**（`/system/rooms`、アシスタントが入っている部屋と、ログインした人が入っている部屋の一覧と個別設定。全部の部屋ではありません）は左の帯にはありません。URL で直接開きます
- **モニタリング**: 「リアルタイム」（部屋ごとの AI の状態）・「応答ログ」・「サーバーログ」（agent-server の記録）のタブ

<figure markdown>
  ![システムダッシュボードの概要。左に 概要・エージェント・モニタリング の帯、右にエージェント 22・ルーム 1・ユーザー 42・Webhook 2 のカード、エージェント統計 (今日の応答・今週の応答・全応答数・平均応答時間)、ルーム別応答回数の表 (部屋の名前はぼかしてある)](../images/screens/system-overview.png){ .screenshot .wide }
  <figcaption>概要（部屋の名前はぼかしています。ルームの「1」は、撮った見本の口座が入っている部屋の数）</figcaption>
</figure>


<figure markdown>
  ![管理ダッシュボードの「ポータル」タブ。上に ユーザー・Webhook・ポータル・アクセスログ・辞書育成・削除された投稿・AIの班 のタブ、ポータルリンク管理の表に 社内ポータル (有効・通行証)・webトランシーバー・マニュアル、右上に「+ リンク追加」](../images/screens/admin-portal.png){ .screenshot .wide }
  <figcaption>管理ダッシュボード（`/admin`）の「ポータル」タブ。ここに足したリンクがホームのタブに並びます（URL はぼかしています）</figcaption>
</figure>

<figure markdown>
  ![モニタリングのリアルタイム。リアルタイム・応答ログ・サーバーログのタブ、部屋ごとのカードに状態 (idle) が出ている。見本-窓口業務 以外の部屋の名前はぼかしてある](../images/screens/system-monitor.png){ .screenshot .wide }
  <figcaption>モニタリングの「リアルタイム」（部屋ごとの AI の状態。見本の部屋以外はぼかしています）</figcaption>
</figure>

### アクセスログ（`/admin`、[#301](https://github.com/gamasenninn/tealus/issues/301)）

「**最終投稿 / 最終閲覧の集計ビュー**」です。user 単位の運用状況（最後にいつ post したか / 最後にいつ閲覧したか）を一覧化できます。

- 採用者が「ゲスト user の最終 access」を確認する運用に活用
- 将来の Audit log / 採用者保護 trap 分析の基盤として位置付け
- 行を押すと、その人の部屋ごとの内訳が開きます

<figure markdown>
  ![「アクセスログ」タブ。説明文の下に、表示名・権限・最終投稿・最終閲覧・最終アクティブの表 (見本の口座と BOT の行)](../images/screens/admin-access-log.png){ .screenshot .wide }
  <figcaption>アクセスログ（写真では見本の口座と BOT 以外の行を外しています）</figcaption>
</figure>

### AIの班（`/admin`、v0.13.0） {#courier}

**配達役**（`@cc-{班}` の便を、herdr の中で動く Claude Code のセッションに届ける別プロセス。本体 docs/12）が届けている班ごとの様子を並べます。システム管理者だけが見られ（`GET /api/admin/courier`）、開いているあいだ 10 秒ごとに読み直します。

| 列 | 中身 |
|---|---|
| 班 | 届け先の班の名前 |
| 状態 | 待っている ／ 作業中 ／ 確認待ち ／ 居ない ／ 渡せなかった ／ 保留 (配っていない) など |
| 新着 | まだ渡していない便の数 |
| この状態はいつから | その状態になった時刻 |

- 配達役の鼓動が 5 分以上来ていなければ、上にそう出ます（下の一覧は止まる前の様子です）
- 確認待ちの班には、行の下に開き方（`herdr` → その班 → 答える → Ctrl+B → q）が出ます。**Tealus からは答えられません**
- 確認待ちが 10 分続くと、[見張り](automation.md#watchdogs)が業務メモにも知らせます
- 配達役を使っていなければ「配達役の鼓動がまだありません」と出るだけです
- 配達役が何台かあるとき（別のマシンの配達役など）は、**配達役ごとに表が分かれ**、それぞれの「最後の鼓動」が上に出ます

<figure markdown>
  ![「AIの班」タブ。「バックアップマシン班 の最後の鼓動」の下に dbbackup の行、「配達役 の最後の鼓動」の下に lp・docs (作業中)・hks-ec・kairos・tealus・organon・support・ontology の行。列は 班・状態・新着・この状態はいつから](../images/screens/admin-courier.png){ .screenshot .wide }
  <figcaption>AIの班（配達役ごとに表が分かれる）</figcaption>
</figure>

## エージェント管理

### エージェント一覧

登録済みのエージェント（Botユーザー）が一覧表示されます。

| 表示項目 | 説明 |
|---|---|
| 表示名 | エージェントの表示名 |
| ユーザーID | ログインに使う ID |
| 状態 | 有効/無効バッジ |
| 作成日 | 登録日 |
| ルーム設定 | 「ルーム N」（そのエージェントが入っている部屋の数）を押すと部屋の一覧へ。入っていなければ「ルームなし」 |

右上の「グローバル設定」ボタンから、全エージェント共通の設定を開きます。タブは「**基本設定**」（道具の有効/無効・制限値 = `settings.json`、システムプロンプト = `config/system_prompt.md`）・「**MCP設定**」（`mcp_config.json`）・「**環境変数**」（agent-server の環境変数。**見るだけ**で、変えるときは `agent-server/.env` を直接編集）の 3 つです。

<figure markdown>
  ![エージェント管理の一覧。表示名・ユーザーID・状態・作成日・ルーム設定の列。アシスタントの行に「ルーム 39」のボタン、ほかは「ルームなし」。右上に「グローバル設定」](../images/screens/system-agents.png){ .screenshot .wide }
  <figcaption>エージェントの一覧</figcaption>
</figure>

<figure markdown>
  ![エージェント設定 (グローバル設定) の基本設定タブ。Tavily 検索・Code Interpreter・画像生成・ファイルシステムの切り替えが灰色で、「どの経路からも読まれていません」「今の AI (Light v2) は読みません」と理由が出ている。制限値の Max Turns・コンテキストメッセージ数も灰色](../images/screens/system-agent-settings.png){ .screenshot .wide }
  <figcaption>グローバル設定の「基本設定」。今の AI が読まない項目は灰色で、理由が出ます</figcaption>
</figure>

!!! note "今の AI（Light v2）が読まない項目はグレーアウトされます（[#590](https://github.com/gamasenninn/tealus/issues/590)）"
    グローバルの「エージェント設定」画面（道具の有効/無効・Max Turns など）では、今の AI の経路で読まれない項目が消されずに灰色になり、理由が出ます。保存はすぐに反映され、再起動が要るのはグローバルの MCP 設定だけです。ルーム個別設定の保存は次の投稿から反映されます。

### ルーム一覧

エージェントごとに、参加しているルームの一覧が表示されます。

| 表示項目 | 説明 |
|---|---|
| ルーム名 | トークルーム名 |
| タイプ | direct（1:1）/ group |
| メンバー数 | 参加メンバー数 |
| 応答モード | auto（自動）/ all（全応答）/ mention（メンションのみ）/ off |
| 設定 | ルーム個別設定への歯車アイコン |

<figure markdown>
  ![「アシスタント のルーム設定」の一覧。ルーム名 (見本-窓口業務 以外はぼかしてある)・タイプ (direct / group)・メンバー数・応答モード (auto / mention)・設定の歯車](../images/screens/system-agent-rooms.png){ .screenshot .wide }
  <figcaption>アシスタントの部屋の一覧（見本の部屋以外の名前はぼかしています）</figcaption>
</figure>

### ルーム個別設定

各ルームに対して4つのタブで設定を管理します。

#### 基本設定タブ

| 設定項目 | 説明 |
|---|---|
| エージェント有効/無効 | ルームでのエージェント応答の有効/無効 |
| 応答モード | 自動（1:1 は全応答、グループはメンションのみ）/ 全応答 / メンションのみ / OFF |
| 読み上げエンジン ／ 声 | 部屋ごとのエンジン（Aivis / OpenAI / Gemini）と声（v0.10.0 [#444](https://github.com/gamasenninn/tealus/issues/444)）。鍵が未設定のエンジンは選べず、`TTS_PROVIDER` が `browser` / `none` なら効かない旨が出る。アプリ内の ≡ → ルーム設定でも同じ設定ができる |

<figure markdown>
  ![「見本-窓口業務 の設定」の基本設定タブ。上に 基本設定・Light プロンプト・Deep プロンプト・MCP設定 のタブ、エージェントの有効/無効の切り替え、応答モード (自動・全応答・メンションのみ・OFF、自動に印)、読み上げ (読み上げエンジン・声)](../images/screens/system-room-settings.png){ .screenshot .wide }
  <figcaption>ルーム個別設定の「基本設定」（見本の部屋）</figcaption>
</figure>

#### Light プロンプトタブ

Light Agent に対する追加指示をテキストエリアで編集します。ルームごとにエージェントの性格や応答スタイルをカスタマイズできます。

#### Deep プロンプトタブ

Deep Agent（Claude Code）のシステムプロンプト（`CLAUDE.md`）を編集します。

#### MCP設定タブ

ルーム固有の MCP サーバー設定を JSON で直接入力します。★ **書き込めるのはシステム管理者だけ**です（v0.12.0。設定に起動するコマンドを書けるため）。部屋の管理者は読むことだけできます。部屋の設定に `tealus` を書いても、本体が組み立てた tealus の道具が優先されます。

!!! note "設定の置き場（v0.12.0〜）"
    タブごとの保存先は `<AGENT_WORKSPACE_ROOT>/_room-configs/<agentId>/<roomId>/` の中の、基本設定 = `room_settings.json`・Light プロンプト = `light_prompt.md`・Deep プロンプト = `CLAUDE.md`・MCP設定 = `mcp_config.json` です（AI が書ける作業場所の外）。古い置き場（作業場所の中）のファイルは、agent-server の起動のときに 1 度だけ移ります。

!!! danger "★ 道具が使う鍵は `env` に明示してください（v0.11.0〜）"
    道具（MCP サーバー）は agent-server の環境変数を**受け継がなくなりました**（[#573](https://github.com/gamasenninn/tealus/issues/573)）。以前は書かなくても動いていた API キーや DSN が届かなくなっているので、`env` に `${VAR}` で書いてください。npx で起動する道具は**版を固定**してください（[#577](https://github.com/gamasenninn/tealus/issues/577)）。詳細は [AIエージェント設定 > MCP設定](agent.md#mcp-settings) を参照してください。

## 技術仕様

ダッシュボードは `tealus/dashboard/` にReact + Viteで実装された独立したSPAです。PC向けの設計で、Tealus Server から `/system` パスで静的配信されます。
