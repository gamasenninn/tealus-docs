// docs/guide/basic/login.md
import { chromium } from 'playwright-core';
import { open, openTalkList, blurAnnouncements, shot, cfg, CHROME, HANAKO } from '../lib.mjs';

export default async function () {
  // ログイン画面 (ログイン前)
  {
    const browser = await chromium.launch({ executablePath: CHROME });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(cfg.url, { waitUntil: 'networkidle' });
    await shot(page, 'login', { y: 130, height: 600 });
    await browser.close();
  }
  // ★ login-first-password.png はここでは撮り直せない (見本の口座はもうパスワードを変えた)。
  //   撮り直すときは、管理者が口座のパスワードを入れ直してから、その口座でログインして撮る。

  // ホーム (通知の案内を残す・お知らせはぼかす) とトーク一覧
  const { browser, page } = await open(HANAKO, { keepBanner: true });
  await page.waitForTimeout(1000);
  await blurAnnouncements(page);
  await shot(page, 'home');
  await page.getByRole('button', { name: 'あとで' }).click();
  await openTalkList(page);
  await shot(page, 'talk-list', { y: 0, height: 240 });
  await browser.close();
}
