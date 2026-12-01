// docs/guide/basic/chat.md
import { open, openSampleRoom, shot, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await openSampleRoom(page);

  // 部屋の中 (リプライの吹き出し・自分の発言の「既読」が見える)
  await shot(page, 'chat-room');

  // 入力中 (送らない)
  const input = page.getByPlaceholder('メッセージを入力');
  await input.fill('午後の配送は 14 時ごろに届くそうです。');
  await shot(page, 'chat-input', { y: 604, height: 240 });
  await input.fill('');

  // 自分の発言を長押し (ここでは右クリック) したときのメニュー
  const own = page.locator('.bubble-row.own .bubble').last();
  await own.click({ button: 'right' });
  await page.mouse.move(5, 300); // メニューの行に「触っている」色が付かないように
  await page.waitForTimeout(600);
  await shot(page, 'chat-menu');

  // リプライを選ぶと、入力欄の上に引用元が出る
  await page.locator('.context-menu').getByText('リプライ', { exact: true }).click();
  await page.waitForTimeout(600);
  await shot(page, 'chat-reply', { y: 604, height: 240 });
  await page.keyboard.press('Escape');

  // 上の日付の札を押すとカレンダー
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  await page.locator('.date-separator.sticky').first().click();
  await page.waitForTimeout(800);
  await shot(page, 'chat-date-jump', { y: 230, height: 380 });

  await browser.close();
}
