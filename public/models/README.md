# Thư mục tài nguyên mô hình 3D (`public/models/`)

Đặt các file mô hình 3D định dạng `.glb` (khuyến nghị) hoặc `.gltf` theo từng cuốn sổ tay:

```text
public/models/
└── auto-vocab-v1/
    ├── v8-engine.glb
    ├── drivetrain.glb
    └── ...
```

## Quy chuẩn trước khi đưa mô hình vào dự án

1. **Định dạng:** Ưu tiên `.glb` (đóng gói geometry + texture vào 1 file duy nhất), hỗ trợ sẵn nén **Draco** (`/ar/decoders/draco/`) và **Meshopt**.
2. **Ngân sách hiệu năng WebAR di động:**
   - Số tam giác (triangles): khuyến nghị `<= 50.000` (tối đa `< 100.000` cho mô hình chi tiết).
   - Dung lượng file `.glb`: khuyến nghị `< 3 MB` (tối đa `< 5 MB`).
   - Kích thước texture: `1024×1024` (hoặc `512×512` cho chi tiết phụ), chuẩn PBR (`MetallicRoughness`).
3. **Bản quyền & kiểm chứng:**
   - Mọi file tải từ **Sketchfab / Poly Haven / CGTrader** phải ghi rõ `source`, `license`, `author`, `sourceUrl` trong `public/ar/content-manifest.json`.
   - Mọi file tạo bằng **AI 3D** phải đặt `"verifiedTechnicalAccuracy": false` cho đến khi chuyên gia kiểm tra hình học, tỷ lệ và chi tiết kỹ thuật.
4. **Kiểm định nhanh trước khi gắn vào sổ tay:**
   ```bash
   npm run model:inspect -- public/models/auto-vocab-v1/ten-file.glb
   ```
5. **Gắn vào trang sách:** Khai báo `src` trong `public/ar/content-manifest.json` tại đúng `targetId` / `targetIndex` — **không cần sửa code React/Three.js**.
