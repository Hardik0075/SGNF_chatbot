/**
 * Catalogue helpers shared by the browser and the build script (scripts/build.mjs).
 * Product data itself lives in content/products/{plants,combos,services}/*.json and reaches the browser as
 * window.CATALOG (js/generated/catalog.js). Never hard-code product data here.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SG = Object.assign(root.SG || {}, api);
})(typeof self !== 'undefined' ? self : this, function () {
    const PLACEHOLDER = '/assets/placeholder-plant.svg';

    const AVAILABILITY = {
        available: { label: 'Available', cls: 'is-available' },
        limited: { label: 'Limited Stock', cls: 'is-limited' },
        out_of_stock: { label: 'Out of Stock', cls: 'is-out' },
        preorder: { label: 'Pre-order', cls: 'is-preorder' }
    };

    // Categories whose items are plants (used for message wording).
    const NON_PLANT_CATEGORIES = ['seeds', 'pots-planters', 'soil-fertilisers', 'gardening-accessories', 'combo-packages', 'garden-services'];

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function hasPrice(p) {
        return typeof p.price === 'number' && isFinite(p.price) && p.price > 0;
    }

    function formatINR(n) {
        return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }

    function priceText(p) {
        return hasPrice(p) ? formatINR(p.price) : 'Price on request';
    }

    function priceHTML(p) {
        if (!hasPrice(p)) return '<span class="price price-request">Price on request</span>';
        const original = (typeof p.originalPrice === 'number' && p.originalPrice > p.price)
            ? ` <s class="price-original">${formatINR(p.originalPrice)}</s>` : '';
        const unit = p.priceUnit ? ` <small class="price-unit">${esc(p.priceUnit)}</small>` : '';
        return `<span class="price">${formatINR(p.price)}</span>${original}${unit}`;
    }

    function availabilityHTML(p) {
        const a = AVAILABILITY[p.availability];
        if (!a) return '';
        return `<span class="avail-badge ${a.cls}">${a.label}</span>`;
    }

    function isPlant(p) {
        return NON_PLANT_CATEGORIES.indexOf(p.category) === -1;
    }

    function shouldUseCdn() {
        if (typeof location === 'undefined') return false;
        const h = location.hostname;
        return location.protocol === 'https:' && h !== 'localhost' && h !== '127.0.0.1';
    }

    /** Resized image URL via the free Netlify Image CDN in production; original file elsewhere. */
    function imageUrl(src, width, cdn) {
        if (!src) return PLACEHOLDER;
        const useCdn = (cdn === undefined) ? shouldUseCdn() : cdn;
        if (!useCdn || !src.startsWith('/') || /\.svg$/i.test(src)) return src;
        return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width || 600}&q=75`;
    }

    function productUrl(p) {
        return `/products/${p.slug}/`;
    }

    function categoryUrl(slug) {
        return `/category/${slug}/`;
    }

    function categoryName(slug, categories) {
        const c = (categories || []).find(x => x.slug === slug);
        return c ? c.name : slug;
    }

    function inCategory(p, slug) {
        return p.category === slug || (Array.isArray(p.alsoIn) && p.alsoIn.indexOf(slug) !== -1);
    }

    function displayName(p) {
        return p.variety ? `${p.name} – ${p.variety}` : p.name;
    }

    function truncate(text, max) {
        const t = String(text || '');
        if (t.length <= max) return t;
        return t.slice(0, max).replace(/\s+\S*$/, '') + '…';
    }

    /** Lower-case, strip accents and punctuation. */
    function normalize(s) {
        return String(s || '')
            .toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
            .trim();
    }

    /** Smooths common Hindi-English spelling variants (nimboo → nimbu, amrud → amrud). */
    function fuzzy(word) {
        return word.replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/aa/g, 'a')
            .replace(/w/g, 'v').replace(/ph/g, 'f').replace(/z/g, 'j').replace(/h/g, '');
    }

    function searchWords(p, categories) {
        return normalize([
            p.name, p.localName, p.variety, categoryName(p.category, categories),
            (p.alsoIn || []).map(s => categoryName(s, categories)).join(' '),
            (p.keywords || []).join(' '), p.description, (p.includes || []).join(' ')
        ].join(' ')).split(' ');
    }

    /**
     * Every word of the query must match the start of a word in the product's text
     * ("lem" finds "lemon"). Words of 4+ letters also match spelling variants ("nimboo" finds "nimbu").
     */
    function searchProducts(products, query, categories) {
        const words = normalize(query).split(' ').filter(Boolean);
        if (!words.length) return products.slice();
        const scored = [];
        products.forEach((p, index) => {
            const hay = searchWords(p, categories);
            const hayFuzzy = hay.map(fuzzy);
            const ok = words.every(q => hay.some(w => w.startsWith(q)) ||
                (q.length >= 4 && hayFuzzy.some(w => w.startsWith(fuzzy(q)))));
            if (!ok) return;
            // Rank: name/variety match > local name/keywords > anything else (description, fuzzy).
            const nameWords = normalize([p.name, p.variety].join(' ')).split(' ');
            const tagWords = normalize([p.localName, (p.keywords || []).join(' ')].join(' ')).split(' ');
            let score = 0;
            words.forEach(q => {
                if (nameWords.some(w => w === q)) score += 6;
                else if (nameWords.some(w => w.startsWith(q))) score += 4;
                else if (tagWords.some(w => w.startsWith(q))) score += 2;
            });
            scored.push({ p, score, index });
        });
        return scored.sort((a, b) => (b.score - a.score) || (a.index - b.index)).map(x => x.p);
    }

    function sortProducts(list, mode) {
        const arr = list.slice();
        const byName = (a, b) => displayName(a).localeCompare(displayName(b));
        if (mode === 'price-asc' || mode === 'price-desc') {
            const dir = mode === 'price-asc' ? 1 : -1;
            arr.sort((a, b) => {
                const pa = hasPrice(a), pb = hasPrice(b);
                if (pa && pb) return (a.price - b.price) * dir || byName(a, b);
                if (pa) return -1; // priced items first, "price on request" last
                if (pb) return 1;
                return byName(a, b);
            });
        } else if (mode === 'name') {
            arr.sort(byName);
        } else { // featured
            arr.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
        }
        return arr;
    }

    function waProductHref(p, opts) {
        const WA = (typeof module === 'object' && module.exports)
            ? require('./whatsapp.js')
            : (typeof self !== 'undefined' ? self.SGWhatsApp : null);
        if (!WA || !opts.business) return '#';
        return WA.waUrl(opts.business.whatsappNumber, WA.buildProductMessage(p, 1, opts.business));
    }

    /**
     * Product card markup. opts: { categories, cdn, showWhatsApp, business }
     */
    function productCardHTML(p, opts) {
        opts = opts || {};
        const url = productUrl(p);
        const img = imageUrl(p.images && p.images[0], 480, opts.cdn);
        const alt = p.images && p.images[0]
            ? `${displayName(p)} at Shri Govindam Nursery, Jaipur`
            : '';
        const out = p.availability === 'out_of_stock';
        const sub = [p.variety, p.localName].filter(Boolean).map(esc).join(' · ');
        const addBtn = out
            ? `<a class="btn btn-sm btn-wa" href="${esc(waProductHref(p, opts))}" target="_blank" rel="noopener" data-wa-product="${esc(p.id)}"><i class="fab fa-whatsapp" aria-hidden="true"></i> Ask</a>`
            : `<button type="button" class="btn btn-sm btn-primary" data-add-to-cart="${esc(p.id)}" aria-label="Add ${esc(p.name)} to enquiry"><i class="fas fa-plus" aria-hidden="true"></i> <span data-label>Add<span class="lbl-long"> to Enquiry</span></span></button>`;
        const waBtn = (opts.showWhatsApp && !out)
            ? `<a class="btn btn-sm btn-wa btn-icon" href="${esc(waProductHref(p, opts))}" target="_blank" rel="noopener" data-wa-product="${esc(p.id)}" aria-label="Order ${esc(p.name)} on WhatsApp"><i class="fab fa-whatsapp" aria-hidden="true"></i></a>`
            : '';
        const co2 = p.co2KgPerYear || p.co2EstimateKgPerYear;
        const meta = [
            co2 ? `<span class="badge badge-co2"><i class="fas fa-leaf" aria-hidden="true"></i> ~${Number(co2).toLocaleString('en-IN')} kg CO₂/yr</span>` : '',
            p.plantCount ? `<span class="badge badge-green">${p.plantCount} plants</span>` : ''
        ].join('');
        return `<article class="product-card${out ? ' is-out' : ''}" data-product-id="${esc(p.id)}">
    <a class="pc-media" href="${url}" tabindex="-1" aria-hidden="true">
        <img src="${esc(img)}" alt="${esc(alt)}"${p.images && p.images[0] ? '' : ' class="is-placeholder"'} loading="lazy" decoding="async" width="480" height="360">
        ${availabilityHTML(p)}
        ${p.featured ? '<span class="pc-flags"><span class="badge badge-accent"><i class="fas fa-star" aria-hidden="true"></i> Our pick</span></span>' : ''}
    </a>
    <div class="pc-body">
        <p class="pc-cat">${esc(categoryName(p.category, opts.categories))}</p>
        <h3 class="pc-title"><a href="${url}">${esc(p.name)}</a></h3>
        ${sub ? `<p class="pc-variety">${sub}</p>` : ''}
        ${p.description ? `<p class="pc-desc">${esc(truncate(p.description, 95))}</p>` : ''}
        ${meta ? `<div class="pc-meta">${meta}</div>` : ''}
        <div class="pc-price">${priceHTML(p)}</div>
        <div class="pc-actions">
            ${addBtn}
            ${waBtn}
        </div>
    </div>
</article>`;
    }

    function categoryCardHTML(c, count) {
        const media = c.image
            ? `<img src="${esc(c.image)}" alt="${esc(c.name)} at Shri Govindam Nursery, Jaipur" loading="lazy" decoding="async" width="400" height="300">`
            : `<span class="cc-icon"><i class="fas ${esc(c.icon || 'fa-seedling')}" aria-hidden="true"></i></span>`;
        const meta = count > 0 ? `${count} item${count === 1 ? '' : 's'}` : 'Coming soon – ask us';
        return `<a class="category-card${c.image ? '' : ' no-image'}" href="${categoryUrl(c.slug)}">
    <span class="cc-media">${media}</span>
    <span class="cc-body"><span class="cc-name">${esc(c.name)}</span><span class="cc-meta">${meta}</span></span>
</a>`;
    }

    return {
        PLACEHOLDER, AVAILABILITY, esc, hasPrice, formatINR, priceText, priceHTML, availabilityHTML,
        isPlant, imageUrl, productUrl, categoryUrl, categoryName, inCategory, displayName, truncate,
        normalize, searchProducts, sortProducts, productCardHTML, categoryCardHTML
    };
});
