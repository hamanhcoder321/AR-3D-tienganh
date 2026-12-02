// Biên dịch TẤT CẢ trang trong .cache/pages thành public/ar/targets.mind (chạy song song nhiều tiến trình)
// Chạy sau scripts/build_book.py:   npm run compile:book
// Thứ tự trang trong .cache/pages.json == targetIndex trong public/ar/book.json
import { OfflineCompiler } from 'mind-ar/src/image-target/offline-compiler.js';
import { encode, decode } from '@msgpack/msgpack';
import { loadImage } from 'canvas';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { cpus } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const cache = path.join(root, '.cache');
const pageList = JSON.parse(fs.readFileSync(path.join(cache, 'pages.json'), 'utf8'));

// ── chế độ worker: biên dịch một nhóm trang rồi ghi ra file chunk ─────────────────────────────
if (process.argv[2] === '--worker') {
  const [, , , chunkFile, ...files] = process.argv;
  const imgs = [];
  for (const f of files) imgs.push(await loadImage(path.join(cache, 'pages', f)));
  const compiler = new OfflineCompiler();
  await compiler.compileImageTargets(imgs, () => {});
  fs.writeFileSync(chunkFile, Buffer.from(compiler.exportData()));
  process.exit(0);
}

// ── chế độ điều phối ──────────────────────────────────────────────────────────────────────────
const workers = Math.max(1, Math.min(cpus().length - 1, 10));
const chunkDir = path.join(cache, 'chunks');
fs.rmSync(chunkDir, { recursive: true, force: true });
fs.mkdirSync(chunkDir, { recursive: true });

// chia đều, giữ nguyên thứ tự để ghép lại đúng targetIndex
const size = Math.ceil(pageList.length / workers);
const chunks = [];
for (let i = 0; i < pageList.length; i += size) chunks.push(pageList.slice(i, i + size));
console.log(`Biên dịch ${pageList.length} trang bằng ${chunks.length} tiến trình song song...`);

const t0 = Date.now();
let done = 0;
await Promise.all(
  chunks.map(
    (files, k) =>
      new Promise((resolve, reject) => {
        const file = path.join(chunkDir, `chunk-${String(k).padStart(2, '0')}.mind`);
        const p = spawn(process.execPath, [process.argv[1], '--worker', file, ...files], { stdio: 'ignore' });
        p.on('exit', (code) => {
          if (code !== 0) return reject(new Error(`worker ${k} lỗi (mã ${code})`));
          console.log(`  ✔ nhóm ${++done}/${chunks.length} xong (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
          resolve();
        });
      })
  )
);

const dataList = [];
let version = 2;
for (let k = 0; k < chunks.length; k++) {
  const file = path.join(chunkDir, `chunk-${String(k).padStart(2, '0')}.mind`);
  const content = decode(new Uint8Array(fs.readFileSync(file)));
  version = content.v;
  dataList.push(...content.dataList);
}
if (dataList.length !== pageList.length) throw new Error(`Số target (${dataList.length}) ≠ số trang (${pageList.length})`);

// Lưu dạng .gz (≈10 MB thay vì ≈25 MB); trình duyệt giải nén bằng DecompressionStream
const raw = Buffer.from(encode({ v: version, dataList }));
const out = path.join(root, 'public/ar/targets.mind.gz');
fs.writeFileSync(out, gzipSync(raw, { level: 9 }));
console.log(
  `✔ ${out}  ${(fs.statSync(out).size / 1048576).toFixed(1)} MB (gốc ${(raw.length / 1048576).toFixed(1)} MB), ` +
    `${dataList.length} targets, ${((Date.now() - t0) / 1000).toFixed(0)}s`
);
