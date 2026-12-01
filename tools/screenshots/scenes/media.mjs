// docs/guide/basic/media.md  (見本の写真は seed.mjs が送る: 太郎 1 枚、次郎 3 枚)
import { open, openSampleRoom, shot, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await openSampleRoom(page);
  // 3 枚の並び (グリッド) を画面に入れる
  const grid = page.locator('.image-grid-wrapper').last();
  await grid.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const box = await grid.boundingBox();
  await shot(page, 'media-grid', { y: Math.max(0, box.y - 60), height: Math.min(box.height + 130, 844 - Math.max(0, box.y - 60)) });

  // 写真を押すとビューア
  await grid.locator('.grid-item').first().click();
  await page.waitForTimeout(1200);
  await shot(page, 'media-viewer');
  await browser.close();
}
