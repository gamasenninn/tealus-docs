# リリースノート

このページは **「使う人」向けの要約**です。各リリースで何が変わったか、そして**更新するときに何をしないと壊れるか**を短く載せます。

- **実装の詳細と設計判断の理由** → 本体リポジトリの [CHANGELOG](https://github.com/gamasenninn/tealus/blob/main/CHANGELOG.md)
- **自己ホスト環境の具体的な更新手順** → 本体リポジトリの [アップグレードガイド](https://github.com/gamasenninn/tealus/blob/main/docs/upgrade-guide.md)

!!! note "このページの形式について"
    以前は本体 CHANGELOG とほぼ同じ内容を二重に持っていましたが、**二重管理は必ず片方が腐り、腐ったときに読者がどちらを信じてよいか判断できません**。そのため詳細は CHANGELOG に一元化し、このページは要約とリンクに絞る方針へ切り替えました。

    **v0.4.0 以降**がこの新しい形式です。**v0.3.0 以前**は当時の詳細な記述をそのまま残しています。

## v0.16.0 — 手元の AI だけで答える部屋・マルチトークの自由な置き方（2026年12月22日）

アシスタントを社内の手元の AI（llama.cpp など）で動かす **ローカルハーネス（LH）** を、既定では切ったまま試せる形にまとめました。部屋に「**外に出さない**」の札を付けられます（システム管理者だけ）。

**主な変更**

- **「外に出さない」部屋**（[#692](https://github.com/gamasenninn/tealus/issues/692)、migration `058`）— 札の部屋では、アシスタントが手元の AI だけで答え、外の AI には渡しません。手元の AI が使えないときは答えられずに終わります。★ 守るのはアシスタントの応答だけです（文字起こし・会話モード・読み上げ・リンクのプレビュー・`@cc-` の班への便は今までどおり外へ出ます）。[AIエージェント設定 > 外に出さない部屋](admin/agent.md#lh)・[グループ](guide/basic/group.md#local-only)
- **ローカルハーネス（LH、既定は切ってある）**: `AGENT_LIGHT_BACKEND=lh`・先頭に `/lh` を付けた 1 回だけ手元の AI で答える道・画像を見せる口・ネットを閉じた Docker の箱で Python を動かしてファイルを渡す「シェルの箱」・人が書いた手順を渡す「スキル」。端末から続けて話す CLI `lh` と、ブラウザで「コマンドにログインする」を押して CLI に鍵を渡す**コマンドのログイン**（`CLI_LOGIN=1`）。[AIエージェント設定 > 外に出さない部屋](admin/agent.md#lh)
- **マルチトークの置き方に「自由に置く」**（[#694](https://github.com/gamasenninn/tealus/issues/694)）— 動かしたパネルを、離した所に置いたままにできます。[マルチトーク](guide/advanced/multi-talk.md)
- **Light v2 は、Codex のパソコン操作・ブラウザ操作のプラグイン 3 つを切って動く**（[#695](https://github.com/gamasenninn/tealus/issues/695)）。作業は要りません

!!! danger "★ 更新時の急所"
    1. ★★ **`npm run migrate` を再起動の前に**（`058` の 1 本）。未適用があると本体は起動しません。client を作り直し、本体と agent-server を再起動します。`npm install` のし直しは要りません
    2. ★ **`AGENT_LIGHT_BACKEND` の打ち間違い・読めない自作 backend の落ち先が `v1` から既定の `v2` に変わった**（記録に error が出ます）。名前は大文字・前後の空白を無視して読みます。API キーだけで v1 を使っている所は、`AGENT_LIGHT_BACKEND=v1` と正しく書いてあるかを確かめてください。[Agent ガイド](dev/agents.md#light-backend-fallback)
    3. ★ **先頭に `/lh` と書いた頼みは、LH を動かしていなくても手元の AI の道に入り、答えられずに終わります**（外には出ません。v0.15.0 ではふつうの頼みとして答えていました）
    - LH を動かしていない所では「外に出さない」の札を付けないこと（その部屋のアシスタントが答えられなくなります）

[変更履歴 v0.15.0...v0.16.0（38 コミット）](https://github.com/gamasenninn/tealus/compare/v0.15.0...v0.16.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.16.0)

## v0.15.0 — RLS を効かせられるように・モニター画面・通話の歯止め（2026年12月18日）

部屋に入っていない人には DB が行を見せない仕組み（RLS、任意）、入っている部屋の投稿が流れる**モニター画面**、通話とトランシーバーの歯止めが入りました。使わなくなった古い道（本体の `/mcp` 中継・読み上げを通話へ流す道・声の見本）を片づけています。

**主な変更**

- **モニター画面 `/monitor`**（[#693](https://github.com/gamasenninn/tealus/issues/693)）— 入っている部屋の投稿が 1 行ずつ流れ、上に様子のカード、行を押すと右に前後の会話。見えるのはチャットと同じ範囲（1 対 1 は出さない）で、書くことはできません。[モニター画面](guide/advanced/monitor.md)
- **タスク一覧**: 足す先の部屋を選べる・部屋の見出しの「＋」・「くわしく」でひとことと期限も・「直す」の中の「消す」・アイコンに残りの件数・**部屋のアプリとして開ける**（`/tasks?room=here`）。[タスク一覧](guide/advanced/tasks.md)
- **写真・ファイルをまとめて別の部屋へ転送する・移す**（部屋の「ファイル」→「選ぶ」）。HEIC の写真は受け取るときに JPEG に。[画像・動画・ファイル](guide/basic/media.md)
- **読み上げ**: 鳴るのは最後に触った端末 1 台だけ・「一時停止 / 続き」・部屋ごとの「**読み上げる送り主**」（AI の班の返事を耳で受ける）。[TTS 読み上げ](guide/advanced/tts.md)
- **管理者がパスワードを入れ直したら、それより前にログインした端末は入り直し**。[ユーザー管理](admin/user-management.md)
- **通話の歯止め**（1 人の通り道は 4 本まで・通話の開始は 1 人 1 分 6 回まで）と、Android で声の通り道がつながらないときの「付近のデバイス」の案内。[音声・ビデオ通話](guide/advanced/call.md)
- **アシスタント**: 作ったファイル（Excel・PDF・グラフ）を部屋に渡せる（`send_file`）・誰が頼んだかが分かる・Light と Deep で共通の決まり・部屋の直近を先に読んで速く。Deep に `gpt-6.3-astra` を使える（codex-sdk 0.177.4）。[AIエージェント設定](admin/agent.md#core-rules)
- **RLS を効かせられるように**（[#673](https://github.com/gamasenninn/tealus/issues/673)、任意）。口座が 1 つのままなら何も変わりません。[サーバー構築 > RLS](admin/server-setup.md#rls)
- フォームの問いに「✎ 開く m:ss」「↪ 投稿へ」（[フォーム](guide/advanced/form.md)）。アプリの通行証は社外の窓口の口座にも出さない・札に `login_id`（[アプリの通行証](admin/app-pass.md)）。受け箱の古い便を片付ける `npm run cc-queue:trim`（[運用・保守](admin/operations.md#cc-queue-trim)）
- **消えたもの**: 本体の `/mcp` 中継（別マシンは stdio + `TEALUS_API_URL` に。[MCP Server](dev/mcp.md#http-transport)）・`TTS_BROADCAST_MEDIASOUP` と rtc-server の `tts-speak`・`tts-reader`・`tts-sample-all`・agent-server の古い CC ブリッジの受け付け（設定によらず本体が受け付ける。[受け付けは本体が持つ](dev/agents.md#cc-intake)）。`/light2` は `/light` の別名に
- 直した不具合の例: 通話の台帳に残った通話で、その部屋が再起動まで「通話中」のままになり次の着信が出なかった／検索に ID や JSON が並んだ／部屋を削除しても残っていた人の画面に残った／LINE の再送で 2 回投稿された／12 月に「1 月 5 日まで」が前の年で入りえた

!!! danger "★ 更新時の急所（全員に作業があります）"
    1. ★★ **`npm run migrate` を再起動の前に**（`053`〜`057` の 5 本）。未適用があると本体は起動しません。★ 口座が 1 つのままなら、053〜055（RLS）を流しても動きは変わりません。持ち主でない DB の口座（集計・バックアップなど）を自分で作っている所は、053 のあとその口座から行が見えなくなります
    2. ★ **server・agent-server・rtc-server で `npm install` し直す**（★ server は `heic-decode` が増えた = 飛ばすと本体が起動しない・agent-server は codex-sdk 0.177.4・rtc-server は mediasoup 3.34.1）。client を作り直し、agent-server・rtc-server を再起動（古い rtc-server が口 3100 を持ったまま残っていないか確かめる）。courier・dashboard を使っていれば起こし直し・作り直し
    3. ★ **本体と agent-server を同じ版で上げる**（古い agent-server は受け箱に書く）。`agent-server/.env` の `CC_*`（`CC_QUEUE_DIR`・`CC_SKIP_SENDER_IDS` など）は **`server/.env` へ手で写す**（warn が出ません）
    4. ★ **機械用の口（`/api/bot/*`）を口座に合わせて閉じた**: 人の口座で鼓動（`heartbeat`）や状態を送っている自作の部品は 403 になります。その口座に「AIエージェント」の印（`is_bot`）を入れます。ゲストは機械用の口を全部使えません
    5. ★ **パッケージごとにフォルダを写して動かしている所は、repo 直下の `shared/` も写す**（無いと `ERR_MODULE_NOT_FOUND` で起動しない）
    - `POST /api/rooms/:id/messages` で文を送っている自作の連携は `POST /api/bot/push` に替える（スタンプだけになりました）
    - `/mcp` 中継で外から tealus-mcp につないでいた環境は、stdio + `TEALUS_API_URL` に替える
    - ★ この版で `PUT /api/rooms/:id` に `ai_local_only` を送らない（列が無いので 500。実験の LH `npm run lh` のコードは入っているが、既定では何も起きない）

[変更履歴 v0.14.0...v0.15.0（229 コミット）](https://github.com/gamasenninn/tealus/compare/v0.14.0...v0.15.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.15.0)

## v0.14.0 — タスクの保留と共有・音声の通知は文字起こしのあとに（2026年12月1日）

タスク一覧に**保留**と**部屋の人への共有**を足し、音声メッセージの通知は文字起こしを待ってから鳴らすようにしました（無音なら鳴らしません）。後半はリファクタリングを 48 回重ね、その中で見つけた「黙って困ったことが起きる」所を直しています。

**主な変更**

- **タスクの保留**（区分の 5 つ目）— 部屋の中のいちばん最後に、題だけ薄く「保留 11/28〜」と出ます。残りの数・期限切れの数には入りません。**部屋の人への共有** — 「直す」で「部屋の人に共有する」。同じ部屋の人の一覧の下に「共有されたもの」として見えます（見るだけ）。ほかに、説明をたたむ・「直す」で部屋を変える・絞った部屋に足す。[タスク一覧](guide/advanced/tasks.md)
- **音声メッセージの通知は文字起こしのあとに**（無音なら鳴らさない。失敗・30 秒を超えたら鳴らす）。トーク一覧の長押しに「**このルームの通知を切る／戻す**」。[通知設定](guide/settings/notification.md)
- 下のタブの「**プロフィール**」が「**設定**」に（画面の見出しは「設定・プロフィール」）。部屋の ≡ では、自分の設定（このルームの通知・音声の連続再生）がメンバー一覧より上に。[設定・プロフィール](guide/settings/profile.md)
- **通行証つきのアプリを足す・URL を変えるのはシステム管理者だけ**（部屋の管理者は残す・外すだけ）。[アプリの通行証](admin/app-pass.md)
- **AI の道具の「頼んだ人の印」付きの呼び出しは、許した口だけ**（[#564](https://github.com/gamasenninn/tealus/issues/564)）。[API > Bot API](dev/api.md#bot-api)
- アシスタントに今日の日付（日本時間）を渡す（期限を「明日まで」から直すときなどに見当で決めなくなりました）
- 直した不具合の例: 確認の窓で取り消せない操作も Enter で実行された・日本語の変換中の Enter で窓が閉じた／失敗した口が応答を返さず画面が時間切れまで待った／部屋の作成で知らせが失敗すると同じ部屋が 2 つできた／設定ファイルの先頭の BOM で配達役やルームトリガーが止まった／0 時を越えて開きっぱなしの画面の「今日」「期限切れ」が古いままだった

!!! danger "★ 更新時の急所（全員に作業があります。この順で）"
    1. ★ **server で `npm install` し直す**（`n3` が実行時の依存に移りました。`npm ci --omit=dev` の環境は入れ直さないと起動直後に落ちます）。client の `npm install` はその場でビルドするので `--ignore-scripts` を付けます
    2. ★★ **`npm run migrate`**（`051`・`052` の 2 本）→ 本体の再起動。未適用があると本体は起動しません
    3. ★ **client のビルドは本体の再起動のあと**（`npm run build`）。古い画面は保留を描かず、**保留にしたタスクが一覧から消えて見えます**。本体より先にビルドすると、タスクの「元の会話」が別の部屋へ飛びます
    4. ★★ **tealus-mcp が v0.22.0 に**（道具の数は 22 のまま）。再起動の前に `npx -y github:gamasenninn/tealus-mcp#v0.22.0 < /dev/null` を**最後まで**。PowerShell 5.1 は `cmd /c "npx -y github:gamasenninn/tealus-mcp#v0.22.0 < NUL"`、Docker は `docker exec tealus_agent_server_prod` で同じ 1 行。そのあと agent-server を再起動
    - ★ v0.13.0 の手引きは `TRANSCRIPTION_ROOM_EXAMPLES` の置き場を agent-server と誤っていました。正しくは `server/.env`。agent-server 側に書いた人は書き移して本体を再起動
    - 配達役を使っていれば起こし直す
    - ★ **051 のあとに v0.13.0 へ切り戻すと、保留にしたタスクは画面に出ません**（データは消えません）。戻すなら先に保留を外しておきます

[変更履歴 v0.13.0...v0.14.0（92 コミット）](https://github.com/gamasenninn/tealus/compare/v0.13.0...v0.14.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.14.0)

## v0.13.0 — 会話から拾った「人のやること」を、生きている一覧にする（2026年11月27日）

会話から AI がまとめたやることを、更新され続ける**タスク一覧**にしました。AI のセッションに `@cc-` の便を届ける**配達役**と、**CC ブリッジの受け付けを本体で持つ**形も入りました。既読は**人が使っている窓**だけで付くようになりました。

**主な変更**

- **タスク一覧**（[#661](https://github.com/gamasenninn/tealus/issues/661)）— トーク一覧の上の「タスク」から。部屋 → 区分（決める／手を動かす／待ち／今日でなくてよい）→ 1 件 1 行、会社全体の通し番号、期限（期限切れは赤）、各行の「直す」、絞ったまま印刷、マルチトークでは右の帯。AI は頼まれたときに足す・直すが、**済みにはしません**（「済んだようです」の印まで）。[タスク一覧](guide/advanced/tasks.md)
- **部屋を自分の一覧から隠す**（[#655](https://github.com/gamasenninn/tealus/issues/655)）— 長押し／右クリックで「一覧から隠す」。新しい投稿が来たら自動で戻ります。[グループトーク > 部屋を隠す](guide/basic/group.md#hide-room)
- **既読は人が使っている窓だけ**（[#651](https://github.com/gamasenninn/tealus/issues/651)）— 窓が選ばれていて、最後の操作から 3 分以内のとき。マルチトークのパネルはパネルごとに 1 分。[トーク > 既読表示](guide/basic/chat.md)
- **配達役**と管理画面の「**AIの班**」— herdr の中の Claude Code に `@cc-` の便を届け、班ごとの様子を管理画面で見られます。[Agent ガイド > 配達役](dev/agents.md#courier)
- **CC ブリッジを本体で受ける**（`CC_INTAKE=server`、既定 off、[#650](https://github.com/gamasenninn/tealus/issues/650)）— agent-server が止まっていても班に届きます。★ v0.15.0 から設定によらず本体が受けるので、`CC_INTAKE` は要りません。[受け付けを本体で持つ](dev/agents.md#cc-intake)
- **部屋の「人が直した例」を文字起こしの補正に**（`TRANSCRIPTION_ROOM_EXAMPLES=1`、既定 off）。[辞書](admin/dictionary.md)
- **見張り**に配達役の鼓動と、`room_quiet` の「日で切らずに続けて見る」「その語を含む投稿だけ数える」。[ルームトリガーと見張り](admin/automation.md#watchdogs)
- PC のトーク一覧の幅が 320px → 400px（狭いウィンドウのマルチトークは 320px のまま）。社内の画面を検索の巡回に載せない（`robots.txt` と `noindex`、[#654](https://github.com/gamasenninn/tealus/issues/654)）
- 直した不具合: 履歴を読み足すとき同じ時刻の投稿がページの境目で落ちていた（[#664](https://github.com/gamasenninn/tealus/issues/664)）／部屋を移ったとき書きかけ・録音・送信中が次の部屋へ持ち越されていた／トランシーバーが部屋を移っても切れなかった

!!! danger "★ 更新時の急所（全員に作業があります）"
    - ★★ **migrate → 本体の再起動 → client の再ビルド**の順 — migration が 5 本（`046`〜`050`）。未適用があると本体は起動しません（v0.12.0 から）。5 本とも列・表を足すだけです。手順は [サーバー構築 > DBマイグレーション](admin/server-setup.md)
    - ★ **client を本番ビルドし直す**（しないとタスク一覧・部屋を隠すメニュー・既読の新しい判定・「AIの班」のタブが、エラーなしで出ません）
    - ★★ **tealus-mcp が v0.20.0 に**（アシスタントの道具が 19 → 22）。再起動の前に `npx -y github:gamasenninn/tealus-mcp#v0.20.0 < /dev/null` を**最後まで** 1 回流します（`TEALUS_USER_ID and TEALUS_PASSWORD are required` で止まれば済み。打ち切るとキャッシュが欠けたまま残り、AI の道具が 1 つも出ません）
    - 依存の変更は server・agent-server・client とも無し。配達役を使う環境だけ `cd courier && npm install`
    - （v0.13.0〜v0.14.x のとき）`CC_INTAKE=server` を使うなら、**本体と agent-server を同じ版に上げてから**両方の `.env` に書きます（片方だけ古いと両方が受け箱に書きます）
    - Cloudflare を通している環境で「robots.txt を Cloudflare が書く」設定が入っていると、`robots.txt` は上書きされます
    - 切り戻し（v0.12.0 へ）は DB をそのままで動きます。隠した部屋は一覧に戻り、タスク一覧は画面から消えます（表は残ります）

[変更履歴 v0.12.0...v0.13.0（151 コミット）](https://github.com/gamasenninn/tealus/compare/v0.12.0...v0.13.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.13.0)

## v0.12.0 — 黙って失敗していたところを、言うようにする（2026年11月17日）

**押しても何も起きない・AI が答えない・通知が届かない・再起動で仕事が消える**を、理由つきで知らせるように替えました。新しい入口は**アプリの通行証**と**ブラウザから「Tealus でログイン」**です。同じだけ、入口の締め直し（AI の道具・部屋の AI 設定の置き場・通話の入口）が入っています。

**主な変更**

- **アプリの通行証**（[#607](https://github.com/gamasenninn/tealus/issues/607)）— 部屋のメンバーなら、アプリパネルとホームのタブのアプリの前のベーシック認証を飛ばせます。**ブラウザから「Tealus でログイン」**（[#648](https://github.com/gamasenninn/tealus/issues/648)）— 社内のポータルなどに Tealus の ID で入れます。どちらも管理者が相手を決めたときだけ動きます。[アプリの通行証](admin/app-pass.md)
- **トーク一覧のタブ「お客様」**と、口座の印「社外の窓口」— EC サイトのお客様などの部屋をまとめます
- **削除した投稿をシステム管理者が戻せる**（管理画面の「削除された投稿」）、**指示の履歴の ☆ 固定**、**ログインの鍵を使っている間に延ばす**（最初のログインから 30 日で入り直し）
- **初回ログインでパスワードの変更を求める**（管理者が作った・入れ直した人だけ）、**パスワードは 8 文字以上**
- **AI が答えられないときに部屋へ知らせる** — 順番待ち（[#644](https://github.com/gamasenninn/tealus/issues/644)）・AI に届かなかった・再起動で捨てた仕事
- **見張りの見方が増えた** — 通知が届かない人（`push_reach`）・置き場の空き（`disk_free`）・何回続いたら知らせるか（`alert_after`）・agent-server の鼓動。[ルームトリガーと見張り](admin/automation.md)
- **入口の締め直し** — 通話・トランシーバーはログインした部屋のメンバーだけ、AI の書き込みの道具は依頼した人の部屋だけ、部屋の AI の MCP 設定を書けるのはシステム管理者だけ

!!! danger "★ 更新時の急所（全員に作業があります）"
    - ★★★ **migrate を先に、再起動はあと** — migration が 5 本（`041`〜`045`）。**この版から、未適用があると本体は起動しません**（名前と `npm run migrate` を出して終わります）。手順は [サーバー構築 > DBマイグレーション](admin/server-setup.md)。nodemon などで自動で起こし直している環境は、`git pull` の時点で止まるので、migrate のあと自分で起こし直してください
    - ★ **client と管理画面（dashboard）を本番ビルドし直す**（しないと画面は何も変わらず、エラーも出ません）
    - ★ **`npm install` を server・agent-server・rtc-server・ルートで**（依存の穴を lock だけで直しました）
    - ★ **tealus-mcp が v0.17.0 に**。上げた最初の起動は npx のダウンロードで遅いので、先に `npx -y github:gamasenninn/tealus-mcp#v0.17.0 < /dev/null` を**最後まで** 1 回流します（打ち切るとキャッシュが欠けたまま残り、AI の道具が全部つながりません）
    - ★ **部屋の AI 設定 4 つの置き場が変わりました**（`room_settings.json` / `light_prompt.md` / `mcp_config.json` / `CLAUDE.md`）。agent-server の起動で 1 度だけ自動で `<AGENT_WORKSPACE_ROOT>/_room-configs/` へ移ります。**AI の作業場所の中のファイルを手で直したりバックアップしたりしていた環境は、置き場を読み替えてください**（移したあと作業場所に置いても読まれません）
    - ★ **rtc-server も再起動**。本体の `/rtc` 中継を通さず rtc-server を直接外へ出している構成は、接続が断られないか確かめてください
    - cc-bridge を使っている場合は、listen-tealus の `SKILL.md` と `cc-stream.sh` を差し替えます。ログに `[http-denied]` `[change]` `[http-flood]` の行が増えるので、warn を数えて見張っている環境は数え直してください

[変更履歴 v0.11.1...v0.12.0（221 コミット）](https://github.com/gamasenninn/tealus/compare/v0.11.1...v0.12.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.12.0)

## v0.11.1 — 0.11.0 の更新で踏む穴を 2 つ塞ぐ（2026年10月15日）

修正だけの版です。

**主な変更**

- migration 040 を流す前に再起動すると、**どの部屋も削除できなかった（500）**のを直しました（表が無いときは記録を飛ばして削除を通す）
- 起動時の確認が 034〜040 の流し忘れを知らせていなかったのを直しました。台帳と migration のファイルを突き合わせ、`[migration-check] ★ 未適用 N 件: …` と名前つきで警告します

!!! warning "★ 更新時の急所"
    - 0.11.0 からは `git pull` → **server の再起動**だけです（migration・依存・client の変更なし）
    - **0.10.0 から上げる場合は、下の v0.11.0 の急所が全部当てはまります**

[変更履歴 v0.11.0...v0.11.1（2 コミット）](https://github.com/gamasenninn/tealus/compare/v0.11.0...v0.11.1) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.11.1)

## v0.11.0 — 毎日の手間と、見えないところで止まっていたもの（2026年10月15日）

来るはずのものが来ないときに知らせる**見張り**と、画面の手触り（トークを開いたときに前の中身を先に出す・音声編集のキーボード操作）が入りました。同じだけ、入口の締め直し（AI の道具が読める範囲・子プロセスへ渡す環境変数・削除した投稿や部屋の添付）が入っています。

**主な変更**

- **見張り**（[#595](https://github.com/gamasenninn/tealus/issues/595)）— バックアップ・通話履歴・無線の送り込みが来ないとき、業務メモに 1 回だけ知らせます。詳細は [ルームトリガーと見張り](admin/automation.md)
- **トークを開いたとき前の中身を先に出す**（[#600](https://github.com/gamasenninn/tealus/issues/600)）、**送れなかったら文を残して理由を出す**（[#593](https://github.com/gamasenninn/tealus/issues/593)）、**ログインの期限切れでログイン画面へ**（[#539](https://github.com/gamasenninn/tealus/issues/539)）
- **音声の編集画面のキーボード操作（PC）**（[#604](https://github.com/gamasenninn/tealus/issues/604)）— [音声メッセージ](guide/basic/voice.md)
- **通知音はアカウントの設定に**（[#516](https://github.com/gamasenninn/tealus/issues/516)）、1:1 の部屋にも ≡（[#517](https://github.com/gamasenninn/tealus/issues/517)）、通知のタップで部屋へ（[#544](https://github.com/gamasenninn/tealus/issues/544)）— [通知設定](guide/settings/notification.md)
- **マルチトーク**の最小化・最大化・すべて最下部へ・ドラッグで並べ替え・入力欄を畳む — [マルチトーク](guide/advanced/multi-talk.md)
- **削除した投稿・部屋の添付は `/media` で返さない**（[#601](https://github.com/gamasenninn/tealus/issues/601) [#602](https://github.com/gamasenninn/tealus/issues/602)）、**AI の子プロセスへ渡す環境変数を許可一覧に**（[#565](https://github.com/gamasenninn/tealus/issues/565) [#573](https://github.com/gamasenninn/tealus/issues/573)）、想定外の失敗で中身を返さない（[#603](https://github.com/gamasenninn/tealus/issues/603)）

!!! danger "★ 更新時の急所（全員に作業があります）"
    - ★★★ **migrate を先に、再起動はあと** — migration が 7 本（`034`〜`040`）。**034 を流さずに再起動すると、ログインもできなくなります**。手順は [サーバー構築 > DBマイグレーション](admin/server-setup.md)
    - ★★★ **ChatGPT アカウントで Codex を使う環境**（`LIGHTV2_AUTH=subscription` / `DEEP_AGENT_PROVIDER=codex`）— `gpt-5.5` が 2026-10-14 に外されました。**`cd agent-server && npm install`（codex-sdk 0.162.1）と、モデルを `gpt-5.6-sol` に替えることの両方**が要ります。モデル名だけ替えても直りません。詳細は [AIエージェント設定](admin/agent.md)
    - ★ **client を本番ビルドし直す**（しないと画面は何も変わらず、エラーも出ません）
    - ★ **MCP の道具は親の環境変数を受け継がなくなりました**。道具が鍵を環境変数から読んでいた場合、**黙って届かなくなります**。設定の `env` に明示してください（[AIエージェント設定 > MCP設定](admin/agent.md#mcp-settings)）。npx で起動する道具は版を固定してください（[#577](https://github.com/gamasenninn/tealus/issues/577)）
    - （推奨）本番は `NODE_ENV=production`。記録の既定が info になるので、今までどおり `[debug]` 行を残すなら `LOG_LEVEL=debug` も
    - Docker の compose は初回起動で migration を流しません（[#557](https://github.com/gamasenninn/tealus/issues/557)）。`up -d --build` で起動します（[#558](https://github.com/gamasenninn/tealus/issues/558)）

[変更履歴 v0.10.0...v0.11.0（142 コミット）](https://github.com/gamasenninn/tealus/compare/v0.10.0...v0.11.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.11.0)

## v0.10.0 — 「書いていない」を「決めてある」に変える（2026年10月5日）

新しい入口が 3 つ（**ルームトリガー**・**会話モード**・**読み上げのエンジン選択**）入り、同じだけ入口の締め直し（部屋の外のものを指す口・ゲスト・agent-server の設定 API）が入りました。

**主な変更**

- **ルームトリガー**（[#382](https://github.com/gamasenninn/tealus/issues/382)）— 条件が満たされたら定型メッセージを投稿します（毎朝の議事録など）。[ルームトリガーと見張り](admin/automation.md)
- **会話モード**（[#389](https://github.com/gamasenninn/tealus/issues/389)）— AI と押して話す方式で声で往復し、良い答えだけ部屋に残せます。[会話モード](guide/advanced/voice-chat.md)
- **読み上げのエンジンを選べる**（[#444](https://github.com/gamasenninn/tealus/issues/444)）— Aivis に加えて OpenAI / Gemini。部屋ごとにエンジンと声（Aivis 10 / OpenAI 13 / Gemini 30）。[TTS 読み上げ](guide/advanced/tts.md)
- **通知**: ルームごとのオン / オフと機械の投稿の通知（[#463](https://github.com/gamasenninn/tealus/issues/463)）、見ている部屋には鳴らさない（[#475](https://github.com/gamasenninn/tealus/issues/475)）。**日付へ移動**（[#476](https://github.com/gamasenninn/tealus/issues/476)）
- **cc-bridge**: 1 行目に宛先を並べると同報（[#386](https://github.com/gamasenninn/tealus/issues/386)）。行頭にない・飾った mention は起こさない（[メンション](guide/advanced/mention.md)）
- **tealus-mcp v0.15.0** で `edit_message`（ツールは 19）、**`npm run doctor`**、**LINE の引用返信**（[#490](https://github.com/gamasenninn/tealus/issues/490)）、ゲストの制限（[#491](https://github.com/gamasenninn/tealus/issues/491) [#492](https://github.com/gamasenninn/tealus/issues/492)）
- **Redis を外しました**（[#466](https://github.com/gamasenninn/tealus/issues/466)。一度も使われていませんでした）

!!! danger "★ 更新時の急所（全員に作業があります）"
    - ★★★ **v0.9.0 から上げるときの migrate**（[#500](https://github.com/gamasenninn/tealus/issues/500)）— migration の台帳が無いので `npm run migrate` は一度止まります。**案内に `--baseline` が出ても打たないでください**（027〜033 が流れないまま「適用済み」になり、静かに壊れます）。`--baseline-through 026_message_form_type.sql` → `npm run migrate` の順です（[サーバー構築 > DBマイグレーション](admin/server-setup.md)）
    - ★★ **webhook の鍵は両側に同じ値を**（[#478](https://github.com/gamasenninn/tealus/issues/478)）— agent-server の `WEBHOOK_SECRET` と、本体の Webhook 登録の secret
    - ★★ `DEEP_AGENT_PROVIDER=codex` を使ったことがある環境は、**資格情報の置き場の移動**（[#419](https://github.com/gamasenninn/tealus/issues/419)）。pull しただけでは終わりません。手順は本体の [アップグレードガイド](https://github.com/gamasenninn/tealus/blob/main/docs/upgrade-guide.md)
    - ★ **client を本番ビルドし直す**
    - 自己登録は人の利用者が 0 人のときだけ（[#469](https://github.com/gamasenninn/tealus/issues/469)）、開発用 DB のポートは `127.0.0.1` だけ（[#467](https://github.com/gamasenninn/tealus/issues/467)）、`/api/bot/rooms/:id/join` は bot だけ、アップロードした HTML は本体と切り離して開く（CSP sandbox）、リンクプレビューは外の宛先だけ

[変更履歴 v0.9.0...v0.10.0（329 コミット）](https://github.com/gamasenninn/tealus/compare/v0.9.0...v0.10.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.10.0)

## v0.9.0 — 停止の予告を、経路の全部の端点から出す（2026年8月9日）

**主な変更**

- **本体サーバの停止も、別マシンの Claude Code に予告する**（[#368](https://github.com/gamasenninn/tealus/issues/368)）。55 分の寿命で切るときも理由を伝える（[#366](https://github.com/gamasenninn/tealus/issues/366)）
- **LINE: bot を招待した時点でグループが catalog に載る**（[#367](https://github.com/gamasenninn/tealus/issues/367)）。最初の投稿を取りこぼさなくなりました
- **フォームの表示**（[#370](https://github.com/gamasenninn/tealus/issues/370)）— 文字サイズ設定に追随・横に広げる・畳む

!!! warning "★ 更新時の急所"
    - DB migration の追加はゼロです
    - ★ **client を本番ビルドし直す**（フォームの表示が変わらないだけで、エラーは出ません）
    - ★ cc-bridge を使っている場合は、受け取る側の `listen-tealus` skill も差し替える（タグを打っても配布物は切り替わりません）

[変更履歴 v0.8.0...v0.9.0（11 コミット）](https://github.com/gamasenninn/tealus/compare/v0.8.0...v0.9.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.9.0)

## v0.8.0 — AI セッションを本番から引き剥がす（2026年8月2日）

**主な変更**

- **cc-bridge の HTTP 化**（[#214](https://github.com/gamasenninn/tealus/issues/214)）— `@cc-…` の起こす知らせを `/agent-api/cc-queue/stream` で別マシンへ届けられます。狙いは利便性ではなく**隔離**（本番 DB・メディア・鍵のあるホストと AI を動かすホストを分ける）。[Claude Code 連携](guide/integration/claude-code.md)
- **サーバが計画的な停止を自分で予告する**（[#365](https://github.com/gamasenninn/tealus/issues/365)）。予定どおりの切断では AI を起こさない（[#363](https://github.com/gamasenninn/tealus/issues/363)）
- 認可は接続時のままにせず、定期的に取り直す（[#360](https://github.com/gamasenninn/tealus/issues/360)）

!!! warning "★ 更新時の急所"
    - ★ **Node 24 が必須**（`engines` を `>=24.0.0` に。実行時の要件は以前から 24 で、宣言を実態に合わせたもの）
    - ★ cc-bridge を使っている場合は、受け取る側の `listen-tealus` skill も差し替える

[変更履歴 v0.7.0...v0.8.0（23 コミット）](https://github.com/gamasenninn/tealus/compare/v0.7.0...v0.8.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.8.0)

## v0.7.0 — 出したものが端末に届き、使うほど指示が短くなる（2026年7月31日）

iOS の PWA に更新が届かない構造的な問題を根治し、あわせてエージェントへの指示を「登録」させず過去の自分の投稿から再利用できるようにしたリリースです。

**主な変更**

- **PWA 更新検知**（[#355](https://github.com/gamasenninn/tealus/issues/355) / [#356](https://github.com/gamasenninn/tealus/issues/356)）— 新しいクライアントが自分の陳腐化に気づいて更新バナーを出すようになりました。**プロフィール画面の下部にビルド ID が常時表示**され、実機が新旧どちらかを目視で判定できます
- **エージェント指示の履歴ピッカー**（[#354](https://github.com/gamasenninn/tealus/issues/354) / [#357](https://github.com/gamasenninn/tealus/issues/357) / [#358](https://github.com/gamasenninn/tealus/issues/358)）— 🤖 パネルに「最近の指示」が出ます。登録は不要で、過去に自分が送った `@アシスタント` / `@cc-*` 宛のメッセージをそのまま再利用できます。PC では `/` → `↑` がシェルの履歴と同じ操作です。「直近の画像 N 枚で〜」のように数字だけが変わる指示は 1 件にまとまり、**変わる位置だけが選択状態**で挿入されます（挿入するだけで、送信はしません）
- **ルームのタグ削除**（[#351](https://github.com/gamasenninn/tealus/issues/351)）— 従来は追加のみでしたが、タグ画面の「管理」トグルから削除できるようになりました
- **LINE の複数画像を 1 メッセージにまとめる**（[#353](https://github.com/gamasenninn/tealus/issues/353)）— 順不同で別々に届く画像を待ち合わせて 1 件に再構成します（待ち時間は `LINE_IMAGESET_FLUSH_MS`。当時の既定は 15 秒、v0.11.0 で 60 秒に）。詳細は [LINE Bridge 連携](guide/integration/line-bridge.md)
- **organon なしでも語彙の正規化が効く**（[#348](https://github.com/gamasenninn/tealus/issues/348) / [#349](https://github.com/gamasenninn/tealus/issues/349)）— 辞書テーブルから `dictionary.local.ttl` を発行し、エージェントはこれを優先して読みます。organon を導入していない環境でも別名→正規名の正規化が生き続けます

!!! warning "★ 更新時の急所"
    - **DB migration の追加はゼロ**です
    - ★ `cd client && npm run build` — **再ビルドしないと更新検知そのものが入りません**（エラーにはならず、静かに機能しません）
    - ★ `cd agent-server && npm install` + 再起動 — 依存に `n3` が追加されました。忘れると **agent-server が起動時に落ちます**
    - ★ **この版に上げるときだけ**、各端末で 1 回だけ手動リロードが必要です（旧クライアント側に更新を検知する手段がないため）。**次回以降はバナーが自動で出ます**
    - リバースプロキシを挟んでいる場合、`index.html` / `sw.js` / `*.webmanifest` の Cache-Control をプロキシ側が上書きしていないか確認してください

[変更履歴 v0.6.0...v0.7.0（20 コミット）](https://github.com/gamasenninn/tealus/compare/v0.6.0...v0.7.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.7.0)

## v0.6.0 — AI に「構造」を渡す（2026年7月21日）

AI に定型の確認や判断を集めさせるための**汎用フォーム**と、「アシスタントに聞いたつもりが無反応だった」を減らす**エージェントの起動入口**が入りました。

**主な変更**

- **汎用フォーム**（[#336](https://github.com/gamasenninn/tealus/issues/336)）— ルームに回答フォーム（単一選択 + 自由記述）を投稿できます。回答者が [回答する] を押すと、回答が返信として投稿されると同時に担当エージェントが起動します（コピペ + 手書き + 別途メンション、が 1 ボタンに畳まれます）。MCP からは `send_form`（[MCP Server](dev/mcp.md)）
- **エージェント起動入口**（[#338](https://github.com/gamasenninn/tealus/issues/338)）— 入力欄の 🤖 ボタン / メッセージ長押しの「エージェントに送る」で正しい宛先が自動で入ります。**呼び忘れたメッセージを編集して先頭にメンションを足すと、そこから起動**します
- **未適用 migration の起動時 warn**（[#334](https://github.com/gamasenninn/tealus/issues/334)、採用者保護）— migration を忘れた状態でも起動してしまい、機能だけが静かに欠ける事故を、起動ログの `[migration-check]` で可視化しました
- **エージェント受付の可視化**（[#335](https://github.com/gamasenninn/tealus/issues/335)）— `@cc-*` を投げたときに「届きました」と表示が出るようになり、「反応が返るのか分からないまま待つ」状態が解消しました

**直った不具合** — スリープ復帰後に「考え中 / 入力中」が残る（[#340](https://github.com/gamasenninn/tealus/issues/340)）／フォームの回答ボタンが何度も押せる二重回答（[#341](https://github.com/gamasenninn/tealus/issues/341)）

!!! warning "★ 更新時の急所"
    - ★ `cd server && npm run migrate` — 追加は `026_message_form_type.sql` の 1 本。**忘れるとフォーム投稿が DB 制約で失敗**します
    - ★ `cd client && npm run build` — フォーム UI と起動入口が入っているため再ビルド必須
    - `cd agent-server && npm install` + 再起動
    - MCP から `send_form` を使う場合は **tealus-mcp v0.14.8 以上**（タグ固定運用なら pin 更新 + Claude Code のフル再起動）。本体の更新だけでは MCP クライアント側は変わりません

[変更履歴 v0.5.0...v0.6.0（17 コミット）](https://github.com/gamasenninn/tealus/compare/v0.5.0...v0.6.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.6.0)

## v0.5.0 — TypeScript 化と、自己成長する辞書（2026年7月14日）

コードベース全体の TypeScript 化という土台の入れ替えと、**人の修正履歴から別名を自動で学習していく辞書**が入った、範囲の大きいリリースです。

**主な変更**

- **コードベース 100% TypeScript 化**（[#330](https://github.com/gamasenninn/tealus/issues/330)）— 全レイヤーを `.mts` / `.ts` 化し、サーバーは**ビルドせず直接実行**する構成になりました（型検査は別途 `tsc --noEmit`）。★ **この変更により Node 24 が必要**です（[サーバー構築](admin/server-setup.md)）
- **自己成長する変換辞書**（[#327](https://github.com/gamasenninn/tealus/issues/327)）— 別名→正規名の辞書がファイルから DB テーブルへ移りました。**人が文字起こしを直した履歴から別名を自動学習**し、精度の基準を満たしたものだけが実際に効き始めます。管理ダッシュボードに承認 / 却下の育成画面が付きました（[ダッシュボード](admin/dashboard.md)）
- **自ホスト STT + organon 文脈補正**（[#326](https://github.com/gamasenninn/tealus/issues/326)）— `TRANSCRIPTION_MODE=organon` で、自ホストの音声認識の出力を組織の語彙で補正する 2 段構成に切り替えられます（データ主権を保ったまま固有名詞を回収する構成）
- **organon から辞書を自動取り込み**（[#331](https://github.com/gamasenninn/tealus/issues/331)）— organon 側の更新が 5 分以内に辞書と文字起こしへ自動反映されます
- **画像・帳票まわりの強化** — 貼り付け（Ctrl+V）でのアップロード（[#311](https://github.com/gamasenninn/tealus/issues/311)）／1 メッセージの**複数画像・複数文書をすべて読めるように**（[#316](https://github.com/gamasenninn/tealus/issues/316) / [#317](https://github.com/gamasenninn/tealus/issues/317)、従来は 1 件目だけ）／業務語彙を画像 OCR にも効かせる `VOCAB_INJECT`（[#315](https://github.com/gamasenninn/tealus/issues/315)、既定 OFF）
- **完了を表す ✅ リアクションと、その抽出**（[#323](https://github.com/gamasenninn/tealus/issues/323) / [#325](https://github.com/gamasenninn/tealus/issues/325)）— 「✅ が付いていないもの一覧」をエージェントが確実に絞り込めるようになりました
- **Deep のタイムアウトを 5 分 → 8 分に延長**（[#314](https://github.com/gamasenninn/tealus/issues/314)）

**直った不具合** — 音声認識が日本語を中国語と誤検出して文字起こしが壊れる（[#332](https://github.com/gamasenninn/tealus/issues/332)）／日本語ファイル名の文字化け（[#319](https://github.com/gamasenninn/tealus/issues/319)）／画像生成が全失敗（[#313](https://github.com/gamasenninn/tealus/issues/313)、`gpt-image-1` へ移行）／「ルーム情報の取得に失敗しました」の頻発（[#322](https://github.com/gamasenninn/tealus/issues/322)、通信の間欠停止に対するリトライ）

!!! warning "★ 更新時の急所"
    - ★ **Node 24 が必要です。** TypeScript 化により、型注釈をそのまま解釈できない版では起動しません。24 未満では `npm install` 自体が `EBADENGINE` で止まります（[サーバー構築 > 前提条件](admin/server-setup.md)）
    - ★ `cd server && npm run migrate` — 辞書テーブルの `023`〜`025` が追加されました。**忘れると辞書育成タブが 500 になり、自己成長辞書が静かに効きません**（この事故を可視化する起動時 warn は次の v0.6.0 で入りました）
    - `cd client && npm run build` + 全パッケージの `npm install` と再起動

    このリリースはアップグレードガイド（v0.6.0 で新設）のバージョン別ノートより前のため、上記は CHANGELOG からの要約です。

[変更履歴 v0.4.0...v0.5.0](https://github.com/gamasenninn/tealus/compare/v0.4.0...v0.5.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.5.0)

## v0.4.0 — 外部チャネル連携と、room を越える AI 協働（2026年6月21日）

LINE からの投稿を取り込む外部連携と、AI が room の境界を越えて協働するための明示構文が入りました。

**主な変更**

- **LINE Bridge（受信）**（[#288](https://github.com/gamasenninn/tealus/issues/288) 〜 [#291](https://github.com/gamasenninn/tealus/issues/291) / [#309](https://github.com/gamasenninn/tealus/issues/309)）— LINE 公式アカウントへの投稿を Tealus のルームに取り込みます。テキスト / 画像 / 音声（自動で文字起こし）/ 動画 / ファイル / スタンプ / 位置情報の 7 種に対応。詳細は [LINE Bridge 連携](guide/integration/line-bridge.md)
- **`%<部屋名>` — room 間の AI 委譲**（先頭の `%` + 部屋名 + 頼みごと。`ENABLE_CROSS_ROOM_DELEGATION=true` のとき）（[#295](https://github.com/gamasenninn/tealus/issues/295) / [#292](https://github.com/gamasenninn/tealus/issues/292)）— 「どう頼んだか」の言い回しに依存せず、明示構文で確実に他ルームの AI へ委譲できます。複数ルームへの同時委譲も可能です。詳細は [Agent ガイド](dev/agents.md#delegation-syntax)
- **Light の backend を設定で切り替え可能に**（[#292](https://github.com/gamasenninn/tealus/issues/292)）— `AGENT_LIGHT_BACKEND` で v1 / v2 を選べるようになり、**既定が v2 に変わりました**。詳細は [Agent ガイド](dev/agents.md#light-v1-v2)
- **アクセスログ**（[#301](https://github.com/gamasenninn/tealus/issues/301)）— 管理ダッシュボードに最終投稿 / 最終閲覧の集計ビュー。詳細は [ダッシュボード](admin/dashboard.md)
- **ゲスト role の運用開始**（[#282](https://github.com/gamasenninn/tealus/issues/282)）— 外部の問い合わせ者向けに、見える範囲を絞った役割を運用可能にしました。詳細は [AIエージェント設定](admin/agent.md)
- **メッセージの部分コピー**（[#308](https://github.com/gamasenninn/tealus/issues/308)）／**文字起こしの連続編集**（[#302](https://github.com/gamasenninn/tealus/issues/302)、前後の音声へ送りながら編集）／**長文 TTS の失敗防止**（[#300](https://github.com/gamasenninn/tealus/issues/300)、[TTS 読み上げ](guide/advanced/tts.md)）

**直った不具合** — 「考え中」表示が残り続ける / 他ルームに漏れる（[#298](https://github.com/gamasenninn/tealus/issues/298) / [#297](https://github.com/gamasenninn/tealus/issues/297)）／1 件の描画エラーでチャット全体が白紙化する（[#306](https://github.com/gamasenninn/tealus/issues/306)）／送信に失敗しても「送信済み」に見える（[#303](https://github.com/gamasenninn/tealus/issues/303)）／Codex の認証トークンが繰り返し失効する（[#307](https://github.com/gamasenninn/tealus/issues/307)）

!!! warning "★ 更新時の急所"
    - **DB migration の追加はゼロ**です
    - ★ **organon を使っている場合、環境変数の名前と既定値が変わりました**（[#304](https://github.com/gamasenninn/tealus/issues/304)）。`INJECT_ORGANON_POLYSEME`（既定 ON）は**廃止**され、`ORGANON_INJECT=true`（**既定 OFF の opt-in**）になりました。互換の読み替えはないため、**旧名のままでは何も注入されずに静かに動きます**
    - ★ **Light の既定 backend が v1 → v2 に変わりました。** 従来どおり v1 で運用したい場合は `AGENT_LIGHT_BACKEND=v1` を明示してください
    - `cd client && npm run build` + 再起動

    このリリースはアップグレードガイド（v0.6.0 で新設）のバージョン別ノートより前のため、上記は CHANGELOG からの要約です。

[変更履歴 v0.3.0...v0.4.0](https://github.com/gamasenninn/tealus/compare/v0.3.0...v0.4.0) ／ [リリースページ](https://github.com/gamasenninn/tealus/releases/tag/v0.4.0)

## v0.3.0 — 「組織記憶辞書が動作する道具に転化した release」（2026年6月1日）

Phase 4 **organon paradigm operational realization** 完成。Day 14-15-16（5/30-6/1）で **Codex Deep agent + organon polyseme inject pipeline + 5/16 ground truth pattern 解消 + 4 Issue cluster 連続 close** を達成、organon が業務 DB を upstream rectification する thesis が **structural に完成** した転換点 release。

5/12 v0.2.4 → 5/19 organon Day 3 量的成功 → 5/30 Day 14 organon 日次サイクル workflow 化 → 5/31 Day 15 Codex Deep + polyseme inject pipeline 完成 → 6/1 Day 16 release cut の **20 日間の進化** を集約。

### Codex Deep agent + Light backend config 化 + cross-room delegation

- **Codex Deep agent (`deepCodex.js`) 追加 + `DEEP_AGENT_PROVIDER` で切替**（[#276](https://github.com/gamasenninn/tealus/issues/276)、5/31 Day 15、commit `41b0f55`）: 既存 Deep agent（`claude -p` spawn）と並列で `codex exec` spawn 経路を追加。Light v2 で確立した Codex SDK / subscription auth pattern を CLI mode で再現
    - env `DEEP_AGENT_PROVIDER=claude|codex`（default=claude、既存維持）で switch
    - env `DEEP_CODEX_AUTH=subscription|api-key`（default=subscription）で `~/.codex/auth.json` 経由 ChatGPT subscription 認証 = **API cost 0**（Deep mode の 12-50k tokens × call 課金爆発 risk 回避 default）
    - `CODEX_HOME` 動的切替（workspace 配下 `.codex_home/`）、`AGENTS.md`（= `CLAUDE.md` literal copy、Codex CLI 自動 read project context、上限 32 KB）
    - TDD test 34 件追加、全 305 → 317 Green、5/31 dogfood 第 1 例 success（subscription auth confirmed）
    - **Claude MAX 契約必須を超えた選択肢拡大、Anthropic / OpenAI 両 provider Deep mode 同等運用可能化**。詳細は [Agent ガイド > Deep agent — provider 切替](dev/agents.md#deep-provider)
- **AGENTS.md (project root) 新規** = `CLAUDE.md` literal copy（[#276](https://github.com/gamasenninn/tealus/issues/276)、5/31 commit `41b0f55`）

### organon polyseme.sql_mapping auto inject pipeline

- **agent-server: organon polyseme.sql_mapping を全 agent system prompt に自動 inject pipeline**（[#276 follow-up](https://github.com/gamasenninn/tealus/issues/276)、5/31 Day 15、commit `8f28279`）
    - 共通 utility `agent-server/src/lib/organonContext.js` 新規追加、polyseme entries から `sql_mapping` 持つ entries 抽出 + prompt block 整形、**per-request `fs.readFileSync`**（cache なし）で organon 更新即時反映
    - 全 4 agent（Light v1 / v2 / Deep / Deep Codex）の system prompt build に `loadOrganonPolysemeForPrompt()` を 1 行 inject
    - env `INJECT_ORGANON_POLYSEME=true`（default）で inject 有効、`ORGANON_REPO_PATH` で organon repo path override、organon repo 不在環境 silent skip
        - ★ **現在は無効な記述です（当時の仕様）**: v0.4.0（[#304](https://github.com/gamasenninn/tealus/issues/304)）で **`ORGANON_INJECT`（default OFF の opt-in）** にリネームされ、旧名は廃止（fallback 無し）。現行仕様は [Agent ガイド](dev/agents.md#organon-polyseme-inject) を参照
    - **agent-server restart 不要**（organon entries 更新 → 次 request で即反映）、organon-side cycle 1 度回せば 全 agent operational value 即享受
    - 5/31 dogfood 第 2 例 success: Deep Codex 5818 chars / Light system prompt 31756 chars、**両 agent で 5/16 4 round → 0 round 正解 transition N=2 evidence**、user 訂正 0 round
    - 詳細は [Agent ガイド > organon polyseme.sql_mapping auto inject pipeline](dev/agents.md#organon-polyseme-inject)
    - **構築 → data → middleware → 利用 → 業務 自動 pipeline 完成、organon-side が polyseme.sql_mapping を蓄積するだけで全 AI agent が同時に賢くなる architecture realized**

### 採用者保護 + ゲストユーザ Phase 1 MVP

- **tealus-mcp `read_document` が `text/markdown` / `text/plain` / `text/csv` 等の text/* mime を扱えない問題を fix**（[#281](https://github.com/gamasenninn/tealus/issues/281)、5/18、tealus-mcp **v0.13.1** release `aa66826`）: Light agent が自作 markdown attachment を読み戻せない self-inflicted blind spot を fix（5/18 朝の朝礼ルームで再現 → ~40 分で release + production verified）
- **ゲストユーザ role 拡張 Phase 1 MVP**（[#282](https://github.com/gamasenninn/tealus/issues/282)、5/19、3 commits: `b986bad` + `956fc9e` + `a7a102a`）: Issue 起票 → TDD 実装 → production deploy までを **1 day で完走**
    - **Phase A**: migration 022 で `users.role` CHECK constraint 拡張（`('admin', 'user')` → `('admin', 'user', 'guest')`）、既存 user data 影響なし
    - **Phase B**: `server/src/utils/permissions.js` 新規、`isAdmin/isUser/isGuest` role-class check + `canCreateRoom/canInviteToRoom/canSearchUsers` ability check、既存 admin チェック 5 箇所を helper 関数経由に統一
    - **Phase C**: route-level access control（POST /api/rooms / GET /api/users 等に guest guard、guest → 403）
    - 累計 **+33 test cases / 全 38 suite / 414 tests pass、regression ゼロ**
    - 3 層構造の正典化（Layer 1 schema / Layer 2 logic / Layer 3 route guard）、[#124](https://github.com/gamasenninn/tealus/issues/124) ゲストルーム構想からの pivot、採用者 #2 voice trigger 解除 candidate
- **migration 016 announcement 誤公開 bug 修正**（5/21、commit `b535dca`）: `npm run migrate` 再実行のたびに `is_published=true` 書き戻しが走る bug を fix、`recovery-2026-05-21-announcement-republish-fix.sql` を提供
- **#287 vocab cache reset endpoint**（`POST /api/admin/transcription/reload-vocab`、5/28、commit `12d67cf`）: `transcription_guideline.json` 編集後の即時反映用、server restart 不要

### docs surface 化 — Phase 5 narrative の docs 化

- **[Tealus とは](what-is-tealus.md) 新規 — disclosure 階段の入口 doc**（5/18、本体 commit `cc3ed58`、147 行 / 9 section）: LP（controlled disclosure）/ [organic ontology 概念設計](concepts/organic-ontology.md)（full disclosure）/ organon（運用 manual）の middle layer
- **[organic ontology 概念設計](concepts/organic-ontology.md) 大幅 update**: organon v0.5 → v0.5.1 → v0.6 schema candidate（cover rate 4.55% → 27.3% → 57% → 74%、entries 8 → 12 → 20 → 26、hazard family 8 → 11 → 24 軸）、Layer 4 で **第 6 layer sub-pipeline 6a + 6b 構造**（SQL bridge thesis、5/21）+ **第 7 layer candidate**（architect-mediated organon ingestion、5/19 + 5/21 で N=2 near-confirmed）+ **14 軸目 candidate**（observer-architect-duality、N=2、5/19 + 5/21）+ maturation curve（5 日連続 layer surface、5/17-5/21）+ **3 段機能進化**（観測装置 → 自己訂正装置 → 元データ整流装置）の Stage 3 外向き因果 loop が artificial ontology との分水嶺
- **第 1 例 feedback loop 量的成功 4/4 ✅ confirmed**（5/19 Day 3 朝礼 STT）: 「上山」「アンプリ」「中田」「クラッチー」全て 0 件、27 時間で round-trip closure 完結（organon Day 2 hazard 発見 → 23 分 round-trip で本体 vocab 38→42 → Day 3 量的確認）
- **[アーキテクチャ](dev/architecture.md) に Phase 4 中盤 SVG + Tealus ↔ organon 接続層 SVG 追加**（5/18 + 5/30、本体 commits `208370a` + `97a9976`）
- **`docs/images/` 整備**: organic-ontology-concept.svg / organic-ontology-architecture.svg / phase4-architecture.svg / organon-functional-evolution.svg / tealus-organon-architecture.svg（5 SVG）+ 同名 PNG（2x rasterize）、Noto Sans JP / Tealus brand teal / 結晶感配色の 統一 style
- **organon repo daily cycle workflow 化**（Day 14、5/30、[#286](https://github.com/gamasenninn/tealus/issues/286) close）: `.claude/skills/organon-daily/SKILL.md` 構築層 skill 化境界設計
- **4 Issue cluster 連続 close**（5/30-6/1）: [#286](https://github.com/gamasenninn/tealus/issues/286)（organon 日次サイクル）/ [#276](https://github.com/gamasenninn/tealus/issues/276)（Codex Deep + spike）/ [#283](https://github.com/gamasenninn/tealus/issues/283)（organic ontology × DB bridge = 6b SQL upstream rectification）/ [#202](https://github.com/gamasenninn/tealus/issues/202)（AI 協業基盤 / 班間情報非対称 umbrella、structural completion marker）

### UI + presentation docs（5/13-5/15 累積も統合）

- **`#284` STT default → `gpt-4o-mini-transcribe`**（5/25、commit `58daf43`）: 無音/ノイズ幻覚を既存 filter で空化、組織記憶辞書 + 業務無線 use case で安定
- **`#156` Phase 1: チャット画面 RoomSettings に「エージェント設定」section + TTS 音声モデル選択**（5/15 + 5/25、commits `6ac122f` + `a0b0e24`）: ルームメニュー → 設定 から応答モード（auto / all / mention / off）と Light Agent / Deep Agent prompt + TTS 音声モデルを変更可能。`#156` follow-up（5/15、commit `b3f4ec9`）で RoomSettings section 順序を「個人 → ルーム（admin）→ システム（sysAdmin）→ エージェント」に変更
- **`#273` メッセージ表示で段落内改行 `\n` を `<br>` として render**（5/14、commit `bdf3ccc`、`remark-breaks` plugin 追加）: CommonMark soft wrap で消えていた user 入力改行を保持、コードブロック / MD 強調 / table / list は完全 unchanged
- **`#274` agent prompt に `reply_to` / `reply_to_message` を伝達する構造修正**（5/14、commits `28698bb` + `c8f044b`）: L1 server webhook payload + L2 agent-server dispatcher（`buildReplyToHint` helper）+ L3 room config の 3 層、議事録 9 section 100% 反映を dogfood verify
- **`#208` follow-up: tealus-mcp v0.14.0 `get_message_edit_history` MCP tool**（5/24、commits `c8afcb4` + `1c85073` 等）: text edits + voice/video transcription versions 統合返却、organon daily cycle の edit history 観察用。**MCP ツール 16 → 17**。5/24 Day 8 user **1 instrument 主義**提案起源、mining script の正式 deprecation 候補（Day 10 で確定）
- **iOS PWA input focus 時の auto-zoom 防止**（5/13、commit `4d00839`）: iOS Safari の auto-zoom 挙動（font-size < 16px の input にフォーカスすると画面拡大）を採用検討者 iPhone dogfood で観察 → 翌日 fix
- **MemberList のメンバー操作 button をメンバー一覧直下に移動**（5/15、commit `1f849f4`）: Gestalt 近接の原則準拠、`#156` で UX 全体が見えて気付いた連鎖改善
- **`#168` Phase 1 sub-task: 通知設定 doc + トラブルシューティング新規作成**（commit `497b5fb`）: 5 section 構成（PWA install / 通知許可 / バッテリー最適化 / 二経路 defense in depth / 既知制限）
- **`#209` sub-1.1: `philosophy.md` v2 — organic ontology section 新設**（commit `4c81236`）: 5/11 user 言語化（organic ontology）を 4 柱の手前に layer として配置、5/11-5/14 dogfood の cycle 検証 4 例
- **`#209` sub-1.2: `elevator-pitches.md` v2 — 推奨案 E に 3 軸追記**（commit `a3490bc`）: 業務 DB / cross-modality dividend / 採用者 voice → 機能進化 cycle
- **`#209` sub-2: README opening narrative refresh + ロードマップ v0.2.x 反映**（commit `a9a3444`）: tagline「AI が組織の記憶を声で運ぶ」、Phase 4 物語化 section 新設
- **`#209` sub-5: `walkthrough-script-v1.md` 追加**（commit `cb105bd`）: 5/7-5/14 dogfood log を物語化した 6-7 分 walkthrough script v1 draft、5 act 構成
- **`#270` agent-server: `enqueueForRoom` にルームキュー外側タイムアウト**（5/25、commit `a0a941f`）: room queue dead lock 防止 layer 追加

!!! info "Phase 4 → Phase 5 narrative の質的 jump"
    v0.3.0 は **「組織記憶辞書が動作する道具に転化した release」** として、Phase 4 中盤の `organon paradigm operational realization` を完成 phase に押し上げた釘です。5/16 dogfood の **4 round LLM 訂正 → 1 round 正解** transition が両 agent path（Light + Deep）で N=2 evidence として再現、**「construction → data → middleware → 利用 → 業務」自動 pipeline** が成立しました。詳細な narrative は [organic ontology 概念設計](concepts/organic-ontology.md) を参照。

## v0.2.4 — voice transcription completion + 動画文字起こし（2026年5月12日）

v0.2.3 cut（5/10）から **2 日 interval** での高速 release。Phase 4 中盤の「採用者第 2 号 不参加見込みの状況で逆説的に release pedagogy を磨く」観察期にあたる release で、**voice transcription pipeline を `gpt-4o-mini-transcribe` + 業務辞書 inject へ完成 phase**、**動画/音声文字起こし機能** （`transcribe_media` MCP tool）が追加されました。

### 新機能

- **動画/音声文字起こし** （[#271](https://github.com/gamasenninn/tealus/issues/271)、tealus-mcp v0.13.0）: `transcribe_media` MCP tool 新設。`get_message_media` の 10MB 上限で動画が取得できない問題を構造解、server-side で ffmpeg `-vn` audio 抽出 → Whisper API → AI 整形 → text 返却。`POST /api/bot/messages/:id/transcribe` 新 endpoint + thin MCP wrapper の組み合わせ。**MCP ツール 15 → 16**
- **PWA App Badge**（テスター要望、commit `6319cdd`）: ホーム画面アイコンに **未読数バッジ** を表示。Service Worker 経由で OS native badge API を叩き、Tealus を開かなくても未読件数が一目で分かる

### voice transcription 劇的改善（[#269](https://github.com/gamasenninn/tealus/issues/269) Phase 2 完走）

- **default model 切替**: `WHISPER_MODEL` default を `gpt-4o-transcribe` → **`gpt-4o-mini-transcribe`** に。採用者が `.env` 未設定でも最初から vocab inject 効果 + cost ~半分
- **model-aware vocabulary inject**: `WHISPER_VOCAB_INJECT_MODELS` env で対象 model を制御。`gpt-4o-mini-transcribe` / `gpt-4o-transcribe` に業務辞書を `用語: ...` 形式で whisper_context に注入、`whisper-1` は legacy bias 観測 history のため除外
- **prompt 上限拡張**: whisper-1 の 200 char (224 token 由来) から、新世代 transcribe の **2,000 char** (16,000 token の 1/8、安全側) に model-aware で切替
- **切り捨て方向 fix**: `slice(-N)` 末尾保持 → **`slice(0, N)` 先頭保持** に変更。whisper_context が先頭で安定、vocab list が末尾切れに
- **辞書 / aliases / guidelines 強化**: vocabulary 37 → 38 entries、aliases 35 → 46、業務固有 transcribe pattern 2 種追加 (`の→-` / `JA→D+日付-n`)
- **dogfood 6/6 完璧**: グレンコンテナ / マニアスプレッダ / ハーベスタ / みこがい / ガマ / たけのこ 等の業界用語 + 短人名すべて正確認識、control 文も clean、副作用なし

### Fixed — dormant bug 5 件

- **voice transcription 3 段 cascade fix** ([#269](https://github.com/gamasenninn/tealus/issues/269) Phase 2 follow-up): Whisper API が無音/ノイズ/短すぎる音声に対し **prompt を echo** する hallucination 検出 (`isWhisperPromptHallucination`)、短文 ( < 10 chars) を「意味なし」と判断する AI 整形 overreach の skip、「空文字」「(空)」「無音」等の **Japanese meta literal** を返す bug の post-process 防御 (`isMetaEmptyLiteral`)
- **light `agent_tool_end` heuristic 撤廃** (commit `3555cd3`): false positive で user に誤印象を与える「error」表示の判定 heuristic を撤廃
- **Deep agent timeout 構造 fix** ([#252](https://github.com/gamasenninn/tealus/issues/252) follow-up): timeout path に `deepRegistry.sweepByWorkspacePath()` 適用 (#252 cancel path と同型)、`setTimeout(..., 10000)` safety net で room queue dead lock 解消
- **ffmpeg Windows shell redirect**: 動画 audio 抽出時の Windows shell stderr 捕捉 + mp3 codec 統一 (`#271` follow-up)
- **agent-server tealus-mcp pin update**: pin を v0.11.1 → v0.13.0 に (Light v1 / v2 / Deep 全 agent path、`transcribe_media` を registered tools 一覧に追加)

### v0.2.3 後の累積 (5/10-5/11 完了済 work も含む)

v0.2.3 release tag cut (5/10) 後に completed していた以下も v0.2.4 に含まれます:

- **HTTP transport Phase 1 alpha** ([#264](https://github.com/gamasenninn/tealus/issues/264)、tealus-mcp v0.12.0-v0.12.3 の 4 release): cross-machine 構成への構造解 (下記 v0.12 group entry 参照、公開 docs 反映は [Issue #12](https://github.com/gamasenninn/tealus-docs/issues/12))
- **Light v1/v2 parity for `light_prompt.md`** ([#258](https://github.com/gamasenninn/tealus/issues/258) follow-up): Light v2 (`lightV2.js`) でも room workspace の `light_prompt.md` を読み込むよう parity 化、per-room MCP + per-room prompt の組み合わせで Light v2 でも query 精度を 1 室単位で tune 可能に
- **本体 docs 反映** ([#268](https://github.com/gamasenninn/tealus/issues/268)): `setup-ai-agent.md` に Light v2 + LIGHTV2_AUTH subscription path、`setup-cc-tealus-bridge.md` に cross-machine + Syncthing walkthrough + HTTP transport ステップ 5A、`03_アーキテクチャ設計.md` に Phase 4 narrative + HTTP transport 構成図 + Light v1/v2/Deep tier 表 を反映

!!! info "release pedagogy 観察"
    v0.2.3 (5/10) → v0.2.4 (5/12) の **2 日 interval** は Phase 4 中盤の高速 release pattern (1 日 5-9 commit の濃度) と整合します。採用者第 2 号 不参加見込みの状況で **release tag 自体が「voice transcribe が完成 phase に到達」という採用者向け narrative anchor** として機能している release です。

## tealus-mcp v0.12.0 - v0.12.3 — HTTP transport（cross-machine 構成）（2026年5月8-10日）

cross-machine MCP 構成への構造解として、**StreamableHTTPServerTransport** を導入（[tealus #264](https://github.com/gamasenninn/tealus/issues/264) Phase 1 alpha）。stdio path は default 維持で既存採用者環境は無変更、HTTP transport は **opt-in の選択肢**。

| version | 内容 |
|---|---|
| **v0.12.0**（5/8） | StreamableHTTPServerTransport 導入、初版 |
| **v0.12.1**（5/10） | dotenv で `.env` 読み込み追加（host mode 運用の友好度向上） |
| **v0.12.2**（5/10） | `/mcp/health` endpoint 追加（proxy 経由 reachability check） |
| **v0.12.3**（5/10） | **stateful session 管理**（proper MCP client = Claude Code 対応の構造 fix、`tools/list` failure を解消） |

tealus 本体側で `/mcp` proxy 追加（★ v0.15.0 で消え、今は 404。[tealus commit `b3fb3f7`](https://github.com/gamasenninn/tealus/commit/b3fb3f7) + pathRewrite fix [`6181ff0`](https://github.com/gamasenninn/tealus/commit/6181ff0)）、採用者向け walkthrough は本体 `setup-cc-tealus-bridge.md` ステップ 5A。

!!! info "HTTP transport のその後"
    本体の `/mcp` 中継は v0.15.0 で消えました。今の別マシン構成は stdio + 外から届く `TEALUS_API_URL` です（[Claude Code 連携](guide/integration/claude-code.md)）。

## v0.2.3 — Phase 4 maturation（2026年5月10日）

5/3-5/10 の **Phase 4 中盤** で累積した 79 commits / 41 issues を整理した release。**Light v2（codex SDK backed）の並列追加**、tealus-mcp v0.10.0/v0.11.x 連携、PC 2-pane layout、Deep cancel path、E2E verification harness + LLM-as-judge layer、`cc-aliases.json` による `@Claude` alias 化、複数の採用者保護 trap 解消などを含む。

### Light v2 / agents

- **Light v2（codex SDK backed）並列追加**（[#258](https://github.com/gamasenninn/tealus/issues/258)）: `/light2` prefix、`@openai/codex-sdk` v0.128.0 経由、resident service ではなく **ephemeral subprocess via SDK** モデル。Light v1（OpenAI Agents SDK）は無変更で並列共存
- **`LIGHTV2_AUTH=subscription` 認証 path**（[#258](https://github.com/gamasenninn/tealus/issues/258) follow-up）: ChatGPT Plus / Pro 持ちの採用者は API cost 0 + Fast Mode access の選択肢。default は `api_key` で既存採用者を保護
- **router の mention 後 prefix 検出 fix**（[#258](https://github.com/gamasenninn/tealus/issues/258) follow-up）: group room の `@bot /light2 ...` が v1 落ちしていた bug、`stripLeadingMentions` helper 追加
- **agent_message multi-emit 修正**（[#260](https://github.com/gamasenninn/tealus/issues/260) follow-up）: codex SDK は 1 turn で `agent_message` を複数回 emit、最後の空文字列で前 text を上書きしていた bug。「最後の非空 agent_message を採用」に修正
- **tealus-mcp child process への env 伝播 fix**（[#260](https://github.com/gamasenninn/tealus/issues/260) follow-up）: codex SDK の `mcp_servers` config は `...process.env` 不継承、明示 env 指定で `OPENAI_API_KEY` / `GOOGLE_API_KEY` 等を child に渡す。副次的に [#261](https://github.com/gamasenninn/tealus/issues/261) vision fallback skip も解決

性能比較（実機 5/7 verify、gpt-4o-mini 単価）: 単純会話 v1/v2 2.07x cost / cross-room TODO 分類 v1/v2 3.78x cost、ただし cross-room 完結率は v2 が明確に勝る。推奨運用は **単純会話 / 単 room → v1、cross-room → v2、ChatGPT Plus 持ち → v2 (subscription path)**。

### MCP エコシステム拡張（ツール 11 → 15）

- **tealus-mcp v0.10.0**（5/5、[#254](https://github.com/gamasenninn/tealus/issues/254)）: `list_tags` ツール追加（bot 全 room の tag 一覧を usage 順で返す discovery primitive）、新 server endpoint `GET /api/bot/tags`。LLM 向け MCP は CRUD だけでなく **list / discovery primitive** が必須という教訓
- **tealus-mcp v0.11.0**（5/8、[#260](https://github.com/gamasenninn/tealus/issues/260)）: `send_text_as_file` + `generate_and_send_image` ツール追加（Light v2 機能 parity）。長文 text を file 添付 / DALL-E 3 経由の画像生成 + 投稿の composite action（★ 画像モデルは v0.5.0 [#313](https://github.com/gamasenninn/tealus/issues/313) で `gpt-image-1` に移行済み）
- **tealus-mcp v0.11.1**（5/8、[#262](https://github.com/gamasenninn/tealus/issues/262) Phase 2 で surface）: `read_document` の `pdf-parse` parseError も Gemini Vision fallback の trigger 条件に追加（image-only PDF / 構造異常 PDF への robustness 向上）、README に env 名 trap 警告 callout（[#267](https://github.com/gamasenninn/tealus/issues/267)）
- v0.8.0 / v0.9.0 の `read_document` foundation（PDF / DOCX / XLSX 解析 + Gemini Vision fallback）も v0.2.3 期に統合

!!! warning "Gemini Vision fallback の Privacy 注意"
    Gemini free tier は Google が製品改善に利用、human reviewer が input/output を処理する可能性あり。社内文書を扱う場合は **paid billing account に紐付けた key 推奨**、または `DOCUMENT_VISION_PROVIDER=none` で disable。

### E2E verification harness + cc-aliases

- **E2E harness Phase 1**（[#262](https://github.com/gamasenninn/tealus/issues/262)）: `agent-server/tools/e2e/` に 6 scenarios、**3 layer judgment**（決定論層 / 観察層 / 人 review 層）。test bot user + test room で本番 DB 隔離、実機 path を全通す
- **LLM-as-judge layer（Phase 2.b）**（[#262](https://github.com/gamasenninn/tealus/issues/262)）: bot 応答を LLM（default `gpt-4o-mini`）に採点させる **観察層**（warn-only）。決定論層では捉えられない semantic correctness を可視化、score < min_score → warn (fail にはせず LLM 採点 variance 許容)
- **`cc-aliases.json`**（[#263](https://github.com/gamasenninn/tealus/issues/263)）: `@Claude` 等の自然な mention 名を Claude Code session に routing する設定ファイル化、code 変更不要で alias 追加可能

### 採用者保護（trap 連鎖解消）

- **rtc-server bundle.js auto-build**（[#234](https://github.com/gamasenninn/tealus/issues/234)）: `postinstall` で esbuild、起動時 sanity check で不在時 loud warn
- **test pollution 防止**（[#235](https://github.com/gamasenninn/tealus/issues/235)）: production code に `AGENT_CONFIG_DIR` / `AGENT_MCP_CONFIG_PATH` env override 追加、test 内で tmpDir に隔離。[#231](https://github.com/gamasenninn/tealus/issues/231) F1+F2 の表現を「admin UI 上書き耐性」→「test pollution 耐性」に訂正
- **`/system` redirect bug fix**（[#247](https://github.com/gamasenninn/tealus/issues/247)）: `app.get('/system/*', ...)` wildcard が `/system` 単独に match せず SPA fallback していた長期残留 bug
- **Router `max_completion_tokens`**（[#256](https://github.com/gamasenninn/tealus/issues/256)）: OpenAI 新 model で `max_tokens` が reject される問題
- **Vite dev server proxy 拡張**（[#257](https://github.com/gamasenninn/tealus/issues/257)）: `/agent-api` `/rtc` 漏れで dev mode の TTS / cancel / RTC が動かない trap、4 番目の採用者第 1 号 dogfood で発見
- **Portal iframe 通知 UX**（[#259](https://github.com/gamasenninn/tealus/issues/259)）: X-Frame-Options で iframe が空表示になる「ダンマリ」現象、常時表示の「↗ 新タブで開く」escape link + load timeout overlay
- **tealus-mcp env naming trap 警告**（[#267](https://github.com/gamasenninn/tealus/issues/267)）: `API_URL`（prefix なし）vs `TEALUS_API_URL` の silent fail 予防、README に ❌/✅ 比較 callout 追加
- **`setup-ai-agent.md` に Light v2 反映**（[#268](https://github.com/gamasenninn/tealus/issues/268)）: 採用者第 2 号 onboarding 直結、ステップ 9 で Light v2 / LIGHTV2_AUTH subscription path / 新 MCP tools 案内（本体 repo docs）
- **STT model 比較検証 Phase 1**（[#269](https://github.com/gamasenninn/tealus/issues/269)）: トランシーバー用途で `gpt-4o-mini-transcribe` + 辞書 prompt が業務無線音声で有望と判明、`WHISPER_MODEL` 用途別 guidance を `.env.example` に反映（コード改修 Phase 2 は v0.2.3 後で別途）

### UI / UX 完成度

- **`share_text_as_file` tool**（[#244](https://github.com/gamasenninn/tealus/issues/244)）: OCR / 整形 text を DL 可能 file として届ける agent custom tool。後に tealus-mcp v0.11.0 で `send_text_as_file` として MCP 化
- **hallucinated link 抑制**（[#245](https://github.com/gamasenninn/tealus/issues/245)）: gpt-5.4-mini が `sandbox:/mnt/data/...` を捏造する training bias、prompt-level で 2 layer 防御（tool description + `default_system_prompt.md` の禁止 URL section）
- **file 添付の DL filename を原本名に**（[#246](https://github.com/gamasenninn/tealus/issues/246)）: 旧 `<a target="_blank">` で cryptic basename になっていた問題を `<a download={file_name}>` で UX 完結。「ダウンロードは第一版要素」（user 観点）
- **文字起こし編集 modal の音声再生スライダー**（[#248](https://github.com/gamasenninn/tealus/issues/248)）: 原音を聴きながら文字起こしを修正できる、長尺の voice で効果的
- **Deep agent cancel**（[#250](https://github.com/gamasenninn/tealus/issues/250)-[#252](https://github.com/gamasenninn/tealus/issues/252)）: ユーザーが応答途中で中断できる UI button + Windows での `taskkill /T /F` + PowerShell sweep（[#252](https://github.com/gamasenninn/tealus/issues/252) で発覚した orphan kill の critical bug fix）+ redundant timeout message 抑制
- **mention picker に `cc-proj` 仮想 user**（[#253](https://github.com/gamasenninn/tealus/issues/253)）: `@cc-{project}` 形式を picker で選択可能に
- **Reply 引用 tap → 元 message scroll**（[#255](https://github.com/gamasenninn/tealus/issues/255)）: リプライ吹き出し内の引用部分タップで元のメッセージへスクロール + ハイライト

## v0.2.2 — cc-tealus + transcription quality jump（2026年5月2日）

業務メモから 5/2 朝に届いた現場声 3 件を 6 時間サイクルで Issue 起票 → 実装 → close まで完遂したリリース。Tealus の self-improving 哲学を release process そのもので体現。

- **cc-tealus リアルタイム連携 Phase A**（[#213](https://github.com/gamasenninn/tealus/issues/213)）: agent-server が `@cc-{project}` mention を検知して file beacon 経由で Claude Code session を sub-second wake-up。agent-server を「**AI 班 dispatcher**」へ進化させる構造判断の入口
- **voice 再文字起こし機能**（[#216](https://github.com/gamasenninn/tealus/issues/216)）: 文字起こしが失敗 / 不適切な voice メッセージを手動 retry 可能に。新 endpoint `POST /api/messages/:id/transcription/retranscribe`
- **gpt-4o-transcribe default 採用**（[#217](https://github.com/gamasenninn/tealus/issues/217)）: whisper-1 の hallucination（TV 字幕由来 noise 等）が大幅軽減。env `WHISPER_MODEL` で旧モデル戻し可
- **tealus-cli credentials defensive**（[#212](https://github.com/gamasenninn/tealus/issues/212)）: watch モードで JWT 再取得時の再発バグに対する起動時 freeze 防御層

## tealus-mcp v0.7.0 — get_messages verbosity 制御（2026年5月2日）

tealus 本体は `[Unreleased]` だが、tealus-mcp 側は初の versioned release。

- `get_messages` ツールに `include_transcription` / `include_raw` の 2 flag 追加（[tealus-mcp #1](https://github.com/gamasenninn/tealus-mcp/issues/1) / [tealus #219](https://github.com/gamasenninn/tealus/issues/219)）
- voice transcription inline 形式が 3 段階に: id-only / default（formatted_text のみ）/ +raw_text
- 本体側 consumer は `formatted_text || raw_text` fallback chain で動作、整形空 voice で raw garbage を LLM に渡さない improvement として動作

## v0.2.1 — install/onboarding patch（2026年5月1日）

v0.2.0 公開直後の他マシン install テストで発見された 2 件のバグを即日 fix した patch release。

!!! warning "Node.js 20+ 必須化（破壊的変更）"
    全 6 package.json に `engines.node: ">=20.0.0"`、ルート `.npmrc` に `engine-strict=true` を導入。**Node 18 環境では `npm install` が `EBADENGINE` で hard fail** します。原因は Node 18 に `File` global が未追加で `undici` v6+ が crash するためです。

    ★ **これは当時の要件です。** v0.5.0 の TypeScript 化（[#330](https://github.com/gamasenninn/tealus/issues/330)）以降、**現在の要件は Node 24** です（[サーバー構築 > 前提条件](admin/server-setup.md) 参照）。

- **Node.js 20+ 必須化**（[#210](https://github.com/gamasenninn/tealus/issues/210)）: cryptic crash → install 時点 hard fail に
- **初回ユーザー auto-promote**（[#211](https://github.com/gamasenninn/tealus/issues/211)）: 最初の非 Bot ユーザー（`is_bot=false` の COUNT が 0）が登録時に自動 admin role に。Mattermost / Rocket.Chat / GitLab 標準の OSS first-user-admin パターン

## v0.2.0 — OSS 公開直後の機能拡充（2026年4月30日）

v0.1.0 OSS 公開（2026-04-26）から 4 日間の累積成果。新機能 19 件 + behavior change 3 件 + bug fix 4 件。SemVer 0.x 慣習に従い minor バージョンアップ（v0.1.0 → v0.2.0）。

### MCP エコシステム拡張（11 ツール）

- **MCP 6 → 11 ツール**: `delete_room`（[#207](https://github.com/gamasenninn/tealus/issues/207)）/ `create_room`（[#200](https://github.com/gamasenninn/tealus/issues/200)）/ `search_messages`（[#194](https://github.com/gamasenninn/tealus/issues/194)）/ `mark_tag_done`（[#197](https://github.com/gamasenninn/tealus/issues/197)）/ `get_message_media`（[#185](https://github.com/gamasenninn/tealus/issues/185) 派生）
- **mcp-server 独立 repo 化**（[#187](https://github.com/gamasenninn/tealus/issues/187)）: [`gamasenninn/tealus-mcp`](https://github.com/gamasenninn/tealus-mcp)、`npx -y github:gamasenninn/tealus-mcp` で zero-config 利用
- **Light agent も Tealus MCP 統合**（[#199](https://github.com/gamasenninn/tealus/issues/199)）: 外部クライアントと本番 AI が同じ 11 ツールで動作

### Docker 全サービスデプロイ Phase A

- **`docker-compose.full.yml`**（[#188](https://github.com/gamasenninn/tealus/issues/188)）: `docker compose up` 1 コマンドで server / agent-server / client / dashboard を起動
- multi-stage build で client/dashboard dist 同梱、起動時マイグレーション自動実行
- Mac / Windows / Linux 全対応

### TTS 配信を rtc-server から独立

- **TTS Socket.IO blob default**（[#189](https://github.com/gamasenninn/tealus/issues/189)）: aivis-cloud TTS 配信経路を mediasoup → Socket.IO blob に切替、**rtc-server なしで Aivis 高品質 TTS 動作**
- legacy mediasoup 配信は `TTS_BROADCAST_MEDIASOUP=true` で復活可能（後方互換）。★ v0.15.0 で消えました。書いても読みません

### voice transcription 自己改善基盤（内部実装）

- transcription pipeline カスタマイズ機構（[#204](https://github.com/gamasenninn/tealus/issues/204)）: vocabulary + guidelines を AI 整形段階に注入
- 自動学習 Phase 1 mining（[#206](https://github.com/gamasenninn/tealus/issues/206) / [#208](https://github.com/gamasenninn/tealus/issues/208)）: 編集履歴（AI 版 vs. 人間訂正版）から alias 候補を mining

### Pitch deck 公開

- **<https://tealus.dev/pitch/>**（[#209](https://github.com/gamasenninn/tealus/issues/209)）: Marp 形式 ~45 slides + 音声ナレーション、OSS 採用検討者向け Full pitch

### 後方互換性

True breaking change: **0 件**。すべての behavior change は env / config / migration で mitigation 可能。

注意点:
- migration 021 で `pg_trgm` extension 必要（managed PostgreSQL の場合は CREATE EXTENSION 権限要確認）
- `mcp-server` 旧 repo path から `github:gamasenninn/tealus-mcp` への切り替え推奨
- vite dev server で外部ホスト経由 access する場合 `VITE_ALLOWED_HOSTS` env 設定要

## v0.1.x — OSS 公開後の中間アップデート（2026年4月26日〜）

v0.1.0 OSS 公開後、Docker 化・TTS 配信刷新・MCP エコシステム拡張を中心に多数の改善が入りました。

### Docker フルデプロイ化（[#188](https://github.com/gamasenninn/tealus/issues/188)）

- `docker-compose.full.yml` で server / agent-server を 1 コマンド起動
- `docker-compose.rtc.yml` で rtc-server をオプショナル追加（Linux 限定）
- 各サービスに multi-stage Dockerfile（server ~312MB / agent-server ~261MB / rtc-server ~307MB）
- Mac / Windows / Linux 全対応（rtc-server 抜き default で host 制約なし）

### TTS 配信刷新（[#189](https://github.com/gamasenninn/tealus/issues/189)）

- 旧来の mediasoup PlainTransport 配信 → **Socket.IO blob 配信**を default に
- 結果: rtc-server なしで Aivis 高品質 TTS が動作可能に
- legacy 互換: `TTS_BROADCAST_MEDIASOUP=true` で旧経路に切替可能（★ v0.15.0 で消えました）
- TTS 自動接続ロジック削除（[#190](https://github.com/gamasenninn/tealus/issues/190)）

### TTS 音量補正（[#198](https://github.com/gamasenninn/tealus/issues/198)）

- ユーザー単位の `voiceVolume`（Profile スライダー、`localStorage` 管理、0-100%）
- クライアントの組み込み倍率 `TTS_VOLUME_BOOST`（`client/src/constants/ui.ts`、現在 3.0）
- Web Audio API GainNode で `<audio>.volume` の上限 1.0 を超える音量に対応

### MCP エコシステム拡張

- **MCP 独立 repo 化** ([#187](https://github.com/gamasenninn/tealus/issues/187)): `gamasenninn/tealus-mcp` を `npx -y github:gamasenninn/tealus-mcp` で zero-config 利用可能に
- **AI 画像視認** ([#185](https://github.com/gamasenninn/tealus/issues/185)): `get_message_media` で AI が画像を直接認識
- **全文検索 MCP** ([#194](https://github.com/gamasenninn/tealus/issues/194)): `search_messages` 追加、`pg_trgm` GIN index + UNION クエリで 70-80x 高速化
- **TODO 完了化 MCP** ([#197](https://github.com/gamasenninn/tealus/issues/197)): `mark_tag_done` でタグ `is_done` 切替
- **Light agent MCP 統合** ([#199](https://github.com/gamasenninn/tealus/issues/199)): Light/Deep agent が共通 Tealus MCP を共有、外部クライアントと本番 AI が同一ツールセットで動作

### UI 改善

- **Confirm 自前モーダル化** ([#191](https://github.com/gamasenninn/tealus/issues/191)): `window.confirm()` 全箇所を Zustand `confirmStore` + `<ConfirmModal />` に置換（ホスト名露出回避、ESC/Enter/overlay 対応）

### 環境変数の追加

- `TTS_BROADCAST_MEDIASOUP`（default `false`、legacy 互換用。★ v0.15.0 で消えました）
- agent-server の Bot 認証は `agent-server/.env` の `TEALUS_BOT_ID` / `TEALUS_BOT_PASS`（子の tealus-mcp には `TEALUS_USER_ID` / `TEALUS_PASSWORD` の名前で渡る。以前このページは逆に書いていました）

## v0.1.0 準備 — OSS 公開前リネーム（2026年4月24日）

!!! warning "破壊的変更"
    `employee_id`（社員番号）が `login_id`（ユーザーID）にリネームされました。DB カラム名、API フィールド名、JWT ペイロードがすべて変更されています。既存環境からのアップグレード時はマイグレーションが必要です。

- `users.employee_id` → `users.login_id`（DB カラム名）
- API リクエスト/レスポンスの `employee_id` → `login_id`
- UI 文字列「社員番号」→「ユーザーID」
- 環境変数名（`TEALUS_BOT_ID` 等）は変更なし

## Phase 4 — WebRTC 通話プラットフォーム（2026年4月18日〜）

- mediasoup SFU による音声・ビデオ通話
- グループ通話（複数参加者対応）
- 通話開始前の確認ダイアログ（誤タップ防止）
- Web トランシーバー（PTT: Push-to-Talk）
- 通話 UI 調整（ビデオミュート・グリッド改善・PiP）
- プッシュ通知（メッセージ受信・通話着信）

### TTS 読み上げ（音声合成）

- Aivis Cloud API による高品質日本語音声合成（レイテンシ 0.3〜0.5秒）
- AI 回答の自動読み上げ（agent-server 統合）
- トランシーバー自動接続/切断（ユーザー設定 ON/OFF）
- ルームごとの音声モデル選択（ダッシュボードから設定）
- 人気10モデルから選択可能（凛音エル、まお、にせ 等）
- 長文メッセージの折りたたみ表示（300文字超で「もっとみる」）

## Phase 3 — AI 連携（2026年4月6日〜）

- **リネーム**: Linny → Tealus
- CLI ツール（コマンドラインからメッセージ送信）
- VOX 音声連携（ディレクトリ監視モード）
- Webhook 機能
- AI エージェントシステム（Router + Light Agent + Deep Agent）
- Light Agent の OpenAI Agents SDK 移行
- Tealus MCP Server（Bot API を MCP ツールとして公開）
- システムダッシュボード
- エージェント設定（グローバル・ルーム単位）
- エージェント稼働モニタリング
- Deep Agent の Tealus MCP 統合
- TODO 機能（タグベース方式）
- Tealus Server ログ強化

## Phase 2 — 実用拡張（2026年4月3日〜）

- メッセージ検索（全ルーム横断・音声文字起こし含む）
- Bot API（テキスト・音声・画像・ファイル送信）
- CLI ツール（メッセージ送信・watchモード）
- メディアギャラリー + タグ機能
- すべて既読機能
- 既読システムをカーソル方式に変更
- AI スタンプ生成 + スタンプパック

## Phase 1 リファクタリング（2026年4月3日）

- メンバーシップチェックの共通ミドルウェア化
- エラーメッセージの定数化
- Socket.IO ハンドラの分割
- ChatRoom のカスタムフック抽出
- CSS 共通化・CSS 変数化
- 130テスト pass 確認

## Phase 1 — MVP（2026年3月27日〜）

- プロジェクト基盤セットアップ（Docker Compose + PostgreSQL + Redis）
- 認証（ユーザーIDログイン・JWT）
- ルーム管理（1対1・グループ）
- メッセージ送受信（REST API + WebSocket）
- メディアアップロード（画像・動画・ファイル・サムネイル自動生成）
- 既読管理（未読数・既読数・リアルタイム更新）
- リプライ（引用返信）
- Push 通知（Service Worker + Web Push）
- LINEライク UI（吹き出し・PWA）
- 複数画像グリッド表示・画像ビューア
- 音声メッセージ（録音・Whisper 文字起こし・AI 整形・編集履歴）
- ユーザー管理画面（管理者ダッシュボード）
- ユーザープロフィール編集
- グループメンバー管理（追加・退会・除外・管理者変更）
- 文字サイズ設定
- メッセージ削除・コンテキストメニュー
- 日付区切り・通知音
- 絵文字リアクション
- 単独グループ（メモ機能）
- ブランドカラー変更（LINE緑 → ティール）
- PWA ビルド・本番配信設定
