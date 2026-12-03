# AutoAR Handbook — Sổ tay Từ vựng Ô tô 3D AR + Audio + AI

Ứng dụng Web-AR học từ vựng tiếng Anh chuyên ngành Công nghệ kỹ thuật ô tô kết hợp **Sổ tay từ vựng số (8 Units + Viết tắt)**, **Quản lý nội dung AR đa phương tiện (3D GLB/GLTF, Video, Ảnh, GIF, Văn bản)**, **Audio phát âm UK/US** và **Trợ lý AI Ô tô**.

## Tính năng chính

1. **Nhận diện & Tracking AR tối ưu (`MindAR.js` + `Three.js`):**
   - 15 sơ đồ từ vựng kỹ thuật đã lọc sạch biên dịch vào `public/ar/targets/targets.mind.gz` (`2.96 MB`).
   - Cấu hình camera `1280×720 @ 30fps`, tự động lấy nét liên tục, chạm để lấy nét lại, đèn flash (khi thiết bị hỗ trợ), và tự khôi phục khi gián đoạn.
   - Chống rung 2 tầng (One-Euro Filter đã hiệu chỉnh + bộ ổn định SE(3) 60fps), lịch quét ưu tiên tâm khung ngắm & khôi phục nhanh mục tiêu vừa mất.
2. **Hệ thống AR Content Manager & Quản lý Mô hình 3D:**
   - Cấu hình toàn bộ sổ tay, trang sách và nội dung AR (`model3d`, `video`, `image`, `gif`, `text`) tập trung tại `public/ar/content-manifest.json` — thêm/thay thế mô hình `.glb`/`.gltf` hoặc thêm sổ tay mới mà không cần sửa code.
   - Hỗ trợ sẵn `GLTFLoader` + `DRACOLoader` (self-hosted tại `public/ar/decoders/draco/`) + `MeshoptDecoder`, tự chuẩn hoá tâm/tỷ lệ, điều khiển animation, kéo xoay 1 ngón, chụm zoom 2 ngón và bật/tắt từng bộ phận/lớp nội dung.
   - Hỗ trợ sẵn 15 mô hình 3D chuyển động thủ công khi chưa nạp file `.glb` thực tế.
3. **Sổ tay Từ vựng số 8 Units + Xem 3D 360° + Audio UK/US + Trợ lý AI (`/api/ai-tutor`):**
   - Tra cứu 8 Unit + 19 chữ viết tắt kỹ thuật + mẫu câu giao tiếp xưởng.
   - Phát âm UK/US tốc độ `0.7×` / `1×`, giải thích kỹ thuật & bài trắc nghiệm AI (tùy chọn gắn `GEMINI_API_KEY` trong `.env.local`).

## Chạy thử & Deploy HTTPS cho điện thoại

```bash
npm install
npm run dev                # http://localhost:3000
ngrok http 3000            # điện thoại cần HTTPS để mở camera → mở link https://xxxx.ngrok-free.app
```

Hoặc deploy trực tiếp lên Vercel (đã cấu hình `vercel.json` với `Permissions-Policy` camera & cache header cho `/ar/` và `/models/`).

## Công cụ xử lý dữ liệu AR & Kiểm định 3D

```bash
npm run book:build -- "<đường-dẫn-PDF>"          # trích 15 hình theo scripts/ar/extract-images/figures.json
npm run book:build -- "<đường-dẫn-PDF>" --auto   # tự động trích xuất & chấm điểm nhiều hình từ mọi PDF
npm run book:compile                              # biên dịch song song sang public/ar/targets/targets.mind.gz
npm run model:inspect -- public/models/.../a.glb  # kiểm định polygon, texture, animation & ngân sách WebAR
npm run typecheck                                 # kiểm tra TypeScript nghiêm ngặt
npm run build                                     # build bản production Next.js
```

## Cấu trúc thư mục (Feature-based Architecture)

```text
AR/
├── public/
│   ├── ar/
│   │   ├── decoders/draco/          # Bộ giải mã Draco WASM tự lưu trữ cho GLB nén
│   │   ├── targets/targets.mind.gz  # Dữ liệu nhận diện MindAR đã biên dịch
│   │   ├── figures/                 # 15 ảnh sơ đồ gốc trích từ giáo trình
│   │   ├── book.json                # Dữ liệu trang & từ vựng khớp targetIndex
│   │   └── content-manifest.json    # Cấu hình trung tâm AR Content Manager (đa sổ tay)
│   └── models/                      # Nơi đặt file mô hình 3D .glb/.gltf theo từng sổ tay
├── scripts/
│   └── ar/
│       ├── extract-images/          # build_book.py, figures.json, book_terms.tsv
│       ├── generate-targets/        # compile-book.mjs
│       └── optimize-assets/         # inspect-glb.mjs
├── src/
│   ├── app/                         # Next.js App Router (page.tsx, layout.tsx, globals.css, api/ai-tutor)
│   ├── features/
│   │   ├── ar/                      # components (ARImageScanner, ARInteractionBar), services (cameraManager, contentManager), lib (mindarOptimizer, arContentRenderer)
│   │   ├── models/                  # components (ModelPreview3D), services (modelLoader, modelFactory), lib (modelUtils, engineModels, vehicleModels)
│   │   ├── handbook/                # components (HandbookView), services (bookLoader), data (handbookData)
│   │   ├── vocabulary/              # components (VocabularyCard), data (arVocabulary)
│   │   └── ai-tutor/                # components (AITutorPanel)
│   ├── lib/utils/                   # Tiện ích dùng chung (speech.ts)
│   └── types/                       # Khai báo kiểu thư viện ngoài (mind-ar.d.ts)
└── .cache/                          # Dữ liệu trung gian sinh tự động (gitignored)
    └── ar/
        ├── extracted/               # Kho ảnh trích xuất gốc từ PDF
        ├── processed/               # Ảnh mục tiêu & pages.json đầu vào compiler
        └── chunks/                  # Chunk tạm khi biên dịch song song
```
