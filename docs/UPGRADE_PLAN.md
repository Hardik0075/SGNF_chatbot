# Shri Govindam Nursery → Direct-Order Nursery Store: Audit, Build Plan & Marketing Plan

> **Update (v2 redesign):** product files now live in `content/products/{plants,combos,services}/`, the admin config is `admin/cms-config.js` (English + Hindi) instead of `admin/config.yml`, and `packages.html` is replaced by `combos.html` (301 redirect). See `docs/OWNER_GUIDE.md` for the current structure.

> First implementation step: copy this file into the repo as `ShreeGovindamNurseryandFarm/docs/UPGRADE_PLAN.md` (this is the md you asked for), then work through it phase by phase.

## Context

Today the site is a brochure built around carbon offsets and combo packages. It has no way to browse single products or order them. The goal is to turn it into a lightweight **own-brand nursery store**: plants plus pots, soil, fertiliser, seeds, tools, combos and services. Every order ends in a pre-filled **WhatsApp** message to +91 82900 38052. There's no login, no payments and no paid services.

The funnel to optimise: **Discover → Product → Enquiry cart → WhatsApp → Confirmed order**, plus a marketing plan to bring traffic in.

Decisions you made:
- **Own store with a wider range.** Only Shri Govindam sells. The data model gets an optional `seller` field so other sellers could be added later.
- **Launch with "Price on request".** The catalogue comes from plants and varieties already in the site data. Prices stay blank until you add them.
- **Free admin panel (Decap CMS)** at `/admin`. Product data lives in `content/products/*.json`.
- **Carbon pages stay, with honest wording.** They become a secondary feature.

---

## Phase 1: Audit of the existing site

**Stack:** plain HTML, CSS and JavaScript. No framework and no build step. Netlify serves it as is (`publish = "."`). The git repo is `ShreeGovindamNurseryandFarm/` on branch `main`, tracking origin.

| Area | Files | Notes |
|---|---|---|
| Pages | `index.html`, `gallery.html`, `packages.html`, `carbon.html`, `contact.html`, `sample_certificate.html` | Navbar and footer are copied into every page by hand |
| Config | `js/config.js` | `SITE_CONFIG` holds WhatsApp, phone, email and socials. `hydrateSiteConfig()` rewrites every `wa.me`, `tel:` and `mailto:` link. **Reuse this.** |
| Shared JS | `js/main.js` | Nav or hamburger, AOS, smooth scroll, contact form → WhatsApp + mailto, `showNotification()`, `debounce()`. **Reuse.** |
| Packages | `js/packages.js` | 9 combos hard-coded in JS, `getWhatsAppUrlForPackage()`, an inquiry form that saves name and phone to `localStorage.gn_records` |
| Carbon | `carbon.html`, `js/carbon.js` | CO₂ calculator and certificate download |
| Chatbot | `js/chatbot.js`, `css/chatbot.css`, `worker/chatbot-worker.js` | A Cloudflare Worker that races Groq and Gemini, with a fallback to built-in plant data |
| Knowledge | `data/nursery-knowledge.json` | **The best existing source of real plants and varieties.** The new catalogue is seeded from it. |
| Styling | `css/style.css` (3,054 lines), `css/animations.css` | Green and cream palette in `:root` variables (`--primary-green #2d5a3d`, `--soft-cream`…). **Keep the palette.** |
| SEO | `robots.txt`, `sitemap.xml`, FAQ JSON-LD on the home page | |
| Images | `assets/*.jpg` (14 photos, **up to 2 MB each**), `logo.svg`, `brochure.pdf` (3.9 MB) | |

**Problems to fix:**
1. **Security:** `js/admin.js` is not loaded by any page, but it contains plaintext admin passcodes and is public on GitHub and Netlify. Delete it. If those passwords are used anywhere else, change them.
2. **Package data is duplicated in 5 places and disagrees with itself:** `packages.js`, `nursery-knowledge.json`, `chatbot.js`, the worker prompt and the brochure. For example, the Medicinal Garden is ₹3,299 in the brochure and ₹3,799 on the site.
3. **Business hours contradict each other:** "24×7" (FAQ schema, knowledge file), "Mon–Sat 7–7, Sun 8–6" (contact page) and "Mon–Sat 8–7" (brochure). → Hours become a single CMS setting: **sales 8 AM–8 PM daily, calls and support 24×7** (confirmed).
4. **Wrong location in SEO:** the `geo.position` meta is 26.9124, 75.7873 (Jaipur city centre). The real Google Maps pin is about 27.2982, 75.6183 in Dhodhsar.
5. **Claims we can't back up:** "Rated ★★★★★ best nursery" in the meta description, "NASA-certified", "Verified Carbon Offset Certificate", "24/7 Plant Care Support" and "Free delivery" (brochure).
6. **WhatsApp link previews show no image:** `og:image` is an SVG, and WhatsApp, Facebook and Instagram don't render SVG previews. This hurts reach directly, because every shared link looks bare.
7. **Slow first load:** a fake loading screen on desktop, floating leaf and butterfly animations, and 2 MB photos.
8. Minor: the canonical tag appears twice on `index.html`, and the footer social links on `packages.html` point to `#`.
9. **Privacy:** customer name and phone are saved to `localStorage` (`gn_records`) without telling the user.

Customer reviews on the home page are real Google reviews linked to the Google listing. Keep them and label them "from Google".

---

## Architecture (recommended)

Keep the plain static site. Add **one zero-dependency Node build script** that Netlify runs on every deploy.

```
content/                         ← edited by owner via Decap CMS (/admin) or GitHub
  products/<slug>.json             one file per product
  settings/business.json           hours (null = hidden), map link, delivery options & charges text
  settings/categories.json         category list: name, slug, icon, image, description
scripts/build.mjs                ← Node built-ins only, runs on Netlify
admin/index.html + admin/config.yml   ← Decap CMS (loaded from CDN, free)
assets/products/                 ← product photos uploaded via CMS
```

`scripts/build.mjs` does the following:
1. Reads `content/**` and validates each product: required fields, a unique slug, a known category, and a valid availability value. **The build fails with a clear message** on a bad entry, so a broken product never reaches the live site.
2. Writes `js/generated/catalog.js` → `window.CATALOG = { products, categories, business }`. This is the **single source of truth** for cards, details, cart, WhatsApp text, packages and the chatbot.
3. Generates a static, indexable page per product at `/products/<slug>/index.html` and per category at `/category/<slug>/index.html`. Each gets its own title, meta description, canonical, OG tags and `Product` JSON-LD (an `offers` price only when a price is set).
4. Regenerates `sitemap.xml`.

Generated folders go in `.gitignore`. `netlify.toml` gets `command = "node scripts/build.mjs"`. Publish stays `.`.

**Product schema.** This follows your sample, plus a few extras. Unknown values stay `null` and the UI hides them.

```json
{ "id": "lemon-kagzi", "slug": "lemon-kagzi", "name": "Lemon Plant", "localName": "Nimbu",
  "category": "fruit-plants", "variety": "Kagzi Lemon", "description": "",
  "price": null, "priceUnit": "per plant", "originalPrice": null,
  "images": [], "availability": null, "featured": false, "published": true,
  "specifications": { "plantHeight": null, "plantAge": null, "potSize": null,
                      "sunlight": "Full sun (5-6 hrs)", "watering": "…", "growingConditions": "…" },
  "deliveryOptions": ["jaipur", "pickup"], "keywords": ["lemon","nimbu","citrus"], "seller": "sgnf" }
```

- `availability` is one of `available`, `limited`, `out_of_stock`, `preorder`, or `null`. When it's null, no badge shows and the card says "Check availability on WhatsApp". Out-of-stock items are hidden unless the customer turns on that filter.
- When `price` is null, the card shows **"Price on request"**. Such items can still go into the cart. Their subtotal is excluded from the total, and the total says "+ N items, price to be confirmed".
- `localName` and `keywords` let search find Hindi names (aam, nimbu, gulab, tulsi). That matters for Jaipur searches.
- Sunlight, watering and soil come from `nursery-knowledge.json`. These are existing site facts, not invented ones. Height, age and pot size stay null.

**Categories:** Fruit Plants · Flowering Plants · Indoor Plants · Outdoor Plants · Medicinal Plants · Decorative Plants · Vegetable Plants · Timber & Shade Trees · Seeds · Pots & Planters · Soil, Compost & Fertilisers · Gardening Tools & Accessories · Combo Packages · Garden Services.
A category with no products yet shows "Coming soon, ask us on WhatsApp" with a general-enquiry button. **No made-up accessory products.**

**Initial products:** about 40 entries from `nursery-knowledge.json`. That's every listed plant, with one entry per variety where varieties are listed (Mango Amrapali, Dasheri, Chausa, Kesar, Langra; Guava L-49, Allahabad Safeda; and so on). All have `price: null` and `availability: null`.
The 9 combos from `packages.js` become products in the `combo-packages` category, each with its **current site price** (confirmed correct).
Services (orchard plantation, garden setup, soil assessment) come from the existing services list as enquiry-only items.

**Images:** product photos go through the **Netlify Image CDN** (`/.netlify/images?url=…&w=…`), which is free and gives automatic resizing and WebP. Locally the original file is used. Any product without a photo gets a single consistent placeholder (`assets/placeholder-plant.svg`). The 14 existing photos are used for category cards and the hero only, never as fake product photos.

**Decap CMS (`/admin`):**
- The GitHub backend uses Netlify's free GitHub OAuth provider (Netlify → Site configuration → Access control → OAuth → GitHub). The owner logs in with a GitHub account that has write access to the repo. Saving commits to `main`, and Netlify rebuilds in about a minute.
- It has a folder collection for products (form fields that match the schema, an image upload widget, and dropdowns for category and availability), plus file collections for business settings and categories.
- `local_backend: true` lets you test with `npx decap-server` locally.
- Fallback if the OAuth setup becomes a problem: the owner edits the JSON files directly on github.com. That uses the same files and the same build.

---

## Phase 2: Shared layout, navigation, homepage

**New shared JS (plain scripts, no bundler):**
- `js/catalog-utils.js` contains `formatPrice()`, `imageUrl(src, w)`, `getProduct(id)`, `searchProducts(q)` (matches name, variety, localName, category, keywords; case-insensitive, Hindi transliterations included) and `availabilityBadge()`.
- `js/cart.js` holds the cart store (see Phase 4) and updates the cart count badge on every page.
- `js/whatsapp.js` contains `buildProductMessage()`, `buildCartMessage()`, `buildGeneralMessage()` and `openWhatsApp(text)`. It uses `SITE_CONFIG.whatsapp.getChatUrl()` from `js/config.js`. All three message templates match the wording in your brief.

**Navbar on every page:** Home · Shop · Packages · Gallery · Contact. There's a search box (an icon that opens it on mobile) and a cart icon with a count. Carbon Offset moves to the footer and the "More" area.

**Remove** the fake loading screen and the floating leaves and butterflies. Keep AOS, but subtle.

**Add a sticky mobile bar** at the bottom on small screens with 🛒 Enquiry (N) and WhatsApp. It replaces any separate floating WhatsApp button, and the chatbot launcher moves up so nothing overlaps.

**`index.html` redesign** (existing branding and footer kept):
1. Hero: "Bring Nature Home with Shri Govindam Nursery and Farms" with the supporting text from your brief. Buttons: **Explore Plants** (→ `/shop.html`) and **Order on WhatsApp** (general-enquiry message). Background is the existing `1000028576.jpg`, optimised.
2. Shop by Category: cards from `CATALOG.categories` linking to `/category/<slug>/`.
3. Featured Products: products with `featured: true`. The section hides itself if there are none.
4. Why Choose Us, using only facts we have: grown at our own nursery in Dhodhsar, Jaipur; many plant categories; talk directly with the nursery on WhatsApp; local Jaipur pickup and delivery; plant care guidance.
5. How to Order in 3 steps.
6. Real Google reviews (kept, labelled), with a link to Google.
7. Contact and Location: WhatsApp, a phone link, the Dhodhsar address, the existing Google Maps embed and link, and hours only if set.
8. A short carbon teaser card linking to `carbon.html`.

---

## Phase 3: Catalogue and product details

- **`shop.html`:** search, category chips, a price range (min and max inputs), availability checkboxes (out of stock off by default) and sort options (Featured, Price low to high, Price high to low, Name A–Z). "Price on request" items sort last when sorting by price.
  - State lives in the URL: `?category=fruit-plants&q=nimbu&sort=price-asc`. Links are shareable and survive a refresh.
  - The grid is 2 columns on mobile, 3 on tablet and 4 on desktop, with an empty-results message that offers a WhatsApp enquiry.
  - Each card has the image, name, category, variety, price or "Price on request", an availability badge (only when set), a short description, **View Details** and **Add to Enquiry**.
- **Product page (generated `/products/<slug>/`):** an image gallery with thumbnails when there are several images, plus name, local name, variety, price, description, spec rows (each one shown only if it has a value), availability, and delivery and pickup information from `business.deliveryOptions`. There's a quantity stepper, **Add to Enquiry**, **Order on WhatsApp** (single-product message with the chosen quantity) and **Share on WhatsApp** (sends the product link to friends; see Marketing). Related products come from the same category.
- **Category pages (generated):** the same grid, pre-filtered, with an intro paragraph written for local search ("Fruit plants in Jaipur…").
- **`packages.html`** keeps its page and styling, but `js/packages.js` renders from `CATALOG` (the `combo-packages` category) instead of its hard-coded array. Each package gets Add to Enquiry plus the existing WhatsApp button. The separate inquiry form that stored personal data is replaced by the cart flow.

## Phase 4: Enquiry cart

- `localStorage["sgnf_cart_v1"] = [{id, qty}]`. **Only IDs and quantities are stored.** Prices and names are always read live from `CATALOG`, so price changes apply immediately and deleted products drop out with a notice.
- A **cart drawer** opens from the header and the mobile bar, and **`cart.html`** is the full enquiry page. Both let the customer increase or decrease quantity (1–999), remove items, see subtotals and the estimated total, and continue shopping.
- The disclaimer is always visible: "Prices and availability are subject to confirmation by Shri Govindam Nursery and Farms."
- The customer details form asks for name (required), mobile (optional, 10-digit Indian number if filled in), delivery location (required), delivery preference (Home Delivery or Nursery Pickup, required) and instructions (optional). Validation messages appear inline. **Customer details are not saved anywhere.** A short privacy line says the details go only into the WhatsApp message.
- Sync between tabs uses the `storage` event.

## Phase 5: WhatsApp integration

- Messages are built only from `CATALOG` data, using the exact wording in your brief. Lines without data are left out (for example Variety, or Subtotal for price-on-request items). Line breaks are `\n` and the whole message goes through `encodeURIComponent`.
- Links go to `https://wa.me/918290038052?text=…`, built from `SITE_CONFIG`. Desktop opens a new tab (WhatsApp Web) and mobile opens the app. The link opens directly from the click so pop-up blockers don't stop it.
- For very large carts (over about 1,800 encoded characters), descriptions are shortened so the link still opens.
- A general enquiry (from the hero, contact page or empty categories) asks for location in a small inline field, then sends the general message.
- `contact.html` keeps its form. It gets a "General plant enquiry" button and the hours field is driven by settings.

## Phase 6: SEO, honesty fixes, performance

- Every page gets its own `<title>`, meta description, a single canonical, and OG and Twitter tags.
- **The OG image becomes a 1200×630 JPG** (`assets/og-cover.jpg`, made from a nursery photo plus the logo). Product pages use their own first photo.
- `LocalBusiness` (specifically `GardenStore`) JSON-LD on the home and contact pages, with only verified facts: name, phone, the Dhodhsar address, the corrected coordinates, the Maps URL and social links. Hours are included only if set.
- The FAQ schema gets fixed: no "24×7" unless you confirm it, and delivery wording becomes "selected plants within Jaipur, others: contact us".
- `Product` and `BreadcrumbList` JSON-LD on product pages.
- `sitemap.xml` is generated. `robots.txt` is simplified, keeping `/admin/` and `/worker/` disallowed and allowing `/products/` and `/category/`.
- **Honest wording:** drop "Rated ★★★★★" and "NASA-certified". "Verified Carbon Offset Certificate" becomes "Nursery Plantation Certificate (estimated CO₂ absorption)". "24/7 Plant Care Support" becomes "Plant care guidance on WhatsApp". CO₂ figures are labelled as approximate estimates.
### Keeping and growing Google searches after removing the claims
The removed phrases weren't helping rankings. Google doesn't rank pages on "★★★★★" written in a meta description, and the stars shoppers see in Google search and Maps come from **real Google Business Profile reviews**. A self-made star claim can't produce them, so nothing is lost. To grow search traffic, I'll replace those phrases with truthful wording that targets what people actually search for:

| Removed | Replaced with (true, and keyword-rich) | Searches it targets |
|---|---|---|
| "Rated ★★★★★ best nursery in Rajasthan" | "Plant nursery in Jaipur since 1997 (please confirm the year) · Open 8 AM–8 PM · WhatsApp 24×7 · Jaipur delivery & nursery pickup", plus **"Rated X.X★ by N customers on Google"** shown from a `business.json` field that the owner updates from the real Google profile, linking to the reviews | "nursery near me", "best nursery in Jaipur", "plant nursery Jaipur" |
| "NASA-certified air purifiers" | "Air-purifying indoor plants: Snake Plant, Peace Lily, Areca Palm and others **featured in NASA's 1989 Clean Air Study**" (a factual reference that keeps the keyword) | "air purifying plants Jaipur", "NASA plants", "indoor plants for home Jaipur" |
| "Verified Carbon Offset Certificate" | "Tree plantation with a Plantation Certificate showing estimated CO₂ absorption, for homes, farms, schools and corporate CSR plantation drives" | "tree plantation Jaipur", "CSR plantation Rajasthan", "carbon offset trees", "plantation certificate" |
| "24/7 Plant Care Support" | "Call or WhatsApp 24×7 for plant care help" (now true, as you confirmed) | "plant care help", "gardener advice Jaipur" |

**Additional search improvements in the build:**
- **A keyword plan for each page**, used naturally in the title, H1 and first paragraph:
  - Home: "Plant Nursery in Jaipur".
  - Shop: "Buy Plants Online in Jaipur".
  - Each category: "Fruit Plants in Jaipur", "Indoor Plants in Jaipur", and so on.
  - Each product: "Kagzi Lemon Plant in Jaipur | Price & Availability".
  - Packages: "Plant Combo Packs & Gift Plants Jaipur".
  - Carbon: "Tree Plantation & CSR Plantation Jaipur".
- **Real numbers from the catalogue**, not invented ones. The build counts live products and categories and writes them into meta descriptions ("40+ plant varieties across 14 categories"). The counts update themselves as products are added.
- **Hindi and local names** in titles and content where people search that way: "Nimbu ka paudha", "Aam ke paudhe", "Tulsi plant", "Amla plant Jaipur". These are also in `keywords` for site search.
- **Area pages** for the places you actually serve (only those you confirm): for example "Plant nursery near Chomu / Kalwar / Jhotwara / Vaishali Nagar". Each is a short honest page about delivery or pickup from Dhodhsar. *These need your list of real delivery areas.*
- **Wider FAQ** (on the page and in `FAQPage` schema) answering real questions: "Do you deliver plants in Jaipur?", "What are your timings?", "Can I order on WhatsApp?", "Do you supply plants for bulk orchards or CSR plantation?", "Which fruit plants grow well in Jaipur?". This helps Google and AI search tools (ChatGPT, Perplexity, Google AI Overviews) quote the nursery. The existing `robots.txt` already allows those bots.
- **Care guide pages** (in the Marketing section) for longer search phrases such as "how to grow lemon plant in pots in Jaipur".
- **`GardenStore` schema** with `openingHours`, the corrected coordinates, `sameAs` (Instagram, Facebook, X, Google Maps) and a `hasOfferCatalog` that points to categories. This helps Google connect the website with the Google Business Profile.
- **Google Search Console:** the verification file `google03218a1387c7cef8.html` already exists. After deploy, submit the new sitemap and request indexing of the shop and category pages. This is an owner step and goes in the owner guide.

- Performance: `loading="lazy"` and `width`/`height` on below-the-fold images; the hero image preloaded; Netlify Image CDN sizes. Font Awesome stays (already used everywhere) but loads without blocking rendering.
- `netlify.toml`: the build command, a `404.html`, cache headers for `/js/generated/*` (short cache), and redirects so `/shop` serves `/shop.html`.
- **Analytics:** GoatCounter (free, no cookies, no consent banner needed). It tracks page views plus custom events: `whatsapp-product`, `whatsapp-cart`, `whatsapp-general`, `add-to-cart`, `share-product`. That shows which products actually generate enquiries. It's off until a GoatCounter code is added to settings.

## Housekeeping
- Delete `js/admin.js`.
- Chatbot: `chatbot.js` reads plant names and package prices from `CATALOG` instead of its own copy. The worker prompt's package list gets updated to match. The worker itself needs no redeploy unless you choose to.
- `nursery-knowledge.json` stays as chatbot grounding. Product facts are taken from it once during seeding, and after that `content/products` is the source of truth.

---

## Marketing & reach plan (goes into `docs/UPGRADE_PLAN.md`, and `docs/MARKETING_PLAYBOOK.md` for the owner)

**Built into the site:**
1. **"Share on WhatsApp" on every product.** WhatsApp family groups are how nursery products spread in Rajasthan, and each share becomes a rich preview once the OG image fix is in.
2. **Indexable product and category pages** aimed at local searches: "lemon plant price Jaipur", "fruit plants nursery Jaipur", "indoor plants Jaipur", plus Hindi names in content.
3. **UTM-tagged links** (`?utm_source=instagram`, `=gbp`, `=qr`) so GoatCounter shows which channel brings enquiries.
4. **A QR code generator page** (`/admin`-adjacent and free, using a client-side library or a static PNG) for printing on plant tags, the nursery signboard, visiting cards and delivery slips. Each QR links to its product or category page.
5. **Seasonal landing sections** driven by a `featured` flag: monsoon planting (July–Aug, the main fruit-tree season), winter flowers (Oct–Nov), Diwali and housewarming gift plants, and summer indoor and shade plants.
6. **A plant care guides section** (`/guides/…`, simple static pages): for example "Best fruit plants for Jaipur's climate", "How to care for a lemon plant", "Tulsi care". These bring Google traffic and link to the products.

**Owner actions (free):**
1. **Google Business Profile (highest impact for local customers):** check that the hours are correct and match the site, add the website link with `?utm_source=gbp`, post weekly photos and products, reply to every review, and ask happy customers for reviews with the review link in the WhatsApp thank-you message.
2. **WhatsApp Business app:** set up a catalogue that mirrors the top products, quick replies for price, delivery and location questions, labels (New enquiry, Confirmed, Delivered), a greeting message linking to the shop, and broadcast lists for seasonal stock updates (opt-in customers only).
3. **Instagram and Facebook:** short Reels from the nursery (new stock, care tips, before and after shots), with the link in bio pointing to the shop with UTM tags. Every post points to the product link. Facebook Marketplace listings for bulk or popular plants in Jaipur.
4. **Listings for wholesale and orchard buyers:** IndiaMART and Justdial, both with free tiers.
5. **Offline to online:** QR codes at the nursery and in delivery bags, and a visiting card with the shop URL.
6. **Later, once real prices are filled in:** submit to Google Merchant Center free listings (the build can produce a product feed), list on ONDC, and use the Google Business Profile product catalogue.

---

## Files

**New:** `content/products/*.json` (about 50), `content/settings/{business,categories}.json`, `scripts/build.mjs`, `admin/index.html`, `admin/config.yml`, `shop.html`, `cart.html`, `404.html`, `js/catalog-utils.js`, `js/cart.js`, `js/whatsapp.js`, `js/shop.js`, `js/product.js`, `js/analytics.js`, `css/shop.css`, `assets/placeholder-plant.svg`, `assets/og-cover.jpg`, `docs/UPGRADE_PLAN.md`, `docs/OWNER_GUIDE.md` (how to add products, change prices and availability, replace images, test WhatsApp), `docs/MARKETING_PLAYBOOK.md`.

**Modified:** `index.html` (redesign), `packages.html` + `js/packages.js` (read from the catalogue), `contact.html`, `gallery.html`, `carbon.html` + `js/carbon.js` (wording, shared nav), `js/config.js` (reads business settings, links to `CATALOG`), `js/main.js` (remove the loading screen, add a shared header hook), `js/chatbot.js`, `css/style.css` (new sections, mobile bar), `netlify.toml`, `robots.txt`, `.gitignore`, `worker/chatbot-worker.js` (package list text).

**Deleted:** `js/admin.js`. `sitemap.xml` becomes a generated file.

---

## Verification

1. `node scripts/build.mjs` runs without errors. A deliberately broken product (bad category) fails with a clear message, then gets reverted.
2. Serve locally (`npx serve .` or VS Code Live Server) and run the 15 scenarios from your brief in a browser: home → category → search "nimbu" → filters and sort → product page → add 3 items → change quantities → **refresh, cart still there** → remove one → submit with an empty name (blocked) → valid submit. **Read the decoded `wa.me` URL** to confirm the products, quantities, subtotals, total, customer details and line breaks are right, including special characters (`&`, `₹`, Hindi text).
3. Single-product WhatsApp button with quantity 2 → correct message.
4. Mobile: Chrome DevTools at 360 px and 390 px. No horizontal scroll, the sticky bar doesn't cover content, tap targets are at least 44 px.
5. Search for links that go nowhere: no `href="#"`, and every nav and footer link resolves.
6. Lighthouse (mobile) on the home, shop and product pages for performance, SEO and accessibility. Validate the JSON-LD with the Schema.org validator.
7. Push to a branch, check the Netlify **deploy preview**: the build runs, `/products/<slug>/` loads on direct visit and refresh, the image CDN works, and the WhatsApp link preview shows the OG image (WhatsApp share test or the Facebook Sharing Debugger).
8. `/admin`: log in, edit a product's price, save, Netlify rebuilds, and the new price shows on the card, the product page, the cart total and the WhatsApp message.
9. Test the actual WhatsApp send on one Android or iPhone and on desktop WhatsApp Web.

## Confirmed by you (2026-12-29)
- **Hours:** the nursery is open for sales **8:00 AM to 8:00 PM daily**. Phone and WhatsApp support is available **24×7**. Both lines go in `business.json`, the contact page, the footer, the `LocalBusiness` schema (`openingHours: Mo-Su 08:00-20:00`) and the FAQ, replacing every "24×7 open" and "Mon–Sat 7–7" claim.
- **Delivery:** there is **no free delivery claim anywhere**. Remove it from the brochure wording and do not use it on the site. The site will say: "Delivery charges depend on your location and order size, and are confirmed on WhatsApp before dispatch." The options are Jaipur delivery, nursery pickup, and other locations by contacting us.
- **Combo prices:** the current site prices in `js/packages.js` are correct. Each package keeps its own price as listed: Air Purifier ₹3,999, Sacred & Medicinal ₹3,799, Mini Orchard ₹4,699, Fruit Lovers ₹3,499, Fast-Growing ₹3,999, Decorative ₹2,999, Flower Garden ₹5,000, Medicinal Herbs ₹4,299, Commercial Orchard ₹11,25,000. The brochure's older package list (Home Garden Starter, Medicinal Garden ₹3,299) is out of date. The chatbot and the worker prompt will be updated to these prices, and the brochure is flagged for regeneration later.

## Information still needed from you (placeholders until you provide it)
- Real prices, sizes and stock status per product (fill in via `/admin`)
- Real product photos
- Accessory, pot, soil and seed items you actually stock
- Whether the nursery was established in 1997 (the site data says so), so "since 1997" can be used
- Your current Google rating and review count (from your Google profile; update it now and then)
- The Jaipur areas or towns you actually deliver to (for the area pages)
- A GoatCounter code, if you want analytics
- The GitHub account(s) that will use `/admin`
