// 見本の部屋に見本の会話を書く。もう書いてある文は書かない (何度走らせてもよい)。
// 使い方: node seed.mjs
import fs from 'node:fs';
import { api, upload, sampleRoom, TARO, HANAKO, JIRO } from './lib.mjs';

const script = [
  [TARO, 'おはようございます。今日の窓口は 9 時から花子さん、13 時から次郎さんでお願いします。'],
  [HANAKO, '了解です。午前の予約は 3 件入っています。'],
  [JIRO, '了解しました。午後は配送の受け取りが 1 件あります。'],
  [TARO, 'ありがとうございます。10 時の田中様は書類の確認だけなので、15 分ほどで終わる見込みです。'],
  [HANAKO, '承知しました。控えの用紙を 2 部用意しておきます。'],
  [JIRO, '窓口のプリンターのトナーが少なくなっています。替えはどこにありますか?'],
  [TARO, '倉庫の 2 段目の棚です。最後の 1 本なので、使ったら教えてください。発注します。'],
  [JIRO, '見つかりました。交換しておきます。'],
  [HANAKO, '10 時の方、受付が終わりました。次回は来週の火曜に来られるそうです。'],
  [TARO, 'ありがとうございます。火曜の予約表に入れておいてください。'],
  [HANAKO, '入れました。'],
  [JIRO, 'トナー交換しました。発注をお願いします。'],
  [TARO, '発注しました。金曜に届く予定です。'],
  // リプライの見本 (トナーの置き場所への返事)
  [HANAKO, '次からは 2 段目の棚ですね。覚えておきます。', { replyTo: '倉庫の 2 段目の棚です。' }],
];

const room = await sampleRoom();
const have = await api(HANAKO, 'GET', `/rooms/${room.id}/messages?limit=100`);
const msgs = Array.isArray(have) ? have : have.messages;
const texts = new Set(msgs.map(m => m.content));
let n = 0;
for (const [who, content, opt] of script) {
  if (texts.has(content)) continue;
  const body = { content };
  if (opt?.replyTo) {
    const target = msgs.find(m => m.content?.startsWith(opt.replyTo));
    if (target) body.reply_to = target.id;
  }
  await api(who, 'POST', `/rooms/${room.id}/messages`, body);
  n++;
  await new Promise(r => setTimeout(r, 1200));
}
console.log(`書いた: ${n} 通`);

// 写真 (1 枚と 3 枚) と音声。種類ごとに、まだ無ければ送る
const kinds = new Set(msgs.map(m => m.type));
const file = (p, type) => new Blob([fs.readFileSync(new URL(p, import.meta.url))], { type });
if (!kinds.has('image')) {
  await upload(TARO, `/rooms/${room.id}/media`, 'files', [['photo-2.png', file('./assets/photo-2.png', 'image/png')]]);
  await new Promise(r => setTimeout(r, 1200));
  await upload(JIRO, `/rooms/${room.id}/media`, 'files', ['photo-1.png', 'photo-2.png', 'photo-3.png'].map(f => [f, file('./assets/' + f, 'image/png')]));
  console.log('写真を送った');
}
if (!kinds.has('voice')) {
  await upload(JIRO, `/rooms/${room.id}/voice`, 'voice', [['voice-sample.wav', file('./assets/voice-sample.wav', 'audio/wav')]]);
  console.log('音声を送った (文字起こしは本体が続けて作る)');
}

// 太郎と次郎が最後まで読んだことにする (トーク画面の「既読」の数を出すため)。
// ★ 花子 (撮る口座) には付けない。トーク一覧の未読の数を写すため
const after = await api(HANAKO, 'GET', `/rooms/${room.id}/messages?limit=100`);
const ids = (Array.isArray(after) ? after : after.messages).map(m => m.id);
for (const who of [TARO, JIRO]) await api(who, 'POST', `/rooms/${room.id}/read`, { message_ids: ids });
console.log('既読を付けた');
