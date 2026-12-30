/**
 * Build-your-own combo (combos.html#build).
 * Uses window.SGCombo (draft in localStorage), SGCart.addCombo and SGWhatsApp.buildComboMessage.
 */
(function () {
    'use strict';
    const root = document.getElementById('comboBuilder');
    if (!root || !window.SGCombo || !window.CATALOG) return;

    const catalog = window.CATALOG;
    const business = catalog.business || {};
    const EXCLUDE = ['combo-packages', 'garden-services'];
    const pickable = catalog.products.filter(p => EXCLUDE.indexOf(p.category) === -1 && p.availability !== 'out_of_stock');
    const byId = {};
    catalog.products.forEach(p => { byId[p.id] = p; });
    const esc = SG.esc;
    const $ = (id) => document.getElementById(id);
    const mq = window.matchMedia('(min-width: 1024px)');

    const els = {
        search: $('builderSearch'), cats: $('builderCats'), list: $('builderList'), empty: $('builderEmpty'),
        summary: $('builderSummary'), items: $('summaryItems'), sEmpty: $('summaryEmpty'), totals: $('summaryTotals'),
        count: $('summaryCount'), plants: $('sumPlants'), price: $('sumPrice'), co2: $('sumCo2'),
        name: $('comboName'), occasion: $('comboOccasion'), budget: $('comboBudget'), note: $('comboNote'),
        cust: $('comboCustName'), send: $('comboSend'), toCart: $('comboToCart'), clear: $('comboClear'),
        bar: $('builderBar'), barCount: $('barCount'), barTitle: $('barTitle'), barSub: $('barSub')
    };
    let activeCat = 'all';
    let query = '';
    let backdrop = null;

    // ------------------------------------------------------------ categories
    const usedCats = (catalog.categories || []).filter(c => EXCLUDE.indexOf(c.slug) === -1 && pickable.some(p => SG.inCategory(p, c.slug)));
    els.cats.innerHTML = [`<button type="button" class="chip-btn active" data-cat="all" aria-pressed="true">All</button>`]
        .concat(usedCats.map(c => `<button type="button" class="chip-btn" data-cat="${esc(c.slug)}" aria-pressed="false">${esc(c.name)}</button>`)).join('');
    els.cats.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        activeCat = b.dataset.cat;
        els.cats.querySelectorAll('[data-cat]').forEach(x => {
            const on = x === b;
            x.classList.toggle('active', on);
            x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderList();
    });

    let searchTimer;
    els.search.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => { query = els.search.value.trim(); renderList(); }, 120);
    });

    // ------------------------------------------------------------ list
    function stepper(id, qty, label) {
        if (!qty) {
            return `<button type="button" class="btn btn-sm btn-outline builder-add" data-b-add="${esc(id)}" aria-label="Add ${esc(label)} to combo"><i class="fas fa-plus" aria-hidden="true"></i> Add</button>`;
        }
        return `<div class="qty-stepper qty-sm" role="group" aria-label="Quantity of ${esc(label)}">
            <button type="button" data-b-step="-1" data-id="${esc(id)}" aria-label="One less">${qty === 1 ? '<i class="fas fa-trash-can" aria-hidden="true"></i>' : '−'}</button>
            <input type="number" inputmode="numeric" min="1" max="999" value="${qty}" data-b-qty="${esc(id)}" aria-label="Quantity">
            <button type="button" data-b-step="1" data-id="${esc(id)}" aria-label="One more">+</button>
        </div>`;
    }

    function qtyMap() {
        const m = {};
        SGCombo.get().items.forEach(i => { m[i.id] = i.qty; });
        return m;
    }

    function renderList() {
        let list = activeCat === 'all' ? pickable : pickable.filter(p => SG.inCategory(p, activeCat));
        if (query) {
            const hits = SG.searchProducts(list, query, catalog.categories);
            list = hits;
        } else {
            list = SG.sortProducts(list, 'featured');
        }
        const q = qtyMap();
        els.empty.hidden = list.length > 0;
        els.list.innerHTML = list.map(p => {
            const label = SG.displayName(p);
            const co2 = p.co2KgPerYear ? `<span class="badge badge-co2"><i class="fas fa-leaf" aria-hidden="true"></i> ~${p.co2KgPerYear} kg CO₂/yr</span>` : '';
            return `<li class="builder-item${q[p.id] ? ' is-picked' : ''}" data-row="${esc(p.id)}">
                <img src="${esc(SG.imageUrl(p.images && p.images[0], 160))}" alt="" width="64" height="64" loading="lazy" decoding="async">
                <div class="bi-info">
                    <a class="bi-name" href="${esc(SG.productUrl(p))}" target="_blank" rel="noopener">${esc(p.name)}</a>
                    ${p.variety ? `<span class="bi-variety">${esc(p.variety)}</span>` : ''}
                    <div class="bi-meta">${SG.priceHTML(p)} ${co2}</div>
                </div>
                <div class="bi-action">${stepper(p.id, q[p.id] || 0, label)}</div>
            </li>`;
        }).join('');
    }

    function updateRow(id) {
        const row = els.list.querySelector(`[data-row="${CSS.escape(id)}"]`);
        if (!row) return;
        const qty = qtyMap()[id] || 0;
        row.classList.toggle('is-picked', qty > 0);
        const focusedStep = document.activeElement && document.activeElement.closest('[data-row]') === row ? document.activeElement.dataset.bStep : null;
        row.querySelector('.bi-action').innerHTML = stepper(id, qty, SG.displayName(byId[id]));
        // keep keyboard focus on the same control after re-render
        const target = focusedStep ? row.querySelector(`[data-b-step="${focusedStep}"]`) : (qty ? row.querySelector('[data-b-step="1"]') : row.querySelector('[data-b-add]'));
        if (document.activeElement === document.body || focusedStep || !document.activeElement || !document.contains(document.activeElement)) {
            if (target) target.focus({ preventScroll: true });
        }
    }

    root.addEventListener('click', (e) => {
        const add = e.target.closest('[data-b-add]');
        if (add) {
            const id = add.dataset.bAdd;
            SGCombo.add(id, 1);
            if (window.SGMotion) SGMotion.flyToCart(add, mq.matches ? els.summary : els.bar);
            updateRow(id);
            return;
        }
        const step = e.target.closest('[data-b-step]');
        if (step) {
            const id = step.dataset.id;
            const cur = qtyMap()[id] || 0;
            SGCombo.setQty(id, cur + parseInt(step.dataset.bStep, 10));
            if (step.closest('.builder-list')) updateRow(id);
            else renderList();
            return;
        }
        const rmExtra = e.target.closest('[data-b-extra]');
        if (rmExtra) { SGCombo.removeExtra(rmExtra.dataset.bExtra); return; }
        const rm = e.target.closest('[data-b-remove]');
        if (rm) { SGCombo.remove(rm.dataset.bRemove); renderList(); }
    });
    root.addEventListener('change', (e) => {
        const input = e.target.closest('[data-b-qty]');
        if (!input) return;
        const v = parseInt(input.value, 10);
        SGCombo.setQty(input.dataset.bQty, isNaN(v) ? 1 : v);
        renderList();
    });

    // ------------------------------------------------------------ summary
    function resolved(d) {
        return d.items.filter(i => byId[i.id]).map(i => ({ product: byId[i.id], qty: i.qty }));
    }

    function renderSummary() {
        const d = SGCombo.get();
        const items = resolved(d);
        const s = SGCart.sumItems(items, 1);
        const has = items.length > 0 || d.extras.length > 0;
        els.sEmpty.hidden = has;
        els.totals.hidden = !has;
        const extraCount = d.extras.length;
        els.count.textContent = has
            ? `${s.plants} plant${s.plants === 1 ? '' : 's'}${extraCount ? ` + ${extraCount} from a ready-made combo` : ''}${d.from ? ` · based on ${d.from}` : ''}`
            : 'No plants yet';
        els.items.innerHTML = items.map(x => {
            const p = x.product;
            return `<li class="summary-item">
                <div class="si-info"><strong>${esc(p.name)}</strong>${p.variety ? ` <small>${esc(p.variety)}</small>` : ''}
                <span class="si-price">${SG.hasPrice(p) ? `${SG.formatINR(p.price)} × ${x.qty} = <b>${SG.formatINR(p.price * x.qty)}</b>` : 'Price on request'}</span></div>
                ${stepper(p.id, x.qty, SG.displayName(p))}
            </li>`;
        }).concat(d.extras.map(t => `<li class="summary-item summary-extra">
                <div class="si-info"><strong>${esc(t)}</strong><span class="si-price">We'll match this from our stock</span></div>
                <button type="button" class="nav-icon-btn" data-b-extra="${esc(t)}" aria-label="Remove ${esc(t)}"><i class="fas fa-xmark" aria-hidden="true"></i></button>
            </li>`)).join('');
        els.plants.textContent = String(s.plants + 0);
        const pending = s.unpriced + extraCount;
        els.price.innerHTML = s.total > 0
            ? `${SG.formatINR(s.total)}${pending ? `<small> + ${pending} item${pending === 1 ? '' : 's'} on request</small>` : ''}`
            : 'To be confirmed';
        els.co2.textContent = s.co2 > 0 ? `~${Math.round(s.co2).toLocaleString('en-IN')} kg / year` : 'Add trees to see it';
        // bar (mobile)
        const n = s.plants + extraCount;
        els.bar.hidden = !has;
        els.barCount.textContent = String(n);
        els.barTitle.textContent = d.name || 'Your combo';
        els.barSub.textContent = s.total > 0 ? `${SG.formatINR(s.total)}${pending ? ' + on request' : ''} · tap to review` : 'Tap to review & send';
        document.body.classList.toggle('has-builder-bar', has && !mq.matches && !panelHidden());
        els.send.disabled = !has;
        els.toCart.disabled = !has;
    }

    function panelHidden() {
        const panel = root.closest('[role="tabpanel"]');
        return panel ? panel.hidden : false;
    }

    // form fields <-> draft
    function fillFields() {
        const d = SGCombo.get();
        els.name.value = d.name; els.occasion.value = d.occasion; els.budget.value = d.budget; els.note.value = d.note;
    }
    [['name', 'name'], ['occasion', 'occasion'], ['budget', 'budget'], ['note', 'note']].forEach(([el, key]) => {
        els[el].addEventListener('input', () => { SGCombo.set({ [key]: els[el].value }); });
    });

    // ------------------------------------------------------------ mobile sheet
    function openSheet() {
        if (mq.matches) return;
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.className = 'sheet-backdrop';
            backdrop.addEventListener('click', closeSheet);
            document.body.appendChild(backdrop);
        }
        requestAnimationFrame(() => backdrop.classList.add('show'));
        els.summary.classList.add('open');
        els.bar.setAttribute('aria-expanded', 'true');
        if (window.SGScrollLock) SGScrollLock.lock();
        const close = els.summary.querySelector('[data-summary-close]');
        if (close) close.focus({ preventScroll: true });
    }
    function closeSheet() {
        if (!els.summary.classList.contains('open')) return;
        els.summary.classList.remove('open');
        if (backdrop) {
            // Remove the faded backdrop so it can never sit invisibly over the page and swallow taps.
            const b = backdrop; backdrop = null;
            b.classList.remove('show');
            setTimeout(() => b.remove(), 300);
        }
        els.bar.setAttribute('aria-expanded', 'false');
        if (window.SGScrollLock) SGScrollLock.unlock();
        els.bar.focus({ preventScroll: true });
    }
    els.bar.addEventListener('click', openSheet);
    els.summary.querySelector('[data-summary-close]').addEventListener('click', closeSheet);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
    mq.addEventListener('change', () => { if (mq.matches) closeSheet(); renderSummary(); });

    // ------------------------------------------------------------ customer fields + actions
    function setError(input, msg) {
        const field = input.closest('.field');
        if (!field) return;
        field.classList.toggle('has-error', !!msg);
        const err = field.querySelector('.field-error');
        if (err) err.textContent = msg || '';
    }

    function readCustomer() {
        let bad = null;
        const name = els.cust.value.trim();
        setError(els.cust, name ? '' : 'Please enter your name.');
        if (!name) bad = els.cust;
        const prefInput = root.querySelector('input[name="preference"]:checked');
        const prefGroup = root.querySelector('[data-pref-group]');
        if (prefGroup) {
            prefGroup.classList.toggle('has-error', !prefInput);
            const pe = prefGroup.querySelector('.field-error');
            if (pe) pe.textContent = prefInput ? '' : 'Please choose delivery or pickup.';
            if (!prefInput && !bad) bad = prefGroup.querySelector('input');
        }
        const locInput = root.querySelector('input[name="location"]');
        const location = locInput ? locInput.value.trim() : '';
        const needLoc = prefInput && prefInput.value !== 'Nursery Pickup' && root.querySelector('[data-location-hint]');
        if (locInput) {
            setError(locInput, needLoc && !location ? 'Please enter your area so we can plan delivery.' : '');
            if (needLoc && !location && !bad) bad = locInput;
        }
        if (bad) { bad.focus(); return null; }
        return { name, location, preference: prefInput ? prefInput.value : '' };
    }

    els.send.addEventListener('click', () => {
        const d = SGCombo.get();
        const items = resolved(d);
        if (!items.length && !d.extras.length) return;
        const customer = readCustomer();
        if (!customer) return;
        const msg = SGWhatsApp.buildComboMessage({
            name: d.name, occasion: d.occasion, budget: d.budget, note: d.note, items, extras: d.extras
        }, customer, business);
        if (window.SGAnalytics) SGAnalytics.event('combo_whatsapp', d.name || 'custom');
        SGWhatsApp.openWhatsApp(business.whatsappNumber, msg);
    });

    els.toCart.addEventListener('click', () => {
        const d = SGCombo.get();
        const id = SGCart.addCombo(d);
        if (!id) return;
        SGCombo.clear();
        fillFields();
        renderList();
        closeSheet();
        SGCart.toast('<i class="fas fa-check" aria-hidden="true"></i> Combo added to your enquiry. <a href="/cart.html">View enquiry</a>');
        if (window.SGAnalytics) SGAnalytics.event('combo_to_cart', d.name || 'custom');
    });

    els.clear.addEventListener('click', () => {
        if (!SGCombo.get().items.length && !SGCombo.get().extras.length) return;
        if (!window.confirm('Remove all plants from this combo?')) return;
        SGCombo.clear();
        fillFields();
        renderList();
    });

    // ------------------------------------------------------------ ?customise=slug
    function findProduct(name) {
        const n = SG.normalize(name);
        if (!n) return null;
        const exact = pickable.find(p => SG.normalize(p.name) === n || SG.normalize(SG.displayName(p)) === n || (p.localName && SG.normalize(p.localName) === n));
        if (exact) return exact;
        const hits = SG.searchProducts(pickable, name, catalog.categories);
        return hits.length && SG.normalize(hits[0].name).split(' ').some(w => n.split(' ').includes(w)) ? hits[0] : null;
    }

    function prefillFrom(slug) {
        const combo = catalog.products.find(p => p.slug === slug && p.category === 'combo-packages');
        if (!combo || !combo.includes || !combo.includes.length) return false;
        const cur = SGCombo.get();
        if ((cur.items.length || cur.extras.length) && cur.from !== combo.name) {
            if (!window.confirm(`Replace the plants in your current combo with "${combo.name}"?`)) return false;
        } else if (cur.from === combo.name) return true;
        const total = combo.plantCount && combo.plantCount <= 100 ? combo.plantCount : combo.includes.length;
        const each = Math.max(1, Math.floor(total / combo.includes.length));
        let rem = Math.max(0, total - each * combo.includes.length);
        const items = [], extras = [];
        combo.includes.forEach(name => {
            const qty = each + (rem > 0 ? 1 : 0);
            if (rem > 0) rem -= 1;
            const p = findProduct(name);
            if (p) {
                const ex = items.find(i => i.id === p.id);
                if (ex) ex.qty += qty; else items.push({ id: p.id, qty });
            } else extras.push(`${name} × ${qty}`);
        });
        SGCombo.set({ items, extras, name: `${combo.name} (customised)`, from: combo.name, occasion: cur.occasion, budget: cur.budget, note: cur.note });
        if (window.SGAnalytics) SGAnalytics.event('combo_customise', combo.name);
        return true;
    }

    const params = new URLSearchParams(location.search);
    const customise = params.get('customise');
    if (customise) {
        prefillFrom(customise);
        params.delete('customise');
        const qs = params.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + '#build');
    }
    const preset = params.get('add');
    if (preset && byId[preset]) SGCombo.add(preset, 1);

    // "Build your own" shortcuts on the page switch to the builder tab
    document.addEventListener('click', (e) => {
        if (!e.target.closest('[data-go-build]')) return;
        const tabs = document.getElementById('combosTabs');
        if (!tabs) return;
        if (tabs.sgSelectTab) tabs.sgSelectTab('build');
        tabs.scrollIntoView({ behavior: window.SGMotion && SGMotion.reduce ? 'auto' : 'smooth', block: 'start' });
    });
    // tab switches change bar visibility
    const tabsRoot = document.getElementById('combosTabs');
    if (tabsRoot) tabsRoot.addEventListener('tabchange', () => { closeSheet(); renderSummary(); });

    SGCombo.onChange(() => { renderSummary(); });
    window.addEventListener('storage', (e) => { if (e.key === 'sgnf_combo_draft_v1') { fillFields(); renderList(); renderSummary(); } });

    fillFields();
    renderList();
    renderSummary();
})();
