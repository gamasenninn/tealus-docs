// docs/guide/advanced/monitor.md。見本太郎で PC 幅
// ★ 見えるのはチャットと同じ範囲 (見本太郎は見本の部屋だけ)。流れに出るのは見本の会話だけ
// ★ 言葉のつながりの図は組織の辞書の全体 (実在の人・会社の名前) が出るので、図はまるごとぼかす
// ★ 班の便の札は、AI の班の名前 (業務の名前が入るもの) をぼかす。docs と tealus だけ残す
import { chromium } from 'playwright-core';
import path from 'node:path';
import { cfg, CHROME, OUT, TARO } from '../lib.mjs';

const KEEP_TEAMS = ['docs', 'tealus'];

async function hide(page) {
  await page.addStyleTag({ content: '.gwrap canvas, .gwrap .gpanel { filter: blur(8px) !important; }' });
  await page.evaluate((keep) => {
    for (const el of document.querySelectorAll('.team-tiles .team-tile, .team-tiles > *')) {
      const name = el.querySelector('.team-name')?.textContent?.trim() ?? el.textContent.trim();
      if (!keep.includes(name)) el.style.filter = 'blur(5px)';
    }
  }, KEEP_TEAMS);
}

export default async function () {
  const browser = await chromium.launch({ executablePath: CHROME });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const take = async (name) => {
    await page.mouse.move(1279, 10);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('  ' + name + '.png');
  };

  await page.goto(cfg.url + '/login', { waitUntil: 'networkidle' });
  await page.locator('input').nth(0).fill(cfg.accounts[TARO].username);
  await page.locator('input[type=password]').fill(cfg.accounts[TARO].password);
  await page.locator('button[type=submit]').click();
  await page.waitForTimeout(3000);
  const later = page.getByRole('button', { name: 'あとで' });
  if (await later.count()) await later.first().click();

  await page.goto(cfg.url + '/monitor', { waitUntil: 'networkidle' });
  await page.waitForTimeout(5000);
  const later2 = page.getByRole('button', { name: 'あとで' });
  if (await later2.count()) await later2.first().click();
  await hide(page);
  await page.waitForTimeout(800);
  await take('monitor');

  // 行を選ぶ → 右に会話の窓 (見本次郎の「トナー交換しました」)
  await page.locator('.row', { hasText: 'トナー交換しました' }).first().click();
  await page.waitForTimeout(2500);
  await hide(page);
  await take('monitor-conv');

  await browser.close();
}
