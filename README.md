# AutoAR Handbook — Sổ tay Từ vựng Ô tô 3D AR + Audio + AI

Ứng dụng Web-AR học từ vựng tiếng Anh chuyên ngành Công nghệ kỹ thuật ô tô kết hợp **Sổ tay từ vựng số (8 Units + Viết tắt)**, **Mô hình 3D AR chuyển động**, **Audio phát âm UK/US** và **Trợ lý AI Ô tô**.

## Điểm mới chính

1. **Lọc sạch 15 sơ đồ từ vựng kỹ thuật (bỏ 22 ảnh mô tả/hội thoại/biển báo thừa):**
   - `public/ar/targets.mind.gz` rút gọn từ ~10 MB xuống chỉ **2.5 MB** → tải cực nhanh trên 4G và nhận diện chính xác hơn gấp nhiều lần.
2. **Mô hình 3D AR chuyển động thực thụ (KHÔNG chiếu lại ảnh phẳng 2D):**
   - Quét bất kỳ sơ đồ nào trong 15 sơ đồ từ vựng → mô hình **3D AR nổi bật phía trên trang sách** với chuyển động cơ khí sống động (pít-tông V8 & GDI 4 kỳ chạy + tia lửa bugi + phun nhiên liệu, khung gầm truyền lực quay trục các-đăng & 4 bánh xe, 9 dòng xe biến hình, cần gạt nước quét & xi-nhan nhấp nháy, đồng hồ táp-lô có kim quay, túi khí bung phồng, xe Fuel Cell có hạt điện năng chạy & sóng cảm biến LiDAR...).
   - Chạm từng từ vựng trên thẻ → **bộ phận tương ứng trên mô hình 3D lập tức phát sáng/chuyển động**.
   - Hỗ trợ sẵn `THREE.GLTFLoader`: nếu muốn thay mô hình bất kỳ bằng file `.glb` tùy chỉnh trong `public/models/`, chỉ cần gán `glbUrl` trong `src/data/arVocabulary.ts`.
3. **Sổ tay Từ vựng số 8 Units + Xem 3D 360° không cần camera + Audio UK/US:**
   - Tra cứu toàn bộ 8 Unit + 19 chữ viết tắt kỹ thuật (ABS, ADAS, ECU, GDI, OBD, RPM, VIN…).
   - Phát âm chuẩn Anh-Anh (UK) / Anh-Mỹ (US), tốc độ chậm `0.7×` / chuẩn `1×`, đọc cả câu ví dụ + link Audio từ điển Cambridge.
4. **Trợ lý AI Ô tô tích hợp (`/api/ai-tutor`):**
   - Hoạt động ngay lập tức không cần khóa API (giải thích nguyên lý kỹ thuật, tạo hội thoại xưởng dịch vụ song ngữ, mẹo nhớ BrE/AmE, tạo bài trắc nghiệm 3 câu chấm điểm trực tiếp).
   - Muốn nâng cấp lên **Gemini AI Live**, chỉ cần thêm biến môi trường `GEMINI_API_KEY` vào `.env.local` (hoặc phần Environment Variables trên Vercel).

## Chạy thử & Deploy HTTPS cho điện thoại

```bash
npm install
npm run dev                # http://localhost:3000
ngrok http 3000            # điện thoại cần HTTPS để mở camera → mở link https://xxxx.ngrok-free.app
```

Hoặc deploy nhanh lên Vercel (đã cấu hình sẵn `vercel.json`): import thư mục dự án lên vercel.com để có link `https://...vercel.app` test ngay trên iPhone/Android.

## Biên dịch lại dữ liệu nếu thay đổi danh sách hình

```bash
npm run book:build -- "<đường dẫn file PDF>"   # trích 15 hình theo scripts/figures.json
npm run book:compile                           # biên dịch lại public/ar/targets.mind.gz (~1 phút)
```

## Cấu trúc chính

| File | Vai trò |
|---|---|
| `public/ar/targets.mind.gz` | Dữ liệu nhận diện MindAR đã biên dịch cho 15 sơ đồ từ vựng (2.5 MB) |
| `public/ar/book.json` | Danh sách 15 sơ đồ từ vựng đã lọc (targetIndex 0..14) |
| `src/data/arVocabulary.ts` | Nội dung biên soạn chi tiết + ánh xạ `modelType` & `highlightPart` cho từng sơ đồ |
| `src/data/handbookData.ts` | Toàn bộ Sổ tay 8 Units + 19 Viết tắt + Mẫu câu giao tiếp xưởng |
| `src/lib/models/engineModels.ts` | 5 bộ mô hình 3D động cơ, GDI 4 kỳ, truyền lực, 3 kiểu bố trí & khoang máy |
| `src/lib/models/vehicleModels.ts` | 8 bộ mô hình 3D biến hình dòng xe, ngoại thất, nội thất, đồng hồ, kích thước CAD, khung nhôm, túi khí & Fuel Cell EV |
| `src/lib/createARModels.ts` | Factory nạp mô hình 3D (ưu tiên `.glb` qua `GLTFLoader`, fallback sang 3D chuyển động) |
| `src/components/ARImageScanner.tsx` | Lõi Camera + MindAR + Three.js 3D AR, tô sáng bộ phận & dọn dẹp tài nguyên mobile |
| `src/components/ModelPreview3D.tsx` | Khung xem tương tác mô hình 3D 360° ngay trong Sổ tay |
| `src/components/VocabularyCard.tsx` | Thẻ từ vựng trượt lên khi quét AR (chip chuyển từ, Audio UK/US, ví dụ, nút Hỏi AI) |
| `src/components/HandbookView.tsx` | Giao diện Sổ tay số 8 Units + tìm kiếm + xem 3D |
| `src/components/AITutorPanel.tsx` | Giao diện Trợ lý AI Ô tô + Trắc nghiệm tương tác |
| `src/app/api/ai-tutor/route.ts` | API Trợ lý AI (tích hợp sẵn tri thức ô tô + hỗ trợ `GEMINI_API_KEY`) |
