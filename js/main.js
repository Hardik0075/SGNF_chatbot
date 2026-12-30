// Shared page behaviour for Shri Govindam Nursery and Farms:
// header & mobile menu, live search suggestions, carousels, tabs, announcement bar,
// and the contact form (→ WhatsApp). Cart and WhatsApp clicks live in cart.js.

document.addEventListener('DOMContentLoaded', function () {
    initializeHeader();
    initializeMenu();
    initializeSearch();
    initializeCarousels();
    initializeTabs();
    initializeHashDetails();
    initializeAnnouncement();
    initializeContactForm();
    initializeLightbox();
});

// Sticky header: shadow once the page scrolls.
function initializeHeader() {
    const header = document.getElementById('navbar');
    if (!header) return;
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
}

// Locks page scroll while a sheet is open (keeps the scroll position on iOS).
const SGScrollLock = (function () {
    let count = 0;
    return {
        lock() { if (count++ === 0) document.body.classList.add('scroll-locked'); },
        unlock() { if (count > 0 && --count === 0) document.body.classList.remove('scroll-locked'); }
    };
})();
window.SGScrollLock = SGScrollLock;

// Mobile menu: slide-in sheet with focus kept inside while open.
function initializeMenu() {
    const hamburger = document.getElementById('hamburger');
    const menu = document.getElementById('nav-menu');
    const backdrop = document.querySelector('.nav-backdrop');
    if (!hamburger || !menu) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    let open = false;

    function setOpen(next) {
        if (next === open) return;
        open = next;
        menu.classList.toggle('active', open);
        document.body.classList.toggle('menu-open', open); // lifts the header (and the menu inside it) above the backdrop and tab bar
        hamburger.classList.toggle('active', open);
        hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
        hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        if (backdrop) {
            if (open) { backdrop.hidden = false; requestAnimationFrame(() => backdrop.classList.add('show')); }
            else { backdrop.classList.remove('show'); setTimeout(() => { if (!open) backdrop.hidden = true; }, 300); }
        }
        if (open) {
            SGScrollLock.lock();
            const first = menu.querySelector('.nav-link.active') || menu.querySelector('.nav-link');
            setTimeout(() => first && first.focus(), 60);
        } else {
            SGScrollLock.unlock();
            hamburger.focus({ preventScroll: true });
        }
    }

    hamburger.addEventListener('click', () => setOpen(!open));
    document.querySelectorAll('[data-nav-close]').forEach(el => el.addEventListener('click', () => setOpen(false)));
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => { if (!desktop.matches) setOpen(false); }));
    document.addEventListener('keydown', (e) => {
        if (!open) return;
        if (e.key === 'Escape') { setOpen(false); return; }
        if (e.key === 'Tab') {
            const items = Array.from(menu.querySelectorAll('a, button')).filter(el => el.offsetParent !== null);
            const first = items[0], last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });
    desktop.addEventListener('change', (e) => { if (e.matches) setOpen(false); });
}

// Live search suggestions for every [data-search] form (header and hero).
function initializeSearch() {
    const catalog = window.CATALOG;
    const header = document.getElementById('navbar');
    const openBtn = document.querySelector('[data-search-open]');
    const navInput = document.getElementById('navSearch');

    if (openBtn && header && navInput) {
        openBtn.addEventListener('click', () => {
            const announce = document.querySelector('.announce');
            header.style.setProperty('--announce-h', announce && window.scrollY < announce.offsetHeight ? (announce.offsetHeight - window.scrollY) + 'px' : '0px');
            header.classList.add('search-open');
            navInput.focus();
        });
        document.querySelectorAll('[data-search-close]').forEach(b => b.addEventListener('click', () => {
            header.classList.remove('search-open');
            hideAll();
        }));
    }

    if (!catalog || !window.SG) return;
    const forms = Array.from(document.querySelectorAll('[data-search]'));

    function hideAll() {
        forms.forEach(f => {
            const list = f.querySelector('.search-suggest');
            const input = f.querySelector('input[type="search"]');
            if (list) list.hidden = true;
            if (input) input.setAttribute('aria-expanded', 'false');
        });
    }

    forms.forEach(form => {
        const input = form.querySelector('input[type="search"]');
        const list = form.querySelector('.search-suggest');
        if (!input || !list) return;
        let active = -1;
        let timer = null;

        // Typed words highlighted in a (safely escaped) name.
        function highlight(text, q) {
            const words = q.toLowerCase().split(/\s+/).filter(w => w.length >= 2);
            const safe = SG.esc(text);
            if (!words.length) return safe;
            const re = new RegExp('(' + words.map(w => SG.esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi');
            return safe.replace(re, '<mark>$1</mark>');
        }
        const GROUPED = ['combo-packages', 'garden-services'];

        function render() {
            const q = input.value.trim();
            active = -1;
            input.removeAttribute('aria-activedescendant');
            if (q.length < 2) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
            const all = SG.searchProducts(catalog.products, q, catalog.categories);
            const found = all.slice(0, 6);
            let n = 0;
            const row = (p) => {
                const img = SG.imageUrl(p.images && p.images[0], 120);
                const title = p.variety ? `${p.name} · ${p.variety}` : p.name;
                const cat = SG.categoryName(p.category, catalog.categories);
                const price = SG.hasPrice(p)
                    ? `<span class="suggest-price">${SG.esc(SG.formatINR(p.price))}</span>`
                    : '<span class="suggest-price is-request">Price on request</span>';
                return `<a class="suggest-item" role="option" id="${input.id}-opt-${n++}" href="${SG.productUrl(p)}">
                    <img src="${SG.esc(img)}" alt="" width="48" height="48" loading="lazy">
                    <span class="suggest-text">
                        <strong>${highlight(title, q)}</strong>
                        <span class="suggest-meta">${p.localName ? `<span class="suggest-local">${highlight(p.localName, q)}</span>` : ''}<span class="suggest-cat">${SG.esc(cat)}</span></span>
                    </span>
                    ${price}
                </a>`;
            };
            const plants = found.filter(p => GROUPED.indexOf(p.category) === -1);
            const others = found.filter(p => GROUPED.indexOf(p.category) !== -1);
            const both = plants.length && others.length;
            const head = (t) => both ? `<p class="suggest-group" role="presentation">${t}</p>` : '';
            const html = (plants.length ? head('Plants') + plants.map(row).join('') : '')
                + (others.length ? head('Combos &amp; services') + others.map(row).join('') : '');
            const more = `<a class="suggest-item suggest-all" role="option" id="${input.id}-opt-all" href="/shop.html?q=${encodeURIComponent(q)}">See all ${all.length} result${all.length === 1 ? '' : 's'} for “${SG.esc(q)}” <i class="fas fa-arrow-right" aria-hidden="true"></i></a>`;
            list.innerHTML = found.length ? html + more
                : `<div class="suggest-empty"><p>No plants found for “${SG.esc(q)}”. We may still have it at the nursery.</p><button type="button" class="btn btn-wa btn-sm" data-wa-general><i class="fab fa-whatsapp" aria-hidden="true"></i> Ask on WhatsApp</button></div>`;
            list.hidden = false;
            input.setAttribute('aria-expanded', 'true');
        }

        input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 120); });
        input.addEventListener('focus', () => { if (input.value.trim().length >= 2) render(); });
        input.addEventListener('keydown', (e) => {
            const opts = Array.from(list.querySelectorAll('.suggest-item'));
            if (list.hidden || !opts.length) {
                if (e.key === 'Escape' && header) header.classList.remove('search-open');
                return;
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                active = (active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
                opts.forEach((o, i) => o.setAttribute('aria-selected', i === active ? 'true' : 'false'));
                input.setAttribute('aria-activedescendant', opts[active].id);
            } else if (e.key === 'Enter' && active >= 0) {
                e.preventDefault();
                window.location.href = opts[active].getAttribute('href');
            } else if (e.key === 'Escape') {
                list.hidden = true;
                input.setAttribute('aria-expanded', 'false');
            }
        });
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-search]') && !e.target.closest('[data-search-open]')) hideAll();
    });
}

// Horizontal carousels: [data-carousel] wraps a .carousel-track; prev/next buttons scroll one page.
function initializeCarousels() {
    document.querySelectorAll('[data-carousel]').forEach(root => {
        const track = root.querySelector('.carousel-track');
        const prev = root.querySelector('[data-carousel-prev]');
        const next = root.querySelector('[data-carousel-next]');
        if (!track) return;
        const update = () => {
            const max = track.scrollWidth - track.clientWidth - 2;
            if (prev) prev.disabled = track.scrollLeft <= 2;
            if (next) next.disabled = track.scrollLeft >= max;
        };
        const page = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: (window.SGMotion && SGMotion.reduce) ? 'auto' : 'smooth' });
        if (prev) prev.addEventListener('click', () => page(-1));
        if (next) next.addEventListener('click', () => page(1));
        track.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
        window.addEventListener('resize', update);
        update();
    });
}

// Accessible tabs: [data-tabs] containing [role=tab] buttons (aria-controls) and [role=tabpanel] panels.
function initializeTabs() {
    document.querySelectorAll('[data-tabs]').forEach(root => {
        const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
        function select(tab, focus) {
            tabs.forEach(t => {
                const on = t === tab;
                t.setAttribute('aria-selected', on ? 'true' : 'false');
                t.tabIndex = on ? 0 : -1;
                const panel = document.getElementById(t.getAttribute('aria-controls'));
                if (panel) panel.hidden = !on;
            });
            if (focus) tab.focus();
            if (root.hasAttribute('data-tabs-hash') && tab.dataset.hash) history.replaceState(null, '', '#' + tab.dataset.hash);
            root.dispatchEvent(new CustomEvent('tabchange', { detail: { tab } }));
        }
        tabs.forEach((t, i) => {
            t.addEventListener('click', () => select(t));
            t.addEventListener('keydown', (e) => {
                if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                e.preventDefault();
                select(tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length], true);
            });
        });
        // Scroll the tab bar (not the section top) under the sticky header, so headings are never half hidden.
        const bringIntoView = () => (tabs[0].closest('[role="tablist"]') || root).scrollIntoView({ block: 'start' });
        const fromHash = tabs.find(t => t.dataset.hash && ('#' + t.dataset.hash) === location.hash);
        if (fromHash) {
            select(fromHash);
            // The browser cannot scroll to a panel that was hidden at load, so do it here.
            if (fromHash !== tabs[0]) requestAnimationFrame(() => bringIntoView());
        }
        root.sgSelectTab = (hash) => { const t = tabs.find(x => x.dataset.hash === hash); if (t) select(t); };
        if (root.hasAttribute('data-tabs-hash')) {
            window.addEventListener('hashchange', () => {
                const t = tabs.find(x => x.dataset.hash && ('#' + x.dataset.hash) === location.hash);
                if (t) { select(t); bringIntoView(); }
            });
        }
    });
}

// A link to an anchor inside a closed <details> (e.g. carbon.html#method) opens it.
function initializeHashDetails() {
    const open = () => {
        let id = '';
        try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
        const el = id && document.getElementById(id);
        let d = el ? el.closest('details') : null;
        while (d) { d.open = true; d = d.parentElement ? d.parentElement.closest('details') : null; }
    };
    open();
    window.addEventListener('hashchange', open);
    // Clicking a link to the anchor that is already in the address bar fires no hashchange.
    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('a[href^="#"]');
        if (a && a.getAttribute('href') === location.hash) open();
    });
}

// Announcement bar: can be dismissed; stays hidden for that message.
function initializeAnnouncement() {
    const bar = document.querySelector('.announce');
    if (!bar) return;
    const key = 'sgnf_announce_closed';
    const id = bar.getAttribute('data-id') || '';
    try { if (localStorage.getItem(key) === id) { bar.remove(); return; } } catch (e) { /* ignore */ }
    const close = bar.querySelector('.announce-close');
    if (close) close.addEventListener('click', () => {
        try { localStorage.setItem(key, id); } catch (e) { /* ignore */ }
        bar.remove();
    });
}

// Contact form → opens a WhatsApp message (nothing is stored or sent to a server)
function initializeContactForm() {
    const contactForm = document.getElementById('contactForm');
    if (!contactForm) return;

    contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(this).entries());
        if (!validateContactForm(data)) return;

        const biz = (window.CATALOG && window.CATALOG.business) || {};
        const lines = [
            `Hello ${biz.name || 'Shri Govindam Nursery and Farms'},`,
            '',
            data.message.trim(),
            '',
            `Name: ${data.name.trim()}`
        ];
        if (data.phone) lines.push(`Phone: ${data.phone.trim()}`);
        if (data.email) lines.push(`Email: ${data.email.trim()}`);
        if (data.subject) lines.push(`Subject: ${data.subject}`);
        lines.push('', 'Thank you.');
        if (window.SGAnalytics) window.SGAnalytics.event('whatsapp-general', 'Contact form');
        window.SGWhatsApp.openWhatsApp(biz.whatsappNumber || '918290038052', lines.join('\n'));

        const formSuccess = document.getElementById('formSuccess');
        if (formSuccess) {
            formSuccess.hidden = false;
            setTimeout(() => { formSuccess.hidden = true; }, 8000);
        }
        contactForm.reset();
    });

    contactForm.addEventListener('input', (e) => {
        const group = e.target.closest('.field');
        if (group) group.classList.remove('has-error');
    });
}

function validateContactForm(data) {
    let isValid = true;
    const form = document.getElementById('contactForm');
    form.querySelectorAll('.field').forEach(group => group.classList.remove('has-error'));
    const flag = (name) => {
        isValid = false;
        const el = form.querySelector(`[name="${name}"]`);
        if (el) el.closest('.field').classList.add('has-error');
    };
    ['name', 'message'].forEach(field => { if (!data[field] || data[field].trim() === '') flag(field); });
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) flag('email');
    if (!isValid) showNotification('Please enter your name and message (and a valid email if you add one).', 'error');
    return isValid;
}

// Small notification used by the contact form and calculators
function showNotification(message, type = 'info') {
    if (window.SGCart && window.SGCart.toast) {
        const icon = type === 'success' ? 'circle-check' : type === 'error' ? 'circle-exclamation' : 'circle-info';
        window.SGCart.toast(`<i class="fas fa-${icon}" aria-hidden="true"></i> ${message}`);
        return;
    }
    alert(message);
}

// Simple photo lightbox for links marked [data-lightbox] (gallery page).
function initializeLightbox() {
    const links = Array.from(document.querySelectorAll('a[data-lightbox]'));
    if (!links.length || typeof HTMLDialogElement === 'undefined') return;
    const dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Photo');
    dlg.innerHTML = '<button type="button" class="lightbox-close" aria-label="Close photo"><i class="fas fa-xmark" aria-hidden="true"></i></button>' +
        '<button type="button" class="lightbox-nav prev" aria-label="Previous photo"><i class="fas fa-chevron-left" aria-hidden="true"></i></button>' +
        '<figure><img alt=""><figcaption></figcaption></figure>' +
        '<button type="button" class="lightbox-nav next" aria-label="Next photo"><i class="fas fa-chevron-right" aria-hidden="true"></i></button>';
    document.body.appendChild(dlg);
    const img = dlg.querySelector('img');
    const cap = dlg.querySelector('figcaption');
    let index = 0;
    function show(i) {
        index = (i + links.length) % links.length;
        const a = links[index];
        const thumb = a.querySelector('img');
        img.src = a.getAttribute('href');
        img.alt = thumb ? thumb.alt : '';
        cap.textContent = a.dataset.lightbox || '';
    }
    links.forEach((a, i) => a.addEventListener('click', (e) => {
        e.preventDefault();
        show(i);
        dlg.showModal();
        SGScrollLock.lock();
    }));
    dlg.addEventListener('close', () => SGScrollLock.unlock());
    dlg.querySelector('.lightbox-close').addEventListener('click', () => dlg.close());
    dlg.querySelector('.prev').addEventListener('click', () => show(index - 1));
    dlg.querySelector('.next').addEventListener('click', () => show(index + 1));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') show(index - 1);
        if (e.key === 'ArrowRight') show(index + 1);
    });
}
