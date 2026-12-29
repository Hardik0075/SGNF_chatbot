/**
 * Motion helpers (tiny, no library):
 *  - [data-reveal] elements fade/slide in when they scroll into view; children of [data-stagger] get staggered delays.
 *  - [data-count-to] numbers count up once visible.
 *  - SGMotion.flyToCart(fromEl) animates a dot from a button to the cart icon and pulses the count.
 * Everything is skipped for users who prefer reduced motion.
 */
(function () {
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function stagger(root) {
        (root || document).querySelectorAll('[data-stagger]').forEach(group => {
            Array.from(group.children).forEach((child, i) => {
                if (!child.hasAttribute('data-reveal')) child.setAttribute('data-reveal', group.getAttribute('data-stagger') || '');
                child.style.setProperty('--reveal-i', String(Math.min(i, 8)));
            });
        });
    }

    let io = null;
    function observe(root) {
        stagger(root);
        const els = (root || document).querySelectorAll('[data-reveal]:not(.is-visible), [data-count-to]:not([data-counted])');
        if (reduce || !('IntersectionObserver' in window)) {
            els.forEach(el => { el.classList.add('is-visible'); if (el.hasAttribute('data-count-to')) finishCount(el); });
            return;
        }
        if (!io) {
            io = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const el = entry.target;
                    el.classList.add('is-visible');
                    if (el.hasAttribute('data-count-to')) countUp(el);
                    io.unobserve(el);
                });
            }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        }
        els.forEach(el => io.observe(el));
    }

    // Safety nets: never leave content hidden.
    function revealAll() {
        document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach(el => el.classList.add('is-visible'));
        document.querySelectorAll('[data-count-to]:not([data-counted])').forEach(finishCount);
    }
    let ticking = false;
    function revealPassed() {
        ticking = false;
        // Elements above the fold that were skipped (anchor jumps, fast scrolling).
        document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach(el => {
            if (el.getBoundingClientRect().top < window.innerHeight) {
                el.classList.add('is-visible');
                if (io) io.unobserve(el);
            }
        });
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(revealPassed); } }, { passive: true });
    window.addEventListener('hashchange', () => requestAnimationFrame(revealPassed));
    window.addEventListener('load', () => requestAnimationFrame(revealPassed));
    window.addEventListener('beforeprint', revealAll);

    function format(n, el) {
        const dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
        return Number(n).toLocaleString('en-IN', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    }
    function finishCount(el) {
        el.setAttribute('data-counted', '');
        el.textContent = format(parseFloat(el.getAttribute('data-count-to')) || 0, el);
    }
    function countUp(el) {
        el.setAttribute('data-counted', '');
        const target = parseFloat(el.getAttribute('data-count-to')) || 0;
        const start = performance.now();
        const dur = 900;
        const tick = (now) => {
            const t = Math.min(1, (now - start) / dur);
            const eased = 1 - Math.pow(1 - t, 3);
            el.textContent = format(target * eased, el);
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }

    /** Animates a small dot from `fromEl` to the visible cart button, then pulses the count. */
    function flyToCart(fromEl, toEl) {
        const targets = Array.from(document.querySelectorAll('.cart-toggle, .tabbar [data-tab="cart"]'))
            .filter(el => el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
        const custom = toEl && toEl.offsetParent !== null ? toEl : null;
        const target = custom || targets.find(el => el.closest('.tabbar') && getComputedStyle(el.closest('.tabbar')).transform === 'none') || targets.find(el => el.classList.contains('cart-toggle')) || targets[0];
        const pulse = () => document.querySelectorAll('[data-cart-count]').forEach(c => {
            c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
        });
        if (reduce || !fromEl || !target || !fromEl.getBoundingClientRect) { pulse(); return; }
        const a = fromEl.getBoundingClientRect();
        const b = target.getBoundingClientRect();
        const dot = document.createElement('span');
        dot.className = 'fly-dot';
        dot.style.left = (a.left + a.width / 2 - 9) + 'px';
        dot.style.top = (a.top + a.height / 2 - 9) + 'px';
        document.body.appendChild(dot);
        const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
        const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
        const anim = dot.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.15)`, opacity: 1, offset: 0.5 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.4)`, opacity: 0.6 }
        ], { duration: 650, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' });
        anim.onfinish = () => { dot.remove(); pulse(); };
    }

    window.SGMotion = { observe, flyToCart, reduce };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => observe());
    else observe();
})();
