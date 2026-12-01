// 管理者ガイド: 管理ダッシュボード (/admin) の各タブ。見本太郎 (システム管理者) で PC 幅
// ★ 実在の人・社内の語が多く出るので、タブごとに外す・ぼかす:
//   ユーザー / アクセスログ / 削除された投稿 → 見本の口座と BOT の行だけ残す
//   辞書育成 → 表の中身をぼかす (人名・地名が入る)
//   ポータル → URL をぼかす (社内のホスト名)
// ★ 押すのはタブだけ。追加・編集・承認などは押さない
import { open, cfg, OUT, TARO } from '../lib.mjs';
import path from 'node:path';

const KEEP = ['見本', 'アシスタント', 'Claude', 'トランシーバー', 'トリガー', 'docs班'];

async function onlyRows(page) {
  await page.evaluate((keep) => {
    for (const tr of document.querySelectorAll('.admin-content tbody tr, main tbody tr, tbody tr')) {
      if (!keep.some(k => tr.textContent.includes(k))) tr.style.display = 'none';
    }
  }, KEEP);
}

export default async function () {
  const { browser, page } = await open(TARO, { mobile: false });
  await page.goto(cfg.url + '/admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // 右の管理画面だけを撮る (左はトーク一覧)
  const pane = async () => {
    const h = await page.locator('.admin-tabs').first().boundingBox();
    return { x: h.x - 16, y: 0, width: 1280 - (h.x - 16), height: 800 };
  };
  const take = async (name, height) => {
    const c = await pane();
    if (height) c.height = height;
    await page.mouse.move(5, 790);
    await page.screenshot({ path: path.join(OUT, name + '.png'), clip: c });
    console.log('  ' + name + '.png');
  };
  const tab = async (t) => { await page.locator('.admin-tabs').first().locator('.admin-tab', { hasText: t }).click(); await page.waitForTimeout(2000); };

  await tab('ユーザー'); await onlyRows(page); await take('admin-users', 740);
  await tab('ポータル');
  await page.addStyleTag({ content: '.admin-dashboard tbody td:nth-child(2), tbody td:nth-child(2) { filter: blur(5px); }' });
  await take('admin-portal', 440);
  await page.addStyleTag({ content: 'tbody td:nth-child(2) { filter: none !important; }' });
  await tab('アクセスログ'); await onlyRows(page); await take('admin-access-log', 620);
  await tab('辞書育成');
  await page.addStyleTag({ content: 'tbody { filter: blur(6px); }' });
  await take('admin-dictionary', 640);
  await page.addStyleTag({ content: 'tbody { filter: none !important; }' });
  await tab('削除された投稿'); await onlyRows(page); await take('admin-deleted', 600);
  await tab('AIの班'); await take('admin-courier', 800);
  await browser.close();
}
