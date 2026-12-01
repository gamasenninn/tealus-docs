// アシスタントの出るページ: agent-entry.md (🤖 ボタン)・tts.md (読み上げボタン)・form.md (フォーム)
// 見本の頼みごとと返事は ask-ai.mjs が作る。★ ここでは送らない・回答しない
import { open, openSampleRoom, shot, shotEl, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await openSampleRoom(page);

  // アシスタントの返事 (文の吹き出しと、右の読み上げボタン)
  const reply = page.locator('.bubble-row', { hasText: '今日の窓口当番は' }).last();
  const ask = page.locator('.bubble-row', { hasText: '今日の窓口の当番と、午後の予定' }).last();
  await ask.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  const a = await ask.boundingBox(), r = await reply.boundingBox();
  await shot(page, 'ai-reply', { y: Math.max(0, a.y - 10), height: Math.min(r.y + r.height + 10, 844) - Math.max(0, a.y - 10) });

  // フォーム (アシスタントが出したもの)
  await shotEl(page, page.locator('.cform-bubble').last(), 'form-bubble');

  // 🤖 (エージェントに聞く) を押したところ
  await page.locator('.message-input-agent').click();
  await page.waitForTimeout(800);
  await shot(page, 'agent-panel', { y: 380, height: 464 });
  await browser.close();
}
