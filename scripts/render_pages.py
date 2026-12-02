"""Render các trang PDF thành PNG để dùng làm ảnh target cho MindAR.
Usage: python scripts/render_pages.py "<pdf>" <outdir> <width> <page> [<page> ...]   (page đánh số từ 1)
"""
import sys, pymupdf
pdf, outdir, width, *pages = sys.argv[1:]
doc = pymupdf.open(pdf)
for p in pages:
    page = doc[int(p) - 1]
    zoom = int(width) / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    out = f"{outdir}/page-{int(p):03d}.png"
    pix.save(out)
    print(out, pix.width, pix.height)
