// 見本の部屋に見本の会話を書く。もう書いてある文は書かない (何度走らせてもよい)。
// ★ REST で書いた文は「置くだけ」: 配信・通知・AI への知らせ (webhook) が無い (本体 routes/messages.mts の #9、意図)。
//   見本の会話にはそれで足りる。AI に頼む文は ask-ai.mjs が画面から送る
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

// タスク一覧の見本 (花子の一覧 + 太郎が部屋に共有したもの)。同じ題があれば足さない
// ★ 期限は撮る日に合わせて動かす (期限切れ・今日まで の印を写すため)
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }); };
const byText = (t) => msgs.find(m => m.content?.startsWith(t))?.id;
const hanakoTasks = [
  { title: '来週火曜の予約を予約表で確かめる', section: 'decide', note: '10 時の方の次回。時間が決まっていない', room_id: room.id, source_message_ids: [byText('10 時の方、受付が終わりました')].filter(Boolean), due_date: day(3) },
  { title: '控えの用紙を 2 部用意する', section: 'do', note: '10 時の田中様の分', room_id: room.id, source_message_ids: [byText('ありがとうございます。10 時の田中様')].filter(Boolean), due_date: day(-1) },
  { title: '午前の予約 3 件の受付', section: 'do', room_id: room.id, due_date: day(0) },
  { title: 'トナーの届く日を見本太郎さんに確かめる', section: 'waiting', note: '金曜に届く予定と聞いている', room_id: room.id, source_message_ids: [byText('発注しました。金曜に届く予定です')].filter(Boolean) },
  { title: '窓口の掲示を新しくする', section: 'later', room_id: room.id },
  { title: '受付の手順書を見直す', section: 'held', room_id: room.id },
  { title: '休みの希望を出す', section: 'do' },
];
const sharedByTaro = { title: 'トナーを発注する', section: 'do', room_id: room.id, shared: true, source_message_ids: [byText('トナー交換しました')].filter(Boolean) };

for (const [who, list] of [[HANAKO, hanakoTasks], [TARO, [sharedByTaro]]]) {
  const have = await api(who, 'GET', '/tasks?status=all');
  const byTitle = new Map((have.tasks ?? have).map(t => [t.title, t]));
  let k = 0;
  for (const t of list) {
    const cur = byTitle.get(t.title);
    if (!cur) { await api(who, 'POST', '/tasks', t); k++; }
    else if ((cur.due_date ?? null)?.slice(0, 10) !== (t.due_date ?? null)) {
      await api(who, 'PATCH', `/tasks/${cur.id}`, { due_date: t.due_date ?? null });   // 期限を今日に合わせ直す
    }
  }
  console.log(`タスクを足した: ${k} 件`);
}

// リアクションの見本 (付いていなければ付ける。付け外しの切り替えなので、自分の分を見てから)
const reactionPlan = [
  ['発注しました。金曜に届く予定です。', HANAKO, '👍'],
  ['発注しました。金曜に届く予定です。', JIRO, '👍'],
  ['トナー交換しました。発注をお願いします。', TARO, '🙏'],
  ['次からは 2 段目の棚ですね。覚えておきます。', TARO, '❤️'],
];
for (const [text, who, emoji] of reactionPlan) {
  const list = await api(who, 'GET', `/rooms/${room.id}/messages?limit=100`);
  const m = (Array.isArray(list) ? list : list.messages).find(x => x.content === text);
  if (!m) continue;
  if ((m.reactions ?? []).some(r => r.emoji === emoji && r.me)) continue;
  await api(who, 'POST', `/rooms/${room.id}/messages/${m.id}/reactions`, { emoji });
}
console.log('リアクションを付けた');
