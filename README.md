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
| 14 shelf cards (6 FPS top-ups + 2 CDKeys + 1 wallpaper pack + 4 ITX builds + 1 SGM mousepad line) | `src/_data/gear.js`, rendered as a masonry grid |
| 5 category pills | instant filter on `/`, static pages at `/category/<slug>/` |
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
- **SGM mousepads** — one card for the Uno-SGM SE line, carrying the translated review copy for all four pads and rotating through their photos.
- **ITX builds** — four build cards from the tech folder, each rotating through its own 3–6 photos per visit.
- **Wallpaper pack** — the Delta Force card rotates through 42 images, one per
  visit (`data-rotate-images` + a random pick in `acebase.js`); the quick view
  picks another from the same set. The pack is **free**: the card and modal
  download `assets/wallpapers/delta-force-wallpapers.zip`.

## Run it

```bat
cd /d C:\1Work\acebase.cc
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
  _data/gear.js        9 FPS products + the Delta Force wallpaper pack + 4 ITX builds + the SGM mousepad line
  _data/categories.js  the five category pills and their counts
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

## PayPal checkout (ITX items only)

The four ITX entries in `src/_data/gear.js` carry a `priceCents` value and are
sold directly: the card shows **Buy now**, the quick view gains a price row and
a **Buy now with PayPal** button, and both open the checkout modal. Everything
else on the shelf keeps the chat-quote flow.

- **Configure:** put a client id in `src/_data/paypal.json`
  (`{ "clientId": "AY...", "currency": "USD", "testMode": true }`). Sandbox ids
  come from developer.paypal.com → Apps & Credentials. The client id is public;
  there is no secret, because a static site has nowhere to keep one. With an
  empty id the modal shows setup instructions instead of breaking.
- **Prices:** `priceCents` is integer cents and is the only input to the charge.
  The `price` string next to it is what the card prints.
- **Shipping:** these are physical goods, so the checkout modal has a shipping
  form (name, phone, email, address, country; state is required for US/CA/AU/MX/
  IN/BR). An incomplete form blocks the PayPal click and marks the missing
  fields. On a valid form the order is created with
  `purchase_units[0].shipping` + `application_context.shipping_preference =
  "SET_PROVIDED_ADDRESS"`, so the buyer sees the address on PayPal and cannot
  edit it. PayPal has no phone slot in an order address, so phone and email ride
  in `custom_id` (`phone=… | email=…`) — that string is what the merchant
  dashboard and the capture response show. If PayPal rejects the address, the
  code retries once with `GET_FROM_FILE` and lets PayPal collect the address on
  its own page, so checkout never dead-ends.
- **Fulfilment is manual:** nothing is emailed automatically — read the order in
  the PayPal dashboard (or the success panel: order id, address, email) and ship.
- **Test:** set `testMode: true` (shows a "Sandbox test" chip) and pay with a
  sandbox buyer account, then set the live client id and `testMode: false`.
- **No cart, no backend.** The Smart Buttons create and capture the order in
  the browser through the PayPal JS SDK, which is what GitHub Pages allows.
  The trade-off: the amount is computed client-side, so a determined visitor
  can alter it. For real listings, move `createOrder` to a serverless function
  (Cloudflare Worker / Netlify Function) that looks the price up itself.
- **GitHub Pages:** the templates use root-absolute URLs (`/assets/...`), so
  the site must be served from a domain root — a custom domain, or a
  `<user>.github.io` repository. A project page (`/<repo>/`) needs Eleventy's
  `--pathprefix` and the `url` filter applied to every asset/link first.

## Direct USDT (TRON TRC20) checkout — primary payment flow

The primary checkout is now a direct wallet payment: the customer chooses **Pay with USDT** on a digital product, the server creates an order with a unique exact USDT amount, and the customer pays to AceBase's own TRC20 wallet.

### Architecture

- **Static site** (Eleventy → GitHub Pages): `/pay/` payment page, `/order/` order status/lookup page, direct buttons on `/digital/` and the quick-view modal.
- **API + database** (`server/`, Node 22+ using built-in `node:sqlite`): order creation, public order lookup, payment checks, unique amount allocation, TRON chain scanning and order status updates. The server can also serve `_site` on the same origin for local testing or single-origin deployment.
- **TRON chain data**: TronGrid REST API (`/v1/accounts/{address}/transactions/trc20`, `/wallet/gettransactioninfobyid`, `/wallet/getnowblock`). Success is only recorded after the correct USDT contract, receiving address, exact amount, successful receipt and the required confirmation depth are all verified on-chain.
- **Fulfilment hook:** when a payment becomes `payment_successful`, the server calls `FULFILLMENT_WEBHOOK_URL` (optional, with `FULFILLMENT_WEBHOOK_SECRET` HMAC header `X-Acebase-Signature`). Without a webhook the order is marked `manual_pending` for the existing fulfilment process.

### Server environment (never commit real values)

Copy `server/.env.example` to `server/.env`:

```bash
ACEBASE_USDT_TRC20_ADDRESS=T...          # required: public TRC20 receiving wallet only (never a private key/mnemonic)
PORT=8787
DATABASE_PATH=server/data/acebase.sqlite
ORDER_TTL_SECONDS=1200                   # default 20 minutes
CONFIRMATIONS_REQUIRED=19
POLL_INTERVAL_MS=15000
TRON_API_KEY=                             # optional TronGrid API key
FULFILLMENT_WEBHOOK_URL=
FULFILLMENT_WEBHOOK_SECRET=
PUBLIC_BASE_URL=
ACEBASE_ALLOWED_ORIGIN=*
```

Run locally:

```bash
npm run build
npm run server        # serves _site + /api on http://localhost:8787
```

On GitHub Pages, set `src/_data/usdtDirect.json` `apiBase` to the deployed API origin (e.g. `https://api.acebase.cc`); keep it empty when the API serves the static site from the same origin. The public receiving address is returned by the API from the server environment — it is never hard-coded in frontend files.

### Production deployment (Cloudflare Workers + D1)

Production runs the direct-USDT API as the Worker `acebase-usdt-api` in `worker/`:

- **Static site:** GitHub Pages at `https://acebase.cc/`.
- **API route:** Worker Route `acebase.cc/api/*` on the same domain (zone `acebase.cc`). Because it is same-origin, `src/_data/usdtDirect.json` keeps `apiBase` empty.
- **Database:** D1 database `acebase-usdt` (binding `DB`), schema in `worker/migrations/0001_init.sql`.
- **Scanning:** a Cron Trigger runs every minute, and open order pages also trigger a throttled background scan (every 15 seconds) while polling `/api/orders/:id`.
- **Secret:** `ACEBASE_USDT_TRC20_ADDRESS` is stored as a Worker secret; never commit it or put a private key/mnemonic in any file.

```bash
# First-time login
npx wrangler login

# Apply / update the database schema (remote)
npx wrangler d1 execute acebase-usdt --remote --file=worker/migrations/0001_init.sql -c worker/wrangler.jsonc
npx wrangler d1 execute acebase-usdt --remote --file=worker/migrations/0002_order_fulfillment.sql -c worker/wrangler.jsonc

# Set the public receiving address (stdin avoids shell history where possible)
printf '%s' 'TYourPublicTronAddress' | npx wrangler secret put ACEBASE_USDT_TRC20_ADDRESS -c worker/wrangler.jsonc

# Deploy the Worker and its route/cron
npx wrangler deploy -c worker/wrangler.jsonc

# Local Worker test (uses local D1 and worker/.dev.vars; see worker/.dev.vars.example)
npx wrangler d1 execute acebase-usdt --local --file=worker/migrations/0001_init.sql -c worker/wrangler.jsonc
npx wrangler d1 execute acebase-usdt --local --file=worker/migrations/0002_order_fulfillment.sql -c worker/wrangler.jsonc
npx wrangler dev -c worker/wrangler.jsonc --local --port 8790
```

The `database_id` in `worker/wrangler.jsonc` belongs to the `acebase-usdt` D1 database; create a new one with `npx wrangler d1 create acebase-usdt` only when setting up from scratch.

### Order / payment rules

- Server-side price lookup from `src/_data/gear.js` (`productId` + `specLabel`); the client cannot set or change the amount.
- Every digital product on `/services/` has a SeaGM-style detail page at `/top-ups/<id>/` (PUBG Mobile UC keeps its custom/rich page at `/top-ups/pubg-mobile/`) with package selection, product-specific required fields (`fulfillmentFields` in `src/_data/gear.js`, e.g. Player ID / UID + Server / account email), and direct USDT checkout. The server validates those fields, stores them in `orders.fulfillment_json`, returns them on the pay/order pages, and includes them in the fulfilment webhook payload.
- Each order gets a unique 6-decimal amount: base price + a server-generated 0.000001–0.009999 USDT tail, enforced by a database UNIQUE constraint (if allocation fails, order creation returns 409 and does not create a conflicting order).
- Statuses: `waiting_for_payment`, `payment_detected`, `confirming`, `payment_successful`, `payment_expired`, `underpaid`, `overpaid`.
- Only USDT TRC20 contract `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t` is accepted; TRX and other tokens are ignored.
- Each chain `txid` is recorded once; a transaction cannot pay multiple orders. Underpaid/overpaid/late payments are recorded for manual review and never auto-marked successful.
- TronGrid outages keep existing statuses (no fake success); orders are rescanned by the background poller and on **Check Payment**.
- Wallet buttons support TronLink / TokenPocket-compatible TRON wallets (`window.tronLink` / `window.tronWeb`); the page checks TRON Mainnet via the genesis block hash. No mnemonic or private key is ever requested or stored.

### API

- `POST /api/orders` `{ productId, specLabel }` → creates order (201) with `amount_usdt`, `payment_id`, `address`, `expires_at`, etc.
- `GET /api/orders/:idOrPaymentId` → public order status.
- `POST /api/orders/:id/check` → server re-scans TRON and returns updated order.
- `POST /api/orders/:id/wallet` `{ address }` → optional payer-wallet hint (validated TRON address).
- `GET /api/health` → readiness and configuration check.

### Testing before production

1. Fill `ACEBASE_USDT_TRC20_ADDRESS` with the real AceBase TRC20 wallet in the server environment, deploy the API, and set `apiBase` for the static site.
2. Use a small real order, pay the exact amount from a test wallet, and confirm the page moves through Payment detected → Confirming → Payment successful and the fulfilment hook runs.
3. Verify underpaid/overpaid/expired behavior with small real transfers; keep `CONFIRMATIONS_REQUIRED` at production depth (default 19).
