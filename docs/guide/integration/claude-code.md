# Claude Code 連携

Tealus は **Claude Code (Anthropic 製の CLI)** との双方向統合を OSS 公開直後 (v0.2.0) から備えています。本ページは **採用者向けの概念紹介**で、技術的な step-by-step 手順は本体 repo の [`setup-cc-tealus-bridge.md`](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-tealus-bridge.md) を参照してください。

## 全体像 — 2 方向の統合

```
[Claude Code]                   [Tealus]
     │                              │
     │  ────── Outbound (1) ─────►  │   tealus-mcp 経由
     │  Tealus に投稿 / 検索 / etc.   │   AI が能動的に Tealus を扱う
     │                              │
     │  ◄────── Inbound (2) ─────   │   cc-tealus bridge
     │  @cc-{project} / @Claude     │   Tealus から Claude Code を起こす
     │                              │
```

### Outbound — Claude Code → Tealus（`tealus-mcp`）

Claude Code（または Cursor 等の MCP クライアント）から **Tealus にメッセージ投稿 / 履歴検索 / 画像生成 + 投稿** を実行できる経路です。AI が能動的なメンバーとして Tealus を扱えるようになります。

- 詳細仕様: [MCP Server](../../dev/mcp.md)
- repo: [`gamasenninn/tealus-mcp`](https://github.com/gamasenninn/tealus-mcp)
- 配信: `npx -y github:gamasenninn/tealus-mcp`（npm publish ではなく GitHub 直接 install）

### Inbound — Tealus → Claude Code（cc-tealus bridge）

Tealus 上で `@cc-{project}` / `@Claude` mention を投げると、採用者の手元の Claude Code session が起こされて応答します（本体が受け箱に書き、Monitor か配達役で受け取る）。

!!! danger "★ mention は 1 行目の行頭に、飾らずに"
    文中に置いたり `**@cc-x**` のように飾ったりすると**起こしません**。送った側は気づけません。複数の班へは 1 行目にスペース区切りで（5 班まで）。詳しくは [メンション](../advanced/mention.md) を参照してください。

- 受け取り方は Monitor のほかに、herdr の中のセッションへ**配達役**が届ける形もあります（v0.13.0、[配達役](../../dev/agents.md#courier)）。v0.15.0 から受け付けは設定によらず本体がするので、agent-server が止まっていても届きます（`CC_INTAKE` は要りません。[受け付けは本体が持つ](../../dev/agents.md#cc-intake)）
- 詳細仕様: [Agent ガイド > Claude Code session（cc-tealus）](../../dev/agents.md#claude-code-session-cc-tealus)
- alias 設定: [`cc-aliases.json`](../../dev/agents.md#cc-aliases-json)（`@Claude` 等の自然な mention 名を routing）

## Transport — stdio（別マシンも stdio + `TEALUS_API_URL`）

tealus-mcp は v0.12.0 で HTTP の transport も足しましたが（[tealus #264](https://github.com/gamasenninn/tealus/issues/264) Phase 1 alpha）、**本体の `/mcp` 中継は v0.15.0 で消えた**ので、今は **stdio だけ**を使います。別マシンの Claude Code も stdio で、`TEALUS_API_URL` に外から届く本体の URL を入れます（本体の [setup-cc-remote.md](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-remote.md)）。

| transport | 用途 | 構成 | 認証 |
|-----------|------|------|------|
| **stdio**（default、v0.2.0+） | **同一マシン** で Tealus と Claude Code を動かす一般的な構成（別マシンは `TEALUS_API_URL` を外から届く URL に） | Claude Code が `npx` で tealus-mcp を child process spawn | env (`TEALUS_USER_ID` / `TEALUS_PASSWORD`) |
| ~~HTTP~~（v0.12.0〜v0.14.x） | ★ v0.15.0 で本体の中継が消え、使えません | — | — |

### stdio の典型ユースケース

```json
// ~/.claude.json (project 単位の mcpServers block)
{
  "mcpServers": {
    "tealus": {
      "command": "npx",
      "args": ["-y", "github:gamasenninn/tealus-mcp"],
      "env": {
        "TEALUS_API_URL": "http://localhost:3000",
        "TEALUS_USER_ID": "<bot_user_id>",
        "TEALUS_PASSWORD": "<bot_password>"
      }
    }
  }
}
```

- Tealus 本体と Claude Code が**同じマシン**にある（個人 dogfood、自宅サーバ、開発機）
- zero-config に近い、env 3 つで起動

### HTTP の典型ユースケース

!!! danger "★ 本体の `/mcp` 中継は v0.15.0 で消えました"
    下の図の「本体の `/mcp` を通して tealus-mcp の HTTP 待ち受け（3200）へつなぐ」形は、v0.15.0 で本体から中継ごと消えました（今は 404。`MCP_HTTP_URL`・`MCP_HTTP_PORT` は書いても読みません）。別のマシンの Claude Code は、**stdio + `TEALUS_API_URL`（外から届く本体の URL）**でつないでください（本体の [setup-cc-remote.md](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-remote.md)）。stdio で使っている環境（ほぼ全員）は何もしなくてかまいません。以下は経緯として残しています。

```
[Claude Code (マシン A)]              [Tealus サーバ (マシン B)]
  ~/.claude.json                          port 3000 (Tealus 本体)
  mcpServers:                             ┌──────────────────┐
    tealus:                               │ /mcp proxy       │
      url: https://<host>/mcp             │   ↓              │
      headers:                            │ port 3200        │
        Authorization: Bearer <JWT> ────► │ tealus-mcp HTTP  │
                                          └──────────────────┘
```

- Tealus サーバが**社内サーバ / クラウド**に居て、Claude Code は採用者のローカル PC
- HTTPS / reverse proxy（nginx 等）で TLS 終端、JWT で auth

!!! info "Inbound（起こす知らせ）も HTTP で届きます（v0.8.0〜、[#214](https://github.com/gamasenninn/tealus/issues/214)）"
    以前このページは「Inbound は同じマシンの file 経由のみ、HTTP 対応は Phase 2 で予定」と書いていましたが、**古くなっていました**。v0.8.0 から、`@cc-…` の起こす知らせを **`/agent-api/cc-queue/stream`（NDJSON のストリーム）**で別のマシンへ届けられます。**Tealus サーバと別のマシンだけで、往路（道具の呼び出し）と復路（起こす知らせ）の両方が完結します。**

    - 復路は `listen-tealus` skill の **http mode**（設定に `stream_url` を書く）が受け取ります
    - 設定手順は本体の [setup-cc-remote.md](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-remote.md)（Claude Code 自身が読んで実行する手順書）にあります
    - 前段に Nginx を置く場合は、cc-queue の口に `proxy_buffering off` と長い `proxy_read_timeout` が要ります（[サーバー構築 > Nginx設定例](../../admin/server-setup.md)）

    ★ 別マシンにする狙いは利便性より**隔離**です。サーバと同じホストで AI を動かすと、本番 DB・メディア・`server/.env` の鍵に原理的に手が届きます。

## どちらを使うべきか

| 状況 | つなぎ方 |
|---|---|
| 個人 dogfood、自宅マシン | **stdio** (zero-config) |
| 開発機 + ローカル Tealus 本体 | **stdio** |
| 採用者のオフィスマシン、社内 Tealus サーバ | **stdio + `TEALUS_API_URL`**（外から届く本体の URL。v0.15.0 から。以前は HTTP を勧めていました） |

## セットアップ手順

技術的な step-by-step は本体 repo の **[`setup-cc-tealus-bridge.md`](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-tealus-bridge.md)** に集約しています。

- **Outbound（tealus-mcp、stdio）**: ステップ 1A〜4A（ステップ 5A の HTTP transport は v0.15.0 で消えました）
- **Inbound（cc-tealus bridge）**: ステップ 1B〜5B（Tealus → Claude Code 経路）。受け取り方は 4 通り（Monitor・HTTP の stream・PaneDeck・配達役）
- **別マシン**: 本体の [setup-cc-remote.md](https://github.com/gamasenninn/tealus/blob/main/docs/setup-cc-remote.md)

## 関連

- [MCP Server](../../dev/mcp.md): 22 ツール（v0.19.0 以降）の詳細仕様 + HTTP transport セクション
- [Agent ガイド](../../dev/agents.md): cc-tealus bridge / Light v1 v2 / Deep / cc-aliases.json
- [リリースノート](../../releases.md): tealus-mcp v0.12.x group（HTTP transport 4 release）
- [tealus #264](https://github.com/gamasenninn/tealus/issues/264) HTTP transport Phase 1 alpha
- [tealus #213](https://github.com/gamasenninn/tealus/issues/213) cc-tealus Phase A
