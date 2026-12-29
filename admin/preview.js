/**
 * Live preview in the admin: shows a plant / combo / service exactly like the
 * website card, plus the top of its product page, using the site's own CSS.
 */
(function () {
    'use strict';
    if (!window.CMS || !window.h) return;
    const h = window.h;
    const SG = window.SG;
    const catalog = window.CATALOG || { categories: [], business: {} };
    const t = window.SGAdmin ? window.SGAdmin.t : (en) => en;

    ['/css/tokens.css', '/css/base.css', '/css/components.css', '/css/pages.css', '/admin/preview.css',
        'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css',
        'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap'
    ].forEach(href => CMS.registerPreviewStyle(href));

    const esc = (s) => SG ? SG.esc(s) : String(s == null ? '' : s);
    const num = (v) => (v === '' || v == null || isNaN(Number(v))) ? null : Number(v);
    const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');

    function toProduct(props, category) {
        const d = props.entry.get('data').toJS();
        const images = (d.images || []).map(i => (typeof i === 'object' && i ? i.image : i)).filter(Boolean)
            .map(src => { try { return props.getAsset(src).toString(); } catch (e) { return src; } });
        return {
            id: d.slug || 'preview', slug: d.slug || 'preview', name: d.name || t('(no name yet)', '(अभी नाम नहीं)'),
            variety: d.variety || '', localName: d.localName || '', category: category || d.category || '',
            alsoIn: d.alsoIn || [], description: d.description || '', price: num(d.price), priceUnit: d.priceUnit || '',
            originalPrice: num(d.originalPrice), images, availability: d.availability || null, featured: !!d.featured,
            published: d.published !== false, specifications: d.specifications || {},
            co2KgPerYear: num(d.co2KgPerYear), co2EstimateKgPerYear: num(d.co2EstimateKgPerYear),
            includes: (d.includes || []).map(i => (typeof i === 'object' && i ? i.plant : i)).filter(Boolean),
            plantCount: num(d.plantCount), note: d.note || '', keywords: d.keywords || []
        };
    }

    const SPEC = [['sunlight', 'Sunlight', 'fa-sun'], ['watering', 'Watering', 'fa-droplet'], ['plantHeight', 'Height', 'fa-ruler-vertical'],
        ['plantAge', 'Age', 'fa-hourglass-half'], ['potSize', 'Pot / bag', 'fa-box'], ['growingConditions', 'Soil', 'fa-mountain']];

    function pageTop(p) {
        const co2 = p.co2KgPerYear || p.co2EstimateKgPerYear;
        const hl = SPEC.filter(([k]) => p.specifications[k]).map(([k, label, icon]) => [icon, label, p.specifications[k]]);
        if (p.plantCount) hl.push(['fa-seedling', 'Plants in this pack', String(p.plantCount)]);
        if (co2) hl.push(['fa-leaf', 'Estimated CO₂ absorption', `~${co2} kg per year`]);
        const img = p.images[0] || '/assets/placeholder-plant.svg';
        return `<div class="pv-page">
            <div class="pv-img"><img src="${esc(img)}" alt=""></div>
            <div class="pd-info">
                <h1 class="pd-title">${esc(p.name)}</h1>
                ${[p.variety, p.localName].filter(Boolean).length ? `<p class="pd-sub">${[p.variety, p.localName].filter(Boolean).map(esc).join(' · ')}</p>` : ''}
                <div class="pd-price-inline" style="display:block">${SG ? SG.priceHTML(p) : ''}</div>
                ${SG ? SG.availabilityHTML(p) : ''}
                ${p.description ? `<p class="pd-desc">${esc(p.description)}</p>` : ''}
                ${hl.length ? `<ul class="pd-highlights">${hl.map(([i, l, v]) => `<li><i class="fas ${i}"></i><span><small>${esc(l)}</small>${esc(v)}</span></li>`).join('')}</ul>` : ''}
                ${p.includes.length ? `<div class="pd-includes"><h2>Includes</h2><ul class="chip-list">${p.includes.map(i => `<li class="chip">${esc(i)}</li>`).join('')}</ul></div>` : ''}
                ${p.note ? `<p class="pd-fact"><i class="fas fa-handshake"></i> ${esc(p.note)}</p>` : ''}
            </div>
        </div>`;
    }

    function comboCard(p) {
        const co2 = p.co2EstimateKgPerYear;
        const shown = p.includes.slice(0, 5);
        return `<article class="combo-card">
            <div class="combo-top"><span class="combo-icon"><i class="fas fa-gift"></i></span>
                <div class="combo-badges">${p.plantCount ? `<span class="badge badge-green">${p.plantCount} plants</span>` : ''}${co2 ? `<span class="badge badge-co2"><i class="fas fa-leaf"></i> ~${co2} kg CO₂/yr</span>` : ''}</div></div>
            <h3 class="combo-title">${esc(p.name)}</h3>
            ${p.description ? `<p class="combo-desc">${esc(p.description)}</p>` : ''}
            ${shown.length ? `<ul class="combo-includes">${shown.map(i => `<li>${esc(i)}</li>`).join('')}${p.includes.length > 5 ? `<li class="more">+${p.includes.length - 5} more</li>` : ''}</ul>` : ''}
            <div class="combo-foot"><div class="combo-price">${p.price ? `<span class="price">${inr(p.price)}</span>` : '<span class="price price-request">Price on request</span>'}</div>
            <div class="combo-actions"><span class="btn btn-sm btn-primary"><i class="fas fa-plus"></i> Add</span></div></div>
        </article>`;
    }

    function warnings(p, kind) {
        const w = [];
        if (!p.images.length && kind !== 'services') w.push(t('No photo yet: the site shows a plant drawing. Real photos sell better.', 'अभी फ़ोटो नहीं है: वेबसाइट पर पौधे का चित्र दिखेगा। असली फ़ोटो से ज़्यादा बिक्री होती है।'));
        if (p.price == null) w.push(t('No price: the site shows "Price on request".', 'कीमत नहीं है: वेबसाइट पर "Price on request" दिखेगा।'));
        if (!p.published) w.push(t('Hidden: this item is NOT shown on the website.', 'छिपा हुआ: यह आइटम वेबसाइट पर नहीं दिखेगा।'));
        if (p.availability === 'out_of_stock') w.push(t('Out of stock: hidden from the shop list.', 'स्टॉक ख़त्म: शॉप की सूची में नहीं दिखेगा।'));
        return w.length ? `<ul class="pv-warn">${w.map(x => `<li><i class="fas fa-circle-info"></i> ${esc(x)}</li>`).join('')}</ul>` : '';
    }

    function make(kind, category) {
        return function Preview(props) {
            const p = toProduct(props, category);
            const card = kind === 'combos' ? comboCard(p)
                : (SG ? SG.productCardHTML(p, { business: catalog.business, categories: catalog.categories, showWhatsApp: true, cdn: false }) : '');
            const html = `<div class="pv">
                <p class="pv-label">${esc(t('How it looks on the website', 'वेबसाइट पर ऐसा दिखेगा'))}</p>
                ${warnings(p, kind)}
                <div class="pv-row"><div class="pv-card">${card}</div></div>
                <p class="pv-label">${esc(t('Top of its own page', 'इसके अपने पेज का ऊपरी हिस्सा'))}</p>
                ${pageTop(p)}
            </div>`;
            return h('div', { dangerouslySetInnerHTML: { __html: html } });
        };
    }

    CMS.registerPreviewTemplate('plants', make('plants'));
    CMS.registerPreviewTemplate('combos', make('combos', 'combo-packages'));
    CMS.registerPreviewTemplate('services', make('services', 'garden-services'));
})();
