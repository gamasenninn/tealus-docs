// 使い方: node shoot.mjs [場面...]   (省略で全部)
//   例: node shoot.mjs login chat
// 写真は docs/images/screens/ に上書きされる。撮った後は git diff で見比べる。
//
// ★ 順番に意味がある: login (トーク一覧の未読の数を写す) は、花子が部屋を開く場面より先。
//   全部撮り直すときは先に `node seed.mjs` (太郎・次郎の既読を付け直す)。
import fs from 'node:fs';
const ORDER = ['login', 'chat', 'group', 'media', 'voice', 'tasks', 'advanced', 'multi', 'settings', 'ai', 'apppanel', 'admin', 'voicechat', 'call', 'system', 'monitor'];
const all = fs.readdirSync(new URL('./scenes/', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4));
const missing = all.filter(n => !ORDER.includes(n));
if (missing.length) { console.error(`ORDER に無い場面: ${missing.join(', ')}`); process.exit(1); }
const want = process.argv.slice(2).length ? process.argv.slice(2) : ORDER;
for (const name of want) {
  if (!all.includes(name)) { console.error(`場面「${name}」が無い (${all.join(', ')})`); process.exit(1); }
  console.log(name);
  const mod = await import(`./scenes/${name}.mjs`);
  await mod.default();
}
