// docs/guide/basic/voice.md  (見本の音声は seed.mjs が次郎として送る)
// ★ 編集・再文字起こしは自分の音声にだけ出るので、次郎で撮る。保存・再文字起こしは押さない
import { open, openSampleRoom, shot, JIRO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(JIRO);
  await openSampleRoom(page);

  // 音声の吹き出し (文字起こし付き)
  const bubble = page.locator('.voice-bubble').last();
  await bubble.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1200);
  const b = await bubble.boundingBox();
  await shot(page, 'voice-bubble', { y: Math.max(0, b.y - 50), height: b.height + 80 });

  // 文字起こしの編集 (開くだけ)
  await bubble.locator('.voice-edit-btn').click();
  await page.waitForTimeout(800);
  await shot(page, 'voice-edit');
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);

  // 録音中 (偽のマイク。送らずにキャンセル)
  await page.locator('button[aria-label="音声で送る"]').click();
  await page.waitForTimeout(2500);
  await shot(page, 'voice-recording', { y: 560, height: 284 });
  await page.getByRole('button', { name: 'キャンセル' }).click();
  await browser.close();
}
