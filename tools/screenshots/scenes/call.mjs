// docs/guide/advanced/call.md
// ★ 通話は始めない (確認の画面でキャンセル)。トランシーバーはつないで録音の画面を撮り、送らずにキャンセル → 切断
import { open, openSampleRoom, shot, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await openSampleRoom(page);

  // 通話ボタン → 確認の画面
  await page.locator('button[aria-label="通話"]').click();
  await page.waitForTimeout(800);
  const m = await page.locator('.call-confirm-modal').boundingBox();
  await shot(page, 'call-confirm', { y: m.y - 20, height: m.height + 40 });
  await page.locator('.call-confirm-cancel').click();
  await page.waitForTimeout(500);

  // トランシーバー接続 → マイク → 録音の画面に「リアルタイム送信中」
  await page.locator('button[title="トランシーバー接続"]').click();
  await page.waitForTimeout(4000);
  await shot(page, 'transceiver-header', { y: 0, height: 62 });
  await page.locator('button[aria-label="音声で送る"]').click();
  await page.waitForTimeout(2500);
  await shot(page, 'transceiver-recording', { y: 540, height: 304 });
  await page.getByRole('button', { name: 'キャンセル' }).click();
  await page.waitForTimeout(800);
  await page.locator('button[title="トランシーバー切断"]').click();
  await page.waitForTimeout(800);
  await browser.close();
}
