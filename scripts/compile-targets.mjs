// Biên dịch ảnh các trang PDF thành public/ar/targets.mind (offline, không cần web compiler)
// Chạy: npm run compile:targets
// Thứ tự ảnh trong mảng == targetIndex trong src/data/arVocabulary.ts
import { OfflineCompiler } from 'mind-ar/src/image-target/offline-compiler.js';
import { loadImage } from 'canvas';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const images = [
  'public/ar/targets/page-032.png', // targetIndex 0 — Unit 4, trang 30 (động cơ V8)
  'public/ar/targets/page-070.png', // targetIndex 1 — Partner File 7 (khoang động cơ)
];

const imgs = [];
for (const rel of images) {
  const img = await loadImage(path.join(root, rel));
  console.log(`✔ ${rel}  ${img.width}x${img.height}`);
  imgs.push(img);
}

const compiler = new OfflineCompiler();
let last = -1;
await compiler.compileImageTargets(imgs, (p) => {
  const r = Math.floor(p / 10);
  if (r !== last) { last = r; process.stdout.write(`\r  compiling... ${Math.floor(p)}%   `); }
});
const buffer = await compiler.exportData();
const out = path.join(root, 'public/ar/targets.mind');
fs.writeFileSync(out, Buffer.from(buffer));
console.log(`\n✔ Đã ghi ${out} (${(buffer.byteLength / 1024).toFixed(0)} KB, ${imgs.length} targets)`);
