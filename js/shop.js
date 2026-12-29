/**
 * Plants page: search, category, price and availability filters, sorting and "Load more".
 * Combos and services have their own pages, so they are left out here.
 * Filter state lives in the URL (?q=&category=&min=&max=&avail=&oos=1&sort=) so links can be shared
 * and the view survives a refresh. The full grid is pre-rendered by the build for search engines.
 */
(function () {
    const catalog = window.CATALOG;
    if (!catalog) return;
    const HIDDEN_CATS = ['combo-packages', 'garden-services'];
    const PAGE = 24;
    const products = catalog.products.filter(p => HIDDEN_CATS.indexOf(p.category) === -1);
    const categories = catalog.categories;
    const business = catalog.business;

    const $ = (id) => document.getElementById(id);
    const grid = $('shopGrid');
    const search = $('shopSearch');
    const sort = $('shopSort');
    const sortSheet = $('shopSortSheet');
    const min = $('priceMin');
    const max = $('priceMax');
    const count = $('shopCount');
    const chips = $('shopCategories');
    const availBox = $('availFilters');
    const empty = $('shopEmpty');
    const panel = $('shopFilters');
    const toggle = $('filtersToggle');
    const moreWrap = $('shopMoreWrap');
    const moreBtn = $('shopMore');
    const moreText = $('shopMoreText');
    if (!grid) return;

    const STATUS_ORDER = ['available', 'limited', 'preorder'];
    const present = new Set(products.map(p => p.availability).filter(Boolean));
    let state = readState();
    let shown = PAGE;
    let current = [];

    function readState() {
        const q = new URLSearchParams(location.search);
        return {
            q: q.get('q') || '',
            category: HIDDEN_CATS.indexOf(q.get('category')) === -1 ? (q.get('category') || '') : '',
            min: q.get('min') || '',
            max: q.get('max') || '',
            avail: (q.get('avail') || '').split(',').filter(Boolean),
            oos: q.get('oos') === '1',
            sort: q.get('sort') || 'featured'
        };
    }

    function writeState() {
        const q = new URLSearchParams();
        if (state.q) q.set('q', state.q);
        if (state.category) q.set('category', state.category);
        if (state.min) q.set('min', state.min);
        if (state.max) q.set('max', state.max);
        if (state.avail.length) q.set('avail', state.avail.join(','));
        if (state.oos) q.set('oos', '1');
        if (state.sort && state.sort !== 'featured') q.set('sort', state.sort);
        const qs = q.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }

    function buildControls() {
        const cats = categories.filter(c => HIDDEN_CATS.indexOf(c.slug) === -1 && products.some(p => SG.inCategory(p, c.slug)));
        chips.innerHTML = [`<button type="button" class="chip-btn" data-cat="">All <span>${products.length}</span></button>`]
            .concat(cats.map(c => `<button type="button" class="chip-btn" data-cat="${SG.esc(c.slug)}">${SG.esc(c.name)} <span>${products.filter(p => SG.inCategory(p, c.slug)).length}</span></button>`))
            .join('');

        const statuses = STATUS_ORDER.filter(s => present.has(s));
        let html = statuses.map(s => `<label class="check"><input type="checkbox" name="avail" value="${s}"> ${SG.AVAILABILITY[s].label}</label>`).join('');
        if (present.has('out_of_stock')) html += '<label class="check"><input type="checkbox" id="oosToggle"> Include out of stock</label>';
        if (html) availBox.innerHTML = html;

        if (!products.some(SG.hasPrice)) min.closest('.filter-group').querySelector('.field-hint').hidden = false;
        else min.closest('.filter-group').querySelector('.field-hint').hidden = true;
    }

    function syncControls() {
        if (document.activeElement !== search) search.value = state.q;
        sort.value = state.sort;
        if (sortSheet) sortSheet.value = state.sort;
        min.value = state.min;
        max.value = state.max;
        chips.querySelectorAll('[data-cat]').forEach(b => {
            const on = b.getAttribute('data-cat') === state.category;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        availBox.querySelectorAll('input[name="avail"]').forEach(i => { i.checked = state.avail.indexOf(i.value) !== -1; });
        const oos = $('oosToggle');
        if (oos) oos.checked = state.oos;
        const active = !!(state.min || state.max || state.avail.length || state.oos);
        $('filtersDot').hidden = !active;
    }

    function filtered() {
        let list = products.filter(p => state.oos || p.availability !== 'out_of_stock');
        if (state.category) list = list.filter(p => SG.inCategory(p, state.category));
        if (state.avail.length) list = list.filter(p => state.avail.indexOf(p.availability) !== -1 || (state.oos && p.availability === 'out_of_stock'));
        const lo = parseFloat(state.min), hi = parseFloat(state.max);
        if (isFinite(lo) || isFinite(hi)) {
            list = list.filter(p => SG.hasPrice(p) && (!isFinite(lo) || p.price >= lo) && (!isFinite(hi) || p.price <= hi));
        }
        list = SG.searchProducts(list, state.q, categories);
        return SG.sortProducts(list, state.sort);
    }

    function renderPage(animateFrom) {
        const slice = current.slice(0, shown);
        const html = slice.map(p => SG.productCardHTML(p, { categories, business })).join('');
        if (animateFrom) {
            const tmp = document.createElement('div');
            tmp.innerHTML = current.slice(animateFrom, shown).map(p => SG.productCardHTML(p, { categories, business })).join('');
            Array.from(tmp.children).forEach((el, i) => {
                el.setAttribute('data-reveal', '');
                el.style.setProperty('--reveal-i', String(i % 8));
                grid.appendChild(el);
            });
        } else {
            grid.innerHTML = html;
            Array.from(grid.children).forEach((el, i) => { el.setAttribute('data-reveal', ''); el.style.setProperty('--reveal-i', String(i % 8)); });
        }
        if (window.SGMotion) SGMotion.observe(grid);
        const left = current.length - shown;
        moreWrap.hidden = left <= 0;
        if (left > 0) moreText.textContent = `Showing ${shown} of ${current.length} plants`;
    }

    function render() {
        current = filtered();
        shown = PAGE;
        renderPage();
        const priceFiltered = state.min || state.max;
        count.textContent = `${current.length} plant${current.length === 1 ? '' : 's'}${priceFiltered ? ' (items with "Price on request" are hidden by the price filter)' : ''}`;
        $('filtersApply').textContent = `Show ${current.length} result${current.length === 1 ? '' : 's'}`;
        empty.hidden = current.length > 0;
        if (!current.length) {
            const q = state.q ? `"${state.q}"` : 'these filters';
            empty.querySelector('[data-empty-text]').textContent = `We couldn't find ${q} on the website yet. The nursery may still have it. Ask us on WhatsApp.`;
        }
        const cat = categories.find(c => c.slug === state.category);
        const h1 = $('shopTitle');
        if (h1) h1.textContent = cat ? `${cat.name} in Jaipur` : 'Buy Plants Online in Jaipur';
    }

    function update(partial) {
        Object.assign(state, partial);
        writeState();
        syncControls();
        render();
    }

    // Filters panel: sidebar on desktop, bottom sheet on phones.
    const desktop = window.matchMedia('(min-width: 1024px)');
    let backdrop = null;
    function setSheet(open) {
        if (desktop.matches) open = false;
        panel.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open) {
            backdrop = document.createElement('div');
            backdrop.className = 'sheet-backdrop';
            backdrop.addEventListener('click', () => setSheet(false));
            document.body.appendChild(backdrop);
            requestAnimationFrame(() => backdrop.classList.add('show'));
            if (window.SGScrollLock) SGScrollLock.lock();
            setTimeout(() => { const f = panel.querySelector('select, input, button'); if (f) f.focus(); }, 120);
        } else if (backdrop) {
            const b = backdrop; backdrop = null;
            b.classList.remove('show');
            setTimeout(() => b.remove(), 300);
            if (window.SGScrollLock) SGScrollLock.unlock();
        }
    }
    toggle.addEventListener('click', () => setSheet(!panel.classList.contains('open')));
    panel.querySelectorAll('[data-filters-close]').forEach(b => b.addEventListener('click', () => setSheet(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('open')) setSheet(false); });
    desktop.addEventListener('change', () => setSheet(false));

    buildControls();
    syncControls();
    render();

    let t = null;
    search.addEventListener('input', () => {
        clearTimeout(t);
        t = setTimeout(() => update({ q: search.value.trim() }), 200);
    });
    $('shopSearchForm').addEventListener('submit', (e) => { e.preventDefault(); update({ q: search.value.trim() }); search.blur(); });
    sort.addEventListener('change', () => update({ sort: sort.value }));
    if (sortSheet) sortSheet.addEventListener('change', () => update({ sort: sortSheet.value }));
    [min, max].forEach(el => el.addEventListener('change', () => update({ min: min.value, max: max.value })));
    chips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        update({ category: b.getAttribute('data-cat') });
        b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    });
    availBox.addEventListener('change', (e) => {
        if (e.target.id === 'oosToggle') return update({ oos: e.target.checked });
        update({ avail: Array.from(availBox.querySelectorAll('input[name="avail"]:checked')).map(i => i.value) });
    });
    $('clearFilters').addEventListener('click', () => update({ q: '', category: '', min: '', max: '', avail: [], oos: false, sort: 'featured' }));
    moreBtn.addEventListener('click', () => {
        const from = shown;
        shown += PAGE;
        renderPage(from);
    });
    if (location.hash === '#search') search.focus();
})();
