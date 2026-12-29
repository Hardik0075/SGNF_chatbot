/**
 * Enquiry cart (not a payment cart).
 * localStorage holds only [{ id, qty }]. Names and prices are always read live from
 * window.CATALOG, so price changes apply immediately and removed products drop out.
 */
(function () {
    const KEY = 'sgnf_cart_v1';
    const MAX_QTY = 999;
    const catalog = window.CATALOG || { products: [], categories: [], business: {} };
    const business = catalog.business || {};
    const byId = {};
    catalog.products.forEach(p => { byId[p.id] = p; });
    const listeners = [];

    function read() {
        try {
            const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
            return Array.isArray(raw) ? raw.filter(x => x && typeof x.id === 'string') : [];
        } catch (e) {
            return [];
        }
    }

    function write(items) {
        try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* storage full or blocked */ }
        emit();
    }

    function clampQty(q) {
        q = parseInt(q, 10);
        if (!isFinite(q) || q < 1) return 1;
        return Math.min(q, MAX_QTY);
    }

    const Cart = {
        items: read,
        /** Resolved lines; items whose product no longer exists are skipped. */
        lines() {
            return read().filter(i => byId[i.id]).map(i => ({ product: byId[i.id], qty: clampQty(i.qty) }));
        },
        missingCount() {
            return read().filter(i => !byId[i.id]).length;
        },
        add(id, qty) {
            if (!byId[id]) return;
            const items = read();
            const found = items.find(i => i.id === id);
            if (found) found.qty = clampQty(found.qty + clampQty(qty || 1));
            else items.push({ id, qty: clampQty(qty || 1) });
            write(items);
        },
        setQty(id, qty) {
            const items = read();
            const found = items.find(i => i.id === id);
            if (found) { found.qty = clampQty(qty); write(items); }
        },
        remove(id) {
            write(read().filter(i => i.id !== id));
        },
        clear() {
            write([]);
        },
        removeMissing() {
            write(read().filter(i => byId[i.id]));
        },
        count() {
            return Cart.lines().reduce((n, l) => n + l.qty, 0);
        },
        totals() {
            let total = 0, unpriced = 0;
            Cart.lines().forEach(l => {
                if (SG.hasPrice(l.product)) total += l.product.price * l.qty;
                else unpriced += 1;
            });
            return { total, unpriced };
        },
        onChange(fn) { listeners.push(fn); }
    };

    function emit() {
        updateBadges();
        renderMini();
        listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
    }

    // ------------------------------------------------------------------ UI
    function updateBadges() {
        const n = Cart.count();
        document.querySelectorAll('[data-cart-count]').forEach(el => {
            el.textContent = n > 99 ? '99+' : String(n);
            el.hidden = n === 0;
        });
    }

    function totalsHTML() {
        const t = Cart.totals();
        if (t.total > 0) {
            return `<div class="cart-total"><span>Estimated total</span><strong>${SG.formatINR(t.total)}</strong></div>` +
                (t.unpriced ? `<p class="cart-total-note">+ ${t.unpriced} item${t.unpriced > 1 ? 's' : ''} with price to be confirmed</p>` : '');
        }
        if (t.unpriced) return '<div class="cart-total"><span>Estimated total</span><strong>To be confirmed</strong></div><p class="cart-total-note">We will share prices on WhatsApp.</p>';
        return '';
    }

    function lineHTML(l, full) {
        const p = l.product;
        const priced = SG.hasPrice(p);
        const img = SG.imageUrl(p.images && p.images[0], 160);
        return `<li class="cart-line" data-line-id="${SG.esc(p.id)}">
    <a href="${SG.productUrl(p)}" class="cart-line-img"><img src="${SG.esc(img)}" alt="" width="64" height="64" loading="lazy"></a>
    <div class="cart-line-info">
        <a href="${SG.productUrl(p)}" class="cart-line-name">${SG.esc(p.name)}</a>
        ${p.variety ? `<span class="cart-line-variety">${SG.esc(p.variety)}</span>` : ''}
        <span class="cart-line-price">${priced ? SG.formatINR(p.price) + (full ? ' each' : '') : 'Price on request'}</span>
        <div class="cart-line-controls">
            <div class="qty-stepper qty-sm">
                <button type="button" data-cart-step="-1" aria-label="Decrease quantity of ${SG.esc(p.name)}">−</button>
                <input type="number" inputmode="numeric" min="1" max="${MAX_QTY}" value="${l.qty}" data-cart-qty aria-label="Quantity of ${SG.esc(p.name)}">
                <button type="button" data-cart-step="1" aria-label="Increase quantity of ${SG.esc(p.name)}">+</button>
            </div>
            <button type="button" class="cart-line-remove" data-cart-remove aria-label="Remove ${SG.esc(p.name)}"><i class="fas fa-trash-can" aria-hidden="true"></i><span>Remove</span></button>
        </div>
    </div>
    ${full ? `<div class="cart-line-subtotal">${priced ? SG.formatINR(p.price * l.qty) : '<span class="muted">To be confirmed</span>'}</div>` : ''}
</li>`;
    }

    function renderLines(container, full) {
        if (!container) return;
        const lines = Cart.lines();
        const missing = Cart.missingCount();
        const notice = missing ? `<p class="cart-notice">${missing} item${missing > 1 ? 's are' : ' is'} no longer listed and ${missing > 1 ? 'were' : 'was'} removed from your enquiry.</p>` : '';
        if (missing) setTimeout(() => Cart.removeMissing(), 0);
        if (!lines.length) {
            container.innerHTML = notice + `<div class="cart-empty"><i class="fas fa-basket-shopping" aria-hidden="true"></i><p>Your enquiry is empty.</p><a href="/shop.html" class="btn btn-primary">Explore Plants</a></div>`;
            return;
        }
        container.innerHTML = notice + `<ul class="cart-lines">${lines.map(l => lineHTML(l, full)).join('')}</ul>${totalsHTML()}`;
    }

    function renderMini() {
        renderLines(document.querySelector('[data-cart-mini]'), false);
    }

    // Drawer
    let lastFocus = null;
    function openDrawer() {
        const d = document.getElementById('cartDrawer');
        if (!d) { window.location.href = '/cart.html'; return; }
        lastFocus = document.activeElement;
        renderMini();
        d.hidden = false;
        document.body.classList.add('drawer-open');
        requestAnimationFrame(() => d.classList.add('open'));
        const close = d.querySelector('.cart-drawer-close');
        if (close) close.focus();
    }
    function closeDrawer() {
        const d = document.getElementById('cartDrawer');
        if (!d || d.hidden) return;
        d.classList.remove('open');
        document.body.classList.remove('drawer-open');
        setTimeout(() => { d.hidden = true; }, 200);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    // Toast
    let toastTimer = null;
    function toast(html) {
        const t = document.getElementById('siteToast');
        if (!t) return;
        t.innerHTML = html;
        t.hidden = false;
        requestAnimationFrame(() => t.classList.add('show'));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            t.classList.remove('show');
            setTimeout(() => { t.hidden = true; }, 250);
        }, 3500);
    }

    function qtyFrom(el) {
        const id = el.getAttribute('data-qty-input');
        const input = id ? document.getElementById(id) : null;
        return input ? clampQty(input.value) : 1;
    }

    function track(name, title) {
        if (window.SGAnalytics) window.SGAnalytics.event(name, title);
    }

    // General enquiry dialog (asks for location, then opens WhatsApp)
    function generalDialog() {
        let dlg = document.getElementById('waGeneralDialog');
        if (dlg) return dlg;
        dlg = document.createElement('dialog');
        dlg.id = 'waGeneralDialog';
        dlg.className = 'wa-dialog';
        dlg.innerHTML = `<form method="dialog" class="wa-dialog-form">
    <h2>Enquire on WhatsApp</h2>
    <p>Tell us your city or area so we can suggest plants that suit it.</p>
    <label for="waGeneralLocation">Your location (area / city)</label>
    <input id="waGeneralLocation" type="text" maxlength="120" placeholder="e.g. Vaishali Nagar, Jaipur" autocomplete="address-level2">
    <div class="wa-dialog-actions">
        <button type="button" class="btn btn-secondary" value="cancel" data-dialog-cancel>Cancel</button>
        <button type="submit" class="btn btn-wa" value="send"><i class="fab fa-whatsapp" aria-hidden="true"></i> Open WhatsApp</button>
    </div>
</form>`;
        document.body.appendChild(dlg);
        dlg.querySelector('[data-dialog-cancel]').addEventListener('click', () => dlg.close());
        dlg.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            const loc = dlg.querySelector('input').value.trim();
            dlg.close();
            track('whatsapp-general', 'General enquiry');
            SGWhatsApp.openWhatsApp(business.whatsappNumber, SGWhatsApp.buildGeneralMessage(loc, business));
        });
        return dlg;
    }

    document.addEventListener('click', (e) => {
        const add = e.target.closest('[data-add-to-cart]');
        if (add) {
            e.preventDefault();
            const id = add.getAttribute('data-add-to-cart');
            const p = byId[id];
            if (!p) return;
            const qty = qtyFrom(add);
            Cart.add(id, qty);
            track('add-to-cart', SG.displayName(p));
            toast(`<i class="fas fa-circle-check" aria-hidden="true"></i> Added <strong>${SG.esc(p.name)}</strong>${qty > 1 ? ` × ${qty}` : ''} to your enquiry. <button type="button" data-cart-open>View</button>`);
            add.classList.add('added');
            setTimeout(() => add.classList.remove('added'), 1200);
            return;
        }
        if (e.target.closest('[data-cart-open]')) { e.preventDefault(); openDrawer(); return; }
        if (e.target.closest('[data-cart-close]')) { e.preventDefault(); closeDrawer(); return; }

        const waP = e.target.closest('[data-wa-product]');
        if (waP) {
            const p = byId[waP.getAttribute('data-wa-product')];
            if (p) {
                const qty = qtyFrom(waP);
                waP.href = SGWhatsApp.waUrl(business.whatsappNumber, SGWhatsApp.buildProductMessage(p, qty, business));
                track('whatsapp-product', SG.displayName(p));
            }
            return; // let the link open normally
        }

        const waG = e.target.closest('[data-wa-general]');
        if (waG && typeof HTMLDialogElement === 'function') {
            e.preventDefault();
            const dlg = generalDialog();
            dlg.showModal();
            dlg.querySelector('input').focus();
            return;
        }

        const share = e.target.closest('[data-share-product]');
        if (share) {
            const p = byId[share.getAttribute('data-share-product')];
            track('share-product', p ? SG.displayName(p) : '');
            if (p && navigator.share && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
                e.preventDefault();
                navigator.share({
                    title: SG.displayName(p),
                    text: `Have a look at this ${SG.displayName(p)} at Shri Govindam Nursery, Jaipur`,
                    url: business.siteUrl + SG.productUrl(p)
                }).catch(() => { /* user cancelled */ });
            }
            return;
        }

        // Quantity steppers inside cart lines
        const step = e.target.closest('[data-cart-step]');
        if (step) {
            const line = step.closest('[data-line-id]');
            const id = line.getAttribute('data-line-id');
            const current = Cart.items().find(i => i.id === id);
            if (!current) return;
            const next = clampQty(current.qty) + parseInt(step.getAttribute('data-cart-step'), 10);
            if (next < 1) return;
            Cart.setQty(id, next);
            return;
        }
        const rm = e.target.closest('[data-cart-remove]');
        if (rm) {
            const id = rm.closest('[data-line-id]').getAttribute('data-line-id');
            const p = byId[id];
            Cart.remove(id);
            if (p) toast(`Removed <strong>${SG.esc(p.name)}</strong> from your enquiry.`);
        }
    });

    document.addEventListener('change', (e) => {
        const input = e.target.closest('[data-cart-qty]');
        if (!input) return;
        const id = input.closest('[data-line-id]').getAttribute('data-line-id');
        Cart.setQty(id, input.value);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeDrawer();
    });

    // Keep tabs in sync
    window.addEventListener('storage', (e) => { if (e.key === KEY) emit(); });

    window.SGCart = Cart;
    window.SGCart.renderLines = renderLines;
    window.SGCart.toast = toast;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', emit);
    else emit();
})();
