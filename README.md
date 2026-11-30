# AceBase — rebuilt on the lookbook frame

A new front end for **acebase.cc**'s digital catalogue — game **top-ups, CDKeys
and gift cards**, built on the **Eleventy** framework at
<https://github.com/11ty/buildawesome> and the masonry/filter/quick-view pattern
from `sheer-chic-lookbook`.

The original MkDocs site is untouched at `C:\1Work\acebase.cc`. This project
reads its content once (`tools/migrate_from_acebase.py`) and renders a new site
from the extracted data.

## What carried over

| Original | Here |
| --- | --- |
| 13 shelf cards (6 FPS top-ups + 2 CDKeys + 1 wallpaper pack + 4 ITX builds) | `src/_data/gear.js`, rendered as a masonry grid |
| 4 category pills | instant filter on `/`, static pages at `/category/<slug>/` |
| 10 news cards + 10 detail pages | `/news/` + `/news/<slug>/` |
| 19 settings guides + 19 detail pages | `/guides/` + `/guides/<slug>/` |
| `/first-order/` walkthrough | rewritten in the new frame |
| `/top-ups/pubg-mobile/` detail | migrated |
| Crisp live chat + quote wording | `src/assets/js/crisp.js` + `sourcing.js`, unchanged |
| 42 MB of product and article art | `src/assets/` |

## New interactions

- **Masonry shelf** — 4 → 3 → 2 → 1 columns, category pills and a text search
  that both filter the same cards.
- **Quick view** — click a product image or name for a modal with the image,
  price, category and a "Get this price in chat" button. `?item=<id>` deep-links
  to one product.
- **Quote buttons** — every card keeps the original `ab-request` contract:
  `sourcing.js` opens Crisp with the product name and price; top-ups ask for
  channel coupons instead.
- **ITX builds** — four build cards from the tech folder, each rotating through its own 3–6 photos per visit.
- **Wallpaper pack** — the Delta Force card rotates through 42 images, one per
  visit (`data-rotate-images` + a random pick in `acebase.js`); the quick view
  picks another from the same set. The pack is **free**: the card and modal
  download `assets/wallpapers/delta-force-wallpapers.zip`.

## Run it

```bat
cd /d C:\1Work\acebase-lookbook
npm install
npm run build        :: writes _site/
npm start            :: Eleventy dev server on http://localhost:8082/
```

Static preview of the build:

```bat
cd _site
C:\1Work\penv\Scripts\python.exe -m http.server 8090 --bind 0.0.0.0
```

## Structure

```
src/
  _data/gear.js        9 FPS products + the Delta Force wallpaper pack + 4 ITX builds
  _data/categories.js  the four category pills and their counts
  _data/news.js        10 news cards
  _data/guides.js      19 guide cards
  _data/labels.json    category slug → label
  _includes/layouts/base.njk    header, nav, quick-view modal, footer, scripts
  _includes/layouts/article.njk migrated news/guide detail wrapper
  _includes/partials/gear-card.njk
  _includes/partials/filter-pills.njk
  index.njk            hero + search/filter + 95-card masonry
  category.njk         one static page per category
  news.njk, guides.njk the two article indexes
  first-order.njk      the digital order walkthrough
  news/*.md, guides/*.md, top-ups/*.md   migrated detail pages
  assets/              old images, plus acebase.css, acebase.js, crisp.js, sourcing.js
tools/migrate_from_acebase.py           the one-off extractor
```

## Notes and gaps

- **How to order** is rewritten for digital goods — channel, price, coupon,
  then a code or top-up instructions in chat. No shipping or assembly steps.
- Detail pages keep their original HTML body and are restyled by
  `assets/css/acebase.css` (`.ab-mag`, `.ab-hero--article`, `.ab-section`).
  They are not hand-rewritten one by one.
- The old site's email dialog, hero banners and `/latest/` tiles are not
  carried; the new home leads straight from the hero to the shelf.
- Tailwind is the CDN build, as in the lookbook demo. For production, compile
  Tailwind and self-host it.
- Crisp uses the same website ID as acebase.cc, so both sites land in one inbox.
- Prices are the old site's placeholders (US retail × 0.7, rounded). They are
  not live quotes.
