// docs/guide/advanced/tasks.md  (見本のタスクは seed.mjs が足す)
// ★ 直す・足すは開くだけで保存しない。済みの□も押さない
import { open, openTalkList, shot, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await openTalkList(page);

  // トーク一覧の上のタスクのアイコン (期限切れの赤い数字)
  await shot(page, 'tasks-icon', { y: 0, height: 120 });

  await page.locator('button[title="タスク"]').click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  // 一覧 (縦に長いので、ページ全体を撮る)
  await page.screenshot({ path: (await import('../lib.mjs')).OUT + '/tasks-list.png', fullPage: true });
  console.log('  tasks-list.png');

  // 「直す」を開いたところ
  await page.locator('.task-edit', { hasText: '直す' }).first().click();
  await page.waitForTimeout(600);
  const form = page.locator('.task-edit-form').first();
  await form.scrollIntoViewIfNeeded();
  const b = await form.boundingBox();
  await shot(page, 'tasks-edit', { y: Math.max(0, b.y - 70), height: b.height + 90 });
  await form.locator('.task-edit-cancel').click();

  // 下の「足す」→「くわしく」を開いたところ (v0.15.0。足す先・ひとこと・期限)。追加は押さない
  await page.locator('.task-add-open').click();
  await page.waitForTimeout(500);
  await page.locator('.task-add-more-open').click();
  await page.waitForTimeout(400);
  const add = page.locator('.task-add-form').first();
  await add.locator('input[placeholder="やること"]').fill('窓口の棚に見本を並べる');
  await add.scrollIntoViewIfNeeded();
  const a = await add.boundingBox();
  await shot(page, 'tasks-add', { y: Math.max(0, a.y - 20), height: a.height + 24 });
  await add.locator('.task-add-cancel').click();

  await browser.close();
}
