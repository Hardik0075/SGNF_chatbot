# Owner Guide: Shri Govindam Nursery and Farms website

This guide covers everyday updates: products, combos, prices, stock, photos, the home page, the CO₂ page and business details. No coding is needed.

> **हिंदी में गाइड:** [OWNER_GUIDE_HI.md](OWNER_GUIDE_HI.md). Inside the admin panel, the **सहायता / Help** button opens the same short guide in Hindi and English.

---

## 1. How the site works (in one minute)

- All product and business data lives in the **`content/`** folder:
  - `content/products/plants/<product>.json`: one file per plant or supply item
  - `content/products/combos/<combo>.json`: ready-made combos
  - `content/products/services/<service>.json`: plantation and garden services
  - `content/settings/home.json`: home page announcement bar, main heading and "Plants for every purpose" tiles
  - `content/settings/co2.json`: numbers used by the carbon footprint calculator, tree species, plantation options, CO₂ FAQ
  - `content/settings/business.json`: phone, WhatsApp, address, hours, delivery text, social links, analytics
  - `content/settings/categories.json`: the 14 shop categories
  - `content/settings/faq.json`: questions and answers. The first few show on the home page, and all of them on the Contact page (also sent to Google).
- When you save a change, Netlify runs `scripts/build.mjs` automatically. It does four things:
  - checks your data and **refuses to publish if something is wrong**, so the live site stays safe
  - creates a page for every product (`/products/<slug>/`) and category (`/category/<slug>/`)
  - updates the Plants shop, Combos page, cart, home page sections, CO₂ page and `sitemap.xml`
  - checks each product is in the right folder (a combo must be in `combos/`, a service in `services/`)
  - goes live in about 1–2 minutes
- Orders are never stored on the website. Customers build an enquiry and it opens **WhatsApp** with the full message, sent to +91 82900 38052.
- **One website, one free Netlify site.** Customers use the normal pages; the owner uses `/admin` on the same site. No separate admin website, server or database is needed.

---

## 2. Editing with the admin panel (`/admin`)

Open **https://shrigovindamnurseryandfarms.netlify.app/admin/**, click **Login**, and sign in with **Google, Microsoft or email + password**. Login is handled by **DecapBridge** (decapbridge.com). Saves still go to GitHub as commits and Netlify rebuilds the site.

### English / हिंदी
The admin's top bar has **EN | हिंदी**. Click one and the whole admin changes to that language straight away: menus, field names, hints, buttons (Publish = प्रकाशित करें) and messages. You stay logged in and anything you have typed stays. Your choice is remembered on that device.

**On a phone or tablet** the editor shows the form first; tap **Preview** at the bottom to see the website view and **Back to form** to return. The section menu becomes a row you can swipe sideways. Content is not changed by switching; it only changes the admin's language. Website text itself is still typed in English (and Hindi names like *Nimbu* in English letters, so search finds them).

The same strip has **View website** and **Help / सहायता**.

### What's in the menu
| Section | What you edit there |
|---|---|
| 🌱 **Plants & supplies** / पौधे व सामान | Every plant and item in the Plants shop. Grouped by category. |
| 🎁 **Combos** / कॉम्बो पैक | Ready-made combos: which plants, how many, price, CO₂ estimate. |
| 🛠 **Services & plantation** / सेवाएँ व पौधारोपण | Garden setup, plantation drives, CSR plantation. These appear on the CO₂ page. |
| 🏠 **Home page** / होम पेज | Announcement bar, main heading, "Plants for every purpose" tiles, number of FAQs. |
| 🌍 **CO₂ & plantation page** | Calculator numbers, tree species, plantation cards, sources, CO₂ FAQ. |
| ⚙️ **Business settings** / व्यापार की सेटिंग | Phone, WhatsApp, address, hours, delivery, Google rating, categories, FAQ. |

**Finding things fast:** each list shows "Name Variety · ₹price", or "No price yet". On a wide screen the list shows in columns. Use the **search box**, **Sort by** (name, price, category), **Group by** category, and the quick **filters**: ⭐ Our picks · No price yet · Out of stock · Hidden from website. "No price yet" is a handy to-do list.

**Live preview:** while you edit, the right side shows the product card and product page exactly as on the website, with warnings (no photo, no price, hidden, out of stock). Check it, then Publish.

### Adding or removing editors
1. Log in to **decapbridge.com** → your site → **Manage collaborators**.
2. Enter the person's email → they get an invitation (ask them to check spam) → they choose Google, Microsoft or a password.
3. To remove access, delete them from the same list.
Editors don't need a GitHub account.

### How it's connected (already done)
- DecapBridge site ID `d9d70f37-…` is in `admin/cms-config.js` (the `backend` block) (backend `git-gateway`, auth type **PKCE**).
- DecapBridge uses a **fine-grained GitHub token limited to this one repository** (Contents: read & write). If that token expires or is revoked, saving in `/admin` stops working. Create a new one with the same settings at GitHub → Settings → Developer settings → Fine-grained tokens, and paste it into the DecapBridge site settings.
- Login only works on the live site address (it's registered in DecapBridge), not on a local preview.

> If the admin panel ever gives trouble, you can edit the same JSON files directly on github.com: open the file, click the pencil, edit, then **Commit changes**. The result is identical.

### Add a new product
1. `/admin` → **🌱 Plants & supplies** → **New Plant** (for a combo use **🎁 Combos**, for a service **🛠 Services**).
2. The form is split into numbered sections: ① Basic details, ② Photos, ③ Price & stock, ④ Show on website, ⑤ Plant details & care, ⑥ Search & extra details. Fill in:
   - **Name**: e.g. `Lemon Plant`
   - **Web address (slug)**: lowercase words joined by hyphens, e.g. `lemon-kagzi`. This becomes the page address, so don't change it later. (The ID is filled automatically.)
   - **Main category**: pick from the list. *Also show in categories* is optional.
   - **Variety / species**, **Local / Hindi name** (Hindi name, e.g. *Nimbu*). These help customers find the product in search.
   - **Description**: two or three honest lines.
   - **Price**: leave empty to show **"Price on request"**.
   - **Photos**: upload photos (they're stored in `assets/products/`).
   - **Availability**: empty, Available, Limited stock, Out of stock, or Pre-order.
   - **Plant details**: fill only what you know. Empty rows are hidden automatically.
   - **Search words**: other words people might type (e.g. `nimbu`, `citrus`, `kagzi`).
   - **CO₂ absorbed per year (kg, trees only)**: for trees only, an estimate for a grown tree (e.g. Neem 26, Mango 22). It shows in the product highlights and adds to combo totals. Leave empty for small plants.
3. Tick **Show as "Our pick"** to show it on the home page. Keep **Show on website** ticked.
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

To hide a product completely, untick **Show on website**.

### Combos (ready-made)
`/admin` → **🎁 Combos** → open one or **New Combo**.
- **Plants in this combo**: one row per line, e.g. `Mango (Kesar)` with quantity. Use the same names as in the Plants list where possible: the **Customise this combo** button on the website uses them to pre-fill the combo builder with real products.
- **Number of plants**, **Price**, **Estimated CO₂ per year (kg)** (leave empty if unsure).
- Customers can also **build their own combo** at `/combos.html#build`. That needs no setup: every published plant that isn't out of stock is available in the builder, and its price and CO₂ come from the plant's own page.

### Home page
`/admin` → **🏠 Home page** → **Home page text & tiles**.
- **Announcement bar**: turn on/off, message, link text and link (e.g. `/combos.html#build`). Visitors can close it; a new message shows again.
- **Top banner**: the small line, the main title and the text under it.
- **"Plants for every purpose" tiles**: turn tiles on/off, change title, text, photo and the page each opens. The first tile is shown large. Drag to reorder.
- **Number of FAQs on the home page** (usually 4). All questions are always on the Contact page.
- Featured plants come from **Show as "Our pick"** on each plant; ready-made combos come from the Combos section.

### CO₂ & plantation page
`/admin` → **🌍 CO₂ & plantation page**.
- **Emission factors**: the numbers behind the carbon footprint calculator (electricity per unit, car per km, LPG cylinder, flights, diesel). **Change them only with a published source**, and add that source in **Sources**. Wrong numbers give wrong results to customers.
- **Tree species**: name, kg CO₂ per year and group, used by the tree calculator.
- **Suggested mix**: tree names (exactly as in the species list) recommended with the footprint result. The "trees needed" number is based on the average of this mix.
- **Plantation options**: the cards (home trees, birthday tree, school drive, CSR drive…) with the WhatsApp message each one starts.
- **Questions & answers**: the CO₂ page FAQ (also sent to Google). Keep it honest: a plantation certificate is an **estimate**, not a carbon credit.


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
- **Business settings → FAQ** controls the questions and answers: the first few show on the home page (see Home page settings) and all of them on `/contact.html#faq` (also used in Google results).

---

## 3. Testing WhatsApp ordering (do this after any big change)

1. Open the site on your phone.
2. Open any product → set quantity 2 → **Order on WhatsApp**. Check that the message has the product name, variety, quantity and price (or "Price on request") plus the link.
3. Add 2–3 products to the enquiry (🛒) → open **Enquiry** → change quantities → refresh the page (the items should still be there) → fill name and location → **Send Enquiry on WhatsApp**. Check the totals and your details in the message.
4. Tap **Order on WhatsApp** on the home page → enter a location → confirm the general enquiry message.
5. Open **Combos** → **Build your own** → add 3 plants → refresh (they should still be there) → **Send combo on WhatsApp**. Check the plant list, quantities and totals. Also try **Customise this combo** on a ready-made combo.
6. Open the **CO₂ page** → enter electricity units and car km → check the result and that **Plan this plantation on WhatsApp** sends the numbers.
7. Repeat once on a computer (it opens WhatsApp Web).

If the WhatsApp number ever changes, update **WhatsApp number** (digits only, with 91 in front, e.g. `918290038052`) and the phone fields in Business details.

---

## 4. Running the site on your own computer (optional, for developers)

```bash
node scripts/build.mjs          # builds everything; shows clear errors if data is wrong
python -m http.server 8080      # then open http://localhost:8080
```
For the admin panel locally: run `npx decap-server` in the project folder, then open `http://localhost:8080/admin/`. `local_backend` is already enabled, so Login works without DecapBridge and **saves write straight to the files on your computer** (nothing goes online until you commit and push).

The admin's configuration (all collections, fields and their English + Hindi labels) is in **`admin/cms-config.js`**; there is no `config.yml` any more. Decap's own buttons in Hindi are in `admin/locale-hi.js`, the preview in `admin/preview.js`, the look in `admin/admin.css`, and the help page in `admin/help.html`. To add a field, add it in `cms-config.js` with both labels, e.g. `t('Pot colour', 'गमले का रंग')`.

Generated folders (`products/`, `category/`, `js/generated/`) are rebuilt on every deploy and are not stored in git.

### Netlify settings (already in `netlify.toml`)
- Build command: `node scripts/build.mjs`, publish directory: `.`, Node 20
- Custom 404 page, short cache for the product data file, and internal folders (`/partials`, `/scripts`, `/worker`, `/docs`) are blocked from public view.

---

## 5. Getting found on Google (Search Console)
What the site already does for search engines (automatic on every deploy):
- **`sitemap.xml`** lists every page, category and product, with the date each one last really changed (from the GitHub history) and the gallery photos for Google Images. A new product appears in it as soon as it is published.
- **`robots.txt`** points search engines to the sitemap and keeps `/admin` and internal folders out. The cart, 404 and sample-certificate pages carry a "noindex" tag so they don't show in results.
- Every page has its own title (about 60 characters, what Google shows), description, canonical address and WhatsApp/Facebook preview.
- **Structured data** (what Google reads for rich results): the nursery as a local business (address, map pin, hours, phone, since 1997), the site name (with "Shree"/"Shri" spellings), FAQs, breadcrumbs, category lists and **products with prices**.
  - A product **without a price** has no product data on purpose: Google counts product data without a price as an error, and we never invent prices. **Fill in prices** and those products become eligible for price-rich results automatically.

**One-time steps for you:**
1. Open https://search.google.com/search-console (the site is already verified with `google03218a1387c7cef8.html`).
2. **Sitemaps** → enter `sitemap.xml` → **Submit**. (Google re-reads it by itself after that.)
3. **URL inspection** → paste the home page address → **Request indexing**. Repeat for `/shop.html`, `/combos.html`, `/carbon.html` and your 3–4 most important category pages. (A few a day is enough; Google finds the rest through the sitemap.)
4. **Bing / Microsoft Edge search:** sign in at https://www.bing.com/webmasters with the same Google account and choose **Import from Google Search Console**. It copies the site and sitemap in one click.
5. **Google Business Profile:** make sure the website field is the site address (with `?utm_source=gbp`, see the Marketing Playbook). The profile and the site confirm each other, which helps "nursery near me" results.

**Every month:** Search Console → **Pages** (anything "Not indexed" that should be?) and **Enhancements** (FAQ, Breadcrumbs, Products: should show no errors) → **Performance** to see which searches bring visitors.

**If you get your own domain later** (e.g. shrigovindamnursery.in): change `siteUrl` in Business settings, add the domain in Netlify, add it as a new property in Search Console and submit the sitemap again. Netlify redirects the old address automatically.

## 6. Visitor analytics (free, optional)
**What it is:** GoatCounter is a free visitor counter, like a simple Google Analytics. It shows how many people visit each page, where they came from (Google, Instagram, a QR code…), and which plants got the most WhatsApp clicks. It stores nothing about who the person is: no cookies, no names, no numbers. The **code** is just the name you choose when you sign up (for example `shrigovindam` becomes `shrigovindam.goatcounter.com`), and that's what you paste into the website settings.

1. Create a free account at https://www.goatcounter.com, e.g. code `shrigovindam`.
2. In Business details, put that code in **analytics → goatcounterCode** and publish.
3. GoatCounter then shows page views plus these events: `whatsapp-product`, `whatsapp-cart`, `whatsapp-general`, `add-to-cart`, `share-product`. That tells you which plants bring the most enquiries.
   It uses no cookies, so no consent banner is needed.

## 6b. Admin panel security
How `/admin` is protected, and what you must do:

**Already built in**
- **No passwords on the website itself.** Login is handled by DecapBridge. Only people you invite can log in, and everyone else can open `/admin` but can't change anything.
- **Every save is recorded** as a GitHub commit with the editor's name and email ("via DecapBridge"), so any change can be undone from GitHub history.
- **Safe data:** the build escapes all text, so nobody can inject code through a product description, and it refuses to publish broken data.
- **Locked code version:** the admin panel loads a fixed version of Decap CMS (3.20.0) with an integrity hash. If someone tampered with the CDN file, browsers would refuse to run it.
- **Hidden and frame-proof:** `/admin` is not indexed by Google, can't be embedded in another site (anti-clickjacking), and isn't cached. The raw `content/` folder can't be browsed on the live site.

**You must do (one time)**
1. **Protect the DecapBridge owner account:** use Google login with 2-step verification on that Google account, or a long unique password.
2. **Invite as few editors as possible**, and remove anyone who no longer needs access.
3. **Keep the DecapBridge token minimal:** fine-grained, only this repository, only Contents read & write. Set an expiry date and renew it when it expires.
4. **Turn on 2FA on your GitHub account** (it owns the code): GitHub → Settings → Password and authentication.
5. **Revoke the old token** that used to be in the git remote URL (GitHub → Settings → Developer settings → Personal access tokens). It has already been removed from this computer's git settings.
6. The old `js/admin.js` (which had passcodes) is deleted, but it's still in git history. If those passcodes were used anywhere else, change them.
7. Optional, for extra safety: in `admin/cms-config.js` add `publish_mode: 'editorial_workflow'` next to `local_backend`. Edits then become drafts that must be approved before going live (the DecapBridge token then also needs Pull requests: read & write).
8. If DecapBridge is ever down or discontinued, you can still edit the JSON files directly on github.com, or switch the `backend` block in `admin/cms-config.js` back to `name: 'github'` login.

**Upgrading Decap later:** change `3.20.0` in `admin/index.html` to the new version and replace the `integrity` value with the new file's hash (generate it at https://www.srihash.org). After upgrading, open the admin in हिंदी once: any new Decap buttons that aren't in `admin/locale-hi.js` simply show in English until you add them.

## 7. Brochure PDF
The brochure is a 4-page A4 PDF in English with Hindi lines: a cover, about us and what we grow, combo packages with prices, and tree plantation, services and contact details.

The build fills in these parts automatically from your content:
- combos, with prices (`content/products/combos/`);
- the "What we grow" list (your plant categories);
- services;
- contact details (`content/settings/business.json`).

It also makes two QR codes: one opens a WhatsApp chat with the nursery, the other opens the website. They are saved as `assets/qr-whatsapp.svg` and `assets/qr-website.svg`, so you can also print them on a banner, a visiting card or the nursery board.

The PDF itself does not update by itself. After changing combo prices or contact details, regenerate it:
```bash
node scripts/build.mjs
python -m http.server 8765
"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="<full path>/assets/brochure.pdf" http://127.0.0.1:8765/assets/brochure.html
```
To preview the brochure in a browser, open http://127.0.0.1:8765/assets/brochure.html while the server runs.

## 8. Chatbot
The chatbot's knowledge is in `data/nursery-knowledge.json` and `worker/chatbot-worker.js`. The worker runs on Cloudflare. It knows about the Combos page with the build-your-own combo and the CO₂ footprint calculator. **After editing the worker, redeploy it** (`npx wrangler deploy` in `worker/`) for the changes to reach the live chatbot.

## 9. Golden rules
- Only real prices, real photos, real stock. Leaving a field empty is always better than guessing.
- Keep the wording positive (what you *do* offer). Never write "free delivery" or promise delivery dates.
- Reviews only from Google, never typed by hand.
