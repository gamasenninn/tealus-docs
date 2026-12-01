// docs/guide/advanced/app-panel.md
// ★ 見本の部屋にだけ、見本のアプリ「Tealus ドキュメント」(docs.tealus.dev) を登録する (無いときだけ。太郎 = グループ管理者)
//   通行証は付けない (付けられるのはシステム管理者で、相手のサイトとの取り決めが要る)
import { open, openSampleRoom, shot, shotEl, TARO, HANAKO } from '../lib.mjs';

const APP_TITLE = 'Tealus ドキュメント';
const APP_URL = 'https://docs.tealus.dev/';

export default async function () {
  {
    const { browser, page } = await open(TARO);
    await openSampleRoom(page);
    await page.locator('button[aria-label="メンバー・設定"]').click();
    await page.waitForTimeout(1000);
    const sec = page.locator('.room-settings-sub', { hasText: 'アプリパネル' });
    await sec.scrollIntoViewIfNeeded();
    if (!(await page.locator('.room-settings-section', { hasText: APP_TITLE }).count())) {
      await page.getByPlaceholder('タイトル').fill(APP_TITLE);
      await page.getByPlaceholder('URL').fill(APP_URL);
      await page.locator('.app-url-add-btn', { hasText: '追加' }).click();
      await page.waitForTimeout(1500);
      console.log('  (見本のアプリを登録した)');
    }
    // 管理者の「アプリパネル」の欄
    const box = page.locator('.room-settings-section', { has: page.locator('.room-settings-sub', { hasText: 'アプリパネル' }) });
    await page.mouse.move(5, 5);
    await shotEl(page, box, 'app-panel-settings');
    await browser.close();
  }
  {
    // メンバー (花子) が部屋でアプリを開いたところ
    const { browser, page } = await open(HANAKO);
    await openSampleRoom(page);
    const tab = page.locator('.app-panel-tab', { hasText: APP_TITLE });
    if (!(await page.locator('.app-panel.expanded').count())) await tab.click();
    await page.waitForTimeout(3500);
    await page.mouse.move(5, 5);
    await shot(page, 'app-panel');
    await browser.close();
  }
}
