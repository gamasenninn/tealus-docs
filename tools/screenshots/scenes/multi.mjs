// docs/guide/advanced/multi-talk.md  (PC 幅 1280x800)
import { open, shot, cfg, ROOM_NAME, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO, { mobile: false });
  await page.goto(cfg.url + '/multi', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  // 左の一覧から見本の部屋を開く (パネル)
  await page.locator('.room-name', { hasText: ROOM_NAME }).first().click();
  await page.waitForTimeout(3500);
  await page.locator('button[title="横並び整列"]').click();
  await page.waitForTimeout(1500);

  // 右の帯にタスク一覧
  await page.locator('button[title="タスクを出す"]').click();
  await page.waitForTimeout(2500);
  await page.mouse.move(640, 790);
  await shot(page, 'multi-talk-tasks');
  await page.locator('button[title="タスクを隠す"]').click();   // 開いたままを覚えさせない
  await page.waitForTimeout(500);
  await browser.close();
}
