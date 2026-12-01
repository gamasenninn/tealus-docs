// 応用機能のうち、見本の部屋で撮れるもの
//   search.md (全ルーム検索) / reaction.md (リアクション) / stamp.md (スタンプの選択) / todo.md (TODO を付ける画面)
// ★ 送らない・付けない。スタンプは選ぶ画面を開くだけ、TODO は画面を開くだけ
import { open, openTalkList, openSampleRoom, shot, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);

  // 検索: トーク一覧の虫めがね → 「トナー」
  await openTalkList(page);
  await page.locator('button[title="検索"]').click();
  await page.waitForTimeout(800);
  const q = page.locator('.search-input');
  await q.fill('トナー');
  await q.press('Enter');
  await page.waitForTimeout(2500);
  await shot(page, 'search-results', { y: 0, height: 320 });

  // リアクション: 付いている吹き出し
  await openSampleRoom(page);
  const reacted = page.locator('.bubble-row', { hasText: '発注しました。金曜に届く予定です。' }).last();
  await reacted.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const rb = await reacted.boundingBox();
  await shot(page, 'reaction-bubbles', { y: Math.max(0, rb.y - 220), height: Math.min(rb.height + 260, 844 - Math.max(0, rb.y - 220)) });

  // スタンプ: 😊 で選ぶ画面
  await page.locator('button[title="スタンプ"]').click();
  await page.waitForTimeout(1500);
  await shot(page, 'stamp-picker', { y: 455, height: 389 });
  await page.locator('button[title="スタンプ"]').click();
  await page.waitForTimeout(500);

  // TODO: 長押し → TODO で出る画面
  const own = page.locator('.bubble-row.own .bubble').last();
  await own.click({ button: 'right' });
  await page.mouse.move(5, 300);
  await page.waitForTimeout(500);
  await page.locator('.context-menu').getByText('TODO', { exact: true }).click();
  await page.waitForTimeout(1000);
  await shot(page, 'todo-add', { y: 320, height: 200 });

  await browser.close();
}
