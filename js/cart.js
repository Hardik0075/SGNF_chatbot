/**
 * Enquiry cart (not a payment cart) and the "build your own combo" draft.
 *
 * localStorage "sgnf_cart_v1" holds only IDs and quantities:
 *   [{ id, qty }]                                  – a single product
 *   [{ id: "combo-…", type: "combo", name, qty, items: [{ id, qty }], extras: [], occasion, note }]
 * localStorage "sgnf_combo_draft_v1" holds the combo being built on /combos.html.
 * Names and prices are always read live from window.CATALOG, so price changes apply
 * immediately and removed products drop out.
 */
(function () {
    const KEY = 'sgnf_cart_v1';
    const DRAFT_KEY = 'sgnf_combo_draft_v1';
    const MAX_QTY = 999;
    const catalog = window.CATALOG || { products: [], categories: [], business: {} };
    const business = catalog.business || {};
    const byId = {};
    catalog.products.forEach(p => { byId[p.id] = p; });
    const listeners = [];

    function load(key, fallback) {
        try {
            const raw = JSON.parse(localStorage.getItem(key) || 'null');
            return raw == null ? fallback : raw;
        } catch (e) {
            return fallback;
        }
    }
    function save(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
    }

    function clampQty(q) {
        q = parseInt(q, 10);
        if (!isFinite(q) || q < 1) return 1;
        return Math.min(q, MAX_QTY);
    }
    const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 200);

    function cleanItems(items) {
        return (Array.isArray(items) ? items : []).filter(i => i && typeof i.id === 'string').map(i => ({ id: i.id, qty: clampQty(i.qty) }));
    }

    function read() {
        const raw = load(KEY, []);
        return Array.isArray(raw) ? raw.filter(x => x && typeof x.id === 'string') : [];
    }

    function write(items) {
        save(KEY, items);
        emit();
    }

    const isCombo = (i) => i && i.type === 'combo';

    function resolveCombo(i) {
        const items = cleanItems(i.items).filter(x => byId[x.id]).map(x => ({ product: byId[x.id], qty: x.qty }));
        const extras = (Array.isArray(i.extras) ? i.extras : []).map(x => str(x, 80)).filter(Boolean);
        return {
            kind: 'combo', id: i.id, name: str(i.name, 80) || 'My custom combo', qty: clampQty(i.qty),
            items, extras, occasion: str(i.occasion, 60), note: str(i.note, 300)
        };
    }

    /** Totals for a list of { product, qty } (used for combos and the builder). */
    function sumItems(items, times) {
        let total = 0, unpriced = 0, plants = 0, co2 = 0;
        items.forEach(x => {
            plants += x.qty;
            const kg = x.product.co2KgPerYear || 0;
            co2 += kg * x.qty;
            if (SG.hasPrice(x.product)) total += x.product.price * x.qty;
            else unpriced += 1;
        });
        const t = times || 1;
        return { total: total * t, unpriced, plants: plants * t, co2: co2 * t };
    }

    const Cart = {
        items: read,
        /** Resolved lines; items whose product no longer exists are skipped. */
        lines() {
            return read().map(i => {
                if (isCombo(i)) {
                    const c = resolveCombo(i);
                    return (c.items.length || c.extras.length) ? c : null;
                }
                return byId[i.id] ? { kind: 'product', product: byId[i.id], qty: clampQty(i.qty) } : null;
            }).filter(Boolean);
        },
        missingCount() {
            return read().filter(i => isCombo(i) ? !(cleanItems(i.items).some(x => byId[x.id]) || (i.extras || []).length) : !byId[i.id]).length;
        },
        add(id, qty) {
            if (!byId[id]) return;
            const items = read();
            const found = items.find(i => i.id === id && !isCombo(i));
            if (found) found.qty = clampQty(found.qty + clampQty(qty || 1));
            else items.push({ id, qty: clampQty(qty || 1) });
            write(items);
        },
        /** Adds a custom combo (from the builder). Returns the new line id. */
        addCombo(draft) {
            const items = cleanItems(draft.items).filter(x => byId[x.id]);
            const extras = (Array.isArray(draft.extras) ? draft.extras : []).map(x => str(x, 80)).filter(Boolean);
            if (!items.length && !extras.length) return null;
            const id = 'combo-' + Date.now().toString(36);
            const all = read();
            all.push({ id, type: 'combo', name: str(draft.name, 80) || 'My custom combo', qty: 1, items, extras, occasion: str(draft.occasion, 60), note: str(draft.note, 300) });
            write(all);
            return id;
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
            write(read().filter(i => isCombo(i) ? (cleanItems(i.items).some(x => byId[x.id]) || (i.extras || []).length) : byId[i.id]));
        },
        count() {
            return Cart.lines().reduce((n, l) => n + l.qty, 0);
        },
        totals() {
            let total = 0, unpriced = 0;
            Cart.lines().forEach(l => {
                if (l.kind === 'combo') {
                    const s = sumItems(l.items, l.qty);
                    total += s.total;
                    if (s.unpriced || l.extras.length) unpriced += 1;
                } else if (SG.hasPrice(l.product)) total += l.product.price * l.qty;
                else unpriced += 1;
            });
            return { total, unpriced };
        },
        sumItems,
        onChange(fn) { listeners.push(fn); }
    };

    // ------------------------------------------------------------------ Combo draft
    const comboListeners = [];
    function readDraft() {
        const d = load(DRAFT_KEY, {});
        return {
            items: cleanItems(d.items).filter(x => byId[x.id]),
            extras: (Array.isArray(d.extras) ? d.extras : []).map(x => str(x, 80)).filter(Boolean),
            name: str(d.name, 80), occasion: str(d.occasion, 60), budget: str(d.budget, 40), note: str(d.note, 300), from: str(d.from, 80)
        };
    }
    function writeDraft(d) {
        save(DRAFT_KEY, d);
        comboListeners.forEach(fn => { try { fn(d); } catch (e) { console.error(e); } });
    }
    const Combo = {
        get: readDraft,
        set(d) { writeDraft(Object.assign(readDraft(), d)); },
        add(id, qty) {
            if (!byId[id]) return;
            const d = readDraft();
            const found = d.items.find(i => i.id === id);
            if (found) found.qty = clampQty(found.qty + clampQty(qty || 1));
            else d.items.push({ id, qty: clampQty(qty || 1) });
            writeDraft(d);
        },
        setQty(id, qty) {
            const d = readDraft();
            const found = d.items.find(i => i.id === id);
            if (!found) return;
            if (parseInt(qty, 10) < 1) d.items = d.items.filter(i => i.id !== id);
            else found.qty = clampQty(qty);
            writeDraft(d);
        },
        remove(id) { const d = readDraft(); d.items = d.items.filter(i => i.id !== id); writeDraft(d); },
        removeExtra(text) { const d = readDraft(); d.extras = d.extras.filter(x => x !== text); writeDraft(d); },
        clear() { writeDraft({ items: [], extras: [], name: '', occasion: '', budget: '', note: '', from: '' }); },
        count() { return readDraft().items.reduce((n, i) => n + i.qty, 0); },
        onChange(fn) { comboListeners.push(fn); }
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
        const c = Combo.count();
        document.querySelectorAll('[data-combo-count]').forEach(el => {
            el.textContent = String(c);
            el.hidden = c === 0;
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

    function stepperHTML(name, qty) {
        return `<div class="qty-stepper qty-sm">
                <button type="button" data-cart-step="-1" aria-label="Decrease quantity of ${SG.esc(name)}">−</button>
                <input type="number" inputmode="numeric" min="1" max="${MAX_QTY}" value="${qty}" data-cart-qty aria-label="Quantity of ${SG.esc(name)}">
                <button type="button" data-cart-step="1" aria-label="Increase quantity of ${SG.esc(name)}">+</button>
            </div>
            <button type="button" class="cart-line-remove" data-cart-remove aria-label="Remove ${SG.esc(name)}"><i class="fas fa-trash-can" aria-hidden="true"></i><span>Remove</span></button>`;
    }

    function comboLineHTML(l, full) {
        const s = sumItems(l.items, l.qty);
        const kinds = l.items.length + l.extras.length;
        const subtotal = s.total > 0
            ? SG.formatINR(s.total) + (s.unpriced || l.extras.length ? '<small class="muted"> + more</small>' : '')
            : '<span class="muted">To be confirmed</span>';
        return `<li class="cart-line cart-line-combo" data-line-id="${SG.esc(l.id)}">
    <span class="cart-line-img" aria-hidden="true"><i class="fas fa-gift"></i></span>
    <div class="cart-line-info">
        <span class="cart-line-name">${SG.esc(l.name)}</span>
        <span class="cart-line-variety">Custom combo · ${s.plants} plant${s.plants === 1 ? '' : 's'}, ${kinds} kind${kinds === 1 ? '' : 's'}${l.qty > 1 ? ` (${l.qty} sets)` : ''}</span>
        <details class="cart-combo-items"><summary>See plants</summary>
            ${l.items.map(x => `<span>${SG.esc(SG.displayName(x.product))} × ${x.qty}</span>`).join('')}
            ${l.extras.map(x => `<span>${SG.esc(x)}</span>`).join('')}
        </details>
        <div class="cart-line-controls">${stepperHTML(l.name, l.qty)}</div>
    </div>
    ${full ? `<div class="cart-line-subtotal">${subtotal}</div>` : ''}
</li>`;
    }

    function lineHTML(l, full) {
        if (l.kind === 'combo') return comboLineHTML(l, full);
        const p = l.product;
        const priced = SG.hasPrice(p);
        const img = SG.imageUrl(p.images && p.images[0], 160);
        return `<li class="cart-line" data-line-id="${SG.esc(p.id)}">
    <a href="${SG.productUrl(p)}" class="cart-line-img"><img src="${SG.esc(img)}" alt="" width="64" height="64" loading="lazy"></a>
    <div class="cart-line-info">
        <a href="${SG.productUrl(p)}" class="cart-line-name">${SG.esc(p.name)}</a>
        ${p.variety ? `<span class="cart-line-variety">${SG.esc(p.variety)}</span>` : ''}
        <span class="cart-line-price">${priced ? SG.formatINR(p.price) + (full ? ' each' : '') : 'Price on request'}</span>
        <div class="cart-line-controls">${stepperHTML(p.name, l.qty)}</div>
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
            container.innerHTML = notice + `<div class="cart-empty"><i class="fas fa-basket-shopping" aria-hidden="true"></i><p>Your enquiry is empty.</p><a href="/shop.html" class="btn btn-primary">Explore Plants</a><a href="/combos.html" class="btn btn-ghost">See plant combos</a></div>`;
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
        requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('open')));
        const close = d.querySelector('.cart-drawer-close');
        if (close) setTimeout(() => close.focus(), 50);
    }
    function closeDrawer() {
        const d = document.getElementById('cartDrawer');
        if (!d || d.hidden) return;
        d.classList.remove('open');
        document.body.classList.remove('drawer-open');
        setTimeout(() => { if (!d.classList.contains('open')) d.hidden = true; }, 420);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    // Toast
    let toastTimer = null;
    function toast(html) {
        const t = document.getElementById('siteToast');
        if (!t) return;
        t.innerHTML = html;
        t.hidden = false;
        requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            t.classList.remove('show');
            setTimeout(() => { t.hidden = true; }, 300);
        }, 3800);
    }

    function qtyFrom(el) {
        const id = el.getAttribute('data-qty-input');
        const input = id ? document.getElementById(id) : null;
        return input ? clampQty(input.value) : 1;
    }

    function track(name, title) {
        if (window.SGAnalytics) window.SGAnalytics.event(name, title);
    }

    function flashButton(btn, text) {
        btn.classList.add('added');
        const label = btn.querySelector('[data-label]');
        const before = label ? label.innerHTML : '';
        if (label) label.textContent = text;
        setTimeout(() => { btn.classList.remove('added'); if (label) label.innerHTML = before; }, 1400);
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
        dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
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
            if (window.SGMotion) SGMotion.flyToCart(add);
            flashButton(add, 'Added');
            return;
        }
        const comboAdd = e.target.closest('[data-combo-add]');
        if (comboAdd) {
            e.preventDefault();
            const id = comboAdd.getAttribute('data-combo-add');
            const p = byId[id];
            if (!p) return;
            const qty = qtyFrom(comboAdd);
            Combo.add(id, qty);
            track('combo-add', SG.displayName(p));
            if (!document.getElementById('comboBuilder')) {
                toast(`<i class="fas fa-gift" aria-hidden="true"></i> Added <strong>${SG.esc(p.name)}</strong> to your combo (${Combo.count()} plants). <a href="/combos.html#build">View combo</a>`);
            }
            flashButton(comboAdd, 'Added');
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
            dlg.querySelector('input').focus({ preventScroll: true });
            dlg.scrollLeft = 0; // never open shifted sideways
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
            const line = Cart.lines().find(l => (l.kind === 'combo' ? l.id : l.product.id) === id);
            Cart.remove(id);
            if (line) toast(`Removed <strong>${SG.esc(line.kind === 'combo' ? line.name : line.product.name)}</strong> from your enquiry.`);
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
    window.addEventListener('storage', (e) => {
        if (e.key === KEY) emit();
        if (e.key === DRAFT_KEY) { updateBadges(); comboListeners.forEach(fn => fn(readDraft())); }
    });

    window.SGCart = Cart;
    window.SGCart.renderLines = renderLines;
    window.SGCart.toast = toast;
    window.SGCart.open = openDrawer;
    window.SGCombo = Combo;

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', emit);
    else emit();
})();
