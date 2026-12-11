"""Tự động xử lý PDF giáo trình → dữ liệu AR theo TỪNG HÌNH.

  python src/assets/ar/build_book.py "<đường dẫn PDF>"                   # chế độ mặc định theo src/assets/ar/figures.json
  python src/assets/ar/build_book.py "<đường dẫn PDF>" --auto            # Chế độ 1 mở rộng: tự động lọc & trích nhiều hình từ mọi PDF
  python src/assets/ar/build_book.py "<đường dẫn PDF>" --auto --max-targets 40

Sinh ra:
  .cache/ar/processed/pages/<id>.png   ảnh target của từng hình (đầu vào cho src/assets/ar/compile-book.mjs)
  .cache/ar/processed/pages.json       danh sách file (thứ tự = targetIndex trong targets.mind.gz)
  public/ar/figures/<id>.jpg           chính tấm hình trong PDF (không thay đổi nội dung gốc)
  public/ar/book.json                  nội dung từng targetIndex: trang, Unit, từ vựng
"""
import argparse, json, math, os, re, shutil, sys

import pymupdf
from PIL import Image, ImageStat

try:
    import eng_to_ipa as eng_ipa
except ImportError:  # IPA là tuỳ chọn
    eng_ipa = None

parser = argparse.ArgumentParser(description="Trích xuất hình mục tiêu AR và từ vựng từ giáo trình PDF.")
parser.add_argument("pdf_path", help="Đường dẫn tới file PDF giáo trình")
parser.add_argument("target_w", nargs="?", type=int, default=0, help="Độ rộng ảnh target tuỳ chọn (0 = tự tối ưu theo tỷ lệ)")
parser.add_argument("--auto", action="store_true", help="Tự động trích xuất và chấm điểm chất lượng hình từ toàn bộ PDF không cần đăng ký thủ công trong figures.json")
parser.add_argument("--max-targets", type=int, default=40, help="Giới hạn số target tối đa trong chế độ --auto")
args = parser.parse_args()

pdf_path = args.pdf_path
FIXED_TARGET_W = args.target_w
AUTO_MODE = args.auto
MAX_AUTO_TARGETS = max(1, args.max_targets)
SHOW_W = 640                                               # độ rộng ảnh hiển thị (px)
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, "..", "..", ".."))
cache = os.path.join(root, ".cache", "ar", "processed")
target_dir = os.path.join(cache, "pages")
fig_dir = os.path.join(root, "public", "ar", "figures")
for d in (target_dir, fig_dir):
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)

cfg = json.load(open(os.path.join(here, "figures.json"), encoding="utf-8"))
doc = pymupdf.open(pdf_path)

# ── 1. Bảng thuật ngữ Anh–Việt (các trang cuối sách, fallback an toàn nếu PDF khác không có) ──
VN = re.compile(r"[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]", re.I)
gloss_start = next(
    (i for i, p in enumerate(doc) if p.get_text().lstrip().startswith("References") and "Terminology" in p.get_text()[:120]),
    len(doc),
)
glossary = {}
# Từ quá chung chung trong bảng thuật ngữ → dễ khớp nhầm với tiêu đề mục ("OUTPUT"), từ thường ngày
STOPWORDS = {"output", "option", "grade", "shake", "drift", "creep", "knock", "crank", "paint", "gas", "grip", "model"}
SKIP =re.compile(r"\b(assy|sub\s*-|sub assy|kit|bolt|bracket|holder|insulator|clamp|gasket|bush|ring|hose)\b", re.I)
for p in list(doc)[gloss_start:]:
    for raw in p.get_text().splitlines():
        line = raw.strip()
        if len(line) < 6 or line.startswith("References") or re.fullmatch(r"-\d+-", line):
            continue
        toks = line.split()
        cut = next((i for i, t in enumerate(toks) if VN.search(t)), None)
        if not cut:
            continue
        en, vi = " ".join(toks[:cut]), " ".join(toks[cut:])
        if SKIP.search(en) or "," in en or len(en) < 3:
            continue
        m = re.fullmatch(r"([A-Za-z0-9/\-]+)\s*\((.+)\)", en)  # "ECU (Engine control unit)"
        keys, display = [en], en
        if m and m.group(1).isupper():
            keys, display = [m.group(1), m.group(2)], f"{m.group(2)} ({m.group(1)})"
        for k in keys:
            if not (k.isupper() and len(k) <= 5):  # viết tắt giữ chữ HOA để khớp phân biệt hoa/thường
                k = k.lower()
            if len(k) >= 3 and k not in glossary and k not in STOPWORDS:
                glossary[k] = {"term": display, "vi": vi.rstrip(" .")}

supplement = {}
with open(os.path.join(here, "book_terms.tsv"), encoding="utf-8") as f:
    for ln in f:
        if "\t" in ln:
            en, vi = ln.rstrip("\n").split("\t", 1)
            supplement[en.strip()] = vi.strip()

# ── 2. Tiện ích từ vựng ───────────────────────────────────────────────────────────────────────
def page_title(text):
    for ln in [l.strip() for l in text.splitlines() if l.strip()][:8]:
        if re.match(r"^(Unit \d+|Preface|Introduction|Partner [Ff]iles|Transcripts|References|Future trends|Table of content|Useful phrases)", ln):
            return ln
    return "English for Automobile Industry"

def ipa_of(term):
    if not eng_ipa:
        return ""
    out = eng_ipa.convert(re.sub(r"\s*\(.*?\)", "", term))
    return "" if "*" in out else f"/{out}/"

def example_for(key, text):
    flat = re.sub(r"\s+", " ", text.replace("•", ". "))
    pat = re.compile(r"\b" + re.escape(key) + r"s?\b", re.I)
    cands = [s.strip(" ‘’“”'\"") for s in re.split(r"(?<=[.?!])\s+", flat)
             if pat.search(s) and 25 <= len(s) <= 170 and "_" not in s]
    return min(cands, key=len) if cands else ""

def count_hits(key, text, low):
    if key.isupper() and len(key) <= 5:  # viết tắt (ABS, ESP, SUV...) → phân biệt hoa/thường
        return len(re.findall(r"\b" + re.escape(key) + r"s?\b", text))
    return len(re.findall(r"\b" + re.escape(key.lower()) + r"s?\b", low))

def vocab_for(text, limit=8):
    low = re.sub(r"\s+", " ", text.lower())
    flat = re.sub(r"\s+", " ", text)
    scored = []
    for key, vi in supplement.items():
        n = count_hits(key, flat, low)
        if n:
            scored.append((2 * n * (1 + 0.4 * key.count(" ")), key, key if key.isupper() else key.capitalize(), vi))
    for key, g in glossary.items():
        if any(key.lower() == k.lower() for k in supplement):
            continue
        n = count_hits(key, flat, low)
        if n:
            scored.append((n * (1 + 0.4 * key.count(" ")), key, g["term"].strip(), g["vi"]))
    scored.sort(key=lambda x: -x[0])
    chosen, items = [], []
    for _, key, term, vi in scored:
        k = key.lower()
        if any(k in c or c in k for c in chosen):  # bỏ "bumper" nếu đã có "front bumper"
            continue
        chosen.append(k)
        items.append({"term": term, "ipa": ipa_of(term), "vi": vi, "example": example_for(key, text)})
        if len(items) >= limit:
            break
    return items

# ── 3. Đánh giá chất lượng đặc trưng ảnh & trích xuất ─────────────────────────────────────────
def adaptive_target_size(width, height):
    """Giữ cạnh ngắn đủ lớn (>=230px cho sơ đồ ngang) để MindAR sinh đủ tầng scale và điểm tracking."""
    ar = height / max(1, width)
    if FIXED_TARGET_W > 0:
        tw = FIXED_TARGET_W
    elif ar < 0.52:
        tw = min(width, 640)
    elif ar > 1.2:
        tw = min(width, 440)
    else:
        tw = min(width, 500)
    return tw, max(1, round(height * tw / max(1, width)))

def dhash64(img):
    """Difference hash 64-bit dùng loại bỏ ảnh trùng lặp trong chế độ --auto."""
    small = img.convert("L").resize((9, 8), Image.BILINEAR)
    px = list(small.getdata())
    bits = 0
    for r in range(8):
        for c in range(8):
            bits = (bits << 1) | (1 if px[r * 9 + c] > px[r * 9 + c + 1] else 0)
    return bits

def tracking_quality_score(img):
    """Chấm điểm sơ bộ mức độ phù hợp làm ảnh mục tiêu AR (tương phản, mật độ chi tiết, vùng trắng)."""
    gray = img.convert("L")
    stat = ImageStat.Stat(gray)
    std = stat.stddev[0]
    hist = gray.histogram()
    total = max(1, sum(hist))
    white_ratio = sum(hist[240:]) / total
    ar = img.height / max(1, img.width)
    # Loại ảnh quá phẳng, quá trắng (>90%), hoặc dải quá hẹp (tiêu đề/đường kẻ)
    if std < 14.0 or white_ratio > 0.90 or ar < 0.22 or ar > 2.2:
        return 0.0
    contrast_score = min(1.0, std / 65.0)
    fill_score = 1.0 - max(0.0, white_ratio - 0.55)
    return round(contrast_score * fill_score, 3)

wanted = set(cfg["include"])
crops = cfg.get("crops", {})
figures = []  # (pdfPage, k, id, rect)
for i, page in enumerate(doc):
    if i >= gloss_start:
        break
    pa = page.rect.width * page.rect.height
    k = 0
    for im in page.get_image_info():
        x0, y0, x1, y1 = im["bbox"]
        w, h = x1 - x0, y1 - y0
        min_area = 0.035 if AUTO_MODE else 0.012
        if im["width"] < 140 or im["height"] < 90 or w * h / pa < min_area:
            continue
        fid = f"p{i + 1:03d}_{k}"
        k += 1
        if not AUTO_MODE and fid not in wanted:
            continue
        r = pymupdf.Rect(x0, y0, x1, y1) & page.rect
        if fid in crops:
            fx0, fy0, fx1, fy1 = crops[fid]
            r = pymupdf.Rect(r.x0 + r.width * fx0, r.y0 + r.height * fy0, r.x0 + r.width * fx1, r.y0 + r.height * fy1)
        figures.append((i + 1, k - 1, fid, r))

pages_json, book, dropped, seen_hashes = [], [], [], []
text_cache = {}
for pdf_page, _, fid, rect in figures:
    if AUTO_MODE and len(book) >= MAX_AUTO_TARGETS:
        break
    page = doc[pdf_page - 1]
    if pdf_page not in text_cache:
        text = page.get_text()
        printed = re.search(r"^\s*-(\d+)-\s*$", text, re.M)
        text_cache[pdf_page] = (page_title(text), int(printed.group(1)) if printed else None, vocab_for(text))
    unit, printed, vocab = text_cache[pdf_page]
    if not AUTO_MODE and not vocab:
        dropped.append(fid)
        continue

    render_w = max(SHOW_W, 640)
    pix = page.get_pixmap(matrix=pymupdf.Matrix(render_w / rect.width, render_w / rect.width), clip=rect, alpha=False)
    show = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)

    if AUTO_MODE:
        q = tracking_quality_score(show)
        h64 = dhash64(show)
        is_dup = any((h64 ^ prev).bit_count() <= 6 for prev in seen_hashes)
        if q < 0.25 or is_dup:
            dropped.append(f"{fid}(q={q}{',dup' if is_dup else ''})")
            continue
        seen_hashes.append(h64)

    show.save(os.path.join(fig_dir, f"{fid}.jpg"), quality=85, optimize=True)
    tw, th = adaptive_target_size(show.width, show.height)
    tgt = show.resize((tw, th), Image.LANCZOS)
    tgt.save(os.path.join(target_dir, f"{fid}.png"))

    pages_json.append(f"{fid}.png")
    book.append({
        "targetIndex": len(book),
        "figureId": fid,
        "figure": f"/ar/figures/{fid}.jpg",
        "aspect": round(show.height / show.width, 4),
        "pdfPage": pdf_page,
        "printedPage": printed,
        "unit": unit,
        "vocab": vocab,
    })

json.dump(pages_json, open(os.path.join(cache, "pages.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"version": 3, "pages": book}, open(os.path.join(root, "public", "ar", "book.json"), "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))

kb = sum(os.path.getsize(os.path.join(fig_dir, f)) for f in os.listdir(fig_dir)) // 1024
mode_label = "AUTO" if AUTO_MODE else "CURATED"
print(f"[{mode_label}] hình làm target: {len(book)} (ảnh hiển thị {kb} KB) | bỏ: {dropped}")
