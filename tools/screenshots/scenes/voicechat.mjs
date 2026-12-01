// docs/guide/advanced/voice-chat.md
// ★ 見本の部屋で「AI と音声で話す」を一時的に開き (太郎)、花子で会話モードの画面を開いて撮る。
//   話さない・文字も送らない。撮ったら閉じて、部屋の設定を「開かない」に戻す (開いている間だけ費用がかかるため)
import { open, openSampleRoom, shot, shotEl, TARO, HANAKO } from '../lib.mjs';

async function setVoice(value) {
  const { browser, page } = await open(TARO);
  await openSampleRoom(page);
  await page.locator('button[aria-label="メンバー・設定"]').click();
  await page.waitForTimeout(1000);
  const sel = page.locator('.room-setting-select', { hasText: 'AI と音声で話す' }).locator('select');
  await sel.scrollIntoViewIfNeeded();
  if ((await sel.inputValue()) !== value) { await sel.selectOption(value); await page.waitForTimeout(1500); }
  if (value === 'on') { await page.mouse.move(5, 5); await shotEl(page, page.locator('.room-setting-select', { hasText: 'AI と音声で話す' }), 'voicechat-setting'); }
  await browser.close();
}

export default async function () {
  await setVoice('on');
  try {
    const { browser, page } = await open(HANAKO);
    await openSampleRoom(page);
    await shot(page, 'voicechat-header', { y: 0, height: 62 });           // ヘッダーにマイク (AI と話す) が増える
    await page.locator('button[aria-label="AI と話す"]').click();
    await page.waitForTimeout(6000);                                       // つながって「押しながら話してください」になるまで
    await shot(page, 'voicechat');
    await page.locator('.voice-chat-close').click();
    await page.waitForTimeout(1000);
    await browser.close();
  } finally {
    await setVoice('off');
  }
}
