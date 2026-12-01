# 画面の写真の台本

docs に載せる画面の写真を、**本番の見本の口座**で撮り直すための台本です（2026-12-01、ドキュメント検証の部屋で小野さんと決めた）。

## 決めごと

- 撮るのは本番。実在の人が写らないよう、**見本の口座 3 つ**（見本太郎＝管理者・見本花子・見本次郎）と、その 3 人だけの部屋「**見本-窓口業務**」で撮る
- 口座は `~/.tealus/docs-demo.json` に置く（repo には入れない）。形は `{"url": "...", "accounts": [{"role", "display_name", "username", "password"}, ...]}`、順番は太郎・花子・次郎
- ホームのお知らせは全員に同じ本物が出るので、**撮る前に中身をぼかす**（`lib.mjs` の `blurAnnouncements`）
- スマホ幅 390px を 2 倍で撮り、要る所だけ切り出す。docs では `{ .screenshot }`（幅 280px、`docs/stylesheets/extra.css`）で出す

## 使い方

```sh
cd tools/screenshots
npm install            # 初回だけ (playwright-core。ブラウザは入っている Chrome を使う)
node seed.mjs          # 見本の会話・写真・音声を送る (送ってあるものは送らない) + 太郎・次郎の既読
node ask-ai.mjs        # アシスタントへの見本の頼みごと (画面から送り、返事を待つ)
node shoot.mjs         # 全部撮る。場面だけなら: node shoot.mjs chat
git diff --stat ../../docs/images/screens
```

Chrome の場所が違うときは `CHROME_PATH` で渡す。

## 見本の写真と音声

- `assets/photo-*.png`: `node make-assets.mjs` で作る見本の写真（実物の写真は使わない）
- `assets/voice-sample.wav`: Windows の音声合成（Microsoft Haruka）で作った。作り直すとき:

  ```powershell
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice('Microsoft Haruka Desktop')
  $s.SetOutputToWaveFile("$PWD/assets/voice-sample.wav")
  $s.Speak('見本次郎です。午後の配送が届きました。伝票は窓口の棚に置いておきます。')
  $s.Dispose()
  ```

  文字起こしは本体が作る（「見本次郎」が「ミホンツギロウ」になるのは読み違いの見本としてそのまま使っている）
- 録音の画面は、Chrome の偽のマイク（`--use-fake-device-for-media-stream`）で撮る。送らずにキャンセルする

## ★ REST で書いた文は AI に届かない

本体の `POST /api/rooms/:id/messages` は、本文を置くだけで配信・通知・AI への知らせ (webhook) をしない（本体 `routes/messages.mts` の #9、意図）。画面は Socket.IO で送っている。見本の会話は置くだけで足りるので `seed.mjs` は REST、AI に頼む文は `ask-ai.mjs` が画面から送る。

## 場面を足す

`scenes/<名前>.mjs` に `export default async function` を書き、`shoot.mjs` の `ORDER` に足す。写真は `docs/images/screens/<名前>.png`。

★ 順番に意味がある。`login` はトーク一覧の未読の数を写すので、花子が部屋を開く場面より先に撮る。

## 撮り直せない写真

- `login-first-password.png`（最初のパスワード変更）: 見本の口座はもうパスワードを変えたので出ない。撮り直すときは、管理者がパスワードを入れ直した口座で撮る
