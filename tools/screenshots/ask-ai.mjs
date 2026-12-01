// アシスタントに見本の頼みごとをする (画面から送る。REST では AI に届かない)
// 使い方: node ask-ai.mjs   → もう同じ文があれば送らない。返事が来るまで待つ
// ★ 2026-12-01 小野さんの了承で「見本-窓口業務」にアシスタントを入れた
import { open, openSampleRoom, api, sampleRoom, HANAKO, TARO } from './lib.mjs';

const asks = [
  [HANAKO, '@アシスタント 今日の窓口の当番と、午後の予定を短くまとめてください。'],
  [TARO, '@アシスタント 来週の窓口の当番の希望を、3 人に選んでもらうフォームを出してください。選択肢は 午前・午後・どちらでも の 3 つで。'],
];

const room = await sampleRoom();
const list = async () => { const j = await api(HANAKO, 'GET', `/rooms/${room.id}/messages?limit=100`); return Array.isArray(j) ? j : j.messages; };

for (const [who, text] of asks) {
  if ((await list()).some(m => m.content === text && !m.is_deleted)) { console.log('送ってある: ' + text.slice(0, 20)); continue; }
  const { browser, page } = await open(who);
  await openSampleRoom(page);
  await page.getByPlaceholder('メッセージを入力').fill(text);
  await page.locator('.message-input-send').click();
  await page.waitForTimeout(1500);
  await browser.close();
  console.log('送った: ' + text.slice(0, 20));
  // 返事 (アシスタントの投稿) が来るまで待つ (最大 3 分)
  const since = Date.now();
  for (;;) {
    await new Promise(r => setTimeout(r, 10000));
    const ms = await list();
    const asked = ms.find(m => m.content === text);
    const reply = ms.find(m => m.sender_display_name === 'アシスタント' && asked && new Date(m.created_at) > new Date(asked.created_at));
    if (reply) { console.log('  返事: ' + reply.type + ' ' + String(reply.content ?? '').slice(0, 60).replace(/\n/g, ' / ')); break; }
    if (Date.now() - since > 180000) { console.log('  返事が来なかった'); break; }
  }
}
