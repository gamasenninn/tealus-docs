# 運用・監視

## ログ管理

### サーバーログ

Tealus Server は `winston` + `winston-daily-rotate-file` でログを出力します。

- **出力先**: `server/logs/tealus-server-YYYY-MM-DD.log`
- **保持期間**: 14日間（自動ローテーション）
- **ログレベル**: `LOG_LEVEL` 環境変数で制御
    - 開発: `debug`（Socket.IO接続/切断、メッセージ送信、認証等の詳細ログ）
    - 本番: `info`（重要なイベントのみ）

v0.12.0 から、次の行が増えました。warn を数えて見張っている場合は数え直してください。

| 行 | レベル | 中身 |
|---|---|---|
| `[http-denied]` | warn | 断った要求（状態・方法・パス・利用者・ip・ua・理由 `reason=`） |
| `[change]` | info | 成功した変更（GET 以外）。誰が・パス・本文の欄の名前（値は残さない）。AI が頼まれて編集・削除したときは頼んだ人も |
| `[http-flood]` | warn | 同じ相手が同じ口を 1 分に 60 回を超えて叩いた（10 分に 1 回まで。止めはしない） |
| `[http]` | warn | 4xx の応答（以前は `[error]` でした） |

agent-server にも `[http-denied]`（理由 `reason=` は付きません）・`[change]`・`[http]` があります（`[http-flood]` はありません）。★ agent-server は `LOG_LEVEL` を読みません。`agent-server/.env` が `NODE_ENV=production` だと warn 以上だけが残り、`[change]`（info）は記録されません（見本の `.env.example` は `development`）。

### ログビューア

システムダッシュボード（`/system`）の **モニタリング → サーバーログ** タブで見られるのは、**agent-server の記録**（`agent-server/logs/agent-YYYY-MM-DD.log`、30 日保持）です。日付・レベル・語で絞れます。★ 本体（server）の記録（`server/logs/tealus-server-*.log`）は画面からは見られません。ファイルを直接開いてください。

## エージェント監視

### 稼働モニタリング

システムダッシュボード（`/system`）の「モニタリング」で以下を確認できます。

| タブ | 内容 |
|---|---|
| リアルタイム | エージェントの状態と処理状況をリアルタイム表示 |
| 応答ログ | 質問と応答の詳細記録（ルームで絞り込み可） |
| サーバーログ | **agent-server** の記録（本体の記録ではありません） |

（以前このページにあった「統計」タブは、画面にはありません。統計は下の API で取れます。）

### API

```
GET /api/admin/agent-stats   # 統計情報
GET /api/admin/agent-logs    # 応答ログ
```

## Webhook管理

管理ダッシュボード（`/admin`）の「Webhook」タブから管理します。

| 操作 | 説明 |
|---|---|
| 登録 | Webhook URLとイベント種別を設定 |
| テスト送信 | テスト用のWebhookペイロードを送信 |
| 有効/無効切替 | Webhookの一時停止・再開 |
| 削除 | Webhook設定の削除 |

### セキュリティ

Webhookペイロードは `X-Tealus-Signature: sha256=HMAC(secret, body)` ヘッダで署名されます。受信側で署名を検証することで改ざんを防止できます。

★ v0.15.0 から、agent-server は署名を**届いた生の本文**で確かめます（以前は組み直した JSON で確かめていたので、空白や数の書き方が違うだけで正しい便を 401 にしていました）。自作の送り手が署名を付けているときは、**送る文字列そのもの**に署名してください。

!!! danger "★ agent-server を使う場合、secret は両側に同じ値が要ります"
    [#478](https://github.com/gamasenninn/tealus/issues/478) から、agent-server の受け口も署名を検証します。**本体の Webhook 登録に入れた secret と、`agent-server/.env` の `WEBHOOK_SECRET` に同じ値**を設定してください。

    **agent-server 側に `WEBHOOK_SECRET` があり、本体側の secret が無い・違う**と、**401 で弾かれ、エージェントが黙って起きません**（投稿は普通に成功して見えるため、送った側からは気づけません）。

    逆に **agent-server 側が未設定**だと、署名を検査せずに受け付けます（起動時に警告が出るだけで動きます）。動くからといって安全ではないので、両側に設定してください。`agent-server` の `npm run doctor` でも未設定を検出できます。

### リトライ

配信は**最大 3 回試行**します（失敗時に 5 秒後・15 秒後の 2 回再試行）。**4xx は再試行しません**（受け側の設定誤りは繰り返しても直らないため）。

## 設定の点検（`npm run doctor`）

agent-server には、設定の抜けや食い違いを点検する口があります（[#438](https://github.com/gamasenninn/tealus/issues/438) [#442](https://github.com/gamasenninn/tealus/issues/442)）。

```bash
cd agent-server
npm run doctor             # 既定: 外部の API は叩かない
npm run doctor -- --probe  # 外部（OpenAI 等）への疎通も確かめる
```

起動時の 1 行と同じ判定を、手で確かめたいときに使います。必須の環境変数・`WEBHOOK_SECRET`・資格情報・Codex のモデル・未適用の migration などを見ます。v0.12.0 からは、メディアの総量・ディスクの空き・常駐のメモリと、「DB が指すのにファイルが無い添付」の数も出します。v0.15.0 からは、本体と agent-server の `.env` で同じはずの値（`JWT_SECRET`・`LOCAL_TTL_PATH`・`CC_QUEUE_DIR`）の食い違いと、消した部屋に残った AI の設定の数も出します（数えるだけで消しません）。値そのものは表示しません（指紋のみ）。叩かなかった経路は `not-probed` と出るので、「確かめて全部だめ」と区別できます。

## 受け箱の古い便を片付ける（`npm run cc-queue:trim`、v0.15.0） {#cc-queue-trim}

`@cc-` の便の控え（受け箱 `~/.tealus/cc-queue/<班>.jsonl`）は自動では減りません。手で片付ける道具があります。本体は動かしたままでかまいません。

```bash
cd server
npm run cc-queue:trim                    # 見るだけ（班ごとに、何件消えるかを出す）
npm run cc-queue:trim -- --apply         # 実際に片付ける
npm run cc-queue:trim -- --retire <班>,<班> --apply   # 使っていない受け箱を _retired-日付 へ移す（消さない）
```

消すのは「90 日より前（`--days`）」「その班が読み終えた位置より前」「新しい 200 件（`--keep`）に入らない」の全部がそろった便だけです。読み終えた位置の印（`.last_processed-<班>`）が無い受け箱は 1 行も消しません。

!!! warning "`--retire` の前に、別の PC の班を確かめる"
    別の PC から受け取っている班は、この PC に読み終えた位置の印がありません。移す前に、その班が今も取りに来ていないか（本体の記録）を確かめてください。移してしまうと、本体の記録に警告が出続けます。

## まとめて更新する（`npm run upgrade`） {#upgrade}

更新の段（タグへの切り替え → 各部品の `npm install` → DB の写し → migrate → 画面のビルド → 設定の見比べ）を 1 回で流すコマンドです。repo の直下で流します。★ **再起動だけは自分で**行います（最後に「本体 → agent-server → rtc-server の順に再起動してください」と出ます）。形と決まりの正は、本体の [アップグレードガイド「まとめて更新する」](https://github.com/gamasenninn/tealus/blob/main/docs/upgrade-guide.md) です。

```bash
npm run upgrade                     # いちばん新しいタグへ
npm run upgrade -- --to <版>        # 版を決めて
npm run upgrade -- --skip-backup    # DB の写しを自分で取ったとき
npm run upgrade -- --no-build       # 画面は再起動の後に自分で作る
npm run upgrade -- --from <前の版>  # 止まった後の 2 回目・初めてのとき (前の版を教える)
```

- 行き先は**タグ**です（main は選びません）。タグへ切り替えるのでブランチから外れ、次からも `git pull` ではなく `npm run upgrade` を使います
- 使っている部品は `node_modules` があるかで決めます（無い部品は「使っていないので飛ばしました」と出ます）
- 未適用の migration があるときだけ、DB の写しを `backups/upgrade-<前の版>-<日時>.dump` に取ります
- 設定の見比べは、前の版から行き先までに `.env.example` に**増えた名前**のうち `.env` に無いものだけです（値は読みません）。止まらず「確かめてください」に並びます
- ★ 版ごとの手作業（新しい設定の意味・動きが変わる所）はコマンドにできません。結果に出る範囲の [リリースノート](../releases.md) と、本体の「バージョン別の更新ノート」を読んでください
- ★ **止まっても戻しません。** 直してからもう一度 `npm run upgrade` を流せば、頭から流し直して続きます
- 結果は画面と `upgrade-report.txt` に出ます。鍵・パスワード・`.env` の値は入りません。困ったときは、このファイルの中身をそのまま貼ってください

!!! warning "初めて使うとき（このコマンドが無い版から上げるとき）"
    先に手で行き先へ切り替えます: Node 24 以上で `git fetch --tags` → `git checkout <行き先のタグ>` → `npm run upgrade -- --from <今の版>`。

!!! info "このコマンドを使わないとき"
    - 本体を Docker（`docker-compose.full.yml`）で動かしている所は、このコマンドは何もせずに止まります。アップグレードガイド「基本の更新手順」の Docker の 2 行で上げてください
    - main を追っている所（タグより先にいる）も止まります。`git pull` と「基本の更新手順」2〜5 で上げてください

### 結果の 1 行目

| 1 行目 | 意味 |
|---|---|
| 更新が済みました (<前の版> → <行き先>)。すぐに 本体 → agent-server → rtc-server の順に再起動してください | 全部の段が通った。★ 画面はもう新しい版なので、すぐ再起動する |
| ① 始める前の確かめで止まりました。まだ何も変えていません | 何も変えずに止まった。2 行目の理由を直して、もう一度流す |
| ②〜⑥ の段の名前で止まりました。コードは <行き先> に切り替わっています | 切り替えた後で止まった。2 行目の理由を直して、もう一度流す（戻さない） |

### 止まったときの文と直し方 {#upgrade-stops}

見出しは、結果の 2 行目にそのまま出る文です（`<…>` の所は場面で変わります）。

**① 始める前の確かめ**（ここで止まったら何も変えていません）

| 2 行目 | 直し方 |
|---|---|
| 知らない引数です: … | 使える引数は `--to` / `--from` / `--skip-backup` / `--no-build` だけです |
| Node の版が古いです (…)。24 以上にしてから、もう一度流してください | Node 24 以上を入れてから流す |
| git の作業場所ではありません。… | Tealus を `git clone` した場所（repo の直下）で流す。zip で入れた所では使えません |
| タグを取り寄せられませんでした (git fetch --tags)。… | ネットワークと取り寄せ先（`git remote -v`）を確かめる |
| 行き先のタグ <版> がありません ／ 行き先のタグが見つかりません … | `--to` の版の書き方（`v0.16.0` の形）を確かめる |
| --from <版> は使えません (…) | `--from` には、今より前の、実在するタグを渡す |
| 本体を Docker で動かしているので、このコマンドは何もしません | 上の「このコマンドを使わないとき」 |
| 今の位置 (…) は <行き先> より前ではありません (…) | 後ろへ戻そうとしている・main を追っている・手元のコミットがある、のどれか。main を追っているなら `git pull` と「基本の更新手順」で |
| server/.env がありません。… | 初めて入れる所は [サーバー構築](server-setup.md) から |
| 手元で直したファイルが、<行き先> で変わるファイルと重なっています: … | 直した中身を別に控えてから `git stash` などで戻し、もう一度流す。重ならないファイルは「確かめてください」に名前が出るだけで進みます |

**② 行き先へ切り替え**

| 2 行目 | 直し方 |
|---|---|
| <行き先> へ切り替えられませんでした (…) | 上に出た git の文を見る |
| package-lock.json を今の版の形に戻せませんでした: … | 上に出た git の文を見る |

**③ 部品の取り込み**

| 2 行目 | 直し方 |
|---|---|
| <部品> の npm install に失敗しました (…) | 上に出た npm の文を見て直し、もう一度流す。★ Windows で `EBUSY`・`EPERM` なら、本体・rtc-server を止めてから |

**④ DB の写し**（ここで止まったら DB はまだ変えていません）

| 2 行目 | 直し方 |
|---|---|
| DB に migration の台帳がありません。… | `cd server` → `npm run migrate` の案内に従い（[サーバー構築 > マイグレーション](server-setup.md)）、もう一度流す |
| DB に届きません (…)。… | DB が動いているか、`server/.env` の `DB_HOST`・`DB_PORT`・口座・パスワードを確かめる |
| pg_dump が見つかりません (…) ／ DB の写しを取れませんでした (…) | 画面に出た取り方の例で自分で写しを取り（このページの下の「バックアップ」）、`npm run upgrade -- --skip-backup --from <前の版>` で流す |

★ 写しの口座は、`DB_OWNER_USER` があればそれ、無ければ `DB_USER` です（RLS を効かせた所では `DB_USER` では取れません）。手元の DB を Postgres の箱で動かしている所は、箱の中の `pg_dump` を使います。

**⑤ DB の更新・⑥ 画面の作り直し**

| 2 行目 | 直し方 |
|---|---|
| migrate に失敗しました (…) | 上に出た migrate の文を見て直し、もう一度流す |
| client の build に失敗しました (…) | 直してから `cd client` → `npm run build`（migrate までは済んでいます） |
| 思わぬ失敗で止まりました (…) | 上に出た文を見て直し、もう一度流す。分からなければ `upgrade-report.txt` を貼ってください |

## ヘルスチェック

```
GET /api/health
```

監視ツールからのヘルスチェック用エンドポイントです。

## バックアップ

### データベース

PostgreSQLの標準的なバックアップ手法を使用します。メディア（アップロードされたファイル）は `MEDIA_ROOT` の置き場にあるので、DB と一緒に定期的に写してください（下の「DB だけでは戻せません」）。

```bash
# 開発用（docker-compose.yml、コンテナ tealus_postgres）
docker-compose exec -T postgres pg_dump -U tealus tealus > backup-$(date +%Y%m%d).sql

# フル構成（docker-compose.full.yml、コンテナ tealus_postgres_prod）
docker compose -f docker-compose.full.yml exec -T postgres pg_dump -U tealus tealus > backup-$(date +%Y%m%d).sql
```

★ コンテナ名は構成で違います。**開発用は `tealus_postgres`、フル構成は `tealus_postgres_prod`** です（下の PowerShell の例もこれに合わせて置き換えてください）。`-f docker-compose.full.yml` を付け忘れると、フル構成の DB には届きません。

!!! danger "★ Windows の PowerShell 5.1 では上の `>` を使わないでください"
    PowerShell の `>` が**文字コードを変えてしまい、ダンプが壊れます**（[#566](https://github.com/gamasenninn/tealus/issues/566)）。**壊れたことは復元しようとするまで分かりません。**

    コンテナの中でファイルに書いてから取り出してください（custom 形式）:

    ```powershell
    # フル構成なら tealus_postgres_prod に置き換える
    docker exec tealus_postgres pg_dump -U tealus -Fc -f /tmp/backup.dump tealus
    docker cp tealus_postgres:/tmp/backup.dump .\backup.dump
    ```

!!! warning "DB だけでは戻せません"
    復元には次の 4 つが揃っている必要があります。1 つでも欠けると、戻したつもりで欠けた状態になります。

    | 対象 | 内容 | 欠けるとどうなるか |
    |---|---|---|
    | DB のダンプ | `pg_dump` の出力 | 投稿・利用者・部屋がすべて失われる |
    | メディア | `MEDIA_ROOT` の中身（画像・動画・音声・ファイル・サムネイル） | 投稿は残るが、添付が開けない |
    | 鍵と設定 | `.env`（`JWT_SECRET` / VAPID 鍵など） | 全員が再ログイン、プッシュの購読が無効になる |
    | AI の設定 | agent-server の `.env`・`config/`・部屋の設定（`_room-configs/`） | 応答モード・部屋の指示・道具の設定が消える |

    Windows では `scripts/backup/tealus-backup.ps1 -Dest <UNC>` で、DB・メディア・鍵と設定・記録・AI の設定をまとめて写せます（`-Parts` で一部だけ）。v0.15.0 から、`~\.tealus` の鍵と設定（アプリの通行証の鍵・配達役の名簿など）も「鍵と設定」に入ります（それまではどこにも写していませんでした）。DB の控えの横に件数の控え（`.counts.json`）を置くので、戻す試しで比べられます。

    復元の具体的な手順は、本体リポジトリの [upgrade-guide.md](https://github.com/gamasenninn/tealus/blob/main/docs/upgrade-guide.md) の「壊れたときの復元」にあります。

## Windows で自動起動する {#autostart}

`scripts/startup/tealus-autostart.ps1` は、ログオン時に本体・agent-server・rtc-server を上げます（v0.12.0）。タスクスケジューラへの登録は各自で行います。`-DryRun` で何を起動するか試せます。環境ごとに違う起動は、リポジトリの外の `~\.tealus\startup\extras.ps1` に書きます。

