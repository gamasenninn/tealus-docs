// 写真の台本の共通部品
//
// ★ 撮るのは本番 (小野さん判断、2026-12-01)。実在の人が写らないよう、
//   見本の口座 (見本太郎・花子・次郎) と、その 3 人だけの部屋「見本-窓口業務」で撮る。
// ★ 口座は ~/.tealus/docs-demo.json から読む。repo には置かない。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUT = path.resolve(here, '../../docs/images/screens');
export const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.tealus/docs-demo.json'), 'utf8'));
export const ROOM_NAME = '見本-窓口業務';

export const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// 0 = 見本太郎 (管理者)、1 = 見本花子、2 = 見本次郎
export const TARO = 0, HANAKO = 1, JIRO = 2;

/** REST を口座で叩く (見本の会話を書く・既読を付けるなど) */
export async function api(who, method, p, body) {
  const token = await tokenOf(who);
  const r = await fetch(cfg.url + '/api' + p, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${p} → ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
/** multipart で送る。files は [[名前, Blob], ...] */
export async function upload(who, p, field, files) {
  const token = await tokenOf(who);
  const fd = new FormData();
  for (const [name, blob] of files) fd.append(field, blob, name);
  const r = await fetch(cfg.url + '/api' + p, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
  if (!r.ok) throw new Error(`POST ${p} → ${r.status} ${await r.text()}`);
  return r.json();
}
const tokens = {};
async function tokenOf(who) {
  if (tokens[who]) return tokens[who];
  const a = cfg.accounts[who];
  const r = await fetch(cfg.url + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login_id: a.username, password: a.password }),
  });
  if (!r.ok) throw new Error(`login ${a.username} → ${r.status}`);
  return (tokens[who] = (await r.json()).token);
}

export async function sampleRoom(who = HANAKO) {
  const j = await api(who, 'GET', '/rooms');
  const rooms = Array.isArray(j) ? j : j.rooms;
  const room = rooms.find(r => r.name === ROOM_NAME);
  if (!room) throw new Error(`部屋「${ROOM_NAME}」が見つからない`);
  return room;
}

/** ブラウザを開いて口座でログインした page を返す。mobile=false で PC 幅 */
export async function open(who = HANAKO, { mobile = true, keepBanner = false } = {}) {
  // 録音の画面を撮るために、偽のマイク (ピー音) を許可しておく
  const browser = await chromium.launch({ executablePath: CHROME, headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.grantPermissions(['microphone'], { origin: cfg.url });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(cfg.url, { waitUntil: 'networkidle' });
  const a = cfg.accounts[who];
  await page.getByPlaceholder('例: user001').fill(a.username);
  await page.getByPlaceholder('パスワード').fill(a.password);
  await page.locator('button[type=submit]').click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
  // 通知の案内は、撮りたいとき以外は閉じる
  const later = page.getByRole('button', { name: 'あとで' });
  if (!keepBanner && await later.count()) await later.click();
  return { browser, page };
}

export async function openTalkList(page) {
  await page.goto(cfg.url + '/talk', { waitUntil: 'networkidle' });   // 下のタブが無い画面 (検索など) からでも
  await page.waitForTimeout(1500);
}

export async function openSampleRoom(page) {
  await openTalkList(page);
  await page.locator('.room-name', { hasText: ROOM_NAME }).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3500); // 上に出る日付の札が消えるのを待つ
}

/** ★ ホームのお知らせは全員共通で本物が出る → 中身をぼかす (小野さん判断 B、2026-12-01) */
export async function blurAnnouncements(page) {
  await page.addStyleTag({ content: `
    .announcement-title, .announcement-body, .announcement-expand, .announcement-footer { filter: blur(6px); }
    .announcement-media { filter: blur(16px); }` });
  await page.waitForTimeout(300);
}

/** 撮る。clip は CSS px ({y, height} だけでも可、幅は画面いっぱい) */
export async function shot(page, name, clip) {
  const vp = page.viewportSize();
  const c = clip ? { x: 0, width: vp.width, ...clip } : undefined;
  await page.screenshot({ path: path.join(OUT, name + '.png'), clip: c });
  console.log('  ' + name + '.png');
}

/** 要素 1 つだけを撮る (周りに少し余白を付ける) */
export async function shotEl(page, locator, name, pad = 8) {
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const b = await locator.boundingBox();
  const vp = page.viewportSize();
  await page.screenshot({ path: path.join(OUT, name + '.png'),
    clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: Math.min(vp.width, b.width + pad * 2), height: b.height + pad * 2 } });
  console.log('  ' + name + '.png');
}
