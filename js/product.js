/**
 * Product page: swipeable photo gallery with thumbnails and a full-screen viewer, quantity stepper,
 * sticky mobile buy bar, and "Recently viewed" (product IDs only, kept in this browser).
 * Cart, combo and WhatsApp clicks are handled by cart.js.
 */
(function () {
    const catalog = window.CATALOG || { products: [] };
    const info = document.querySelector('.pd-info[data-product-id]');
    const productId = info ? info.getAttribute('data-product-id') : '';

    // ---- Gallery ----
    const slides = document.querySelector('.pd-slides');
    const thumbs = Array.from(document.querySelectorAll('.pd-thumb'));
    const dots = Array.from(document.querySelectorAll('.pd-dots span'));
    let index = 0;
    function setActive(i) {
        index = i;
        thumbs.forEach((t, n) => t.classList.toggle('active', n === i));
        dots.forEach((d, n) => d.classList.toggle('active', n === i));
    }
    if (slides) {
        thumbs.forEach(t => t.addEventListener('click', () => {
            const i = parseInt(t.getAttribute('data-index'), 10) || 0;
            slides.scrollTo({ left: slides.clientWidth * i, behavior: 'smooth' });
            setActive(i);
        }));
        slides.addEventListener('scroll', () => {
            const i = Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
            if (i !== index) setActive(i);
        }, { passive: true });
        slides.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            const n = slides.children.length;
            const i = Math.max(0, Math.min(n - 1, index + (e.key === 'ArrowRight' ? 1 : -1)));
            slides.scrollTo({ left: slides.clientWidth * i, behavior: 'smooth' });
        });
    }

    // ---- Lightbox ----
    const box = document.getElementById('pdLightbox');
    const boxImg = document.getElementById('pdLightboxImg');
    function openBox() {
        if (!box || typeof box.showModal !== 'function') return;
        const img = slides && slides.children[index] ? slides.children[index].querySelector('img') : null;
        if (!img || !img.getAttribute('data-full')) return;
        boxImg.src = img.getAttribute('data-full');
        boxImg.alt = img.alt;
        box.showModal();
    }
    document.querySelectorAll('[data-lightbox-open]').forEach(b => b.addEventListener('click', openBox));
    if (slides) slides.addEventListener('click', (e) => { if (e.target.tagName === 'IMG' && e.target.getAttribute('data-full')) openBox(); });
    if (box) {
        box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-lightbox-close]')) box.close(); });
    }

    // ---- Quantity ----
    const qty = document.getElementById('pdQty');
    if (qty) {
        const clamp = () => {
            let v = parseInt(qty.value, 10);
            if (!isFinite(v) || v < 1) v = 1;
            if (v > 999) v = 999;
            qty.value = v;
        };
        document.querySelectorAll('[data-qty-step]').forEach(btn => {
            btn.addEventListener('click', () => {
                qty.value = (parseInt(qty.value, 10) || 1) + parseInt(btn.getAttribute('data-qty-step'), 10);
                clamp();
            });
        });
        qty.addEventListener('change', clamp);
    }

    // ---- Sticky buy bar (phones): shown once the main buttons scroll out of view ----
    const actions = document.querySelector('.pd-buybox .pd-actions');
    const bar = document.querySelector('.buybar');
    if (actions && bar && 'IntersectionObserver' in window) {
        const mq = window.matchMedia('(max-width: 1023px)');
        const io = new IntersectionObserver(([entry]) => {
            const show = mq.matches && !entry.isIntersecting && entry.boundingClientRect.top < 0;
            bar.classList.toggle('show', show);
            document.body.classList.toggle('has-buybar', show);
        }, { threshold: 0 });
        io.observe(actions);
    }

    // ---- Recently viewed ----
    const KEY = 'sgnf_recent_v1';
    let recent = [];
    try { recent = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { recent = []; }
    if (!Array.isArray(recent)) recent = [];
    const byId = {};
    catalog.products.forEach(p => { byId[p.id] = p; });
    const others = recent.filter(id => id !== productId && byId[id]).slice(0, 10);
    const row = document.getElementById('recentRow');
    const track = document.getElementById('recentTrack');
    if (row && track && others.length && window.SG) {
        track.innerHTML = others.map(id => SG.productCardHTML(byId[id], { categories: catalog.categories, business: catalog.business })).join('');
        row.hidden = false;
    }
    if (productId) {
        recent = [productId].concat(recent.filter(id => id !== productId)).slice(0, 12);
        try { localStorage.setItem(KEY, JSON.stringify(recent)); } catch (e) { /* storage blocked */ }
    }
})();
