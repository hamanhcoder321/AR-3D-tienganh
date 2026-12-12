// Biên dịch tất cả hình mục tiêu thành public/ar/targets/targets.mind.gz (chạy song song nhiều tiến trình)
// Chạy sau src/assets/ar/build_book.py:
//   npm run book:compile                  (đọc .cache/ar/processed/pages.json + .cache/ar/processed/pages/*.png; tự nâng cấp từ public/ar/figures nếu rõ nét hơn)
//   npm run book:compile -- --from-figures (đọc trực tiếp danh sách theo public/ar/book.json và ảnh gốc public/ar/figures/*.jpg)
//
// Cải tiến Computer Vision (không làm biến đổi hình học hay sửa ảnh gốc public/ar/figures):
// 1. Chuyển xám chuẩn độ chói Rec.601 (0.299R + 0.587G + 0.114B) khớp 100% shader InputLoader runtime của MindAR.
// 2. Độ phân giải thích ứng theo tỷ lệ ảnh (sơ đồ ngang ar<0.50 → 560px; tiêu chuẩn → 480px; ảnh dọc ar>1.2 → 420px)
//    để ảnh ngang có đủ tầng scale matching & điểm tracking ở cả 256px và 128px.
// 3. Chuẩn hóa tương phản TUYẾN TÍNH thuần túy (p0.5..p99.5 → 0..255, không gamma phi tuyến) cho trích xuất điểm
//    tracking NCC khi dải tương phản hẹp (<210) — bảo toàn bất biến toán học 100% với NCC & FREAK khi quét sách thật.
// 4. Tự động in bảng kiểm định chất lượng đặc trưng từng target (số tầng scale, keypoints, điểm tracking, độ phủ lưới 4×4).

import * as tf from '@tensorflow/tfjs';
import 'mind-ar/src/image-target/detector/kernels/cpu/index.js';
import { Detector } from 'mind-ar/src/image-target/detector/detector.js';
import { buildImageList, buildTrackingImageList } from 'mind-ar/src/image-target/image-list.js';
import { build as hierarchicalClusteringBuild } from 'mind-ar/src/image-target/matching/hierarchical-clustering.js';
import { extractTrackingFeatures } from 'mind-ar/src/image-target/tracker/extract-utils.js';
import { encode, decode } from '@msgpack/msgpack';
import { loadImage, createCanvas } from 'canvas';
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { cpus } from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const cacheRoot = path.join(root, '.cache', 'ar');
const processedCache = path.join(cacheRoot, 'processed');

function computeTargetDimensions(width, height) {
  const ar = height / Math.max(1, width);
  let targetW;
  if (ar < 0.5) targetW = Math.min(width, 560);
  else if (ar > 1.2) targetW = Math.min(width, 440);
  else targetW = Math.min(width, 480);
  const targetH = Math.max(1, Math.round(height * (targetW / Math.max(1, width))));
  return { targetW, targetH };
}

function prepareImagesForTarget(img, crop = null) {
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (Array.isArray(crop) && crop.length === 4) {
    const [cx, cy, cw, ch] = crop;
    sx = Math.max(0, Math.round(cx * img.width));
    sy = Math.max(0, Math.round(cy * img.height));
    sw = Math.max(16, Math.min(img.width - sx, Math.round(cw * img.width)));
    sh = Math.max(16, Math.min(img.height - sy, Math.round(ch * img.height)));
  }

  const { targetW, targetH } = computeTargetDimensions(sw, sh);
  const canvas = createCanvas(targetW, targetH);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

  const rgba = ctx.getImageData(0, 0, targetW, targetH).data;
  const n = targetW * targetH;
  const rawGray = new Uint8Array(n);
  const hist = new Uint32Array(256);
  let sum = 0;
  let sumSq = 0;

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    // Khớp trọng số độ chói của MindAR InputLoader WebGL shader
    const g = Math.round(0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]);
    rawGray[i] = g;
    hist[g]++;
    sum += g;
    sumSq += g * g;
  }

  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));

  // Tìm phân vị p0.5 và p99.5 để kéo giãn tương phản tuyến tính an toàn cho sơ đồ nét mảnh
  let acc = 0;
  let pLow = 0;
  let pHigh = 255;
  const lowCut = n * 0.005;
  const highCut = n * 0.995;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowCut && pLow === 0) pLow = v;
    if (acc >= highCut) {
      pHigh = v;
      break;
    }
  }

  let trackGray = rawGray;
  const dynamicRange = pHigh - pLow;
  if ((std < 55 || dynamicRange < 200) && dynamicRange > 20 && dynamicRange < 235) {
    // Kéo giãn tuyến tính thuần túy I' = clamp((I - pLow) * 255 / (pHigh - pLow)) → bảo toàn NCC = 1.0
    trackGray = new Uint8Array(n);
    const scale = 255 / dynamicRange;
    for (let i = 0; i < n; i++) {
      const v = Math.round((rawGray[i] - pLow) * scale);
      trackGray[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }

  return {
    matchImage: { data: rawGray, width: targetW, height: targetH },
    trackImage: { data: trackGray, width: targetW, height: targetH },
  };
}

async function compileSingleTarget(img, crop = null) {
  const { matchImage, trackImage } = prepareImagesForTarget(img, crop);
  const imageList = buildImageList(matchImage);
  const matchingData = [];

  for (const image of imageList) {
    const detector = new Detector(image.width, image.height);
    tf.tidy(() => {
      const inputT = tf
        .tensor(image.data, [image.data.length], 'float32')
        .reshape([image.height, image.width]);
      const { featurePoints: ps } = detector.detect(inputT);
      const maximaPoints = ps.filter((pt) => pt.maxima);
      const minimaPoints = ps.filter((pt) => !pt.maxima);
      matchingData.push({
        maximaPoints,
        minimaPoints,
        maximaPointsCluster: hierarchicalClusteringBuild({ points: maximaPoints }),
        minimaPointsCluster: hierarchicalClusteringBuild({ points: minimaPoints }),
        width: image.width,
        height: image.height,
        scale: image.scale,
      });
    });
  }

  const trackingImageList = buildTrackingImageList(trackImage);
  const trackingData = extractTrackingFeatures(trackingImageList, () => {});

  return {
    targetImage: { width: matchImage.width, height: matchImage.height },
    trackingData,
    matchingData,
  };
}

// ── Chế độ worker: biên dịch một nhóm ảnh rồi ghi ra file chunk ───────────────────────────────
if (process.argv[2] === '--worker') {
  await tf.setBackend('cpu');
  await tf.ready();
  const [, , , chunkFile, jobsFile] = process.argv;
  const jobs = JSON.parse(fs.readFileSync(jobsFile, 'utf8'));
  const dataList = [];
  for (const job of jobs) {
    const img = await loadImage(job.filePath);
    dataList.push(await compileSingleTarget(img, job.crop ?? null));
  }
  fs.writeFileSync(chunkFile, Buffer.from(encode({ v: 2, dataList })));
  process.exit(0);
}

// ── Chế độ điều phối ──────────────────────────────────────────────────────────────────────────
const fromFiguresOnly = process.argv.includes('--from-figures');
const bookJsonPath = path.join(root, 'public', 'ar', 'book.json');
const figuresJsonPath = path.join(root, 'src', 'assets', 'ar', 'figures.json');
const pagesJsonPath = path.join(processedCache, 'pages.json');

const figuresConfig = fs.existsSync(figuresJsonPath)
  ? JSON.parse(fs.readFileSync(figuresJsonPath, 'utf8'))
  : { crops: {} };
const cropMap = figuresConfig.crops ?? {};

/** @type {Array<{ id: string; filePath: string; crop: number[] | null }>} */
const entries = [];

if (fromFiguresOnly || !fs.existsSync(pagesJsonPath)) {
  const book = JSON.parse(fs.readFileSync(bookJsonPath, 'utf8'));
  for (const p of book.pages) {
    const figPath = path.join(root, 'public', p.figure.replace(/^\//, ''));
    entries.push({ id: p.figureId, filePath: figPath, crop: cropMap[p.figureId] ?? null });
  }
} else {
  const pageList = JSON.parse(fs.readFileSync(pagesJsonPath, 'utf8'));
  for (const f of pageList) {
    const id = f.replace(/\.[^.]+$/, '');
    const cachePath = path.join(processedCache, 'pages', f);
    const figPath = path.join(root, 'public', 'ar', 'figures', `${id}.jpg`);
    // Ưu tiên ảnh có kích thước lớn hơn (tránh biên dịch lại từ cache 420px cũ nếu ảnh gốc 640px sẵn có)
    let chosen = cachePath;
    if (!fs.existsSync(cachePath) && fs.existsSync(figPath)) {
      chosen = figPath;
    } else if (fs.existsSync(cachePath) && fs.existsSync(figPath)) {
      const [cImg, fImg] = await Promise.all([loadImage(cachePath), loadImage(figPath)]);
      if (fImg.width > cImg.width) chosen = figPath;
    }
    entries.push({ id, filePath: chosen, crop: cropMap[id] ?? null });
  }
}

if (entries.length === 0) {
  throw new Error('Không tìm thấy ảnh mục tiêu nào để biên dịch.');
}

const workers = Math.max(1, Math.min(cpus().length - 1, 10, entries.length));
const chunkDir = path.join(cacheRoot, 'chunks');
fs.rmSync(chunkDir, { recursive: true, force: true });
fs.mkdirSync(chunkDir, { recursive: true });

// Chia đều, giữ nguyên thứ tự để ghép lại khớp 100% targetIndex trong public/ar/book.json
const size = Math.ceil(entries.length / workers);
const chunks = [];
for (let i = 0; i < entries.length; i += size) {
  chunks.push(entries.slice(i, i + size));
}
console.log(`Biên dịch ${entries.length} mục tiêu AR bằng ${chunks.length} tiến trình song song...`);

const t0 = Date.now();
let done = 0;
await Promise.all(
  chunks.map(
    (jobs, k) =>
      new Promise((resolve, reject) => {
        const file = path.join(chunkDir, `chunk-${String(k).padStart(2, '0')}.mind`);
        const jobsFile = path.join(chunkDir, `jobs-${String(k).padStart(2, '0')}.json`);
        fs.writeFileSync(jobsFile, JSON.stringify(jobs));
        const p = spawn(process.execPath, [process.argv[1], '--worker', file, jobsFile], {
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        let errLog = '';
        p.stderr.on('data', (d) => {
          errLog += d.toString();
        });
        p.on('exit', (code) => {
          if (code !== 0) {
            return reject(new Error(`worker ${k} lỗi (mã ${code}): ${errLog.slice(0, 400)}`));
          }
          console.log(
            `  ✔ nhóm ${++done}/${chunks.length} xong (${((Date.now() - t0) / 1000).toFixed(1)}s)`
          );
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
if (dataList.length !== entries.length) {
  throw new Error(`Số target (${dataList.length}) ≠ số ảnh đầu vào (${entries.length})`);
}

// In bảng kiểm định chất lượng đặc trưng từng ảnh mục tiêu
console.log('\n── Bảng kiểm định chất lượng ảnh mục tiêu AR ──');
let lowTrackWarnings = 0;
for (let i = 0; i < dataList.length; i++) {
  const d = dataList[i];
  const mPts = d.matchingData.reduce((s, kf) => s + kf.maximaPoints.length + kf.minimaPoints.length, 0);
  const t256 = d.trackingData[0]?.points?.length ?? 0;
  const t128 = d.trackingData[1]?.points?.length ?? 0;
  const tr1 = d.trackingData[1];
  const grid = new Set();
  for (const pt of tr1.points) {
    grid.add(`${Math.min(3, Math.floor((pt.x / tr1.width) * 4))},${Math.min(3, Math.floor((pt.y / tr1.height) * 4))}`);
  }
  const flag = t128 < 18 ? ' ⚠ ÍT ĐIỂM TRACKING' : '';
  if (t128 < 18) lowTrackWarnings++;
  console.log(
    `  [${String(i).padStart(2)}] ${entries[i].id.padEnd(8)} ` +
      `${String(d.targetImage.width).padStart(3)}×${String(d.targetImage.height).padEnd(3)}  ` +
      `scales=${d.matchingData.length}  matchPts=${String(mPts).padStart(4)}  ` +
      `track(256/128)=${String(t256).padStart(2)}/${String(t128).padEnd(2)}  grid=${String(grid.size).padStart(2)}/16${flag}`
  );
}
if (lowTrackWarnings > 0) {
  console.log(`⚠ Có ${lowTrackWarnings} ảnh nét mảnh/ít đặc trưng (<18 điểm tracking) — nên giữ máy đủ sáng khi quét.`);
}

// Lưu dạng .gz; trình duyệt giải nén bằng DecompressionStream
const raw = Buffer.from(encode({ v: version, dataList }));
const outDir = path.join(root, 'public', 'ar', 'targets');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'targets.mind.gz');
fs.writeFileSync(out, gzipSync(raw, { level: 9 }));
console.log(
  `\n✔ ${out}  ${(fs.statSync(out).size / 1048576).toFixed(2)} MB (gốc ${(raw.length / 1048576).toFixed(2)} MB), ` +
    `${dataList.length} targets, ${((Date.now() - t0) / 1000).toFixed(1)}s`
);
