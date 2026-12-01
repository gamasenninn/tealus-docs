// docs/guide/settings/*.md  (下のタブ「設定」)
// ★ 見るだけ。設定は変えない
import { open, shot, shotEl, HANAKO } from '../lib.mjs';

export default async function () {
  const { browser, page } = await open(HANAKO);
  await page.getByText('設定', { exact: true }).last().click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  const section = (h) => page.locator('.profile-section', { has: page.locator('h2', { hasText: h }) });
  const basic = await section('基本情報').boundingBox();                              // 見出し・顔・基本情報 (保存ボタンまで)
  await shot(page, 'settings-top', { y: 0, height: basic.y + basic.height + 8 });
  await shotEl(page, section('トーク文字サイズ'), 'settings-font-size');
  await shotEl(page, section('通知音'), 'settings-notification');
  await shotEl(page, section('AI回答の読み上げ'), 'settings-tts');
  // キャッシュクリア・ログアウト・ビルド ID (いちばん下)
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  await shot(page, 'settings-bottom', { y: 844 - 330, height: 250 });
  await browser.close();
}
