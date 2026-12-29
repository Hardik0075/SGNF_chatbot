/**
 * Shop page: search, category, price and availability filters, sorting.
 * Filter state lives in the URL (?q=&category=&min=&max=&avail=&oos=1&sort=) so links can be shared
 * and the view survives a refresh. The full grid is pre-rendered by the build for search engines.
 */
(function () {
    const catalog = window.CATALOG;
    if (!catalog) return;
    const products = catalog.products;
    const categories = catalog.categories;
    const business = catalog.business;

    const $ = (id) => document.getElementById(id);
    const grid = $('shopGrid');
    const search = $('shopSearch');
    const sort = $('shopSort');
    const min = $('priceMin');
    const max = $('priceMax');
    const count = $('shopCount');
    const chips = $('shopCategories');
    const availBox = $('availFilters');
    const empty = $('shopEmpty');
    const filtersPanel = $('shopFilters');
    const filtersToggle = $('filtersToggle');
    if (!grid) return;

    const STATUS_ORDER = ['available', 'limited', 'preorder'];
    const present = new Set(products.map(p => p.availability).filter(Boolean));
    let state = readState();

    function readState() {
        const q = new URLSearchParams(location.search);
        return {
            q: q.get('q') || '',
            category: q.get('category') || '',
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
        chips.innerHTML = [`<button type="button" class="chip-btn" data-cat="">All</button>`]
            .concat(categories.filter(c => c.count > 0).map(c => `<button type="button" class="chip-btn" data-cat="${SG.esc(c.slug)}">${SG.esc(c.name)} <span>${c.count}</span></button>`))
            .join('');

        const statuses = STATUS_ORDER.filter(s => present.has(s));
        let html = statuses.map(s => `<label class="check"><input type="checkbox" name="avail" value="${s}"> ${SG.AVAILABILITY[s].label}</label>`).join('');
        if (present.has('out_of_stock')) html += '<label class="check"><input type="checkbox" id="oosToggle"> Include out of stock</label>';
        if (html) availBox.innerHTML = html;
        else availBox.closest('.filter-group').hidden = true;

        if (!products.some(SG.hasPrice)) min.closest('.filter-group').hidden = true;
    }

    function syncControls() {
        search.value = state.q;
        sort.value = state.sort;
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

    function render() {
        const list = filtered();
        grid.innerHTML = list.map(p => SG.productCardHTML(p, { categories, business })).join('');
        const priceFiltered = state.min || state.max;
        count.textContent = `${list.length} item${list.length === 1 ? '' : 's'}${priceFiltered ? ' (items with "Price on request" are hidden by the price filter)' : ''}`;
        empty.hidden = list.length > 0;
        if (!list.length) {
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
    [min, max].forEach(el => el.addEventListener('change', () => update({ min: min.value, max: max.value })));
    chips.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (b) update({ category: b.getAttribute('data-cat') });
    });
    availBox.addEventListener('change', (e) => {
        if (e.target.id === 'oosToggle') return update({ oos: e.target.checked });
        update({ avail: Array.from(availBox.querySelectorAll('input[name="avail"]:checked')).map(i => i.value) });
    });
    $('clearFilters').addEventListener('click', () => update({ q: '', category: '', min: '', max: '', avail: [], oos: false, sort: 'featured' }));
    if (filtersToggle) {
        filtersToggle.addEventListener('click', () => {
            const open = filtersPanel.classList.toggle('open');
            filtersToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
    }
    if (location.hash === '#search') search.focus();
})();
