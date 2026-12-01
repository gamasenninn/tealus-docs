// docs/guide/basic/group.md
// ★ 部屋は作らない (作成ボタンは押さない)。
import { open, openTalkList, openSampleRoom, shot, ROOM_NAME, HANAKO, TARO } from '../lib.mjs';

/** 相手を選ぶ一覧には社内の全員が出る → 見本の 3 人以外を写真から外す */
async function onlySampleUsers(page) {
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('.create-room-user')) {
      if (!el.textContent.includes('見本')) el.style.display = 'none';
    }
  });
}

export default async function () {
  {
    const { browser, page } = await open(HANAKO);
    await openTalkList(page);

    // 新規作成 (＋)
    await page.locator('button[title="新規作成"]').click();
    await page.waitForTimeout(600);
    await shot(page, 'group-new', { y: 280, height: 285 });

    // グループ作成の画面 (名前とメンバーを入れたところ。作成は押さない)
    await page.getByText('グループ作成').click();
    await page.waitForTimeout(800);
    await onlySampleUsers(page);
    await page.getByPlaceholder('グループ名').fill('見本-配送の段取り');
    for (const name of ['見本太郎', '見本次郎']) {
      await page.locator('.create-room-user', { hasText: name }).click();
    }
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    await shot(page, 'group-create', { y: 230, height: 380 });
    await page.getByRole('button', { name: '戻る' }).click();
    await page.getByRole('button', { name: 'キャンセル' }).click();

    // 部屋を長押し (右クリック) したときのメニュー
    await page.locator('.room-name', { hasText: ROOM_NAME }).click({ button: 'right' });
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    await shot(page, 'group-room-menu', { y: 0, height: 320 });
    await page.keyboard.press('Escape');
    await browser.close();
  }
  {
    // ≡ (メンバー・設定)。一般メンバーの花子で開く
    const { browser, page } = await open(HANAKO);
    await openSampleRoom(page);
    await page.locator('button[aria-label="メンバー・設定"]').click();
    await page.waitForTimeout(1000);
    await shot(page, 'group-settings', { y: 110, height: 625 });
    await browser.close();
  }
}
