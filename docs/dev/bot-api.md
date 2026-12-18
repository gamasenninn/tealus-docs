# Bot API / Webhook

外部システムからTealusにメッセージを送受信するためのAPIです。

## Bot API

### 認証

Bot用ユーザーを作成し、`/api/auth/login` でJWTを取得します。

```bash
# JWTを取得（<your_bot_id> と <your_bot_password> を実際の値に置き換えてください）
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login_id":"<your_bot_id>","password":"<your_bot_password>"}' \
  | jq -r '.token')
```

!!! note
    Botユーザーは `users.is_bot = true` に設定してください。`is_bot` で変わる主な点は、部屋のプッシュ通知を送らない（v0.12.0）・機械専用の口（`/api/bot/tts-speak`・`tts-audio`・`status`・`heartbeat`（v0.15.0）、`/api/bot/tasks`、`POST /api/bot/rooms/:id/join`）を使える・ほかの人を部屋に招待できない（機械を部屋に足すことはできる）、です。Webhook のループは防ぎません。自作の受け手は、**自分の投稿（`sender.id` が自分）を無視**してください。

### テキストメッセージ送信

```bash
curl -X POST http://localhost:3000/api/bot/push \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "room_id": "ルームUUID",
    "content": "Hello from Bot!"
  }'
```

Bot APIを使うと、Socket.IOブロードキャストが自動的に実行され、メッセージがリアルタイムで全参加者に配信されます。

!!! warning
    REST APIで直接DBに書き込んでもSocket.IOブロードキャストは走りません。必ずBot APIエンドポイントを使用してください。

### 画像送信

```bash
curl -X POST http://localhost:3000/api/bot/push-image \
  -H "Authorization: Bearer $TOKEN" \
  -F "room_id=ルームUUID" \
  -F "image=@/path/to/image.jpg"
```

### 音声送信

```bash
curl -X POST http://localhost:3000/api/rooms/<ルームUUID>/voice \
  -H "Authorization: Bearer $TOKEN" \
  -F "voice=@/path/to/audio.wav"
```

!!! warning "`/api/bot/voice` はありません"
    以前このページの例は `POST /api/bot/voice` でしたが、**そのような口はありません**（404）。音声は人の利用者と同じ `POST /api/rooms/:id/voice`（フィールド名 `voice`）で送ります。`tealus-cli` の `--voice` もこの口を使っています。画像は `POST /api/bot/push-image`（フィールド名 `image`）です。

音声送信時は自動的に文字起こし（既定 `gpt-4o-mini-transcribe`、[#284](https://github.com/gamasenninn/tealus/issues/284)。env `WHISPER_MODEL` で切替可）+ AI整形が実行されます。

### メッセージ取得（ポーリング）

Webhookが使えない環境では、ポーリングでメッセージを取得できます。

```bash
curl -X GET "http://localhost:3000/api/bot/messages?room_id=UUID&since=2026-04-23T00:00:00Z" \
  -H "Authorization: Bearer $TOKEN"
```

## Webhook

### 概要

Tealusのイベントを外部HTTPエンドポイントに通知する機能です。

### イベント種別

| イベント | 説明 |
|---|---|
| `message.created` | メッセージ送信 |
| `message.deleted` | メッセージ削除 |
| `member.joined` | メンバー参加 |
| `member.left` | メンバー退会 |
| `reaction.added` | リアクション追加 |
| `message.updated` | メッセージ編集（ペイロード例は下） |
| `voice.transcription_completed` | 音声の文字起こし（整形まで）が終わった |

!!! warning "★ `message.created` が出る経路と出ない経路があります"
    `message.created` webhook（= エージェントが起きる合図）は、**投稿の経路によって出たり出なかったりします**。

    | 出る | 出ない |
    |---|---|
    | 画面からの投稿（Socket.IO の `message:send`） | `POST /api/rooms/:id/messages`（REST。★ v0.15.0 からスタンプだけを受け、文は 400 で `/api/bot/push` を案内） |
    | Bot API のテキスト投稿（`POST /api/bot/push`）・ルームトリガー | Bot API の画像・ファイル（`/push-image`・`/push-file`、意図） |
    | 音声メッセージ（`POST /api/rooms/:id/voice`） | 素のメディアアップロード（`POST /api/rooms/:id/media`、意図） |
    | メディアの転送（`POST /api/rooms/:id/media/forward`） | LINE からの投稿・システムメッセージ |

    経路ごとの一覧（配信・通知・webhook・リンクプレビュー）は本体の [07_投稿経路と付随処理.md](https://github.com/gamasenninn/tealus/blob/main/docs/07_投稿経路と付随処理.md) が正です。以前このページは「socket 経路だけ」と書いていましたが、古くなっていました。

    この差は、**メッセージは投稿されているのにエージェントが起動しない**という形で表面化します。実際、汎用フォーム（[#336](https://github.com/gamasenninn/tealus/issues/336)）の実装時に同じ事故が起きました。クライアント側の送信経路は `sendRoomMessage` の 1 関数に集約されています。送るのは Socket.IO だけで、受け取りの返事（ack）を待ちます。REST へのフォールバックはありません（REST の `POST /api/rooms/:id/messages` はスタンプだけ）。

管理画面の「Webhook」タブから登録するか、APIで登録します。`room_id` を `NULL` にすると全ルームのイベントを受信します。

### 署名検証

ペイロードは HMAC-SHA256 で署名されます。

!!! danger "★ agent-server も受け側として検証します（[#478](https://github.com/gamasenninn/tealus/issues/478)）"
    本体の Webhook 登録に入れた secret と、`agent-server/.env` の **`WEBHOOK_SECRET` に同じ値**を設定してください。**agent-server 側にあり、本体側が無い・違う**と **401 で弾かれ、エージェントが黙って起きません**（投稿自体は成功して見えます）。agent-server 側が未設定だと検査せずに受け付けます（警告のみ）。自作の受け側でも、下の方法で必ず検証してください。

```
X-Tealus-Signature: sha256=HMAC(secret, body)
```

受信側で署名を検証するサンプル（Node.js）:

```javascript
const crypto = require('crypto');

function verifySignature(body, signature, secret) {
  const expected = 'sha256=' + crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expected)
  );
}
```

### ペイロード例

#### message.created

```json
{
  "event": "message.created",
  "timestamp": "2026-04-23T12:00:00.000Z",
  "room": {
    "id": "550e8400-...",
    "name": "開発チーム",
    "type": "group",
    "member_count": 5
  },
  "message": {
    "id": "660e8400-...",
    "type": "text",
    "content": "明日の会議は10時からです",
    "sender": {
      "id": "770e8400-...",
      "display_name": "田中太郎"
    }
  }
}
```

#### message.updated

```json
{
  "event": "message.updated",
  "timestamp": "2026-04-23T12:05:00.000Z",
  "room": { "id": "550e8400-...", "name": "開発チーム", "type": "group", "member_count": 5 },
  "message": {
    "id": "660e8400-...",
    "content": "明日の会議は11時に変更です",
    "previous_content": "明日の会議は10時からです",
    "version": 2,
    "sender": { "id": "770e8400-...", "role": "user" },
    "edited_by": { "id": "770e8400-...", "display_name": "田中太郎" }
  }
}
```

#### message.deleted

```json
{
  "event": "message.deleted",
  "timestamp": "2026-04-23T12:10:00.000Z",
  "room": { "id": "550e8400-...", "name": "開発チーム", "type": "group", "member_count": 5 },
  "message": {
    "id": "660e8400-...",
    "sender": { "id": "770e8400-...", "display_name": "田中太郎" }
  }
}
```

#### reaction.added

```json
{
  "event": "reaction.added",
  "timestamp": "2026-04-23T12:15:00.000Z",
  "room": { "id": "550e8400-...", "name": "開発チーム", "type": "group", "member_count": 5 },
  "message": { "id": "660e8400-..." },
  "reaction": {
    "emoji": "👍",
    "user": { "id": "880e8400-...", "display_name": "山田花子" }
  }
}
```

#### member.joined

```json
{
  "event": "member.joined",
  "timestamp": "2026-04-23T13:00:00.000Z",
  "room": { "id": "550e8400-...", "name": "開発チーム", "type": "group", "member_count": 6 },
  "member": { "id": "990e8400-...", "display_name": "佐藤次郎" },
  "added_by": { "id": "770e8400-...", "display_name": "田中太郎" }
}
```

#### member.left

```json
{
  "event": "member.left",
  "timestamp": "2026-04-23T14:00:00.000Z",
  "room": { "id": "550e8400-...", "name": "開発チーム", "type": "group", "member_count": 4 },
  "member": { "id": "990e8400-...", "display_name": "佐藤次郎" },
  "removed_by": { "id": "770e8400-...", "display_name": "田中太郎" }
}
```

!!! note
    `member.left` の `removed_by` は管理者による除外時のみ含まれます。自主退会の場合は含まれません。

### リトライポリシー

配信は**最大 3 回試行**します（失敗時の再試行は 2 回、指数バックオフ）:

1. 初回送信
2. 5 秒後に再試行
3. 15 秒後に再試行

★ **4xx はクライアント側の誤りとして再試行しません**（5xx とネットワークエラーのみ再試行）。以前このページは「3 回リトライ（5 → 15 → 45 秒）」と書いていましたが、実装は試行 3 回で、45 秒の待ちはありません。
