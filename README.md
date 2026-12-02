# AutoAR Vocab — quét hình trong giáo trình, hình nổi 3D + từ vựng

Web-AR (MindAR + Three.js + Next.js). Điện thoại quét **bất kỳ hình minh hoạ nào trong giáo trình** (PDF trên màn hình
hoặc bản in) → **chính tấm hình đó nổi 3D lên khỏi trang** (phù điêu, độ sâu lấy từ độ sáng của ảnh, nên giống hệt hình
trong PDF) + thẻ từ vựng (IPA, nghĩa tiếng Việt, ví dụ lấy từ sách, nút nghe phát âm).

## Chạy thử

```bash
npm install
npm run dev                # http://localhost:3000
ngrok http 3000            # điện thoại cần HTTPS mới mở được camera → mở link https://xxxx.ngrok-free.app
```
Hoặc deploy Vercel (đã có `vercel.json`): import repo trên vercel.com là có link HTTPS.

## Cách quét

1. Mở PDF trên máy tính, phóng to cho tấm hình (hoặc cả trang) hiện rõ.
2. Điện thoại: **Bắt đầu quét AR** → cho phép camera → hướng camera sau vào hình, giữ yên 1–2 giây.
3. Hình nổi lên, thẻ từ vựng trượt lên. Dùng chip / “Từ tiếp” để đổi từ, bấm loa để nghe.
   Nút **“Xem các hình quét được”** liệt kê toàn bộ hình đã nạp.

Mẹo: đủ sáng, tránh lóa màn hình, đừng để tay che hình; in ra giấy sẽ ổn định hơn màn hình.

## Dữ liệu được sinh tự động từ PDF

```bash
pip install pymupdf pillow eng_to_ipa
npm run book:build -- "D:/English for Automobiles (Sim Tran) (1).pdf"   # trích hình, sinh từ vựng, public/ar/book.json
npm run book:compile                                                    # biên dịch public/ar/targets.mind.gz (~2 phút)
```

- `scripts/figures.json`: danh sách hình được nạp (id `p<trang PDF>_<thứ tự>`) và vùng cắt riêng cho hình nằm trong
  bài báo. Chỉ giữ ảnh chụp/sơ đồ; bỏ bảng, khung bài tập, ô chữ. Muốn thêm/bớt hình → sửa file này rồi chạy lại 2 lệnh trên.
- Từ vựng: lấy từ **bảng thuật ngữ Anh–Việt cuối sách** + `scripts/book_terms.tsv`, giữ thuật ngữ xuất hiện trên trang
  chứa hình. Hình nào có trang không có thuật ngữ sẽ bị bỏ.
- Nội dung biên soạn tay (ví dụ/ghi chú kỹ thuật chi tiết) ở `CURATED_PAGES` trong `src/data/arVocabulary.ts`, ghi đè nội dung tự sinh.

## Vì sao nhanh và ổn định với nhiều hình

MindAR mặc định so khớp camera với **mọi** hình ở mỗi khung hình và dừng ở kết quả đầu tiên (kể cả khớp nhầm). App chỉ cho
nó thử một cửa sổ 6 hình mỗi khung và xoay vòng (`MATCH_WINDOW` trong `ARImageScanner.tsx`) → khung hình nhẹ, không hình
nào bị bỏ đói. Dữ liệu nhận diện nén gzip (~6 MB) và giải nén ngay trên trình duyệt.

## Cấu trúc

| File | Vai trò |
|---|---|
| `public/ar/targets.mind.gz` | Dữ liệu nhận diện đã biên dịch |
| `public/ar/book.json` | Trang, Unit, từ vựng của từng hình |
| `public/ar/figures/*.jpg` | Chính các tấm hình trong PDF (dùng làm vật nổi 3D) |
| `src/components/ARImageScanner.tsx` | Camera + MindAR + Three.js, found/lost, dọn dẹp khi rời trang |
| `src/lib/createFigureRelief.ts` | Dựng phù điêu 3D từ ảnh hình |
| `src/components/VocabularyCard.tsx` | Thẻ từ vựng + phát âm (Web Speech API) |
| `scripts/` | Trích hình/từ vựng từ PDF, biên dịch `.mind` |

## Lưu ý

- Ghim `three@0.160.1` đúng bản MindAR 1.2.5 hỗ trợ — đừng nâng cấp `three`.
- Cảnh báo `outputEncoding has been removed` trong console là vô hại (do MindAR dùng API cũ).
- `public/ar/figures` chứa hình trích từ giáo trình “internal circulation only” — để repo **Private** hoặc xin phép tác giả.
- iOS chỉ phát tiếng khi bấm nút loa; giọng đọc phụ thuộc thiết bị.
