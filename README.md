# AutoAR Vocab — quét trang PDF, mô hình 3D động cơ nổi lên

Web-AR (MindAR + Three.js + Next.js). Điện thoại quét vào **trang PDF giáo trình** → mô hình 3D bám trên trang
+ thẻ từ vựng (IPA, nghĩa tiếng Việt, nút nghe phát âm).

## Chạy thử (3 bước)

```bash
npm install
npm run dev            # http://localhost:3000
```

Điện thoại **bắt buộc dùng HTTPS** mới mở được camera. Mở terminal thứ 2:

```bash
ngrok http 3000        # copy link https://xxxx.ngrok-free.app mở bằng điện thoại
```

(`next.config.ts` đã cho phép các domain ngrok / cloudflared / loca.lt.) Hoặc deploy Vercel: `npx vercel`.

## Cách quét PDF để ra AR

1. Mở `English for Automobiles (Sim Tran).pdf` trên máy tính, **phóng to cho nguyên một trang vừa màn hình**:
   - **Trang 30** (PDF trang 32, Unit 4 bài 2, có ảnh động cơ V8) → engine, piston, crankshaft, spark plug…
   - **Trang 68** (PDF trang 70, Partner File 7, ảnh khoang động cơ) → radiator, oil dipstick, battery
   - Hoặc bấm **“Ảnh mẫu để test ngay”** trong app để xem/tải đúng 2 trang này.
2. Trên điện thoại mở link HTTPS → **Bắt đầu quét AR** → cho phép camera.
3. Hướng **camera sau** vào *cả trang* (cách 20–40 cm), giữ yên 1–2 giây. Khung viền xanh bám mép trang,
   động cơ 3D nổi lên, thẻ từ vựng trượt lên bên dưới. Dùng chip / “Từ tiếp” để đổi từ; bộ phận tương ứng trên
   mô hình sẽ sáng lên; bấm loa để nghe.

Mẹo: màn hình đủ sáng, tránh lóa; không để ngón tay/chuột che trang; in ra giấy sẽ ổn định hơn màn hình.

## Thêm trang PDF khác làm target

```bash
# 1) render trang thành ảnh (pip install pymupdf)
python scripts/render_pages.py "D:/English for Automobiles (Sim Tran) (1).pdf" public/ar/targets 900 31 34

# 2) thêm đường dẫn ảnh vào mảng `images` trong scripts/compile-targets.mjs
#    (thứ tự mảng = targetIndex)
# 3) biên dịch lại (~40 giây, chạy offline, không cần web compiler)
npm run compile:targets

# 4) thêm một mục tương ứng (targetIndex mới + từ vựng) vào AR_TARGETS trong src/data/arVocabulary.ts
```

Chọn trang có **ảnh chụp/ảnh minh hoạ rõ nét** thì nhận diện tốt; trang chỉ có chữ hoặc nền trắng ít nét sẽ khó.

## Dùng mô hình .glb thật (tuỳ chọn)

Mặc định app tự dựng động cơ 4 xi-lanh bằng Three.js (có pít-tông chuyển động). Muốn dùng mô hình riêng, đặt file
vào `public/models/engine.glb` — app tự phát hiện, tự căn giữa/co giãn theo trang và phát animation có sẵn trong file.
Nên dùng file < 5 MB (nén Draco) để mượt trên điện thoại.

## Cấu trúc

| File | Vai trò |
|---|---|
| `public/ar/targets.mind` | Dữ liệu nhận diện đã biên dịch từ 2 trang PDF |
| `public/ar/targets/*.png` | Ảnh 2 trang PDF (xem/tải để test) |
| `src/components/ARImageScanner.tsx` | Camera + MindAR + Three.js, sự kiện found/lost, dọn dẹp khi rời trang |
| `src/components/VocabularyCard.tsx` | Thẻ từ vựng + phát âm (Web Speech API) |
| `src/data/arVocabulary.ts` | Từ vựng gắn với từng `targetIndex` |
| `src/lib/createFallbackEngine.ts` | Mô hình động cơ dựng bằng Three.js |
| `scripts/` | Render trang PDF + biên dịch `.mind` |

## Lưu ý kỹ thuật

- Ghim `three@0.160.1` đúng bản MindAR 1.2.5 hỗ trợ — đừng nâng cấp `three`.
- Cảnh báo `outputEncoding has been removed` trong console là vô hại (do MindAR dùng API cũ).
- Một dòng 404 cho `/models/engine.glb` trong console là bình thường khi chưa có file .glb.
- Giọng đọc phụ thuộc thiết bị (Android dùng giọng Google, iPhone dùng giọng hệ thống); iOS yêu cầu bấm nút mới phát tiếng.
