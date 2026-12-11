#!/usr/bin/env node
/**
 * Công cụ kiểm định tài nguyên 3D GLB (GLTF 2.0 nhị phân) trước khi tích hợp vào Sổ tay AR.
 * Dùng cho cả 3 nguồn: Sketchfab/Poly Haven/CGTrader, Blender export, hoặc mô hình tạo bằng AI.
 *
 * Cách dùng:
 *   npm run model:inspect -- public/models/auto-vocab-v1/v8-engine.glb
 */
import fs from 'node:fs';
import path from 'node:path';

const targetPath = process.argv[2];
if (!targetPath) {
  console.log('Cách dùng: npm run model:inspect -- <đường-dẫn-file.glb>');
  process.exit(1);
}

const absPath = path.resolve(process.cwd(), targetPath);
if (!fs.existsSync(absPath)) {
  console.error(`Không tìm thấy file: ${absPath}`);
  process.exit(1);
}

const buf = fs.readFileSync(absPath);
if (buf.length < 20) {
  console.error('File quá nhỏ, không phải GLB 2.0 hợp lệ.');
  process.exit(1);
}

const magic = buf.toString('utf8', 0, 4);
const version = buf.readUInt32LE(4);
const declaredLength = buf.readUInt32LE(8);
if (magic !== 'glTF' || version !== 2) {
  console.error(`Header không hợp lệ (magic=${magic}, version=${version}). Hãy xuất đúng định dạng glTF 2.0 (.glb).`);
  process.exit(1);
}

const jsonChunkLen = buf.readUInt32LE(12);
const jsonChunkType = buf.toString('utf8', 16, 20);
if (jsonChunkType !== 'JSON') {
  console.error(`Chunk đầu tiên phải là JSON (nhận được ${jsonChunkType}).`);
  process.exit(1);
}

const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonChunkLen));
const accessors = gltf.accessors ?? [];
const meshes = gltf.meshes ?? [];
const materials = gltf.materials ?? [];
const images = gltf.images ?? [];
const animations = gltf.animations ?? [];
const extensionsUsed = gltf.extensionsUsed ?? [];
const bufferViews = gltf.bufferViews ?? [];

let triangles = 0;
let primitives = 0;
const partNames = [];
let minX = Infinity, minY = Infinity, minZ = Infinity;
let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

for (const m of meshes) {
  if (m.name) partNames.push(m.name);
  for (const prim of m.primitives ?? []) {
    primitives += 1;
    const mode = prim.mode ?? 4; // 4 = TRIANGLES
    if (prim.indices !== undefined && accessors[prim.indices]) {
      const count = accessors[prim.indices].count ?? 0;
      if (mode === 4) triangles += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
    } else if (prim.attributes?.POSITION !== undefined && accessors[prim.attributes.POSITION]) {
      const count = accessors[prim.attributes.POSITION].count ?? 0;
      if (mode === 4) triangles += Math.floor(count / 3);
    }

    const posAcc = prim.attributes?.POSITION !== undefined ? accessors[prim.attributes.POSITION] : null;
    if (posAcc?.min && posAcc?.max) {
      minX = Math.min(minX, posAcc.min[0]);
      minY = Math.min(minY, posAcc.min[1]);
      minZ = Math.min(minZ, posAcc.min[2]);
      maxX = Math.max(maxX, posAcc.max[0]);
      maxY = Math.max(maxY, posAcc.max[1]);
      maxZ = Math.max(maxZ, posAcc.max[2]);
    }
  }
}

let totalImageBytes = 0;
for (const img of images) {
  if (img.bufferView !== undefined && bufferViews[img.bufferView]) {
    totalImageBytes += bufferViews[img.bufferView].byteLength ?? 0;
  }
}

const fileMB = buf.length / 1048576;
const hasDraco = extensionsUsed.includes('KHR_draco_mesh_compression');
const hasMeshopt = extensionsUsed.includes('EXT_meshopt_compression');
const hasKtx2 = extensionsUsed.includes('KHR_texture_basisu');

console.log(`\n══ KIỂM ĐỊNH MÔ HÌNH 3D GLB (WebAR Mobile) ══`);
console.log(`File:           ${path.relative(process.cwd(), absPath)}`);
console.log(`Dung lượng:     ${fileMB.toFixed(2)} MB (khai báo ${(declaredLength / 1048576).toFixed(2)} MB)`);
console.log(`Generator:      ${gltf.asset?.generator ?? 'Không rõ'}`);
console.log(`Hình học:       ${meshes.length} mesh · ${primitives} primitive · ${triangles.toLocaleString()} tam giác`);
console.log(`Vật liệu/Ảnh:   ${materials.length} vật liệu · ${images.length} texture (${(totalImageBytes / 1024).toFixed(0)} KB)`);
console.log(`Animation:      ${animations.length}${animations.length ? ' [' + animations.map((a) => a.name || 'unnamed').join(', ') + ']' : ''}`);
console.log(`Nén hỗ trợ:     Draco=${hasDraco ? 'Có' : 'Không'} | Meshopt=${hasMeshopt ? 'Có' : 'Không'} | KTX2=${hasKtx2 ? 'Có' : 'Không'}`);
if (Number.isFinite(minX)) {
  const sx = maxX - minX, sy = maxY - minY, sz = maxZ - minZ;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  console.log(`Kích thước thô: ${sx.toFixed(3)} × ${sy.toFixed(3)} × ${sz.toFixed(3)} (tâm: ${cx.toFixed(2)}, ${cy.toFixed(2)}, ${cz.toFixed(2)})`);
}
if (partNames.length > 0) {
  console.log(`Bộ phận (mesh): ${partNames.slice(0, 12).join(', ')}${partNames.length > 12 ? ` (+${partNames.length - 12} khác)` : ''}`);
}

const warnings = [];
if (fileMB > 5) warnings.push(`Dung lượng > 5 MB (${fileMB.toFixed(2)} MB) → nên nén Draco/Meshopt và giảm texture về 1024px.`);
else if (fileMB > 3) warnings.push(`Dung lượng > 3 MB (${fileMB.toFixed(2)} MB) → cân nhắc tối ưu để tải nhanh trên 4G.`);
if (triangles > 80_000) warnings.push(`Số tam giác rất cao (${triangles.toLocaleString()}) → nên Decimate trong Blender về <= 50.000.`);
else if (triangles > 50_000) warnings.push(`Số tam giác > 50.000 (${triangles.toLocaleString()}) → kiểm tra FPS trên điện thoại tầm trung.`);
if (primitives > 40) warnings.push(`Quá nhiều draw call (${primitives} primitive) → nên gộp mesh chung vật liệu trong Blender.`);
if (totalImageBytes > 2.5 * 1048576) warnings.push(`Texture nặng (${(totalImageBytes / 1048576).toFixed(2)} MB) → nén sang WebP/JPEG hoặc giảm độ phân giải.`);
if (hasKtx2) warnings.push('File dùng KHR_texture_basisu (KTX2) — hiện loader ưu tiên PBR tiêu chuẩn (PNG/JPEG/WebP), cần bật thêm KTX2Loader nếu giữ KTX2.');

console.log('\n── Đánh giá sẵn sàng WebAR di động ──');
if (warnings.length === 0) {
  console.log('✔ ĐẠT CHUẨN: Sẵn sàng khai báo vào public/ar/content-manifest.json.');
} else {
  for (const w of warnings) console.log(`⚠ ${w}`);
}
