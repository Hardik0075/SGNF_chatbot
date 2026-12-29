# Owner Guide: Shri Govindam Nursery and Farms website

This guide covers everyday updates: products, prices, stock, photos, business details. No coding is needed.

---

## 1. How the site works (in one minute)

- All product and business data lives in the **`content/`** folder:
  - `content/products/<product>.json`: one file per product, combo or service
  - `content/settings/business.json`: phone, WhatsApp, address, hours, delivery text, social links, analytics
  - `content/settings/categories.json`: the 14 shop categories
  - `content/settings/faq.json`: the questions shown on the home page (also sent to Google)
- When you save a change, Netlify runs `scripts/build.mjs` automatically. It does four things:
  - checks your data and **refuses to publish if something is wrong**, so the live site stays safe
  - creates a page for every product (`/products/<slug>/`) and category (`/category/<slug>/`)
  - updates the shop, cart, packages page, home page sections and `sitemap.xml`
  - goes live in about 1–2 minutes
- Orders are never stored on the website. Customers build an enquiry and it opens **WhatsApp** with the full message, sent to +91 82900 38052.
- **One website, one free Netlify site.** Customers use the normal pages; the owner uses `/admin` on the same site. No separate admin website, server or database is needed.

---

## 2. Editing with the admin panel (`/admin`)

Open **https://shrigovindamnurseryandfarms.netlify.app/admin/** and log in with GitHub.

### One-time setup (about 10 minutes)
1. You need a **GitHub account with write access** to the repository `Hardik0075/ShreeGovindamNurseryandFarm`. On GitHub, go to the repo → Settings → Collaborators → add the person.
2. Create a GitHub OAuth app: GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**.
   - Homepage URL: `https://shrigovindamnurseryandfarms.netlify.app`
   - Authorization callback URL: `https://api.netlify.com/auth/done`
   - Copy the **Client ID** and generate a **Client Secret**.
3. In Netlify, go to **Site configuration → Access & security → OAuth → Install provider → GitHub** and paste the Client ID and Secret.
4. Open `/admin/` and click **Login with GitHub**.

> If the admin panel ever gives trouble, you can edit the same JSON files directly on github.com: open the file, click the pencil, edit, then **Commit changes**. The result is identical.

### Add a new product
1. `/admin` → **Products** → **New Product**.
2. Fill in:
   - **Product name**: e.g. `Lemon Plant`
   - **Web address (slug)** and **ID**: the same lowercase words joined by hyphens, e.g. `lemon-kagzi`. This becomes the page address, so don't change it later.
   - **Main category**: pick from the list. *Also show in categories* is optional.
   - **Variety / species**, **Local / Hindi name** (Hindi name, e.g. *Nimbu*). These help customers find the product in search.
   - **Description**: two or three honest lines.
   - **Price**: leave empty to show **"Price on request"**.
   - **Photos**: upload photos (they're stored in `assets/products/`).
   - **Availability**: empty, Available, Limited stock, Out of stock, or Pre-order.
   - **Plant details**: fill only what you know. Empty rows are hidden automatically.
   - **Search keywords**: other words people might type (e.g. `nimbu`, `citrus`, `kagzi`).
3. Tick **Featured on home page** to show it on the home page. Keep **Published** ticked.
4. Click **Publish**. It will be live in about 2 minutes.

### Update a price
Open the product → change **Price** (numbers only, e.g. `349`) → Publish.
- **Price unit** sets the wording ("per plant", "per pack", "per kg").
- **Original price** (optional): fill it only if there is a genuine, real discount. It shows as a struck-through price.
- Cart totals and WhatsApp messages pick up the new price automatically.

### Change stock / availability
Open the product → **Availability**:
| Value | What customers see |
|---|---|
| *(empty)* | No badge; "Check availability on WhatsApp" |
| Available | Green "Available" badge |
| Limited stock | Amber "Limited stock" badge |
| Out of stock | Hidden from the shop unless the customer ticks "Show out of stock". The button becomes "Ask on WhatsApp". |
| Pre-order | "Pre-order" badge |

To hide a product completely, untick **Published**.

### Replace or add product photos
- Open the product → **Photos** → remove the old one / add new. The **first image** is the main photo and the WhatsApp share preview.
- Tips: landscape (4:3) photos, plant in the middle, natural daylight, plain background. Phone photos are fine; Netlify resizes them automatically. Keep each upload under ~3 MB.
- Products without a photo show a neutral leaf placeholder. Please use **only real photos of your own plants**.

### Business details, hours, delivery
`/admin` → **Business settings → Business details, hours & delivery**. You can change phone, WhatsApp, email, address, hours, delivery wording, social links, and the **Google rating** fields.
- **Google rating / review count**: copy these from your Google Business Profile every month or so. When both are filled, the home page shows "Rated X.X★ by N customers on Google". When they're empty, nothing shows.
- **Year established**: set to **1997**. It shows as "Growing plants since 1997" on the home page and "Serving Jaipur since 1997" in the footer, and Google sees it as the founding date.

### Delivery and pickup
Currently set to **nearby delivery + easy pickup on NH-52**:
- the cart asks "Nearby Delivery" or "Pickup on NH-52". Location is required only for delivery.
- product pages show "Easy pickup on NH-52", "Nearby delivery" and "Farther locations: message us"
- delivery charges are always confirmed on WhatsApp. The site never says "free delivery".

To change it: **Business settings → Business details → Delivery**.
- Edit the option texts, e.g. rename "Nearby delivery" to "Delivery within 20 km" once you decide a range.
- **Delivery available?** OFF switches the whole site to pickup only, with positive wording and no "not available" messages.
- The **Landmark** fields (NH-52 text) are in the same Business details form.

### Categories and FAQ
- **Business settings → Categories** controls the name, icon, picture, description and the local-search intro paragraph.
  - Don't change a category's **slug** once products use it. The build will stop with an error if a product points to a missing category.
  - A category with no products shows "Coming soon, ask us on WhatsApp", and Google is told not to index it until it has products.
- **Business settings → FAQ** controls the questions and answers on the home page (also used in Google results).

---

## 3. Testing WhatsApp ordering (do this after any big change)

1. Open the site on your phone.
2. Open any product → set quantity 2 → **Order on WhatsApp**. Check that the message has the product name, variety, quantity and price (or "Price on request") plus the link.
3. Add 2–3 products to the enquiry (🛒) → open **Enquiry** → change quantities → refresh the page (the items should still be there) → fill name and location → **Send Enquiry on WhatsApp**. Check the totals and your details in the message.
4. Tap **Order on WhatsApp** on the home page → enter a location → confirm the general enquiry message.
5. Repeat once on a computer (it opens WhatsApp Web).

If the WhatsApp number ever changes, update **WhatsApp number** (digits only, with 91 in front, e.g. `918290038052`) and the phone fields in Business details.

---

## 4. Running the site on your own computer (optional, for developers)

```bash
node scripts/build.mjs          # builds everything; shows clear errors if data is wrong
python -m http.server 8080      # then open http://localhost:8080
```
For the admin panel locally: run `npx decap-server` in the project folder, then open `http://localhost:8080/admin/`. `local_backend` is already enabled.

Generated folders (`products/`, `category/`, `js/generated/`) are rebuilt on every deploy and are not stored in git.

### Netlify settings (already in `netlify.toml`)
- Build command: `node scripts/build.mjs`, publish directory: `.`, Node 20
- Custom 404 page, short cache for the product data file, and internal folders (`/partials`, `/scripts`, `/worker`, `/docs`) are blocked from public view.

---

## 5. After going live: Google Search Console
1. Open https://search.google.com/search-console (the site is already verified with `google03218a1387c7cef8.html`).
2. **Sitemaps** → submit `sitemap.xml`.
3. **URL inspection** → request indexing for the home page, `/shop.html` and your main category pages.
4. Check the **Performance** report monthly to see which searches bring visitors.

## 6. Visitor analytics (free, optional)
**What it is:** GoatCounter is a free visitor counter, like a simple Google Analytics. It shows how many people visit each page, where they came from (Google, Instagram, a QR code…), and which plants got the most WhatsApp clicks. It stores nothing about who the person is: no cookies, no names, no numbers. The **code** is just the name you choose when you sign up (for example `shrigovindam` becomes `shrigovindam.goatcounter.com`), and that's what you paste into the website settings.

1. Create a free account at https://www.goatcounter.com, e.g. code `shrigovindam`.
2. In Business details, put that code in **analytics → goatcounterCode** and publish.
3. GoatCounter then shows page views plus these events: `whatsapp-product`, `whatsapp-cart`, `whatsapp-general`, `add-to-cart`, `share-product`. That tells you which plants bring the most enquiries.
   It uses no cookies, so no consent banner is needed.

## 6b. Admin panel security
How `/admin` is protected, and what you must do:

**Already built in**
- **No passwords on the website.** Login goes through GitHub. Only GitHub accounts you add as collaborators with **write** access can save anything. Everyone else can open `/admin` but can't log in or change anything.
- **Every save is recorded** (a GitHub commit with who and when), so any change can be undone from GitHub history.
- **Safe data:** the build escapes all text, so nobody can inject code through a product description, and it refuses to publish broken data.
- **Locked code version:** the admin panel loads a fixed version of Decap CMS (3.20.0) with an integrity hash. If someone tampered with the CDN file, browsers would refuse to run it.
- **Hidden and frame-proof:** `/admin` is not indexed by Google, can't be embedded in another site (anti-clickjacking), and isn't cached. The raw `content/` folder can't be browsed on the live site.

**You must do (one time)**
1. **Turn on two-factor authentication (2FA)** on every GitHub account that can edit: GitHub → Settings → Password and authentication. This is the most important step.
2. **Add as few people as possible** as collaborators, and remove anyone who no longer needs access.
3. **Revoke the old token:** your local git remote URL contains a GitHub personal access token. Delete it at GitHub → Settings → Developer settings → Personal access tokens, then run `git remote set-url origin https://github.com/Hardik0075/ShreeGovindamNurseryandFarm.git` and sign in with the normal Git Credential Manager.
4. The old `js/admin.js` (which had passcodes) is deleted, but it's still in git history. If those passcodes were used anywhere else, change them.
5. Optional, for extra safety: in `admin/config.yml` add `publish_mode: editorial_workflow`. Edits then become drafts that must be approved before going live.

**Upgrading Decap later:** change `3.20.0` in `admin/index.html` to the new version and replace the `integrity` value with the new file's hash (generate it at https://www.srihash.org).

## 7. Brochure PDF
The packages in `assets/brochure.html` are filled in automatically from your combo products. After changing combo prices, regenerate the PDF:
```bash
node scripts/build.mjs
python -m http.server 8765
"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --no-pdf-header-footer --print-to-pdf="<full path>/assets/brochure.pdf" http://127.0.0.1:8765/assets/brochure.html
```

## 8. Chatbot
The chatbot's knowledge is in `data/nursery-knowledge.json` and `worker/chatbot-worker.js`. The worker runs on Cloudflare. **After editing the worker, redeploy it** (`npx wrangler deploy` in `worker/`) for the changes to reach the live chatbot.

## 9. Golden rules
- Only real prices, real photos, real stock. Leaving a field empty is always better than guessing.
- Keep the wording positive (what you *do* offer). Never write "free delivery" or promise delivery dates.
- Reviews only from Google, never typed by hand.
