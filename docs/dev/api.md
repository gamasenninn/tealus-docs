# API リファレンス

本体（server）の API の一覧です。認証が必要なエンドポイントは `Authorization: Bearer <JWT>` ヘッダが必要です。`@cc-` の受け箱の口（`/agent-api/cc-queue/*`）は [Agent ガイド > 受け付けは本体が持つ](agents.md#cc-intake)、LINE の webhook は [LINE Bridge 連携](../guide/integration/line-bridge.md) を見てください。

## 共通仕様

### エラーレスポンス

エラーレスポンスは以下の JSON 形式で返されます。

```json
{ "error": "エラーメッセージ" }
```

- ★ **想定外の失敗（500）は、決まった文だけを返します**（[#603](https://github.com/gamasenninn/tealus/issues/603)）。中身（スタック・本体の中のパス）は返さず、サーバーの記録にだけ残します。`NODE_ENV` に関係ありません。状態の番号を持つ失敗（本文が大きすぎる 413・JSON が壊れている 400 など）は番号を保ち、本文は「リクエストを受け付けられませんでした」です
- ★ **ID の形が正しくないと 400** です（[#543](https://github.com/gamasenninn/tealus/issues/543)）。以前は 500 になっていました。本文は「ID「…」の形が正しくありません。ID は省略せずに、36 文字のまま渡してください。」で、**途中で切った ID を渡した AI が自分で気づける**ようにしてあります
- ★ **本文は 5 万字まで**です（投稿・編集・bot・socket。超えると 400。v0.12.0）
- 部屋のアプリ・ホームのリンク・リンクの下見の画像・webhook の宛先は **http / https の URL だけ**です（v0.12.0）

### 鍵の延長（v0.12.0）

残りが半分を切った鍵で要求が通ると、応答のヘッダー **`X-Refreshed-Token`** に新しい鍵を返します（最初のログインから 30 日まで）。延ばさない応答には空の値が付きます。画面は「今の鍵と同じ人で、期限が今より後」の鍵だけを差し替えます。API を直接叩く機械は読まなくても今までどおり動きます（7 日で切れたら入り直し）。

### 記録の行（v0.12.0）

例外として受け口に届いた 4xx（413・壊れた JSON など）は warn の `[http]`、401 / 403 / 429 で断った要求は `[http-denied]`（warn）、ルートが自分で返すほかの 4xx（400 / 404 / 409）は debug の行だけ、成功した変更（GET 以外）は `[change]`（info。値は残さない）、同じ相手が同じ口を 1 分に 60 回を超えて叩くと `[http-flood]`（warn。止めはしない）を残します。agent-server も `[http]`・`[http-denied]`（`reason=` なし）・`[change]` は同じです（`[http-flood]` は本体だけ）。

### ステータスコード

| コード | 用途 |
|---|---|
| 200 | 成功 |
| 201 | リソース作成成功 |
| 400 | バリデーションエラー（必須フィールド欠如、不正な値） |
| 401 | 認証エラー（トークン未送信・無効・パスワード不一致） |
| 403 | 権限エラー（ルームアクセス権なし・admin権限不足） |
| 404 | リソースが見つからない |
| 409 | 重複（既にメンバーに存在等） |
| 500 | サーバー内部エラー |

### リクエスト/レスポンス例

#### ログイン

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login_id":"admin","password":"<your_password>"}'
```

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "login_id": "admin",
    "display_name": "管理者",
    "role": "admin"
  }
}
```

#### メッセージ送信（Bot から）

人の画面は投稿を Socket.IO の `message:send` で送ります。REST の `POST /api/rooms/:id/messages` はスタンプだけを受けます（v0.15.0）。機械の口座から文を投稿するときは Bot API を使います（[Bot API](bot-api.md)）。

```bash
curl -X POST http://localhost:3000/api/bot/push \
  -H "Authorization: Bearer <JWT>" \
  -H "Content-Type: application/json" \
  -d '{"room_id":"<roomId>","content":"こんにちは"}'
```

#### メッセージ取得（ページネーション）

```bash
curl "http://localhost:3000/api/rooms/{roomId}/messages?limit=50&before={messageId}" \
  -H "Authorization: Bearer <JWT>"
```

## 認証

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/auth/register` | ユーザー登録（★ **人の利用者が 0 人のときだけ**。1 人でもいると 403、[#469](https://github.com/gamasenninn/tealus/issues/469)。2 人目以降は管理 API `/api/admin/users`） | 不要 |
| POST | `/api/auth/login` | ログイン（JWT発行） | 不要 |
| GET | `/api/auth/me` | 現在ユーザー取得。`{ user, push_active_subscriptions, push_total_subscriptions }`（数えられなければ null。v0.12.0） | 必要 |
| GET | `/api/auth/authz?room_id=` | この人は誰か・このルームでの役割（[#458](https://github.com/gamasenninn/tealus/issues/458)）。agent-server が**利用者自身の鍵で**聞き、設定を触らせてよいかを判断する。返すのは事実だけ | 必要 |
| PUT | `/api/auth/profile` | プロフィール更新（表示名・ステータス） | 必要 |
| POST | `/api/auth/avatar` | プロフィール画像アップロード | 必要 |
| PUT | `/api/auth/password` | パスワード変更（8 文字以上） | 必要 |
| POST | `/api/sso/app-login` | 「Tealus でログイン」の札（60 秒）つきの戻り先 URL（`{ aud, state }`。`aud` は `APP_LOGIN_TARGETS` にあるものだけ、`state` は 16 進 32 文字。ゲスト・機械・社外の窓口（v0.15.0）・出せないときは 404。v0.12.0、[アプリの通行証](../admin/app-pass.md)） | 必要 |
| POST | `/api/sso/cli-login` | **コマンドのログイン**（v0.16.0、LH の CLI `lh` が使う）。本文 `{ port, state, challenge }`（`port` は 1024〜65535、`state` は 16 進 32 文字、`challenge` は base64url 43 文字）→ `{ url }`（戻り先は `http://127.0.0.1:<port>/callback?code=<合札>&state=…` に決め打ち。合札は 60 秒・使い切り）。`CLI_LOGIN=1` のときだけ開く（無ければ 404）。ゲスト・機械・社外の窓口・パスワードの変更待ちには 404 | 必要 |
| POST | `/api/sso/cli-token` | 合札を鍵に替える。本文 `{ code, verifier }` → `{ token, user: { id, login_id, display_name } }`。鍵の期限は「今から 7 日」と「最初のログインから 30 日」の早い方。合札が無い・期限切れ・`verifier` が合わないときは 400。`CLI_LOGIN=1` のときだけ | 不要 |

## ユーザー

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/users` | ユーザー一覧 | 必要 |
| GET | `/api/users/online` | オンラインユーザーID一覧 | 必要 |

## ルーム

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/rooms` | ルーム一覧（未読数・メンバー数付き）。各部屋に `is_hidden`（自分の一覧から隠していて、そのあと新しい投稿が無い。v0.13.0） | 必要 |
| POST | `/api/rooms` | グループ作成。応答に `same_name_rooms`（同じ名前のグループの数、v0.12.0）。新しい部屋の編集の決まりは「送信者のみ」 | 必要 |
| POST | `/api/rooms/direct` | 1対1ルーム作成 | 必要 |
| GET | `/api/rooms/:id` | ルーム詳細 | 必要 |
| PUT | `/api/rooms/:id` | ルーム設定の更新（名前・編集の決まり・会話モード・機械の投稿の通知など）。★ **グループで、メンバーで、部屋の管理者**のとき（システム管理者はメンバーでなくても、どのグループでも同じ。v0.12.0）。`is_announcement` はさらに admin のみ。v0.15.0 から `hide_from_monitor`（`true` で[モニター画面](../guide/advanced/monitor.md)にだけ出さない。migration `057`）。v0.16.0 から `ai_local_only`（`true` で「外に出さない」部屋。★ **システム管理者だけ**、ほかは 403。migration `058`、[外に出さない部屋](../admin/agent.md#lh)）。★ v0.15.0 の本体には `ai_local_only` を送らないこと（列が無いので 500） | 必要 |
| PUT | `/api/rooms/:id/notification` | **自分の分だけ**このルームの通知を切り替え（`{ "muted": boolean }`、[#463](https://github.com/gamasenninn/tealus/issues/463)）。通話の着信は止めない | 必要 |
| DELETE | `/api/rooms/:id` | グループ削除。**メンバーが自分だけなら誰でも**（作成者でなくてよい、v0.12.0 [#643](https://github.com/gamasenninn/tealus/issues/643)）。システム管理者はメンバーが残っていても消せる。メッセージと添付も消える | 必要 |
| POST | `/api/rooms/:id/icon` | グループアイコンアップロード（グループ・メンバー・部屋の管理者） | 必要 |
| GET | `/api/rooms/portal-links` | ポータルリンク一覧（migration `041` が要る） | 必要 |
| POST | `/api/rooms/portal-links/:id/app-pass` | ホームのタブのアプリの通行証（2 分）つき URL（v0.12.0） | 必要 |
| POST | `/api/rooms/:id/app-pass` | 部屋のアプリの通行証（2 分）つき URL（`{ index, url }`。メンバーのみ。ゲスト・機械・社外の窓口（v0.15.0）・出せないときは 404。v0.12.0） | 必要 |
| GET | `/api/rooms/announcements` | お知らせ一覧 | 必要 |
| PUT | `/api/rooms/:id/hidden` | **自分の一覧からだけ**隠す／戻す（`{ "hidden": bool }`、返り値 `{ is_hidden }`。メンバーのみ。隠すたびに時刻を今にし、それより新しい投稿が来たら一覧が `is_hidden=false` を返す = 自動で戻る。migration `046`、v0.13.0、[#655](https://github.com/gamasenninn/tealus/issues/655)） | 必要 |

## メッセージ

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/rooms/:id/messages` | メッセージ履歴（ページネーション） | 必要 |
| POST | `/api/rooms/:id/messages` | ★ **スタンプだけ**（v0.15.0）。文を送ると 400 で `/api/bot/push` を案内する（以前は通ったが、配信・通知・AI への知らせの無い「誰にも届かない投稿」になっていた）。画面の文の投稿は Socket.IO の `message:send` | 必要 |
| PUT | `/api/rooms/:id/messages/:msgId` | メッセージ編集 | 必要 |
| GET | `/api/rooms/:id/messages/:msgId/edits` | 編集履歴取得 | 必要 |
| DELETE | `/api/rooms/:id/messages/:msgId` | メッセージ削除（論理削除） | 必要 |
| POST | `/api/rooms/:id/messages/:msgId/reactions` | 絵文字リアクション（トグル） | 必要 |
| GET | `/api/rooms/:id/prompts/history?targets=アシスタント,cc-tealus&limit=30` | 自分がこのルームで送った「宛先 + 本文」の投稿を新しい順に（「最近の指示」パネル、[#354](https://github.com/gamasenninn/tealus/issues/354)）。返り値 `{ items, pinned, target_counts }`。`q` での絞り込みは本体で行う | 必要 |
| POST / DELETE | `/api/rooms/:id/prompts/pins` | 指示を ☆ で固定する／外す（`{ content }`。1 人 1 部屋 50 本。v0.12.0、migration `044`） | 必要 |
| GET | `/api/rooms/:id/voice-address-candidates` | 人が直した文字起こしの冒頭の宛名を多い順に（直近 90 日・2 回以上・16 件まで。v0.12.0） | 必要 |
| PATCH | `/api/rooms/:id/messages/:msgId/publish` | お知らせに公開/非公開（送信者か部屋の管理者） | 必要 |
| GET | `/api/rooms/:id/messages/days?month=YYYY-MM&tz_offset=分` | その月で投稿がある日（カレンダーの印、[#476](https://github.com/gamasenninn/tealus/issues/476)） | 必要 |
| GET | `/api/rooms/:id/messages/first-of-day?date=YYYY-MM-DD&tz_offset=分` | その日の最初の投稿（無ければ `message_id: null`） | 必要 |

## メディア・音声

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/rooms/:id/media` | ファイルアップロード（画像・動画・ファイル） | 必要 |
| GET | `/api/rooms/:id/media/gallery` | メディアギャラリー | 必要 |
| POST | `/api/rooms/:id/media/forward` | 画像・動画・ファイルの投稿を別のルームへ転送（元のルームのメンバーであること。ファイルの実体は共有） | 必要 |
| POST | `/api/rooms/:id/voice` | 音声メッセージアップロード（自動文字起こし） | 必要 |

## 文字起こし

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| PUT | `/api/messages/:id/transcription` | 文字起こしテキスト編集（最新の版と同じ文なら版を積まない。v0.12.0） | 必要 |
| GET | `/api/messages/:id/transcription/history` | 編集履歴取得 | 必要 |
| POST | `/api/messages/:id/transcription/retranscribe` | 文字起こし retry（v0.2.2〜、新 version 作成） | 必要 |

`retranscribe` は文字起こしが失敗した（`status=error`）場合や結果が不適切な場合の手動 retry 用です（[#216](https://github.com/gamasenninn/tealus/issues/216)）。新しい version の文字起こしを生成し、Socket.IO 経由でリアルタイムに UI が更新されます。既存の編集機構（PUT route）と同じく version 履歴は保持されます。

## 既読

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/rooms/:id/read` | 既読マーク | 必要 |
| POST | `/api/rooms/:id/read/all` | すべて既読 | 必要 |

## メンバー管理

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/rooms/:id/members` | メンバー追加。★ 機械は招待できない（403）。「社外の窓口」の口座は、自分が作って今もいる部屋に、社員（ゲスト・機械・窓口以外）だけを足せる（v0.12.0） | 必要 |
| DELETE | `/api/rooms/:id/members/me` | 自分が退会 | 必要 |
| DELETE | `/api/rooms/:id/members/:userId` | メンバー除外 | 必要 |
| PUT | `/api/rooms/:id/members/:userId/role` | グループ管理者変更 | 必要 |

## 検索

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/search` | メッセージ検索 | 必要 |

## タグ

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/tags/all` | 全部の部屋のタグ | 必要 |
| GET / POST | `/api/rooms/:id/tags` | ルームのタグの一覧・作成（ほかに `GET /suggest`・`GET /todo`） | 必要 |
| DELETE | `/api/rooms/:id/tags/:tagId` | ルームのタグの削除（作った人・部屋の管理者・システム管理者） | 必要 |
| GET / POST | `/api/messages/:id/tags` | メッセージのタグの一覧・付ける | 必要 |
| PATCH / DELETE | `/api/messages/:id/tags/:tagId` | 完了の切り替え・外す | 必要 |

## スタンプ

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/stamps/generate` | AIスタンプパック生成 | 必要 |
| GET | `/api/stamps/packs` | スタンプパック一覧 | 必要 |
| GET | `/api/stamps/packs/:id` | パック詳細 | 必要 |
| PUT | `/api/stamps/packs/:id` | パック更新 | 必要 |
| DELETE | `/api/stamps/packs/:id` | パック削除 | 必要 |
| DELETE | `/api/stamps/:id` | スタンプ削除 | 必要 |

## プッシュ通知

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| POST | `/api/push/subscribe` | Push通知購読登録 | 必要 |
| DELETE | `/api/push/subscribe` | Push通知購読解除。★ **この口だけは、署名が正しければ期限切れのトークンでも受け付けます**（期限切れでログアウトするときに解除できず、宛先が残っていたため） | 必要 |

## その他

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/config` | 画面が使う設定（通話・トランシーバーが使えるか等。agent-server の公開設定も中継。agent-server の値は 30 秒使い回す） | 不要 |
| GET | `/api/version` | 本体のビルド ID。画面は自分のビルド ID と突き合わせて「更新あり」を判断する | 不要 |
| POST | `/api/client-errors` | 画面で起きたエラーを本体の記録へ送る（[#525](https://github.com/gamasenninn/tealus/issues/525)） | 不要 |

## モニター画面（v0.15.0）

[モニター画面](../guide/advanced/monitor.md)（[#693](https://github.com/gamasenninn/tealus/issues/693)、本体 docs/19）の口です。**読むだけ**で、★ **社内の人だけ**（ゲストは 403）。見える範囲はチャットと同じ（入っている部屋だけ・1 対 1 は出さない・`hide_from_monitor` の部屋は出さない。管理者も同じ）。

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/monitor/summary` | カードの数（動いているもの・投稿の数・声・班の便・タスクなど） | 必要 |
| GET | `/api/monitor/recent` | 流れの行（新しい投稿） | 必要 |
| GET | `/api/monitor/context/:messageId` | 選んだ投稿の前後（会話の窓） | 必要 |
| GET | `/api/monitor/rooms` | 流れに出る部屋 | 必要 |
| GET | `/api/monitor/posts?range=3m\|6m\|1y` | 投稿の数の棒グラフ（`range` は必須。`3m`・`6m` は週ごと、`1y` は月ごと。返すのは `{ range, unit, bars }`） | 必要 |
| GET | `/api/monitor/terms` | 言葉のつながりの図の辞書（`MONITOR_TERMS_DIR` を置いたときだけ） | 必要 |

## タスク一覧

[タスク一覧](../guide/advanced/tasks.md)（v0.13.0、[#661](https://github.com/gamasenninn/tealus/issues/661)、migration `047`〜`052`）の本人の口です。★ **ゲストは 403**。読めるのは自分のタスクと、自分が入っている部屋で人が共有したタスクだけです。

★ v0.14.0 から、状態（`status`）は `open` / `done` の 2 つで、**保留は区分**（`section: held`）です。`status: 'held'` を書くと 400。各タスクは元の投稿のある部屋 `source_room_id` / `source_room_name` を返します（「元の会話」の行き先。持ち主がその部屋にいなければ返しません）。

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/tasks` | 自分の一覧（`status`: 省略で残り全部（保留を含む）／`done`／`held`（残りのうち区分が保留のもの）／`all`、`room_id` で絞る） | 必要 |
| GET | `/api/tasks/shared` | 自分が入っている部屋で、ほかの人が共有したタスク（見るだけ。済んだものは 7 日まで。`room_id` で絞る。v0.14.0） | 必要 |
| POST | `/api/tasks` | 足す（`title`・`note`・`section`（`decide`/`do`/`waiting`/`later`/`held`）・`room_id`（自分が入っている部屋だけ）・`source_message_ids`・`due_date`（`YYYY-MM-DD`））。201 | 必要 |
| PATCH | `/api/tasks/:taskId` | 直す（上の欄と `status`（`open`/`done`）・`sort_order`・`shared`（部屋の人に共有。部屋なしでは付けられない、v0.14.0）。`due_date: null` で期限を外す。`room_id` を空にすると部屋なし）。無ければ 404 | 必要 |
| DELETE | `/api/tasks/:taskId` | 消す（番号は使い回さない）。返り値 `{ success: true }` | 必要 |

AI の口は [`/api/bot/tasks`](#bot-api) です。

## 配信 `/media`

アップロードしたファイルは `/media/...` で配信されます。★ **削除した投稿・削除した部屋の添付は 404** を返します（v0.11.0、[#601](https://github.com/gamasenninn/tealus/issues/601) [#602](https://github.com/gamasenninn/tealus/issues/602)）。リバースプロキシでディスクから直接配ると、この判定を通らなくなります（[サーバー構築 > Nginx設定例](../admin/server-setup.md)）。

## 管理者API

管理者ロール（`admin`）が必要です。

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/api/admin/users` | ユーザー一覧 |
| POST | `/api/admin/users` | ユーザー作成 |
| PUT | `/api/admin/users/:id` | ユーザー編集（`is_external_contact` = 社外の窓口。パスワードを入れ直すと本人に変更を求める） |
| PATCH | `/api/admin/users/:id/status` | ユーザー有効化/無効化 |
| GET / POST / PUT / DELETE | `/api/admin/portal-links`（`/:id`） | ポータルリンク |
| GET / POST / PUT / DELETE | `/api/admin/webhooks`（`/:id`） | Webhook |
| POST | `/api/admin/webhooks/:id/test` | Webhookテスト送信 |
| GET | `/api/admin/rooms` | 全ルーム一覧 |
| GET | `/api/admin/access-log` | 最終投稿・最終閲覧の集計（[#301](https://github.com/gamasenninn/tealus/issues/301)） |
| GET | `/api/admin/agent-stats` | エージェント統計 |
| GET | `/api/admin/agent-logs` | エージェント応答ログ |
| GET | `/api/admin/agent-logs/:id/context` | 応答ログ 1 件の前後の文脈 |
| GET | `/api/admin/courier` | 配達役が届けている班ごとの状態・新着の数・その状態になった時刻（鼓動 `courier` から。管理ダッシュボードの「AIの班」、v0.13.0） |
| GET | `/api/admin/deleted-messages` | 削除した投稿の本文（新しい順に 100 件。v0.12.0、migration `043`） |
| POST | `/api/admin/deleted-messages/:id/restore` | 本文を戻す（退避より前に消したものは 404） |
| GET / POST | `/api/admin/dictionary/terms` | 業務辞書の語（`PATCH /:id`・`PATCH /:id/reading`・`POST /:id/reject`・`POST /:id/restore`） |
| GET / POST | `/api/admin/dictionary/aliases` | 別名の候補（`POST /:id/approve`・`POST /:id/reject`） |
| POST | `/api/admin/transcription/reload-vocab` | **voice transcription の業務語彙辞書 cache を手動 reset**（v0.3.0〜、[#287](https://github.com/gamasenninn/tealus/issues/287)、`transcription_guideline.json` 編集後の即時反映用、server restart 不要）。v0.4.0（[#296](https://github.com/gamasenninn/tealus/issues/296)）で **mtime 自動リロード** が default 動作になり、本 endpoint は手動 reset の fallback として残存 |

## Bot API

Bot用ユーザーとしてJWT認証が必要です。

!!! warning "★ 機械用の口を、使う口座に合わせて閉じました（v0.15.0）"
    - **ゲスト（`role=guest`）はこの口を全部使えません**（403）
    - `POST /api/bot/tts-speak`・`/tts-audio`・`/status`・`/heartbeat` は**機械の口座（`is_bot`）だけ**。人の口座で鼓動や状態を送っていた自作の部品は 403 になるので、その口座に「AIエージェント」の印を入れます（[ユーザー管理](../admin/user-management.md)）
    - 人と同じ扱いの口座で読む・投稿する連携（`GET /messages`・`POST /push` など）は今までどおり
    - `room_id` が文字でない（同じ欄を重ねた配列など）ときは 400

!!! warning "★ 「頼んだ人の印」付きの呼び出しは、許した口だけ（v0.14.0、[#564](https://github.com/gamasenninn/tealus/issues/564)）"
    AI の道具が付ける `X-Tealus-Requester`（頼んだ人の印）付きの呼び出しは、ログイン・`/api/bot` 全部・投稿の口・部屋の作成・部屋の削除だけを通し、ほかの口は 403 にします。agent-server の中継も本体の `/api/` の道だけを流します。人の画面・cc ブリッジ・LINE は印を付けないので変わりません。自前の道具から印を付けて別の口を呼んでいた場合は、ここで断られます。

| メソッド | パス | 説明 |
|---|---|---|
| POST | `/api/bot/push` | テキストメッセージ送信 |
| POST | `/api/bot/push-image` | 画像送信（★ 終わりまで読めない画像・HEIC・BMP は 400。v0.12.0） |
| POST | `/api/bot/status` | ステータス送信（入力中のような表示。メッセージにはならない） |
| POST | `/api/bot/heartbeat` | **鼓動**（`{ name, info }`）。[見張り](../admin/automation.md) の `heartbeat` が見る（[#595](https://github.com/gamasenninn/tealus/issues/595)） |
| POST | `/api/bot/tts-speak` | 各端末のブラウザ標準音声で読ませる（`TTS_PROVIDER=browser` のとき agent-server が使う。DB に書かない） |
| POST | `/api/bot/tts-audio` | 合成済みの音声（`audio`）を受け取り、ルームに配信（メモリに 5 分保持） |
| GET | `/api/bot/tts-audio/:id` | 上の音声を取得（期限切れは 404） |
| GET | `/api/bot/messages` | メッセージ取得（ポーリング、v0.7.0〜 `include_transcription` / `include_raw` query parameter で文字起こし verbosity 制御） |
| GET | `/api/bot/messages/:id/media` | メッセージのメディア取得（画像/音声、AI 直接視認用、v0.1.x） |
| GET | `/api/bot/messages/:id/edit-history` | **メッセージ編集履歴の取得**（v0.3.0〜、text edits + voice / video transcription versions を統合返却、[#208](https://github.com/gamasenninn/tealus/issues/208) follow-up、organon daily cycle の edit history 観察用）。v0.14.0 から本文そのもの `text_content` も返し、音声・動画の `current_content` は最新の文字起こし |
| GET | `/api/bot/messages/:id/transcription` | 文字起こしを読むだけ（無ければ `{ status: 'none' }`、始めない。v0.15.0） |
| POST | `/api/bot/messages/:id/transcribe` | 動画/音声メッセージの文字起こし（v0.2.4〜、[#271](https://github.com/gamasenninn/tealus/issues/271)、tealus-mcp `transcribe_media` の base endpoint） |
| GET | `/api/bot/rooms/:id/membership?user_id=<X>` | **指定した利用者（`user_id` 必須）がルームのメンバーか**を `{ is_member }` で返す（v0.3.0 後、[#282](https://github.com/gamasenninn/tealus/issues/282)、`%<部屋名>` 委譲構文の権限 gate 用）。bot 自身がメンバーでない部屋は 403 |
| GET | `/api/bot/rooms/:id/files?category=document&limit=30` | 部屋の添付の一覧（v0.16.0、LH のシェルの箱が使う）。新しい順で `{ files: [{ message_id, index, file_name, mime_type, file_size, created_at, sender_display_name }], has_more }`。動画・音声は出さず、`category=document` なら画像も外す。`limit` は既定 30・最大 100。中身は `GET /api/bot/messages/:id/media` で取る。bot がメンバーでない部屋は 403 |
| GET | `/api/bot/search` | メッセージ全文検索（v0.1.x） |
| GET | `/api/bot/tags` | タグ一覧を usage 順で返す discovery primitive（v0.2.3〜、[tealus #254](https://github.com/gamasenninn/tealus/issues/254)） |
| GET | `/api/bot/unread` | 未読メッセージ取得（各便に `created_at_local`。部屋に入る前の便は数えない） |
| POST | `/api/bot/mark-read` | 既読マーク。部屋ごとにいちばん新しい 1 件まで既読を進め、`count`（効いた件数）・`ignored`・`rooms` を返す（v0.14.0） |
| GET / POST / PATCH | `/api/bot/tasks`（`/:taskId`） | **頼んだ人のタスク一覧**を読む・足す・直す（v0.13.0、tealus-mcp v0.19.0 の道具が使う）。`:taskId` は UUID か画面の番号。`GET /api/bot/tasks/shared?room_id=` で部屋の共有タスクを読む（AI と頼んだ人の両方がその部屋にいるときだけ、v0.14.0）。★ 保留に入れる・出す・共有の印を変えるのは 400（本人だけ）。頼んだ人が居ない・無効・機械の口座なら 403。★ **機械の口座（`is_bot`）だけ**（人は 403）・誰の一覧かは `X-Tealus-Requester` で必須（無ければ 400）・頼んだ人がゲストなら 403。★ `status` は変えられない（400。済んだと思ったら `ai_suggests_done: true`）・足すときは `status`・`ai_suggests_done` を無視して open から・消す口は無い |
| PATCH | `/api/bot/messages/:id/tags/:tag_name/done` | タグの完了状態（is_done）を更新（v0.1.x） |
| GET | `/api/bot/rooms` | ルーム一覧 |
| POST | `/api/bot/rooms/:id/join` | bot が自分でルームに入る。★ **bot（`is_bot`）だけ**。人は 403（招待で入る） |
| POST | `/api/bot/push-file` | text 内容を file（.txt / .md 等）として投稿（v0.2.3〜、tealus-mcp v0.11.0 の `send_text_as_file` の wrapper）。種類が `image/*` のときは push-image と同じく読めるかを見る。★ v0.15.0 から、頼んだ人の印（`X-Tealus-Requester`）付きのときは成果物の種類（表・文書・画像・文字のファイル）だけ（ほかは 400。アシスタントの `send_file` が使う） |

## Bot API 拡張（v0.1.x）

v0.1.x で追加された 3 つの Bot API endpoint の詳細です。**いずれも `server/src/routes/bot.mts` に実装された通常の HTTP API** で、Bot 認証（JWT）で直接呼び出せます。[tealus-mcp](https://github.com/gamasenninn/tealus-mcp) の `search_messages` / `get_message_media` / `mark_tag_done` ツールは、これら HTTP API のラッパーとして AI エージェント向けに提供されているものです。

### `GET /api/bot/search` — メッセージ全文検索

メッセージ・音声文字起こしを横断的に検索します。`pg_trgm` GIN index と UNION クエリにより、3 文字以上のキーワードで 70-80x の高速化を実現しています（[#194](https://github.com/gamasenninn/tealus/issues/194)）。

**Query parameters**:

| パラメータ | 型 | 説明 |
|---|---|---|
| `q` | string | キーワード（ILIKE、3 文字以上推奨） |
| `room_id` | string | 単一ルームに絞り込み |
| `sender_id` | string | 発言者の user ID で絞り込み |
| `type` | enum | `text` / `image` / `voice` / `video` / `file` / `stamp` / `system` / `form` |
| `tag_names` | string | CSV、タグ AND 検索（例: `TODO,important`） |
| `is_done` | bool | TODO 完了状態（`tag_names` 指定時のみ有効） |
| `has_reaction` | bool | リアクション有無で絞る |
| `since` | ISO 8601 | 開始日時（時間帯を省くとサーバーの時間帯で読む。`Z`・`+09:00` は明示どおり） |
| `until` | ISO 8601 | 終了日時（同上） |
| `limit` | number | 1-50（デフォルト 10） |
| `offset` | number | デフォルト 0、`has_more=true` 時の続きは `next_offset` |

!!! warning "narrowing filter 必須"
    `q` / `room_id` / `sender_id` / `since` / `tag_names` / `type` のうち**最低 1 つ**を指定する必要があります。open-ended な全 DB スキャンを防ぐためです。

**Response**:

```json
{
  "results": [
    {
      "message_id": "...",
      "room_id": "...",
      "room_name": "業務メモ",
      "sender_id": "...",
      "sender_display_name": "田中太郎",
      "type": "text",
      "created_at": "2026-04-28T05:54:16.861Z",
      "snippet": "..."
    }
  ],
  "has_more": false,
  "next_offset": null
}
```

**curl サンプル**:

```bash
curl -G "http://localhost:3000/api/bot/search" \
  -H "Authorization: Bearer $TOKEN" \
  --data-urlencode "q=TTS" \
  --data-urlencode "since=2026-04-26T00:00:00Z" \
  --data-urlencode "limit=10"
```

### `PATCH /api/bot/messages/:id/tags/:tag_name/done` — TODO 完了マーク

メッセージに付与されたタグの `is_done` 状態を切り替えます。voice メモから AI が抽出した TODO の完了化などに利用します（[#197](https://github.com/gamasenninn/tealus/issues/197)）。

**Body**:

```json
{ "is_done": true }
```

**Response**:

```json
{ "success": true, "message_id": "660e8400-...", "tag_name": "TODO", "is_done": true }
```

**curl サンプル**:

```bash
curl -X PATCH "http://localhost:3000/api/bot/messages/$MSG_ID/tags/TODO/done" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"is_done": true}'
```

### `GET /api/bot/tags` — タグ一覧 discovery（v0.2.3〜、[#254](https://github.com/gamasenninn/tealus/issues/254)）

bot がメンバーである全 room の tag 一覧を usage 順（利用回数 desc）で返します。LLM が `search_messages` で `tag_names` filter を組み立てる時、tag 名を知らないと「正解の名前を当てるゲーム」を強いられる構造的問題への対応として、**list / discovery primitive** を提供する endpoint です。

**Query parameters**:

| パラメータ | 型 | デフォルト | 説明 |
|---|---|---|---|
| `limit` | number | 30 | 取得件数（max 100） |

**Response**:

```json
{
  "tags": [
    { "name": "TODO", "is_todo": true, "total_usage": 42 },
    { "name": "important", "is_todo": false, "total_usage": 18 }
  ]
}
```

- `is_todo`: `mark_tag_done` で完了状態を切り替えできる TODO 系 tag かどうか
- `total_usage`: bot が参加している全 room を横断した利用回数

`search_messages` の `tag_names` 指定の前段で discovery として呼び出すと、`is_done` filter と組み合わせて TODO 進捗管理 flow が成立します（tealus-mcp 側では `list_tags` ツールとしてラップされています）。

**curl サンプル**:

```bash
curl "http://localhost:3000/api/bot/tags?limit=20" \
  -H "Authorization: Bearer $TOKEN"
```

### `GET /api/bot/messages/:id/media` — メッセージのメディア取得

画像メッセージ・音声メッセージのメディアデータを取得します。AI エージェントが画像を**直接視認**するためのエンドポイントです（[#185](https://github.com/gamasenninn/tealus/issues/185)）。

**JSON** を返します（バイナリではありません）。

| フィールド | 内容 |
|---|---|
| `media_count` | そのメッセージの添付の数。複数あるときは `?index=0,1,…` で 1 枚ずつ取る（範囲外は 400） |
| `media` | 全添付のメタ情報（`index` / `mime_type` / `file_name` / `file_size`、本体なし） |
| `index` / `mime_type` / `file_name` / `file_size` | 今回取った 1 件 |
| `data_base64` | 中身（base64）。★ **10MB を超えるときは省き**、`error` に理由が入る |
| `transcription` | 音声メッセージのときだけ。`{ raw_text, formatted_text, status }`（最新版） |

**curl サンプル**:

```bash
curl "http://localhost:3000/api/bot/messages/$MSG_ID/media?index=0" \
  -H "Authorization: Bearer $TOKEN" \
  | jq -r '.data_base64' | base64 -d > output.jpg
```

!!! warning "以前の記述の誤り"
    以前このページは「画像は binary stream で返る」「音声は `?raw=1` で生 wav」と書いていましたが、**どちらも誤り**でした。返事は常に JSON で、`raw` というクエリはありません。

!!! info "MCP ツールとの関係"
    [Tealus MCP](mcp.md) の `get_message_media` ツールは、本 HTTP API のラッパーです。AI エージェントから利用する場合は MCP ツール経由が標準で、MCP 側で画像/音声の種別判定と MCP 仕様の返却形式（image content / 文字起こしテキスト）への変換が行われます。HTTP API として直接呼ぶことも可能です。

### voice transcription verbosity（v0.7.0）

`GET /api/bot/messages` および MCP `get_messages` で、voice メッセージの文字起こしを 3 段階で出し分けできます（[tealus #219](https://github.com/gamasenninn/tealus/issues/219) / [tealus-mcp #1](https://github.com/gamasenninn/tealus-mcp/issues/1)）。

**Query parameters**:

| パラメータ | 型 | デフォルト | 説明 |
|---|---|---|---|
| `include_transcription` | bool | `true` | `false` で transcription 全体を `{id, status, version}` のみに圧縮（id-only、軽量モード） |
| `include_raw` | bool | `false` | `true` で `raw_text`（生 wav 文字起こし）も含める |

**Response の `transcription` field 3 段階**:

| 組合せ | `transcription` |
|---|---|
| `include_transcription=false` | `{id, status, version}` |
| **default**（`include_raw=false`） | `{id, status, version, formatted_text}` |
| `include_raw=true` | `{id, status, version, formatted_text, raw_text}` |

!!! note "後方互換と improvement"
    旧形式 `{raw_text, formatted_text, status}` から default 振る舞いが変わります（`raw_text` 省略 + `id` / `version` 追加）。本体側 consumer（`agent-server/src/media/messageAdapter.mts` 等）は `formatted_text || raw_text` fallback chain で機能するため実害なし、むしろ整形空 voice で raw garbage を LLM に渡さなくなる improvement として動きます。

## ヘルスチェック

| メソッド | パス | 説明 | 認証 |
|---|---|---|---|
| GET | `/api/health` | ヘルスチェック | 不要 |
