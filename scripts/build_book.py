"""Tự động xử lý PDF giáo trình → dữ liệu AR theo TỪNG HÌNH.

  python scripts/build_book.py "<đường dẫn PDF>"

Sinh ra:
  .cache/pages/<id>.png        ảnh target của từng hình (đầu vào cho scripts/compile-book.mjs)
  .cache/pages.json            danh sách file (thứ tự = targetIndex trong targets.mind)
  public/ar/figures/<id>.jpg   chính tấm hình trong PDF, dùng làm vật nổi 3D (phù điêu)
  public/ar/book.json          nội dung từng targetIndex: trang, Unit, từ vựng

Danh sách hình lấy từ scripts/figures.json. Từ vựng tự động: lấy từ BẢNG THUẬT NGỮ Anh–Việt cuối sách
+ scripts/book_terms.tsv, giữ các thuật ngữ xuất hiện trên trang chứa hình, kèm câu ví dụ lấy từ chính
trang đó và phiên âm IPA (eng_to_ipa). Hình nào trên trang không có thuật ngữ nào sẽ bị bỏ.
"""
import json, os, re, shutil, sys

import pymupdf
from PIL import Image

try:
    import eng_to_ipa as eng_ipa
except ImportError:  # IPA là tuỳ chọn
    eng_ipa = None

pdf_path = sys.argv[1]
TARGET_W = int(sys.argv[2]) if len(sys.argv) > 2 else 420   # độ rộng ảnh target (px)
SHOW_W = 640                                               # độ rộng ảnh hiển thị (px)
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
cache = os.path.join(root, ".cache")
target_dir = os.path.join(cache, "pages")
fig_dir = os.path.join(root, "public", "ar", "figures")
for d in (target_dir, fig_dir):
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)

cfg = json.load(open(os.path.join(here, "figures.json"), encoding="utf-8"))
doc = pymupdf.open(pdf_path)

# ── 1. Bảng thuật ngữ Anh–Việt (các trang cuối sách) ─────────────────────────────────────────
VN = re.compile(r"[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]", re.I)
gloss_start = next(i for i, p in enumerate(doc) if p.get_text().lstrip().startswith("References") and "Terminology" in p.get_text()[:120])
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

# ── 3. Duyệt hình theo cùng cách đánh số id như .cache/figs_all ───────────────────────────────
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
        if im["width"] < 120 or im["height"] < 80 or w * h / pa < 0.012:
            continue
        fid = f"p{i + 1:03d}_{k}"
        k += 1
        if fid not in wanted:
            continue
        r = pymupdf.Rect(x0, y0, x1, y1) & page.rect
        if fid in crops:
            fx0, fy0, fx1, fy1 = crops[fid]
            r = pymupdf.Rect(r.x0 + r.width * fx0, r.y0 + r.height * fy0, r.x0 + r.width * fx1, r.y0 + r.height * fy1)
        figures.append((i + 1, k - 1, fid, r))

pages_json, book, dropped = [], [], []
text_cache = {}
for pdf_page, _, fid, rect in figures:
    page = doc[pdf_page - 1]
    if pdf_page not in text_cache:
        text = page.get_text()
        printed = re.search(r"^\s*-(\d+)-\s*$", text, re.M)
        text_cache[pdf_page] = (page_title(text), int(printed.group(1)) if printed else None, vocab_for(text))
    unit, printed, vocab = text_cache[pdf_page]
    if not vocab:
        dropped.append(fid)
        continue

    pix = page.get_pixmap(matrix=pymupdf.Matrix(SHOW_W / rect.width, SHOW_W / rect.width), clip=rect, alpha=False)
    show = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    show.save(os.path.join(fig_dir, f"{fid}.jpg"), quality=82, optimize=True)
    tgt = show.resize((TARGET_W, max(1, round(show.height * TARGET_W / show.width))), Image.LANCZOS)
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
json.dump({"version": 2, "pages": book}, open(os.path.join(root, "public", "ar", "book.json"), "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))

kb = sum(os.path.getsize(os.path.join(fig_dir, f)) for f in os.listdir(fig_dir)) // 1024
print(f"hình làm target: {len(book)} (ảnh hiển thị {kb} KB) | bỏ vì trang không có từ vựng: {dropped}")
