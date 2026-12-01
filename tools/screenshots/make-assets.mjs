// 見本の写真 (画像の送信・並びの写真に使う) を作る。実物の写真は使わない。
// 使い方: node make-assets.mjs   → assets/photo-*.png
// 音声は assets/voice-sample.wav (Windows の音声合成 Haruka で作った。作り方は README)
import { chromium } from 'playwright-core';
import { CHROME } from './lib.mjs';

const cards = [
  ['photo-1', '#e8f5f1', '#00b39e', '窓口', '受付のカウンター'],
  ['photo-2', '#fff6e0', '#e0a100', '倉庫', 'トナーの棚 (2 段目)'],
  ['photo-3', '#eef1fb', '#4a64c8', '予約表', '来週の火曜'],
];
const b = await chromium.launch({ executablePath: CHROME });
const p = await b.newPage({ viewport: { width: 800, height: 600 } });
for (const [name, bg, fg, title, sub] of cards) {
  await p.setContent(`<body style="margin:0;width:800px;height:600px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:${bg};font-family:'Yu Gothic UI','Meiryo',sans-serif">
    <div style="font-size:120px;font-weight:700;color:${fg}">${title}</div>
    <div style="font-size:44px;color:#555;margin-top:16px">${sub}</div>
    <div style="position:absolute;right:24px;bottom:16px;font-size:28px;color:#999">見本の写真</div></body>`);
  await p.screenshot({ path: `assets/${name}.png` });
}
await b.close();
console.log('ok');
