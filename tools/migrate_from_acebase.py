"""One-off migration: pull acebase.cc's cards and article pages into Eleventy."""

import json
import re
from pathlib import Path

SRC = Path(r"C:/1Work/acebase.cc/docs")
OUT = Path("src")


def text(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", s).strip()


# ---------------- gear cards ----------------
home = (SRC / "index.md").read_text(encoding="utf-8")
raw_cards = re.findall(r'<article class="ab-sb-card"[^>]*>.*?</article>', home, re.S)
gear = []
for c in raw_cards:
    cid = re.search(r'\bid="([^"]+)"', c).group(1)
    cat = re.search(r'data-category="([^"]+)"', c).group(1)
    search = re.search(r'data-search="([^"]*)"', c)
    img = re.search(r'<img src="([^"]+)" alt="([^"]*)"', c)
    title_html = re.search(r'<h3 class="ab-sb-card__title">(.*?)</h3>', c, re.S).group(1)
    title = text(title_html)
    detail = re.search(r'<h3 class="ab-sb-card__title">\s*<a href="([^"]+)"', c)
    price = re.search(r'<span class="ab-sb-card__price">(.*?)</span>', c, re.S)
    tier = re.search(r'<span class="ab-sb-card__tier">(.*?)</span>', c, re.S)
    btn = re.search(r'<button[^>]*class="ab-request"[^>]*>', c)
    label = re.search(r'<span class="ab-sb-card__label">(.*?)</span>', c, re.S)
    data_name = re.search(r'data-name="([^"]*)"', btn.group(0)) if btn else None
    data_price = re.search(r'data-price="([^"]*)"', btn.group(0)) if btn else None
    gear.append({
        "id": cid,
        "category": cat,
        "name": title,
        "search": search.group(1) if search else title.lower(),
        "price": text(price.group(1)) if price else "",
        "tier": text(tier.group(1)) if tier else "",
        "image": img.group(1) if img else "",
        "alt": img.group(2) if img else title,
        "detailUrl": detail.group(1) if detail else "",
        "actionLabel": text(label.group(1)) if label else "Get a quote",
        "quoteName": data_name.group(1) if data_name else title,
        "quotePrice": data_price.group(1) if data_price else "",
    })

KEEP_IDS = {
    "pubg-mobile", "pubg-gcoin", "arena-breakout", "delta-force",
    "valorant", "cs2", "apex-legends", "pubg-gcoins",
}
gear = [g for g in gear if g["id"] in KEEP_IDS]

wallpaper_dir = OUT / "assets/wallpapers/delta-force"
if wallpaper_dir.is_dir():
    images = ["/assets/wallpapers/delta-force/" + f.name
              for f in sorted(wallpaper_dir.glob("*.jpg"))]
    if images:
        gear.insert(0, {
            "id": "delta-force-wallpapers",
            "category": "wallpapers",
            "name": "Delta Force Wallpaper Pack",
            "search": "delta force wallpapers wallpaper pack",
            "price": "Price on request",
            "tier": f"{len(images)} wallpapers",
            "image": images[0],
            "alt": "Delta Force fan-art wallpaper pack",
            "detailUrl": "",
            "actionLabel": "Get the pack",
            "quoteName": "Delta Force Wallpaper Pack",
            "quotePrice": "",
            "images": images,
        })

(OUT / "_data/gear.js").write_text(
    "// Generated from acebase.cc/docs/index.md — one entry per shelf card.\n"
    "export default " + json.dumps(gear, ensure_ascii=False, indent=2) + ";\n",
    encoding="utf-8",
)
print("gear:", len(gear))


categories = [
    ("topup", "Top-ups"), ("cdkeys", "CDKeys"), ("wallpapers", "Wallpapers"),
]
cat_rows = []
for slug, label in categories:
    count = sum(1 for g in gear if g["category"] == slug)
    cat_rows.append({"slug": slug, "label": label, "count": count})
(OUT / "_data/categories.js").write_text(
    "export default " + json.dumps(cat_rows, ensure_ascii=False, indent=2) + ";\n",
    encoding="utf-8",
)


# ---------------- news + guides cards ----------------
def parse_rows(page, kind):
    s = (SRC / page).read_text(encoding="utf-8")
    cards = re.findall(r'<article class="ab-card ab-card--row[^"]*"[^>]*>.*?</article>', s, re.S)
    rows = []
    for c in cards:
        cid = re.search(r'\bid="([^"]+)"', c).group(1)
        href = re.search(r'<h3 class="ab-card__title">\s*<a href="([^"]+)"', c)
        img = re.search(r'<img src="([^"]+)" alt="([^"]*)"', c)
        title = text(re.search(r'<h3 class="ab-card__title">(.*?)</h3>', c, re.S).group(1))
        meta = re.search(r'<p class="ab-card__meta">(.*?)</p>', c, re.S)
        excerpt = re.search(r'<p class="ab-card__excerpt">(.*?)</p>', c, re.S)
        rows.append({
            "id": cid,
            "url": href.group(1) if href else "",
            "title": title,
            "meta": text(meta.group(1)) if meta else "",
            "excerpt": text(excerpt.group(1)) if excerpt else "",
            "image": img.group(1) if img else "",
            "alt": img.group(2) if img else title,
        })
    (OUT / f"_data/{kind}.js").write_text(
        f"// Generated from acebase.cc's /{kind}/ index.\n"
        "export default " + json.dumps(rows, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    print(kind, len(rows))
    return rows


parse_rows("news/index.md", "news")
parse_rows("guides/index.md", "guides")


# ---------------- detail articles ----------------
def migrate_detail(md_path, permalink, out_path):
    s = md_path.read_text(encoding="utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", s, re.S)
    fm = m.group(1) if m else ""
    body = s[m.end():] if m else s
    title = re.search(r'^title:\s*(.+)$', fm, re.M)
    desc = re.search(r'^description:\s*(.+)$', fm, re.M)
    title = title.group(1).strip().strip('"') if title else md_path.parent.name
    desc = desc.group(1).strip().strip('"') if desc else ""
    front = (
        "---\n"
        "layout: layouts/article.njk\n"
        f"title: {json.dumps(title, ensure_ascii=False)}\n"
        f"description: {json.dumps(desc, ensure_ascii=False)}\n"
        f"permalink: {json.dumps(permalink)}\n"
        "---\n\n"
    )
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(front + body, encoding="utf-8")


for d in sorted((SRC / "news").iterdir()):
    if d.is_dir() and (d / "index.md").exists():
        migrate_detail(d / "index.md", f"/news/{d.name}/", OUT / "news" / f"{d.name}.md")
        print("news page:", d.name)

for d in sorted((SRC / "guides").iterdir()):
    if d.is_dir() and (d / "index.md").exists():
        migrate_detail(d / "index.md", f"/guides/{d.name}/", OUT / "guides" / f"{d.name}.md")
        print("guide page:", d.name)

tp = SRC / "top-ups" / "pubg-mobile" / "index.md"
if tp.exists():
    migrate_detail(tp, "/top-ups/pubg-mobile/", OUT / "top-ups" / "pubg-mobile.md")
    print("top-up page: pubg-mobile")
