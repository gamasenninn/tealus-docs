// docs/admin/dashboard.md の「システムダッシュボード (/system)」。見本太郎 (システム管理者) で PC 幅
// ★ 実在の部屋の名前・件数が多く出るので、見本の部屋以外の部屋の名前はぼかす
// ★ 押すのは画面の移動・タブだけ。保存・切り替えは押さない
import { chromium } from 'playwright-core';
import path from 'node:path';
import { cfg, CHROME, OUT, ROOM_NAME, TARO } from '../lib.mjs';

/** 見本の部屋以外の部屋の名前をぼかす (selector で選んだ要素のうち、見本を含まないもの) */
async function blurExceptSample(page, selector) {
  await page.evaluate(([sel, keep]) => {
    for (const el of document.querySelectorAll(sel)) {
      if (!el.textContent.includes(keep)) el.style.filter = 'blur(5px)';
    }
  }, [selector, ROOM_NAME]);
}

export default async function () {
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const take = async (name, clip) => {
    await page.mouse.move(1270, 790);
    await page.screenshot({ path: path.join(OUT, name + '.png'), clip: clip ?? { x: 0, y: 0, width: 1280, height: 800 } });
    console.log('  ' + name + '.png');
  };
  const go = async (p) => { await page.goto(cfg.url + '/system' + p, { waitUntil: 'networkidle' }); await page.waitForTimeout(2500); };

  await page.goto(cfg.url + '/system/login', { waitUntil: 'networkidle' });
  await take('system-login', { x: 340, y: 120, width: 600, height: 560 });
  await page.getByPlaceholder('user001').fill(cfg.accounts[TARO].username);
  await page.getByPlaceholder('Password').fill(cfg.accounts[TARO].password);
  await page.locator('button[type=submit]').click();
  await page.waitForLoadState('networkidle'); await page.waitForTimeout(2500);

  // 概要 (ルーム別応答回数の部屋の名前はぼかす)
  await go('/');
  await blurExceptSample(page, 'tbody td:first-child');
  await take('system-overview');

  // エージェント一覧
  await go('/agents');
  await take('system-agents');

  // グローバル設定 (エージェント設定)
  await go('/agents/settings');
  await take('system-agent-settings');

  // アシスタントの部屋の一覧 → 見本の部屋の個別設定
  await go('/agents');
  await page.locator('tr', { hasText: 'アシスタント' }).locator('.room-count-btn').click();
  await page.waitForTimeout(2500);
  await blurExceptSample(page, 'tbody td:first-child');
  await take('system-agent-rooms');
  await page.locator('tr', { hasText: ROOM_NAME }).locator('button').last().click();
  await page.waitForTimeout(2500);
  await take('system-room-settings');

  // モニタリング (リアルタイム): 部屋の名前はぼかす
  await go('/monitor');
  await blurExceptSample(page, '.stat-card');
  await take('system-monitor');

  await browser.close();
}
