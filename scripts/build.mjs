#!/usr/bin/env node
/**
 * Shri Govindam Nursery and Farms – static site build (Node built-ins only, no npm install).
 *
 * Run locally:  node scripts/build.mjs
 * On Netlify:   runs automatically (see netlify.toml).
 *
 * 1. Reads and validates content/products/*.json and content/settings/*.json.
 *    A broken product stops the build with a clear message, so it never reaches the live site.
 * 2. Writes js/generated/catalog.js  → window.CATALOG (single source of truth for the browser).
 * 3. Fills the shared blocks (<!-- @include name --> … <!-- @end name -->) in the root pages.
 * 4. Generates /products/<slug>/index.html and /category/<slug>/index.html.
 * 5. Writes sitemap.xml.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const SG = require('../js/catalog-utils.js');
const WA = require('../js/whatsapp.js');

const CDN = process.env.NETLIFY === 'true';
const AVAILABILITY_VALUES = ['available', 'limited', 'out_of_stock', 'preorder'];
const ROOT_PAGES = ['index.html', 'shop.html', 'cart.html', 'packages.html', 'gallery.html', 'carbon.html', 'contact.html', '404.html', 'assets/brochure.html'];
const SITEMAP_PAGES = [
    ['/', '1.0', 'weekly'], ['/shop.html', '0.9', 'daily'], ['/packages.html', '0.8', 'weekly'],
    ['/contact.html', '0.7', 'monthly'], ['/gallery.html', '0.6', 'monthly'], ['/carbon.html', '0.6', 'monthly']
];

const errors = [];
const esc = SG.esc;
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

function readJSON(file) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
        errors.push(`${rel(file)}: is not valid JSON (${e.message})`);
        return null;
    }
}

function writeFile(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}

// ---------------------------------------------------------------------------
// 1. Load & validate content
// ---------------------------------------------------------------------------
const business = readJSON(path.join(ROOT, 'content/settings/business.json')) || {};
const categoriesFile = readJSON(path.join(ROOT, 'content/settings/categories.json')) || {};
const faqFile = readJSON(path.join(ROOT, 'content/settings/faq.json')) || {};
const categories = Array.isArray(categoriesFile.categories) ? categoriesFile.categories : [];
const faqs = Array.isArray(faqFile.faqs) ? faqFile.faqs.filter(f => f && f.question && f.answer) : [];
const categorySlugs = new Set(categories.map(c => c.slug));

for (const key of ['name', 'siteUrl', 'whatsappNumber', 'phone']) {
    if (!business[key]) errors.push(`content/settings/business.json: "${key}" is required`);
}
business.siteUrl = String(business.siteUrl || '').replace(/\/+$/, '');
if (business.establishedYear !== null && business.establishedYear !== undefined && business.establishedYear !== '') {
    const y = Number(business.establishedYear);
    if (!Number.isInteger(y) || y < 1900 || y > new Date().getFullYear()) errors.push('content/settings/business.json: "establishedYear" must be a year like 1997, or empty');
    else business.establishedYear = y;
} else business.establishedYear = null;

// Delivery switch. homeDelivery false = pickup only: the delivery option (id "jaipur") and its
// charges note are hidden everywhere, and the cart offers only nursery pickup.
const delivery = business.delivery = Object.assign({ homeDelivery: false, options: [] }, business.delivery || {});
delivery.homeDelivery = delivery.homeDelivery === true;
delivery.note = (delivery.homeDelivery ? delivery.chargesNote : delivery.noDeliveryNote) || '';
delivery.options = (Array.isArray(delivery.options) ? delivery.options : [])
    .filter(o => o && o.id && o.enabled !== false && (delivery.homeDelivery || o.id !== 'jaipur'));
if (!categories.length) errors.push('content/settings/categories.json: no categories defined');
categories.forEach((c, i) => {
    if (!c.slug || !/^[a-z0-9-]+$/.test(c.slug)) errors.push(`categories.json: category #${i + 1} needs a slug made of lower-case letters, numbers and dashes`);
    if (!c.name) errors.push(`categories.json: category "${c.slug}" needs a name`);
});

const toNumberOrNull = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : NaN;
};
const toStr = (v) => (v === null || v === undefined) ? '' : String(v).trim();

const productDir = path.join(ROOT, 'content/products');
const products = [];
const seenIds = new Set();
for (const fileName of fs.readdirSync(productDir).filter(f => f.endsWith('.json')).sort()) {
    const file = path.join(productDir, fileName);
    const raw = readJSON(file);
    if (!raw) continue;
    const where = `content/products/${fileName}`;
    const slug = toStr(raw.slug) || fileName.replace(/\.json$/, '');
    const p = {
        id: toStr(raw.id) || slug,
        slug,
        name: toStr(raw.name),
        localName: toStr(raw.localName),
        category: toStr(raw.category),
        alsoIn: Array.isArray(raw.alsoIn) ? raw.alsoIn.map(toStr).filter(Boolean) : [],
        variety: toStr(raw.variety),
        description: toStr(raw.description),
        price: toNumberOrNull(raw.price),
        priceUnit: toStr(raw.priceUnit),
        originalPrice: toNumberOrNull(raw.originalPrice),
        images: (Array.isArray(raw.images) ? raw.images : []).map(i => toStr(typeof i === 'object' && i ? i.image : i)).filter(Boolean),
        availability: toStr(raw.availability) || null,
        featured: raw.featured === true,
        published: raw.published !== false,
        specifications: {
            plantHeight: toStr(raw.specifications && raw.specifications.plantHeight),
            plantAge: toStr(raw.specifications && raw.specifications.plantAge),
            potSize: toStr(raw.specifications && raw.specifications.potSize),
            sunlight: toStr(raw.specifications && raw.specifications.sunlight),
            watering: toStr(raw.specifications && raw.specifications.watering),
            growingConditions: toStr(raw.specifications && raw.specifications.growingConditions)
        },
        includes: Array.isArray(raw.includes) ? raw.includes.map(toStr).filter(Boolean) : [],
        plantCount: toNumberOrNull(raw.plantCount),
        co2EstimateKgPerYear: toNumberOrNull(raw.co2EstimateKgPerYear),
        note: toStr(raw.note),
        deliveryOptions: Array.isArray(raw.deliveryOptions) ? raw.deliveryOptions.map(toStr).filter(Boolean) : ['jaipur', 'pickup', 'other'],
        keywords: Array.isArray(raw.keywords) ? raw.keywords.map(toStr).filter(Boolean) : [],
        seller: toStr(raw.seller) || 'sgnf'
    };

    if (!p.name) errors.push(`${where}: "name" is required`);
    if (!/^[a-z0-9-]+$/.test(p.slug)) errors.push(`${where}: slug "${p.slug}" may only contain lower-case letters, numbers and dashes`);
    if (seenIds.has(p.id)) errors.push(`${where}: id/slug "${p.id}" is used by another product`);
    seenIds.add(p.id);
    if (!categorySlugs.has(p.category)) errors.push(`${where}: category "${p.category}" does not exist. Use one of: ${[...categorySlugs].join(', ')}`);
    p.alsoIn.forEach(s => { if (!categorySlugs.has(s)) errors.push(`${where}: alsoIn category "${s}" does not exist`); });
    if (p.availability && !AVAILABILITY_VALUES.includes(p.availability)) errors.push(`${where}: availability "${p.availability}" must be one of ${AVAILABILITY_VALUES.join(', ')} (or empty)`);
    for (const k of ['price', 'originalPrice', 'plantCount', 'co2EstimateKgPerYear']) {
        if (Number.isNaN(p[k]) || (typeof p[k] === 'number' && p[k] < 0)) errors.push(`${where}: "${k}" must be a positive number or empty`);
    }
    p.images.forEach(img => {
        if (/^https?:\/\//.test(img)) return;
        if (!fs.existsSync(path.join(ROOT, img.replace(/^\//, '')))) errors.push(`${where}: image "${img}" was not found in the site files`);
    });
    if (p.published) products.push(p);
}

if (errors.length) {
    console.error('\n✖ Build stopped. Please fix these problems:\n');
    errors.forEach(e => console.error('  • ' + e));
    console.error('');
    process.exit(1);
}

// ---------------------------------------------------------------------------
// 2. catalog.js
// ---------------------------------------------------------------------------
const countFor = (slug) => products.filter(p => SG.inCategory(p, slug)).length;
const categoriesOut = categories.map(c => ({ ...c, count: countFor(c.slug) }));
const catalog = {
    generatedAt: new Date().toISOString(),
    business,
    categories: categoriesOut,
    products
};
writeFile(path.join(ROOT, 'js/generated/catalog.js'),
    '/* Generated by scripts/build.mjs from content/ – do not edit by hand. */\n' +
    `window.CATALOG = ${JSON.stringify(catalog)};\n`);

// ---------------------------------------------------------------------------
// 3. Shared blocks
// ---------------------------------------------------------------------------
const tokens = {
    name: business.name,
    wa: business.whatsappNumber,
    phone: business.phone,
    phoneRaw: business.phoneRaw || business.phone,
    email: business.email || '',
    address: (business.address && business.address.display) || '',
    addressFooter: [business.landmarkShort, business.address && business.address.display].filter(Boolean).join(', '),
    mapsUrl: business.mapsUrl || '',
    instagram: (business.social && business.social.instagram) || '',
    facebook: (business.social && business.social.facebook) || '',
    twitter: (business.social && business.social.twitter) || '',
    hoursSales: (business.hours && business.hours.sales) || '',
    hoursSupport: (business.hours && business.hours.support) || '',
    deliveryNote: delivery.note,
    sinceText: business.establishedYear ? `Serving Jaipur since ${business.establishedYear}.` : '',
    year: String(new Date().getFullYear())
};

function fillTokens(html) {
    return html.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in tokens ? esc(tokens[k]) : m));
}

const partialCache = {};
function partial(name) {
    if (!partialCache[name]) partialCache[name] = fillTokens(fs.readFileSync(path.join(ROOT, 'partials', `${name}.html`), 'utf8'));
    return partialCache[name];
}

function headerFor(page) {
    return partial('header').replace(new RegExp(`class="nav-link([^"]*)" data-nav="${page}"`),
        'class="nav-link$1 active" aria-current="page" data-nav="' + page + '"');
}

const cardOpts = { categories: categoriesOut, cdn: CDN, business };
const card = (p, extra) => SG.productCardHTML(p, Object.assign({}, cardOpts, extra));
const visible = products.filter(p => p.availability !== 'out_of_stock');
const abs = (u) => /^https?:/.test(u) ? u : business.siteUrl + u;

function businessJsonLd() {
    const data = {
        '@context': 'https://schema.org',
        '@type': 'GardenStore',
        '@id': business.siteUrl + '/#business',
        name: business.name,
        url: business.siteUrl + '/',
        image: business.siteUrl + '/assets/og-cover.jpg',
        logo: business.siteUrl + '/assets/logo.svg',
        telephone: business.phoneRaw || business.phone,
        email: business.email || undefined,
        address: business.address ? {
            '@type': 'PostalAddress',
            streetAddress: business.address.street,
            addressLocality: business.address.locality,
            addressRegion: business.address.region,
            postalCode: business.address.postalCode,
            addressCountry: business.address.country
        } : undefined,
        geo: business.geo ? { '@type': 'GeoCoordinates', latitude: business.geo.lat, longitude: business.geo.lng } : undefined,
        hasMap: business.mapsUrl || undefined,
        openingHours: business.hours && business.hours.schemaOpeningHours ? business.hours.schemaOpeningHours : undefined,
        foundingDate: business.establishedYear ? String(business.establishedYear) : undefined,
        areaServed: { '@type': 'City', name: 'Jaipur' },
        priceRange: '₹₹',
        sameAs: [business.mapsUrl, ...Object.values(business.social || {})].filter(Boolean),
        hasOfferCatalog: {
            '@type': 'OfferCatalog',
            name: 'Plants and gardening products',
            itemListElement: categoriesOut.filter(c => c.count > 0).map(c => ({
                '@type': 'OfferCatalog', name: c.name, url: business.siteUrl + SG.categoryUrl(c.slug)
            }))
        }
    };
    return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
}

function faqJsonLd() {
    if (!faqs.length) return '';
    return `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } }))
    })}</script>`;
}

function faqListHTML() {
    return faqs.map(f => `<details class="faq-item"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('\n');
}

function deliveryHTML(optionIds) {
    // A product can opt out of Jaipur delivery (e.g. large trees); pickup and "ask us" always show.
    const opts = delivery.options.filter(o => !optionIds || o.id !== 'jaipur' || optionIds.includes('jaipur'));
    const icons = { jaipur: 'fa-truck', pickup: 'fa-store', other: 'fa-box' };
    return `<ul class="delivery-list">${opts.map(o => `<li><i class="fas ${icons[o.id] || 'fa-circle-check'}" aria-hidden="true"></i><div><strong>${esc(o.label)}</strong><span>${esc(o.description)}</span></div></li>`).join('')}</ul>
${delivery.homeDelivery ? `<p class="delivery-note"><i class="fas fa-circle-info" aria-hidden="true"></i> ${esc(tokens.deliveryNote)}</p>` : ''}`;
}

function packageCardHTML(p) {
    const wa = WA.waUrl(business.whatsappNumber, WA.buildProductMessage(p, 1, business));
    return `<article class="package-card${p.featured ? ' is-popular-card' : ''}" data-product-id="${esc(p.id)}">
    ${p.featured ? '<div class="popular-ribbon"><i class="fas fa-star" aria-hidden="true"></i> FEATURED</div>' : ''}
    <div class="package-header">
        <div class="package-header-text">
            <h3><a href="${SG.productUrl(p)}">${esc(p.name)}</a></h3>
            ${p.includes.length ? `<span class="package-species-count">${p.includes.length} species</span>` : ''}
        </div>
    </div>
    <div class="package-body">
        <div class="package-meta">
            ${p.plantCount ? `<span class="package-count"><i class="fas fa-tree" aria-hidden="true"></i> <strong>${p.plantCount} plants</strong></span>` : ''}
            <span class="package-price"><i class="fas fa-tag" aria-hidden="true"></i> <strong>${esc(SG.priceText(p))}</strong></span>
        </div>
        ${p.co2EstimateKgPerYear ? `<div class="package-carbon-badge"><i class="fas fa-leaf" aria-hidden="true"></i><span>Estimated CO₂ absorption: <strong>~${p.co2EstimateKgPerYear.toLocaleString('en-IN')} kg / year</strong> once established</span></div>` : ''}
        ${p.includes.length ? `<div class="package-plants">${p.includes.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div>` : ''}
        ${p.description ? `<div class="package-value"><i class="fas fa-circle-check" aria-hidden="true"></i> <span>${esc(p.description)}</span></div>` : ''}
        ${p.note ? `<div class="bulk-note"><i class="fas fa-handshake" aria-hidden="true"></i> ${esc(p.note)}</div>` : ''}
        <div class="package-cert-badge"><i class="fas fa-certificate" aria-hidden="true"></i> Plantation Certificate (estimated CO₂) available on request</div>
    </div>
    <div class="package-actions">
        <button type="button" class="btn btn-primary" data-add-to-cart="${esc(p.id)}"><i class="fas fa-plus" aria-hidden="true"></i> Add to Enquiry</button>
        <a href="${esc(wa)}" target="_blank" rel="noopener" class="btn btn-wa" data-wa-product="${esc(p.id)}"><i class="fab fa-whatsapp" aria-hidden="true"></i> Order on WhatsApp</a>
    </div>
</article>`;
}

function packagesSorted() {
    return SG.sortProducts(products.filter(p => p.category === 'combo-packages'), 'featured');
}

function brochurePackageHTML(p) {
    return `<div class="package-card">
    <div class="package-header">
        <h3 class="package-name">${esc(p.name)}</h3>
        <div class="package-price">${esc(SG.priceText(p))}</div>
    </div>
    ${p.includes.length ? `<div class="package-plants"><h4>Includes${p.plantCount ? ` (${p.plantCount} plants)` : ''}:</h4><div class="plant-list">${p.includes.map(i => `<span class="plant-tag">${esc(i)}</span>`).join('')}</div></div>` : ''}
    <p class="package-description">${esc(p.description)}${p.note ? ' ' + esc(p.note) : ''}</p>
</div>`;
}

function contactDetailsHTML() {
    return `<div class="contact-details">
    <div class="contact-detail"><div class="detail-icon"><i class="fas fa-map-marker-alt" aria-hidden="true"></i></div>
        <div class="detail-content"><h3>Address</h3><p>${esc(business.name)}<br>${esc(tokens.address)}<br>${business.landmark ? `<strong>${esc(business.landmark)}</strong><br>` : ''}<a href="${esc(tokens.mapsUrl)}" target="_blank" rel="noopener">Open in Google Maps</a></p></div></div>
    <div class="contact-detail"><div class="detail-icon"><i class="fas fa-clock" aria-hidden="true"></i></div>
        <div class="detail-content"><h3>Timings</h3><p>${esc(tokens.hoursSales)}<br>${esc(tokens.hoursSupport)}</p></div></div>
    <div class="contact-detail"><div class="detail-icon"><i class="fas fa-phone" aria-hidden="true"></i></div>
        <div class="detail-content"><h3>Phone &amp; WhatsApp</h3><p><a href="tel:${esc(tokens.phoneRaw)}">${esc(tokens.phone)}</a><br><a href="mailto:${esc(tokens.email)}">${esc(tokens.email)}</a></p></div></div>
    <div class="contact-detail"><div class="detail-icon"><i class="fas ${delivery.homeDelivery ? 'fa-truck' : 'fa-store'}" aria-hidden="true"></i></div>
        <div class="detail-content"><h3>${delivery.homeDelivery ? 'Delivery &amp; pickup' : 'Pickup'}</h3><p>${esc(delivery.homeDelivery ? 'Nearby delivery available. ' + tokens.deliveryNote + (business.landmark ? ' Pickup: ' + business.landmark + '.' : '') : tokens.deliveryNote)}</p></div></div>
</div>`;
}

// Enquiry form: location + pickup/delivery choice depend on the delivery switch.
function enquiryFieldsHTML() {
    if (delivery.homeDelivery) {
        return `<fieldset class="field pref-group" data-pref-group>
    <legend>Delivery or pickup <span class="req" aria-hidden="true">*</span></legend>
    <label class="radio-card"><input type="radio" name="preference" value="Nearby Delivery"> <span><i class="fas fa-truck" aria-hidden="true"></i> Nearby Delivery</span></label>
    <label class="radio-card"><input type="radio" name="preference" value="Nursery Pickup"> <span><i class="fas fa-store" aria-hidden="true"></i> Pickup on NH-52</span></label>
    <p class="field-error" aria-live="polite"></p>
</fieldset>
<div class="field">
    <label for="eqLocation">Your location <span class="optional" data-location-hint>(needed for delivery)</span></label>
    <input id="eqLocation" name="location" type="text" autocomplete="address-level2" maxlength="160" placeholder="Area / village, city">
    <p class="field-error" aria-live="polite"></p>
</div>`;
    }
    return `<div class="field">
    <label for="eqLocation">Your city / area <span class="optional">(optional)</span></label>
    <input id="eqLocation" name="location" type="text" autocomplete="address-level2" maxlength="160" placeholder="e.g. Chomu, Jaipur">
    <p class="field-error" aria-live="polite"></p>
</div>
<fieldset class="field pref-group" data-pref-group>
    <legend>Collection</legend>
    <label class="radio-card radio-card-full"><input type="radio" name="preference" value="Nursery Pickup" checked> <span><i class="fas fa-store" aria-hidden="true"></i> Nursery Pickup, Dhodhsar</span></label>
    <p class="field-error" aria-live="polite"></p>
</fieldset>`;
}

function googleRatingHTML() {
    const g = business.googleReviews || {};
    if (!g.rating || !g.count) return '';
    return `<a class="google-rating" href="${esc(g.url)}" target="_blank" rel="noopener"><i class="fab fa-google" aria-hidden="true"></i> Rated <strong>${esc(g.rating)}★</strong> by ${esc(g.count)} customers on Google</a>`;
}

const blocks = (page) => ({
    head: partial('head'),
    header: headerFor(page),
    footer: partial('footer'),
    'jsonld-business': businessJsonLd(),
    'jsonld-faq': faqJsonLd(),
    'faq-list': faqListHTML(),
    'category-grid': categoriesOut.map(c => SG.categoryCardHTML(c, c.count)).join('\n'),
    'featured-grid': products.filter(p => p.featured && p.category !== 'combo-packages' && p.availability !== 'out_of_stock').slice(0, 8).map(p => card(p, { showWhatsApp: true })).join('\n'),
    'featured-packages': products.filter(p => p.featured && p.category === 'combo-packages').slice(0, 4).map(p => card(p, { showWhatsApp: true })).join('\n'),
    'shop-grid': SG.sortProducts(visible, 'featured').map(p => card(p)).join('\n'),
    'packages-grid': packagesSorted().map(packageCardHTML).join('\n'),
    'brochure-packages': packagesSorted().map(brochurePackageHTML).join('\n'),
    'delivery-info': deliveryHTML(),
    'enquiry-fields': enquiryFieldsHTML(),
    'delivery-fact': delivery.homeDelivery
        ? '<li><i class="fas fa-truck" aria-hidden="true"></i> Nearby delivery &amp; easy pickup on NH-52</li>'
        : '<li><i class="fas fa-store" aria-hidden="true"></i> Easy pickup on NH-52, Dhodhsar</li>',
    'delivery-why': delivery.homeDelivery
        ? '<div class="why-card"><i class="fas fa-road" aria-hidden="true"></i><h3>Easy to reach</h3><p>Right on NH-52 at Dhodhsar for easy pickup (8 AM – 8 PM), plus delivery to nearby areas.</p></div>'
        : '<div class="why-card"><i class="fas fa-road" aria-hidden="true"></i><h3>Easy to reach</h3><p>Right on NH-52 at Dhodhsar. Stop by, see the plants and take them home (8 AM – 8 PM).</p></div>',
    'since-fact': business.establishedYear ? `<li><i class="fas fa-award" aria-hidden="true"></i> Growing plants since ${business.establishedYear}</li>` : '',
    'contact-details': contactDetailsHTML(),
    'google-rating': googleRatingHTML(),
    'stat-count': String(products.length),
    'map-embed': business.mapEmbedUrl ? `<iframe src="${esc(business.mapEmbedUrl)}" width="600" height="400" style="border:0;" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Map to ${esc(business.name)}"></iframe>` : ''
});

const INCLUDE_RE = /<!-- @include ([\w-]+) -->[\s\S]*?<!-- @end \1 -->/g;
function applyIncludes(html, page, where) {
    const b = blocks(page);
    return html.replace(INCLUDE_RE, (m, name) => {
        if (!(name in b)) { errors.push(`${where}: unknown include block "${name}"`); return m; }
        return `<!-- @include ${name} -->\n${b[name]}\n<!-- @end ${name} -->`;
    });
}

for (const file of ROOT_PAGES) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) { errors.push(`${file}: page is missing`); continue; }
    const html = fs.readFileSync(full, 'utf8');
    const page = (html.match(/<body[^>]*data-page="([\w-]+)"/) || [])[1] || '';
    const out = applyIncludes(html, page, file);
    if (out !== html) fs.writeFileSync(full, out);
}

// ---------------------------------------------------------------------------
// 4. Generated pages
// ---------------------------------------------------------------------------
function pageShell({ title, description, canonical, ogImage, ogType, jsonLd, page, body, scripts, noindex }) {
    return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}<meta property="og:type" content="${ogType || 'website'}">
<meta property="og:site_name" content="${esc(business.name)}">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
${partial('head')}
${jsonLd || ''}
</head>
<body data-page="${page}">
${headerFor(page)}
<main id="main">
${body}
</main>
${partial('footer')}
${scripts || ''}
</body>
</html>
`;
}

function breadcrumbs(items) {
    const html = `<nav class="breadcrumb" aria-label="Breadcrumb"><ol>${items.map((it, i) => i === items.length - 1
        ? `<li aria-current="page">${esc(it.name)}</li>`
        : `<li><a href="${it.url}">${esc(it.name)}</a></li>`).join('')}</ol></nav>`;
    const ld = {
        '@context': 'https://schema.org', '@type': 'BreadcrumbList',
        itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: abs(it.url) }))
    };
    return { html, ld: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` };
}

const SPEC_LABELS = [
    ['plantHeight', 'Plant height'], ['plantAge', 'Plant age'], ['potSize', 'Pot / bag size'],
    ['sunlight', 'Sunlight'], ['watering', 'Watering'], ['growingConditions', 'Soil & growing conditions']
];
const SCHEMA_AVAIL = { available: 'InStock', limited: 'LimitedAvailability', out_of_stock: 'OutOfStock', preorder: 'PreOrder' };

function productTitle(p) {
    const base = `${p.name}${p.variety ? ` (${p.variety})` : ''}`;
    return p.category === 'garden-services'
        ? `${base} in Jaipur | ${business.name}`
        : `${base} in Jaipur | Price & Availability | Shri Govindam Nursery`;
}

function productDescription(p) {
    const local = p.localName ? ` (${p.localName})` : '';
    const lead = p.category === 'garden-services'
        ? `${p.name} by Shri Govindam Nursery, Jaipur.`
        : `Buy ${p.name}${p.variety ? ` – ${p.variety}` : ''}${local} from Shri Govindam Nursery, Dhodhsar, Jaipur. ${SG.priceText(p)}.`;
    return SG.truncate(`${lead} ${p.description} Order on WhatsApp.`, 158);
}

const outProducts = path.join(ROOT, 'products');
const outCategories = path.join(ROOT, 'category');
fs.rmSync(outProducts, { recursive: true, force: true });
fs.rmSync(outCategories, { recursive: true, force: true });

for (const p of products) {
    const cat = categoriesOut.find(c => c.slug === p.category);
    const url = SG.productUrl(p);
    const canonical = abs(url);
    const isService = p.category === 'garden-services';
    const crumbs = breadcrumbs([
        { name: 'Home', url: '/' }, { name: 'Shop', url: '/shop.html' },
        { name: cat.name, url: SG.categoryUrl(cat.slug) }, { name: p.name + (p.variety ? ` – ${p.variety}` : ''), url }
    ]);
    const images = p.images.length ? p.images : [''];
    const mainAlt = p.images.length ? `${SG.displayName(p)} at Shri Govindam Nursery, Jaipur` : '';
    const gallery = `<div class="pd-gallery">
        <div class="pd-main-image${p.images.length ? '' : ' is-placeholder'}"><img id="pdMainImage" src="${esc(SG.imageUrl(images[0], 900, CDN))}" alt="${esc(mainAlt)}"${p.images.length ? '' : ' class="is-placeholder"'} width="900" height="900" fetchpriority="high"></div>
        ${p.images.length > 1 ? `<div class="pd-thumbs" role="list">${p.images.map((img, i) => `<button type="button" class="pd-thumb${i === 0 ? ' active' : ''}" data-full="${esc(SG.imageUrl(img, 900, CDN))}" aria-label="Show image ${i + 1}"><img src="${esc(SG.imageUrl(img, 160, CDN))}" alt="" width="80" height="80" loading="lazy"></button>`).join('')}</div>` : ''}
        ${p.images.length ? '' : '<p class="pd-photo-note"><i class="fas fa-camera" aria-hidden="true"></i> Photo coming soon. Ask us on WhatsApp for current photos of this plant.</p>'}
    </div>`;

    const specs = SPEC_LABELS.filter(([k]) => p.specifications[k]).map(([k, label]) => `<tr><th scope="row">${label}</th><td>${esc(p.specifications[k])}</td></tr>`).join('');
    const availability = SG.availabilityHTML(p) || '<span class="avail-note"><i class="fab fa-whatsapp" aria-hidden="true"></i> Check availability on WhatsApp</span>';
    const waHref = WA.waUrl(business.whatsappNumber, WA.buildProductMessage(p, 1, business));
    const shareText = `Have a look at this ${p.name}${p.variety ? ` (${p.variety})` : ''} at Shri Govindam Nursery, Jaipur: ${canonical}`;
    const out = p.availability === 'out_of_stock';
    const related = products.filter(x => x.id !== p.id && SG.inCategory(x, p.category) && x.availability !== 'out_of_stock').slice(0, 4);

    const body = `
<section class="pd-section">
    <div class="container">
        ${crumbs.html}
        <div class="pd-grid">
            ${gallery}
            <div class="pd-info" data-product-id="${esc(p.id)}">
                <p class="pc-cat"><a href="${SG.categoryUrl(cat.slug)}">${esc(cat.name)}</a></p>
                <h1 class="pd-title">${esc(p.name)}</h1>
                ${[p.variety, p.localName].filter(Boolean).length ? `<p class="pd-sub">${[p.variety, p.localName].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
                <div class="pd-avail">${availability}</div>
                <div class="pd-price">${SG.priceHTML(p)}</div>
                ${p.description ? `<p class="pd-desc">${esc(p.description)}</p>` : ''}
                ${p.plantCount ? `<p class="pd-fact"><i class="fas fa-tree" aria-hidden="true"></i> ${p.plantCount} plants in this package</p>` : ''}
                ${p.includes.length ? `<div class="pd-includes"><h2>Includes</h2><div class="package-plants">${p.includes.map(i => `<span class="chip">${esc(i)}</span>`).join('')}</div></div>` : ''}
                ${p.co2EstimateKgPerYear ? `<p class="pd-fact"><i class="fas fa-leaf" aria-hidden="true"></i> Estimated CO₂ absorption: ~${p.co2EstimateKgPerYear.toLocaleString('en-IN')} kg per year once established (approximate; depends on species, soil and care).</p>` : ''}
                ${p.note ? `<p class="pd-fact"><i class="fas fa-handshake" aria-hidden="true"></i> ${esc(p.note)}</p>` : ''}
                ${!isService && !out ? `<div class="pd-qty"><label for="pdQty">Quantity</label>
                    <div class="qty-stepper"><button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button><input id="pdQty" type="number" inputmode="numeric" min="1" max="999" value="1"><button type="button" data-qty-step="1" aria-label="Increase quantity">+</button></div></div>` : ''}
                <div class="pd-actions">
                    ${out ? '' : `<button type="button" class="btn btn-primary" data-add-to-cart="${esc(p.id)}" data-qty-input="pdQty"><i class="fas fa-plus" aria-hidden="true"></i> Add to Enquiry</button>`}
                    <a class="btn btn-wa" id="pdWhatsApp" href="${esc(waHref)}" target="_blank" rel="noopener" data-wa-product="${esc(p.id)}" data-qty-input="pdQty"><i class="fab fa-whatsapp" aria-hidden="true"></i> ${out ? 'Ask on WhatsApp' : (isService ? 'Enquire on WhatsApp' : 'Order on WhatsApp')}</a>
                    <a class="btn btn-outline pd-share" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener" data-share-product="${esc(p.id)}"><i class="fas fa-share-nodes" aria-hidden="true"></i> Share with family</a>
                </div>
                <p class="cart-disclaimer">Prices and availability are subject to confirmation by ${esc(business.name)}.</p>
            </div>
        </div>

        <div class="pd-extra">
            ${specs ? `<div class="pd-panel"><h2>Plant details &amp; care</h2><table class="spec-table">${specs}</table></div>` : ''}
            <div class="pd-panel"><h2>Delivery &amp; pickup</h2>${deliveryHTML(p.deliveryOptions)}</div>
        </div>

        ${related.length ? `<div class="pd-related"><h2>More ${esc(cat.name)}</h2><div class="product-grid">${related.map(x => card(x)).join('\n')}</div></div>` : ''}
    </div>
</section>`;

    const ld = {
        '@context': 'https://schema.org', '@type': isService ? 'Service' : 'Product',
        name: SG.displayName(p),
        description: p.description || undefined,
        url: canonical,
        image: p.images.length ? p.images.map(abs) : undefined,
        category: cat.name,
        brand: isService ? undefined : { '@type': 'Brand', name: business.name },
        provider: isService ? { '@id': business.siteUrl + '/#business' } : undefined,
        offers: SG.hasPrice(p) ? {
            '@type': 'Offer', price: p.price, priceCurrency: 'INR', url: canonical,
            availability: SCHEMA_AVAIL[p.availability] ? `https://schema.org/${SCHEMA_AVAIL[p.availability]}` : undefined,
            seller: { '@id': business.siteUrl + '/#business' }
        } : undefined
    };

    writeFile(path.join(outProducts, p.slug, 'index.html'), pageShell({
        title: productTitle(p),
        description: productDescription(p),
        canonical,
        ogImage: p.images.length ? abs(p.images[0]) : business.siteUrl + '/assets/og-cover.jpg',
        ogType: 'product',
        jsonLd: `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n${crumbs.ld}`,
        page: 'shop',
        body,
        scripts: '<script src="/js/product.js"></script>'
    }));
}

for (const c of categoriesOut) {
    const url = SG.categoryUrl(c.slug);
    const items = SG.sortProducts(products.filter(p => SG.inCategory(p, c.slug) && p.availability !== 'out_of_stock'), 'featured');
    const crumbs = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Shop', url: '/shop.html' }, { name: c.name, url }]);
    const general = WA.waUrl(business.whatsappNumber, WA.buildGeneralMessage('', business).replace('your plants and nursery products', c.name.toLowerCase()));
    const body = `
<section class="page-header page-header-compact">
    <div class="container header-content">
        <h1 class="page-title">${esc(c.name)} in Jaipur</h1>
        <p class="page-subtitle">${esc(c.description || '')}</p>
    </div>
</section>
<section class="shop-section">
    <div class="container">
        ${crumbs.html}
        ${c.intro ? `<p class="category-intro">${esc(c.intro)}</p>` : ''}
        ${items.length ? `<div class="shop-toolbar-lite"><span>${items.length} item${items.length === 1 ? '' : 's'}</span><a class="btn btn-sm btn-outline" href="/shop.html?category=${c.slug}"><i class="fas fa-sliders" aria-hidden="true"></i> Search, filter &amp; sort</a></div>
        <div class="product-grid">${items.map(p => card(p)).join('\n')}</div>`
        : `<div class="empty-state"><i class="fas ${esc(c.icon || 'fa-seedling')}" aria-hidden="true"></i><h2>Coming soon</h2><p>We are adding ${esc(c.name.toLowerCase())} to the website. Ask us on WhatsApp for what is available at the nursery right now.</p><a class="btn btn-wa" href="${esc(general)}" target="_blank" rel="noopener" data-wa-general><i class="fab fa-whatsapp" aria-hidden="true"></i> Ask on WhatsApp</a></div>`}
        <div class="category-more">
            <h2>Browse other categories</h2>
            <div class="category-chips">${categoriesOut.filter(x => x.slug !== c.slug).map(x => `<a class="chip-link" href="${SG.categoryUrl(x.slug)}">${esc(x.name)}</a>`).join('')}</div>
        </div>
    </div>
</section>`;
    const itemList = {
        '@context': 'https://schema.org', '@type': 'ItemList', name: `${c.name} in Jaipur`,
        itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(SG.productUrl(p)), name: SG.displayName(p) }))
    };
    writeFile(path.join(outCategories, c.slug, 'index.html'), pageShell({
        title: `${c.name} in Jaipur | Order on WhatsApp | Shri Govindam Nursery`,
        description: SG.truncate(c.intro || c.description || `${c.name} from Shri Govindam Nursery, Jaipur.`, 158),
        canonical: abs(url),
        ogImage: c.image ? abs(c.image) : business.siteUrl + '/assets/og-cover.jpg',
        jsonLd: `<script type="application/ld+json">${JSON.stringify(itemList)}</script>\n${crumbs.ld}`,
        page: 'shop',
        body,
        noindex: items.length === 0
    }));
}

// ---------------------------------------------------------------------------
// 5. Sitemap
// ---------------------------------------------------------------------------
const today = new Date().toISOString().slice(0, 10);
const urls = [
    ...SITEMAP_PAGES.map(([u, pr, f]) => ({ loc: abs(u), pr, f })),
    ...categoriesOut.filter(c => c.count > 0).map(c => ({ loc: abs(SG.categoryUrl(c.slug)), pr: '0.8', f: 'weekly' })),
    ...products.map(p => ({ loc: abs(SG.productUrl(p)), pr: '0.7', f: 'weekly' }))
];
writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${today}</lastmod><changefreq>${u.f}</changefreq><priority>${u.pr}</priority></url>`).join('\n')}
</urlset>
`);

if (errors.length) {
    console.error('\n✖ Build finished with problems:\n');
    errors.forEach(e => console.error('  • ' + e));
    process.exit(1);
}

console.log(`✔ Built ${products.length} products, ${categoriesOut.length} categories, ${urls.length} sitemap URLs${CDN ? ' (Netlify image CDN on)' : ''}.`);
