#!/usr/bin/env node
/**
 * Shri Govindam Nursery and Farms – static site build (Node built-ins only, no npm install).
 *
 * Run locally:  node scripts/build.mjs
 * On Netlify:   runs automatically (see netlify.toml).
 *
 * 1. Reads and validates content/products/**.json and content/settings/*.json.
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
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { qrSVG } from './qr.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const SG = require('../js/catalog-utils.js');
const WA = require('../js/whatsapp.js');

const CDN = process.env.NETLIFY === 'true';
const AVAILABILITY_VALUES = ['available', 'limited', 'out_of_stock', 'preorder'];
const COMBO = 'combo-packages';
const SERVICE = 'garden-services';
const ROOT_PAGES = ['index.html', 'shop.html', 'cart.html', 'combos.html', 'gallery.html', 'carbon.html', 'contact.html', '404.html', 'assets/brochure.html'];
const SITEMAP_PAGES = [
    ['/', '1.0', 'weekly'], ['/shop.html', '0.9', 'daily'], ['/combos.html', '0.8', 'weekly'],
    ['/carbon.html', '0.8', 'monthly'], ['/contact.html', '0.7', 'monthly'], ['/gallery.html', '0.6', 'monthly']
];

const errors = [];
const esc = SG.esc;
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/');

function readJSON(file, optional) {
    if (optional && !fs.existsSync(file)) return null;
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
        errors.push(`${rel(file)}: is not valid JSON (${e.message})`);
        return null;
    }
}

function writeFile(file, content) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, file.endsWith('.html') ? versionAssets(content) : content);
}

// Cache-busting: /css/x.css and /js/x.js get ?v=<content hash>. Browsers cache these files for
// an hour, so without a new URL a visitor could get new HTML with yesterday's CSS after a deploy.
const assetHashes = new Map();
function assetVersion(url) {
    if (!assetHashes.has(url)) {
        const file = path.join(ROOT, url.replace(/^\//, ''));
        assetHashes.set(url, fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 8) : '');
    }
    return assetHashes.get(url);
}
function versionAssets(html) {
    return html.replace(/(\s(?:href|src)=")(\/(?:css|js)\/[\w./-]+\.(?:css|js))(?:\?v=[\w]*)?"/g, (m, attr, url) => {
        const v = assetVersion(url);
        return v ? `${attr}${url}?v=${v}"` : `${attr}${url}"`;
    });
}

/** All .json files in a folder and its sub-folders (content/products/plants, /combos, /services …). */
function jsonFilesIn(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
        const full = path.join(dir, d.name);
        if (d.isDirectory()) return jsonFilesIn(full);
        return d.name.endsWith('.json') ? [full] : [];
    }).sort();
}

// ---------------------------------------------------------------------------
// 1. Load & validate content
// ---------------------------------------------------------------------------
const business = readJSON(path.join(ROOT, 'content/settings/business.json')) || {};
const categoriesFile = readJSON(path.join(ROOT, 'content/settings/categories.json')) || {};
const faqFile = readJSON(path.join(ROOT, 'content/settings/faq.json')) || {};
const home = readJSON(path.join(ROOT, 'content/settings/home.json'), true) || {};
const co2 = readJSON(path.join(ROOT, 'content/settings/co2.json'), true) || {};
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

// CO₂ settings (used by the CO₂ page calculators and the home page teaser)
const num = (v, d) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : d);
co2.averageKgPerTree = num(Number(co2.averageKgPerTree), 22);
co2.factors = Object.assign({
    electricityKgPerKwh: 0.72, petrolCarKgPerKm: 0.17, dieselCarKgPerKm: 0.19, cngCarKgPerKm: 0.13, twoWheelerKgPerKm: 0.05,
    lpgKgPerDomesticCylinder: 42.3, lpgKgPerCommercialCylinder: 56.6, dieselKgPerLitre: 2.68,
    domesticFlightKgPerTrip: 160, internationalFlightKgPerTrip: 600
}, co2.factors || {});
Object.keys(co2.factors).forEach(k => {
    const v = Number(co2.factors[k]);
    if (!isFinite(v) || v < 0) errors.push(`content/settings/co2.json: factor "${k}" must be a positive number`);
    co2.factors[k] = v;
});
co2.species = (Array.isArray(co2.species) ? co2.species : []).filter(s => s && s.name && Number(s.kg) > 0).map(s => ({ name: String(s.name), kg: Number(s.kg), group: String(s.group || 'Trees') }));
co2.suggestedMix = Array.isArray(co2.suggestedMix) ? co2.suggestedMix.filter(n => co2.species.some(s => s.name === n)) : [];
co2.plantationOptions = Array.isArray(co2.plantationOptions) ? co2.plantationOptions.filter(o => o && o.title) : [];
co2.sources = Array.isArray(co2.sources) ? co2.sources.filter(s => s && s.label) : [];
co2.faqs = Array.isArray(co2.faqs) ? co2.faqs.filter(f => f && f.question && f.answer) : [];

const toNumberOrNull = (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return isFinite(n) ? n : NaN;
};
const toStr = (v) => (v === null || v === undefined) ? '' : String(v).trim();

const productDir = path.join(ROOT, 'content/products');
const products = [];
const productFile = new Map(); // id -> source file, for sitemap dates
const seenIds = new Set();
for (const file of jsonFilesIn(productDir)) {
    const raw = readJSON(file);
    if (!raw) continue;
    const where = rel(file);
    const slug = toStr(raw.slug) || path.basename(file).replace(/\.json$/, '');
    const spec = raw.specifications || {};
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
            plantHeight: toStr(spec.plantHeight),
            plantAge: toStr(spec.plantAge),
            potSize: toStr(spec.potSize),
            sunlight: toStr(spec.sunlight),
            watering: toStr(spec.watering),
            growingConditions: toStr(spec.growingConditions)
        },
        co2KgPerYear: toNumberOrNull(raw.co2KgPerYear),
        includes: Array.isArray(raw.includes) ? raw.includes.map(i => toStr(typeof i === 'object' && i ? i.plant : i)).filter(Boolean) : [],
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
    // Admin sections write to their own folder: combos/ and services/ hold only those categories.
    const folder = path.basename(path.dirname(file));
    const FOLDER_CATEGORY = { combos: 'combo-packages', services: 'garden-services' };
    if (FOLDER_CATEGORY[folder] && p.category !== FOLDER_CATEGORY[folder]) errors.push(`${where}: items in content/products/${folder}/ must have category "${FOLDER_CATEGORY[folder]}" (found "${p.category}")`);
    if (folder === 'plants' && Object.values(FOLDER_CATEGORY).includes(p.category)) errors.push(`${where}: "${p.category}" items belong in content/products/${p.category === 'combo-packages' ? 'combos' : 'services'}/, not plants/`);
    if (!categorySlugs.has(p.category)) errors.push(`${where}: category "${p.category}" does not exist. Use one of: ${[...categorySlugs].join(', ')}`);
    p.alsoIn.forEach(s => { if (!categorySlugs.has(s)) errors.push(`${where}: alsoIn category "${s}" does not exist`); });
    if (p.availability && !AVAILABILITY_VALUES.includes(p.availability)) errors.push(`${where}: availability "${p.availability}" must be one of ${AVAILABILITY_VALUES.join(', ')} (or empty)`);
    for (const k of ['price', 'originalPrice', 'plantCount', 'co2EstimateKgPerYear', 'co2KgPerYear']) {
        if (Number.isNaN(p[k]) || (typeof p[k] === 'number' && p[k] < 0)) errors.push(`${where}: "${k}" must be a positive number or empty`);
    }
    p.images.forEach(img => {
        if (/^https?:\/\//.test(img)) return;
        if (!fs.existsSync(path.join(ROOT, img.replace(/^\//, '')))) errors.push(`${where}: image "${img}" was not found in the site files`);
    });
    if (p.published) { products.push(p); productFile.set(p.id, where); }
}
products.sort((a, b) => a.slug.localeCompare(b.slug));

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
    business,
    categories: categoriesOut,
    co2: { averageKgPerTree: co2.averageKgPerTree, factors: co2.factors, species: co2.species, suggestedMix: co2.suggestedMix },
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
    logoSub: business.establishedYear ? `Nursery & Farms · Since ${business.establishedYear}` : 'Nursery & Farms · Jaipur',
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

function announceHTML() {
    const a = home.announcement || {};
    if (!a.enabled || !toStr(a.text)) return '';
    const id = Buffer.from(toStr(a.text)).toString('base64').slice(0, 16);
    const link = toStr(a.link) && toStr(a.linkText) ? ` <a href="${esc(a.link)}">${esc(a.linkText)}</a>` : '';
    return `<div class="announce" data-id="${esc(id)}" role="region" aria-label="Announcement"><i class="fas fa-seedling" aria-hidden="true"></i>${esc(a.text)}${link}<button type="button" class="announce-close" aria-label="Dismiss announcement"><i class="fas fa-xmark" aria-hidden="true"></i></button></div>`;
}

function headerFor(page) {
    return partial('header')
        .replace('{{@announce}}', announceHTML())
        .replace(new RegExp(`class="nav-link([^"]*)" data-nav="${page}"`), `class="nav-link$1 active" aria-current="page" data-nav="${page}"`);
}

function footerFor(page) {
    return partial('footer').replace(new RegExp(`class="tab([^"]*)" data-tab="${page}"`), `class="tab$1 active" aria-current="page" data-tab="${page}"`);
}

const cardOpts = { categories: categoriesOut, cdn: CDN, business };
const card = (p, extra) => SG.productCardHTML(p, Object.assign({}, cardOpts, extra));
const isShopItem = (p) => p.category !== COMBO && p.category !== SERVICE;
const shopItems = products.filter(isShopItem);
const combos = products.filter(p => p.category === COMBO);
const services = products.filter(p => p.category === SERVICE);
const abs = (u) => /^https?:/.test(u) ? u : business.siteUrl + u;
const inr = (n) => Number(n).toLocaleString('en-IN');

function businessJsonLd() {
    const data = {
        '@context': 'https://schema.org',
        '@type': 'GardenStore',
        '@id': business.siteUrl + '/#business',
        name: business.name,
        alternateName: ['Shri Govindam Nursery', 'Shree Govindam Nursery and Farms'],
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

function faqJsonLd(list) {
    if (!list.length) return '';
    return `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: list.map(f => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } }))
    })}</script>`;
}

function faqListHTML(list) {
    return list.map(f => `<details class="faq-item"><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('\n');
}
const homeFaqs = faqs.slice(0, Math.max(1, Number(home.homeFaqCount) || 4));

const DELIVERY_ICONS = { jaipur: 'fa-truck', pickup: 'fa-store', other: 'fa-box' };
function deliveryHTML(optionIds) {
    // A product can opt out of Jaipur delivery (e.g. large trees); pickup and "ask us" always show.
    const opts = delivery.options.filter(o => !optionIds || o.id !== 'jaipur' || optionIds.includes('jaipur'));
    return `<ul class="delivery-list">${opts.map(o => `<li><i class="fas ${DELIVERY_ICONS[o.id] || 'fa-circle-check'}" aria-hidden="true"></i><div><strong>${esc(o.label)}</strong><span>${esc(o.description)}</span></div></li>`).join('')}</ul>
${delivery.homeDelivery ? `<p class="delivery-note"><i class="fas fa-circle-info" aria-hidden="true"></i> ${esc(tokens.deliveryNote)}</p>` : ''}`;
}

/** Combo card used on the home page and the Combos page. */
function comboCardHTML(p) {
    const wa = WA.waUrl(business.whatsappNumber, WA.buildProductMessage(p, 1, business));
    const shown = p.includes.slice(0, 5);
    const more = p.includes.length - shown.length;
    return `<article class="combo-card${p.featured ? ' is-featured' : ''}" data-product-id="${esc(p.id)}">
    <div class="combo-top">
        <span class="combo-icon" aria-hidden="true"><i class="fas fa-gift"></i></span>
        <div class="combo-badges">
            ${p.featured ? '<span class="badge badge-accent"><i class="fas fa-star" aria-hidden="true"></i> Our pick</span>' : ''}
            ${p.plantCount ? `<span class="badge badge-green"><i class="fas fa-seedling" aria-hidden="true"></i> ${inr(p.plantCount)} plants</span>` : ''}
        </div>
    </div>
    <h3 class="combo-title"><a href="${SG.productUrl(p)}">${esc(p.name)}</a></h3>
    ${p.description ? `<p class="combo-desc">${esc(p.description)}</p>` : ''}
    ${shown.length ? `<ul class="combo-includes" aria-label="Includes">${shown.map(i => `<li>${esc(i)}</li>`).join('')}${more > 0 ? `<li class="more">+${more} more</li>` : ''}</ul>` : ''}
    ${p.note ? `<p class="combo-note"><i class="fas fa-handshake" aria-hidden="true"></i> ${esc(p.note)}</p>` : ''}
    <div class="combo-foot">
        <div class="combo-price">${SG.priceHTML(p)}</div>
        ${p.co2EstimateKgPerYear ? `<span class="badge badge-co2" title="Estimated once the plants are established"><i class="fas fa-leaf" aria-hidden="true"></i> ~${inr(p.co2EstimateKgPerYear)} kg CO₂/yr</span>` : ''}
    </div>
    <div class="combo-actions">
        <button type="button" class="btn btn-primary btn-sm" data-add-to-cart="${esc(p.id)}"><i class="fas fa-plus" aria-hidden="true"></i> <span data-label>Add to Enquiry</span></button>
        <a href="${esc(wa)}" target="_blank" rel="noopener" class="btn btn-wa btn-sm btn-icon" data-wa-product="${esc(p.id)}" aria-label="Order ${esc(p.name)} on WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i></a>
        ${p.includes.length && p.plantCount && p.plantCount <= 100 ? `<a href="/combos.html?customise=${esc(p.slug)}#build" class="btn btn-ghost btn-sm combo-customise" data-customise="${esc(p.id)}"><i class="fas fa-sliders" aria-hidden="true"></i> Customise</a>` : ''}
    </div>
</article>`;
}

// ---- Brochure (assets/brochure.html → assets/brochure.pdf) ----
function brochurePackageHTML(p) {
    const shown = p.includes.slice(0, 5);
    const more = p.includes.length - shown.length;
    return `<article class="b-combo">
    <header><h3>${esc(p.name)}</h3><p class="b-price">${esc(SG.priceText(p))}</p></header>
    <p class="b-meta">${p.plantCount ? `<span><i class="fas fa-seedling"></i> ${p.plantCount} plants</span>` : ''}${p.co2EstimateKgPerYear ? `<span><i class="fas fa-leaf"></i> ~${inr(p.co2EstimateKgPerYear)} kg CO₂/yr</span>` : ''}</p>
    <p class="b-desc">${esc(p.description)}</p>
    ${shown.length ? `<p class="b-tags">${shown.map(i => `<span>${esc(i)}</span>`).join('')}${more > 0 ? `<span class="b-more">+${more} more</span>` : ''}</p>` : ''}
</article>`;
}

function brochureCategoriesHTML() {
    const HI = { 'fruit-plants': 'फलदार पौधे', 'flowering-plants': 'फूलों के पौधे', 'indoor-plants': 'इनडोर पौधे', 'outdoor-plants': 'आउटडोर पौधे', 'medicinal-plants': 'औषधीय पौधे', 'decorative-plants': 'सजावटी पौधे', 'vegetable-plants': 'सब्ज़ियों के पौधे', 'timber-shade-trees': 'छायादार व इमारती पेड़', 'seeds': 'बीज', 'pots-planters': 'गमले', 'soil-fertilisers': 'मिट्टी व खाद', 'gardening-accessories': 'बागवानी औज़ार' };
    return categoriesOut.filter(c => c.count > 0 && c.slug !== COMBO && c.slug !== SERVICE).map(c => {
        const names = [...new Set(SG.sortProducts(shopItems.filter(p => SG.inCategory(p, c.slug)), 'featured')
            .map(p => p.name.replace(/\s+(Plant|Tree)$/i, '')))].slice(0, 4);
        return `<div class="b-cat"><span class="b-cat-icon"><i class="fas ${esc(c.icon || 'fa-seedling')}"></i></span><div><h4>${esc(c.name)}${HI[c.slug] ? ` <small lang="hi">${HI[c.slug]}</small>` : ''}</h4><p>${names.map(esc).join(' · ')}</p></div></div>`;
    }).join('\n');
}

function brochureServicesHTML() {
    const ICONS = { 'garden-setup': 'fa-house-chimney-window', 'orchard-setup': 'fa-tractor', 'plant-consultation': 'fa-comments', 'soil-assessment': 'fa-flask', 'tree-csr-plantation': 'fa-people-group' };
    return services.map(p => `<li><i class="fas ${ICONS[p.slug] || 'fa-person-digging'}"></i><div><strong>${esc(p.name)}</strong><span>${esc(p.description.split(/(?<=\.)\s/)[0])}</span></div></li>`).join('\n');
}

function brochureContactHTML() {
    const a = business.address || {};
    return `<li><i class="fas fa-location-dot"></i><span><strong>${esc(business.landmark || 'Dhodhsar, Jaipur')}</strong><br>${esc(a.display || '')}</span></li>
<li><i class="fas fa-clock"></i><span>${esc(tokens.hoursSales)}<br>${esc(tokens.hoursSupport)}</span></li>
<li><i class="fas fa-phone"></i><span><strong>${esc(tokens.phone)}</strong> (call &amp; WhatsApp)</span></li>
${tokens.email ? `<li><i class="fas fa-envelope"></i><span>${esc(tokens.email)}</span></li>` : ''}
<li><i class="fas fa-globe"></i><span>${esc(business.siteUrl.replace(/^https?:\/\//, ''))}</span></li>`;
}

const QR_WA_TEXT = `https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(`Hello ${business.name}, I saw your brochure and would like to know more.`)}`;
const QR_SITE_TEXT = business.siteUrl + '/';
const qrWa = qrSVG(QR_WA_TEXT, { title: 'Scan to chat on WhatsApp' });
const qrSite = qrSVG(QR_SITE_TEXT, { title: 'Scan to see all plants' });
// Also saved as files, for printing on banners, visiting cards or the nursery board.
writeFile(path.join(ROOT, 'assets/qr-whatsapp.svg'), qrWa);
writeFile(path.join(ROOT, 'assets/qr-website.svg'), qrSite);

const combosSorted = () => SG.sortProducts(combos, 'featured');

function contactDetailsHTML() {
    const rows = [
        ['fa-location-dot', 'Address', `${esc(business.name)}<br>${esc(tokens.address)}${business.landmark ? `<br><strong>${esc(business.landmark)}</strong>` : ''}`],
        ['fa-clock', 'Timings', `${esc(tokens.hoursSales)}<br>${esc(tokens.hoursSupport)}`],
        ['fa-phone', 'Phone &amp; WhatsApp', `<a href="tel:${esc(tokens.phoneRaw)}">${esc(tokens.phone)}</a><br><a href="mailto:${esc(tokens.email)}">${esc(tokens.email)}</a>`],
        [delivery.homeDelivery ? 'fa-truck' : 'fa-store', delivery.homeDelivery ? 'Delivery &amp; pickup' : 'Pickup',
            esc(delivery.homeDelivery ? 'Nearby delivery available. ' + tokens.deliveryNote + (business.landmark ? ' Pickup: ' + business.landmark + '.' : '') : tokens.deliveryNote)]
    ];
    return `<ul class="contact-details">${rows.map(([icon, h, body]) => `<li><span class="detail-icon"><i class="fas ${icon}" aria-hidden="true"></i></span><div><h3>${h}</h3><p>${body}</p></div></li>`).join('')}</ul>`;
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

function heroCopyHTML() {
    const h = home.hero || {};
    return `<p class="eyebrow hero-kicker"><i class="fas fa-location-dot" aria-hidden="true"></i> ${esc(h.kicker || 'Plant nursery in Dhodhsar, Jaipur')}</p>
<h1 class="hero-title">${esc(h.title || 'Bring Nature Home with Shri Govindam Nursery and Farms')}</h1>
<p class="hero-lead">${esc(h.subtitle || 'Explore a wide collection of healthy fruit plants, flowering plants, indoor plants, medicinal plants, and gardening essentials.')}</p>`;
}

function trustChipsHTML() {
    const chips = [];
    if (business.establishedYear) chips.push(['fas fa-award', `Since ${business.establishedYear}`]);
    chips.push(['fas fa-road', business.landmarkShort || 'Easy pickup']);
    chips.push(['fas fa-clock', 'Open 8 AM – 8 PM']);
    chips.push(['fab fa-whatsapp', 'WhatsApp 24×7']);
    if (delivery.homeDelivery) chips.push(['fas fa-truck', 'Nearby delivery']);
    const g = business.googleReviews || {};
    if (g.rating && g.count) chips.push(['fab fa-google', `${g.rating}★ on Google (${g.count})`]);
    return chips.map(([icon, text]) => `<li><i class="${icon}" aria-hidden="true"></i> ${esc(text)}</li>`).join('');
}

function needTilesHTML() {
    const tiles = (Array.isArray(home.needTiles) ? home.needTiles : []).filter(t => t && t.enabled !== false && t.title && t.link);
    return tiles.map((t, i) => `<a class="need-tile${i === 0 ? ' need-tile-lg' : ''}" href="${esc(t.link)}">
    ${t.image ? `<img src="${esc(t.image)}" alt="" loading="lazy" decoding="async" width="800" height="600">` : ''}
    <span class="need-tile-body">
        <span class="need-tile-icon"><i class="fas ${esc(t.icon || 'fa-seedling')}" aria-hidden="true"></i></span>
        <span class="need-tile-title">${esc(t.title)}</span>
        ${t.subtitle ? `<span class="need-tile-sub">${esc(t.subtitle)}</span>` : ''}
        <span class="need-tile-go" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
    </span>
</a>`).join('\n');
}

function co2OptionsHTML() {
    return co2.plantationOptions.map(o => {
        const text = [`Hello ${business.name},`, '', o.message || `I would like to plan: ${o.title}.`, '', 'Location: ', 'Number of trees (approx.): ', '', 'Please share the options and charges.', '', 'Thank you.'].join('\n');
        return `<article class="option-card">
    <span class="card-icon"><i class="fas ${esc(o.icon || 'fa-tree')}" aria-hidden="true"></i></span>
    <h3>${esc(o.title)}</h3>
    <p>${esc(o.text || '')}</p>
    <a class="link-arrow" href="${esc(WA.waUrl(business.whatsappNumber, text))}" target="_blank" rel="noopener" data-wa-plain><i class="fab fa-whatsapp" aria-hidden="true"></i> Plan on WhatsApp <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
</article>`;
    }).join('\n');
}

function co2SpeciesHTML() {
    const groups = [...new Set(co2.species.map(s => s.group))];
    const max = Math.max(30, ...co2.species.map(s => s.kg));
    return groups.map(g => `<div class="species-group"><h3>${esc(g)}</h3><ul>${co2.species.filter(s => s.group === g).sort((a, b) => b.kg - a.kg)
        .map(s => `<li><span class="species-name">${esc(s.name)}</span><span class="species-bar" style="--w:${Math.round(s.kg / max * 100)}%"></span><strong>${s.kg} kg</strong></li>`).join('')}</ul></div>`).join('');
}

function co2SourcesHTML() {
    const f = co2.factors;
    const rows = [
        ['Grid electricity', `${f.electricityKgPerKwh} kg CO₂ per kWh (unit)`],
        ['Petrol car', `${f.petrolCarKgPerKm} kg per km`],
        ['Diesel car', `${f.dieselCarKgPerKm} kg per km`],
        ['CNG car', `${f.cngCarKgPerKm} kg per km`],
        ['Two-wheeler', `${f.twoWheelerKgPerKm} kg per km`],
        ['LPG (14.2 kg domestic cylinder)', `${f.lpgKgPerDomesticCylinder} kg per cylinder`],
        ['LPG (19 kg commercial cylinder)', `${f.lpgKgPerCommercialCylinder} kg per cylinder`],
        ['Diesel (generator)', `${f.dieselKgPerLitre} kg per litre`],
        ['Domestic flight (one way)', `${f.domesticFlightKgPerTrip} kg per trip`],
        ['International flight (one way)', `${f.internationalFlightKgPerTrip} kg per trip`],
        ['One mature tree', `about ${co2.averageKgPerTree} kg absorbed per year`]
    ];
    return `<div class="table-scroll"><table class="spec-table factor-table"><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')}</tbody></table></div>
${co2.treeNote ? `<p class="muted small-note">${esc(co2.treeNote)}</p>` : ''}
${co2.sources.length ? `<h3 class="sources-title">Sources</h3><ul class="sources-list">${co2.sources.map(s => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label)}</li>`).join('')}</ul>` : ''}`;
}

const blocks = (page) => ({
    head: partial('head'),
    header: headerFor(page),
    footer: footerFor(page),
    'jsonld-business': businessJsonLd(),
    // Site name in Google results; alternate spellings people search for.
    'jsonld-website': `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org', '@type': 'WebSite', '@id': business.siteUrl + '/#website',
        name: business.name, alternateName: ['Shri Govindam Nursery', 'Shree Govindam Nursery and Farms', 'Shree Govindam Nursery', 'Govindam Nursery Jaipur'],
        url: business.siteUrl + '/', inLanguage: 'en-IN', publisher: { '@id': business.siteUrl + '/#business' }
    })}</script>`,
    'jsonld-faq': faqJsonLd(faqs),
    'jsonld-faq-home': faqJsonLd(homeFaqs),
    'jsonld-co2-faq': faqJsonLd(co2.faqs),
    'faq-list': faqListHTML(faqs),
    'faq-home': faqListHTML(homeFaqs),
    'co2-faq-list': faqListHTML(co2.faqs),
    'hero-copy': heroCopyHTML(),
    'trust-chips': trustChipsHTML(),
    'need-tiles': needTilesHTML(),
    'category-grid': categoriesOut.map(c => SG.categoryCardHTML(c, c.count)).join('\n'),
    // Home page: one compact row of categories that have products (the Plants page lists all).
    'category-chips': categoriesOut.filter(c => c.count > 0).map(c => `<a class="cat-chip" href="${SG.categoryUrl(c.slug)}"><i class="fas ${SG.esc(c.icon || 'fa-seedling')}" aria-hidden="true"></i><span>${SG.esc(c.name)}</span><small>${c.count}</small></a>`).join('\n'),
    'featured-grid': shopItems.filter(p => p.featured && p.availability !== 'out_of_stock').slice(0, 10).map(p => card(p, { showWhatsApp: true })).join('\n'),
    'featured-packages': combosSorted().slice(0, 3).map(comboCardHTML).join('\n'),
    'shop-grid': SG.sortProducts(shopItems.filter(p => p.availability !== 'out_of_stock'), 'featured').map(p => card(p)).join('\n'),
    'combos-grid': combosSorted().map(comboCardHTML).join('\n'),
    'combo-count': String(combos.length),
    'brochure-packages': combosSorted().map(brochurePackageHTML).join('\n'),
    'brochure-categories': brochureCategoriesHTML(),
    'brochure-services': brochureServicesHTML(),
    'brochure-contact': brochureContactHTML(),
    'brochure-qr-wa': qrWa.trim(),
    'brochure-qr-site': qrSite.trim(),
    'brochure-year': String(new Date().getFullYear()),
    'delivery-info': deliveryHTML(),
    'enquiry-fields': enquiryFieldsHTML(),
    'delivery-fact': delivery.homeDelivery
        ? '<li><i class="fas fa-truck" aria-hidden="true"></i> Nearby delivery &amp; easy pickup on NH-52</li>'
        : '<li><i class="fas fa-store" aria-hidden="true"></i> Easy pickup on NH-52, Dhodhsar</li>',
    'delivery-why': delivery.homeDelivery
        ? '<div class="why-card"><span class="card-icon"><i class="fas fa-road" aria-hidden="true"></i></span><h3>Easy to reach</h3><p>Right on NH-52 at Dhodhsar for easy pickup (8 AM – 8 PM), plus delivery to nearby areas.</p></div>'
        : '<div class="why-card"><span class="card-icon"><i class="fas fa-road" aria-hidden="true"></i></span><h3>Easy to reach</h3><p>Right on NH-52 at Dhodhsar. Stop by, see the plants and take them home (8 AM – 8 PM).</p></div>',
    'since-fact': business.establishedYear ? `<li><i class="fas fa-award" aria-hidden="true"></i> Growing plants since ${business.establishedYear}</li>` : '',
    'since-years': business.establishedYear ? String(new Date().getFullYear() - business.establishedYear) : '',
    'contact-details': contactDetailsHTML(),
    'google-rating': googleRatingHTML(),
    'stat-count': String(products.length),
    'plant-count': String(shopItems.length),
    'co2-tree-kg': String(co2.averageKgPerTree),
    'co2-grid-factor': String(co2.factors.electricityKgPerKwh),
    'co2-options': co2OptionsHTML(),
    'co2-species': co2SpeciesHTML(),
    'co2-sources': co2SourcesHTML(),
    'services-grid': services.map(p => card(p)).join('\n'),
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
    const out = versionAssets(applyIncludes(html, page, file));
    if (out !== html) fs.writeFileSync(full, out);
}

// ---------------------------------------------------------------------------
// 4. Generated pages
// ---------------------------------------------------------------------------
function pageShell({ title, description, canonical, ogImage, ogType, jsonLd, page, body, scripts, noindex, bodyClass }) {
    return `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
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
<body data-page="${page}"${bodyClass ? ` class="${bodyClass}"` : ''}>
${headerFor(page)}
<main id="main">
${body}
</main>
${footerFor(page)}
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
    ['plantHeight', 'Plant height', 'fa-ruler-vertical'], ['plantAge', 'Plant age', 'fa-calendar'], ['potSize', 'Pot / bag size', 'fa-box-open'],
    ['sunlight', 'Sunlight', 'fa-sun'], ['watering', 'Watering', 'fa-droplet'], ['growingConditions', 'Soil & growing conditions', 'fa-mountain-sun']
];
const SCHEMA_AVAIL = { available: 'InStock', limited: 'LimitedAvailability', out_of_stock: 'OutOfStock', preorder: 'PreOrder' };

// Google shows about 60 characters of a title: use the first candidate that fits.
function fitTitle(candidates, max = 60) {
    return candidates.find(t => t.length <= max) || candidates[candidates.length - 1];
}

function productTitle(p) {
    const base = `${p.name}${p.variety ? ` (${p.variety})` : ''}`;
    const local = p.localName && !base.toLowerCase().includes(p.localName.toLowerCase()) ? `, ${p.localName}` : '';
    if (p.category === SERVICE) return fitTitle([`${base} in Jaipur | Shri Govindam Nursery`, `${base} in Jaipur | Shri Govindam`, `${base} | Jaipur`, base]);
    if (p.category === COMBO) return fitTitle([`${base} | Plant Combo, Jaipur | Shri Govindam`, `${base} | Plant Combo | Shri Govindam`, `${base} | Plant Combo`, base]);
    return fitTitle([
        `${base}${local} in Jaipur | Shri Govindam Nursery`,
        `${base}${local} in Jaipur | Shri Govindam`,
        `${base} in Jaipur | Shri Govindam Nursery`,
        `${base} in Jaipur | Shri Govindam`,
        `${base} | Shri Govindam`,
        base
    ]);
}

function productDescription(p) {
    const local = p.localName ? ` (${p.localName})` : '';
    const lead = p.category === SERVICE
        ? `${p.name} by Shri Govindam Nursery, Jaipur.`
        : `Buy ${p.name}${p.variety ? ` – ${p.variety}` : ''}${local} from Shri Govindam Nursery, Dhodhsar, Jaipur. ${SG.priceText(p)}.`;
    return SG.truncate(`${lead} ${p.description} Order on WhatsApp.`, 158);
}

const baseName = (p) => SG.normalize(p.name.replace(/\b(plant|tree|sapling)s?\b/gi, '')).trim();

/** Combos whose contents mention this plant (e.g. "Mango" for Mango – Amrapali). */
function combosWith(p) {
    const key = baseName(p).split(' ')[0];
    if (!key || key.length < 3) return [];
    return combos.filter(c => c.includes.some(i => SG.normalize(i).split(' ').includes(key)));
}

const outProducts = path.join(ROOT, 'products');
const outCategories = path.join(ROOT, 'category');
fs.rmSync(outProducts, { recursive: true, force: true });
fs.rmSync(outCategories, { recursive: true, force: true });

let rowId = 0;
function rowHTML(title, items, opts) {
    if (!items.length) return '';
    const id = 'row-' + (++rowId);
    return `<section class="pd-row" aria-labelledby="${id}" data-carousel>
    <div class="section-head"><div><h2 id="${id}">${title}</h2></div>
        <div class="carousel-nav"><button type="button" class="carousel-btn" data-carousel-prev aria-label="Previous"><i class="fas fa-chevron-left" aria-hidden="true"></i></button><button type="button" class="carousel-btn" data-carousel-next aria-label="Next"><i class="fas fa-chevron-right" aria-hidden="true"></i></button></div>
    </div>
    <div class="carousel-track">${items.map(x => (opts && opts.combo) ? comboCardHTML(x) : card(x)).join('\n')}</div>
</section>`;
}

for (const p of products) {
    rowId = 0;
    const cat = categoriesOut.find(c => c.slug === p.category);
    const url = SG.productUrl(p);
    const canonical = abs(url);
    const isService = p.category === SERVICE;
    const isCombo = p.category === COMBO;
    const page = isCombo ? 'combos' : (isService ? 'carbon' : 'shop');
    const crumbs = breadcrumbs([
        { name: 'Home', url: '/' },
        isCombo ? { name: 'Combos', url: '/combos.html' } : { name: 'Plants', url: '/shop.html' },
        ...(isCombo ? [] : [{ name: cat.name, url: SG.categoryUrl(cat.slug) }]),
        { name: p.name + (p.variety ? ` – ${p.variety}` : ''), url }
    ]);
    const images = p.images.length ? p.images : [''];
    const altFor = (i) => p.images.length ? `${SG.displayName(p)} at Shri Govindam Nursery, Jaipur${i ? ` (photo ${i + 1})` : ''}` : '';
    const gallery = `<div class="pd-gallery" data-gallery>
        <div class="pd-stage">
            <div class="pd-slides" tabindex="0" aria-label="Product photos">
                ${images.map((img, i) => `<figure class="pd-slide${p.images.length ? '' : ' is-placeholder'}"><img${i === 0 ? ' id="pdMainImage"' : ''} src="${esc(SG.imageUrl(img, 900, CDN))}" alt="${esc(altFor(i))}"${p.images.length ? ` data-full="${esc(SG.imageUrl(img, 1600, CDN))}"` : ' class="is-placeholder"'} width="900" height="900"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy"'}></figure>`).join('')}
            </div>
            ${p.images.length ? '<button type="button" class="pd-zoom" data-lightbox-open aria-label="View photo full screen"><i class="fas fa-expand" aria-hidden="true"></i></button>' : ''}
            ${p.images.length > 1 ? `<div class="pd-dots" aria-hidden="true">${p.images.map((_, i) => `<span${i === 0 ? ' class="active"' : ''}></span>`).join('')}</div>` : ''}
            ${SG.availabilityHTML(p)}
        </div>
        ${p.images.length > 1 ? `<div class="pd-thumbs">${p.images.map((img, i) => `<button type="button" class="pd-thumb${i === 0 ? ' active' : ''}" data-index="${i}" aria-label="Show photo ${i + 1}"><img src="${esc(SG.imageUrl(img, 160, CDN))}" alt="" width="80" height="80" loading="lazy"></button>`).join('')}</div>` : ''}
        ${p.images.length ? '' : '<p class="pd-photo-note"><i class="fas fa-camera" aria-hidden="true"></i> Photo coming soon. Ask us on WhatsApp for current photos of this plant.</p>'}
    </div>`;

    const co2kg = p.co2KgPerYear || p.co2EstimateKgPerYear;
    const highlights = [
        ...SPEC_LABELS.filter(([k]) => p.specifications[k]).map(([k, label, icon]) => [icon, label, p.specifications[k]]),
        ...(p.plantCount ? [['fa-seedling', 'Plants in this pack', inr(p.plantCount)]] : []),
        ...(co2kg ? [['fa-leaf', 'Estimated CO₂ absorption', `~${inr(co2kg)} kg per year once ${isCombo ? 'established' : 'mature'}`]] : [])
    ];
    const specs = SPEC_LABELS.filter(([k]) => p.specifications[k]).map(([k, label]) => `<tr><th scope="row">${label}</th><td>${esc(p.specifications[k])}</td></tr>`).join('');
    const availText = SG.availabilityHTML(p) || '<span class="avail-note"><i class="fab fa-whatsapp" aria-hidden="true"></i> Check availability on WhatsApp</span>';
    const waHref = WA.waUrl(business.whatsappNumber, WA.buildProductMessage(p, 1, business));
    const shareText = `Have a look at this ${p.name}${p.variety ? ` (${p.variety})` : ''} at Shri Govindam Nursery, Jaipur: ${canonical}`;
    const out = p.availability === 'out_of_stock';
    const canCombo = !isCombo && !isService && SG.isPlant(p) && !out;
    const waLabel = out ? 'Ask on WhatsApp' : (isService ? 'Enquire on WhatsApp' : 'Order on WhatsApp');
    const productFaqs = faqs.filter(f => !/orchard|grow well/i.test(f.question)).slice(0, 4);

    const varieties = isCombo || isService ? [] : products.filter(x => x.id !== p.id && x.category === p.category && baseName(x) === baseName(p) && x.availability !== 'out_of_stock');
    const withCombos = isCombo || isService ? [] : combosWith(p);
    const similar = products.filter(x => x.id !== p.id && SG.inCategory(x, p.category) && !varieties.includes(x) && x.availability !== 'out_of_stock').slice(0, 10);

    const buybox = `<aside class="pd-buybox" aria-label="Order this ${isService ? 'service' : 'item'}">
        <div class="pd-buy-price">${SG.priceHTML(p)}</div>
        <div class="pd-buy-avail">${availText}</div>
        ${!isService && !out ? `<div class="pd-qty"><label for="pdQty">Quantity</label>
            <div class="qty-stepper"><button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button><input id="pdQty" type="number" inputmode="numeric" min="1" max="999" value="1"><button type="button" data-qty-step="1" aria-label="Increase quantity">+</button></div></div>` : ''}
        <div class="pd-actions">
            ${out ? '' : `<button type="button" class="btn btn-primary btn-lg btn-block" data-add-to-cart="${esc(p.id)}" data-qty-input="pdQty"><i class="fas fa-basket-shopping" aria-hidden="true"></i> <span data-label>Add to Enquiry</span></button>`}
            <a class="btn btn-wa btn-lg btn-block" id="pdWhatsApp" href="${esc(waHref)}" target="_blank" rel="noopener" data-wa-product="${esc(p.id)}" data-qty-input="pdQty"><i class="fab fa-whatsapp" aria-hidden="true"></i> ${waLabel}</a>
            ${canCombo ? `<button type="button" class="btn btn-secondary btn-block" data-combo-add="${esc(p.id)}" data-qty-input="pdQty"><i class="fas fa-gift" aria-hidden="true"></i> Add to my combo</button>` : ''}
        </div>
        <ul class="pd-assure">
            <li><i class="fas fa-road" aria-hidden="true"></i> ${esc(business.landmarkShort || 'Easy pickup')}: pickup 8 AM – 8 PM</li>
            ${delivery.homeDelivery ? '<li><i class="fas fa-truck" aria-hidden="true"></i> Nearby delivery, charge confirmed on WhatsApp</li>' : ''}
            <li><i class="fas fa-hand-holding-heart" aria-hidden="true"></i> Plant care guidance included</li>
            <li><i class="fas fa-lock" aria-hidden="true"></i> No online payment: confirm on WhatsApp</li>
        </ul>
        <a class="pd-share" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener" data-share-product="${esc(p.id)}"><i class="fas fa-share-nodes" aria-hidden="true"></i> Share with family</a>
        <p class="cart-disclaimer">Prices and availability are subject to confirmation by ${esc(business.name)}.</p>
    </aside>`;

    const tabs = [
        ['desc', 'Description', `<div class="prose">${p.description ? `<p>${esc(p.description)}</p>` : '<p>Ask us on WhatsApp for full details of this item.</p>'}
            ${p.localName ? `<p><strong>Also known as:</strong> ${esc(p.localName)}</p>` : ''}
            ${p.includes.length ? `<h3>What's included</h3><ul class="chip-list">${p.includes.map(i => `<li class="chip">${esc(i)}</li>`).join('')}</ul>` : ''}
            ${p.note ? `<p class="pd-fact"><i class="fas fa-handshake" aria-hidden="true"></i> ${esc(p.note)}</p>` : ''}
            ${co2kg ? `<p class="pd-fact"><i class="fas fa-leaf" aria-hidden="true"></i> Estimated CO₂ absorption: ~${inr(co2kg)} kg per year once ${isCombo ? 'established' : 'mature'} (approximate; depends on species, soil and care). <a href="/carbon.html">Calculate your carbon footprint</a></p>` : ''}</div>`],
        ...(specs ? [['care', isService ? 'Details' : 'Care guide', `<div class="table-scroll"><table class="spec-table">${specs}</table></div><p class="muted small-note">Need help choosing a spot or caring for this plant? Message us on WhatsApp: care guidance is free.</p>`]] : []),
        ['delivery', 'Delivery & pickup', deliveryHTML(p.deliveryOptions)],
        ['faq', 'FAQ', `<div class="faq-list">${faqListHTML(productFaqs)}</div>`]
    ];

    const body = `
<section class="pd">
    <div class="container">
        ${crumbs.html}
        <div class="pd-layout">
            ${gallery}
            <div class="pd-info" data-product-id="${esc(p.id)}">
                <p class="pc-cat"><a href="${isCombo ? '/combos.html' : SG.categoryUrl(cat.slug)}">${esc(cat.name)}</a></p>
                <h1 class="pd-title">${esc(p.name)}</h1>
                ${[p.variety, p.localName].filter(Boolean).length ? `<p class="pd-sub">${[p.variety, p.localName].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
                <div class="pd-price-inline">${SG.priceHTML(p)}</div>
                ${p.description ? `<p class="pd-desc">${esc(p.description)}</p>` : ''}
                ${highlights.length ? `<ul class="pd-highlights">${highlights.map(([icon, label, value]) => `<li><i class="fas ${icon}" aria-hidden="true"></i><span><small>${esc(label)}</small>${esc(value)}</span></li>`).join('')}</ul>` : ''}
                ${p.includes.length ? `<div class="pd-includes"><h2>Includes</h2><ul class="chip-list">${p.includes.map(i => `<li class="chip">${esc(i)}</li>`).join('')}</ul>${isCombo && p.plantCount && p.plantCount <= 100 ? `<a class="link-arrow" href="/combos.html?customise=${esc(p.slug)}#build"><i class="fas fa-sliders" aria-hidden="true"></i> Customise this combo <i class="fas fa-arrow-right" aria-hidden="true"></i></a>` : ''}</div>` : ''}
            </div>
            ${buybox}
        </div>

        <div class="pd-details" data-tabs>
            <div class="tabs-list" role="tablist" aria-label="Product information">
                ${tabs.map(([id, label], i) => `<button type="button" class="tabs-btn" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${label}</button>`).join('')}
            </div>
            ${tabs.map(([id, , html], i) => `<div class="tabs-panel" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}"${i ? ' hidden' : ''}>${html}</div>`).join('')}
        </div>

        ${rowHTML(`Other varieties of ${esc(p.name)}`, varieties)}
        ${rowHTML(`Combos with ${esc(baseName(p).replace(/^\w/, c => c.toUpperCase()))}`, withCombos, { combo: true })}
        ${rowHTML(isCombo ? 'More plant combos' : `More ${esc(cat.name)}`, isCombo ? combos.filter(c => c.id !== p.id) : similar, { combo: isCombo })}
        <section class="pd-row" id="recentRow" data-carousel hidden aria-labelledby="recentTitle">
            <div class="section-head"><div><h2 id="recentTitle">Recently viewed</h2></div></div>
            <div class="carousel-track" id="recentTrack"></div>
        </section>
    </div>
</section>

<div class="buybar" aria-label="Quick order">
    <div class="buybar-info"><strong>${esc(p.name)}</strong><span>${SG.priceHTML(p)}</span></div>
    ${out ? '' : `<button type="button" class="btn btn-primary" data-add-to-cart="${esc(p.id)}" data-qty-input="pdQty" aria-label="Add to enquiry"><i class="fas fa-plus" aria-hidden="true"></i> <span data-label>Add</span></button>`}
    <a class="btn btn-wa" href="${esc(waHref)}" target="_blank" rel="noopener" data-wa-product="${esc(p.id)}" data-qty-input="pdQty" aria-label="${waLabel}"><i class="fab fa-whatsapp" aria-hidden="true"></i> <span>WhatsApp</span></a>
</div>
${p.images.length ? `<dialog class="lightbox" id="pdLightbox" aria-label="Photo viewer"><button type="button" class="lightbox-close" data-lightbox-close aria-label="Close"><i class="fas fa-xmark" aria-hidden="true"></i></button><img alt="" id="pdLightboxImg"></dialog>` : ''}`;

    // Google treats Product data without an offer (price), review or rating as an error, and
    // we never invent prices: products without a price get breadcrumbs only, until a price is set.
    const ld = (!isService && !SG.hasPrice(p)) ? null : {
        '@context': 'https://schema.org', '@type': isService ? 'Service' : 'Product',
        name: SG.displayName(p),
        description: p.description || undefined,
        url: canonical,
        image: p.images.length ? p.images.map(abs) : undefined,
        category: cat.name,
        sku: isService ? undefined : p.id,
        brand: isService ? undefined : { '@type': 'Brand', name: business.name },
        provider: isService ? { '@id': business.siteUrl + '/#business' } : undefined,
        offers: SG.hasPrice(p) ? {
            '@type': 'Offer', price: p.price, priceCurrency: 'INR', url: canonical, itemCondition: 'https://schema.org/NewCondition',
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
        jsonLd: `${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n` : ''}${crumbs.ld}`,
        page,
        body,
        bodyClass: 'is-product',
        scripts: '<script src="/js/product.js"></script>'
    }));
}

for (const c of categoriesOut) {
    const url = SG.categoryUrl(c.slug);
    const isComboCat = c.slug === COMBO;
    const items = SG.sortProducts(products.filter(p => SG.inCategory(p, c.slug) && p.availability !== 'out_of_stock'), 'featured');
    const crumbs = breadcrumbs([{ name: 'Home', url: '/' }, { name: 'Plants', url: '/shop.html' }, { name: c.name, url }]);
    const general = WA.waUrl(business.whatsappNumber, WA.buildGeneralMessage('', business).replace('your plants and nursery products', c.name.toLowerCase()));
    const body = `
<section class="page-hero">
    <div class="container">
        ${crumbs.html}
        <h1>${esc(c.name)} in Jaipur</h1>
        <p>${esc(c.intro || c.description || '')}</p>
    </div>
</section>
<section class="section-tight">
    <div class="container">
        <div class="chip-row category-siblings" aria-label="Other categories">
            <a class="chip-btn active" href="${url}" aria-current="page">${esc(c.name)}</a>
            ${categoriesOut.filter(x => x.slug !== c.slug && x.count > 0).map(x => `<a class="chip-btn" href="${SG.categoryUrl(x.slug)}">${esc(x.name)}</a>`).join('')}
        </div>
        ${items.length ? `<div class="shop-toolbar-lite"><span>${items.length} item${items.length === 1 ? '' : 's'}</span>${isComboCat ? '<a class="btn btn-sm btn-secondary" href="/combos.html#build"><i class="fas fa-sliders" aria-hidden="true"></i> Build your own combo</a>' : `<a class="btn btn-sm btn-secondary" href="/shop.html?category=${c.slug}"><i class="fas fa-sliders" aria-hidden="true"></i> Search, filter &amp; sort</a>`}</div>
        <div class="${isComboCat ? 'combo-grid' : 'product-grid'}" data-stagger>${items.map(p => isComboCat ? comboCardHTML(p) : card(p)).join('\n')}</div>`
        : `<div class="empty-state"><i class="fas ${esc(c.icon || 'fa-seedling')}" aria-hidden="true"></i><h2>Coming soon</h2><p>We are adding ${esc(c.name.toLowerCase())} to the website. Ask us on WhatsApp for what is available at the nursery right now.</p><a class="btn btn-wa" href="${esc(general)}" target="_blank" rel="noopener" data-wa-general><i class="fab fa-whatsapp" aria-hidden="true"></i> Ask on WhatsApp</a></div>`}
    </div>
</section>`;
    const itemList = {
        '@context': 'https://schema.org', '@type': 'ItemList', name: `${c.name} in Jaipur`,
        itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(SG.productUrl(p)), name: SG.displayName(p) }))
    };
    writeFile(path.join(outCategories, c.slug, 'index.html'), pageShell({
        title: fitTitle([`${c.name} in Jaipur | Shri Govindam Nursery and Farms`, `${c.name} in Jaipur | Shri Govindam Nursery`, `${c.name} in Jaipur | Shri Govindam`, `${c.name} | Jaipur`]),
        description: SG.truncate(c.intro || c.description || `${c.name} from Shri Govindam Nursery, Jaipur.`, 158),
        canonical: abs(url),
        ogImage: c.image ? abs(c.image) : business.siteUrl + '/assets/og-cover.jpg',
        jsonLd: `<script type="application/ld+json">${JSON.stringify(itemList)}</script>\n${crumbs.ld}`,
        page: isComboCat ? 'combos' : 'shop',
        body,
        noindex: items.length === 0
    }));
}

// ---------------------------------------------------------------------------
// 5. Sitemap
// ---------------------------------------------------------------------------
// Real "last changed" dates from git (Google ignores lastmod when it changes on every build).
function gitDates() {
    const map = new Map();
    try {
        // A shallow clone shows every file as changed in its newest commit: better no date than a wrong one.
        const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
        if (shallow === 'true') return map;
        const out = execFileSync('git', ['log', '--format=@%cs', '--name-only', '--no-renames', '--', '.'],
            { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
        let date = null;
        for (const line of out.split('\n')) {
            if (line.startsWith('@')) date = line.slice(1);
            else if (line && date && !map.has(line)) map.set(line, date); // newest commit comes first
        }
    } catch (e) { /* no git history available: lastmod is left out */ }
    return map;
}
const dates = gitDates();
const latest = (...files) => files.flat().map(f => dates.get(f)).filter(Boolean).sort().pop();
const allProductFiles = [...productFile.values()];
const PAGE_SOURCES = {
    '/': ['index.html', 'content/settings/home.json', 'content/settings/business.json'],
    '/shop.html': ['shop.html', allProductFiles],
    '/combos.html': ['combos.html', allProductFiles.filter(f => f.includes('/combos/'))],
    '/carbon.html': ['carbon.html', 'content/settings/co2.json'],
    '/contact.html': ['contact.html', 'content/settings/business.json', 'content/settings/faq.json'],
    '/gallery.html': ['gallery.html']
};
// Real photos for Google Images: gallery photos, category pictures and product photos.
const galleryImages = [...fs.readFileSync(path.join(ROOT, 'gallery.html'), 'utf8').matchAll(/<img\s[^>]*src="(\/assets\/(?!logo)[^"]+\.(?:jpe?g|png|webp))"/g)].map(m => abs(m[1]));
const urls = [
    ...SITEMAP_PAGES.map(([u]) => ({ loc: abs(u), lastmod: latest(PAGE_SOURCES[u] || []), images: u === '/gallery.html' ? galleryImages : [] })),
    ...categoriesOut.filter(c => c.count > 0).map(c => ({
        loc: abs(SG.categoryUrl(c.slug)),
        lastmod: latest('content/settings/categories.json', products.filter(p => SG.inCategory(p, c.slug)).map(p => productFile.get(p.id))),
        images: c.image ? [abs(c.image)] : []
    })),
    ...products.map(p => ({ loc: abs(SG.productUrl(p)), lastmod: latest(productFile.get(p.id)), images: p.images.filter(i => !/^https?:/.test(i)).map(abs) }))
];
writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map(u => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}${[...new Set(u.images)].map(i => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);

if (errors.length) {
    console.error('\n✖ Build finished with problems:\n');
    errors.forEach(e => console.error('  • ' + e));
    process.exit(1);
}

console.log(`✔ Built ${products.length} products, ${categoriesOut.length} categories, ${urls.length} sitemap URLs${CDN ? ' (Netlify image CDN on)' : ''}.`);
