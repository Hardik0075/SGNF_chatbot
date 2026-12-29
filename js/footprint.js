/**
 * Carbon footprint calculator (carbon.html#footprint).
 * Factors come from content/settings/co2.json via window.CATALOG.co2.
 * State lives in the query string so a result can be shared: ?m=home&kwh=250&car=600...#footprint
 */
(function () {
    'use strict';
    const form = document.getElementById('fpForm');
    if (!form || !window.CATALOG || !CATALOG.co2) return;

    const co2 = CATALOG.co2;
    const f = co2.factors;
    const business = CATALOG.business || {};
    const $ = (id) => document.getElementById(id);
    const FIELDS = { kwh: 'fpKwh', car: 'fpCarKm', bike: 'fpBikeKm', lpg: 'fpLpg', dom: 'fpDomFlights', intl: 'fpIntFlights', diesel: 'fpDiesel', people: 'fpPeople' };
    const SOURCES = [
        { key: 'elec', label: 'Electricity', color: '#e9a23b' },
        { key: 'road', label: 'Road travel', color: '#2f7d8c' },
        { key: 'lpg', label: 'Cooking gas', color: '#c2603b' },
        { key: 'air', label: 'Flights', color: '#6a5acd' },
        { key: 'diesel', label: 'Generator', color: '#5b6b62' }
    ];

    const speciesKg = {};
    (co2.species || []).forEach(s => { speciesKg[s.name] = s.kg; });
    const mix = (co2.suggestedMix || []).filter(n => speciesKg[n]);
    const mixKg = mix.length ? mix.reduce((a, n) => a + speciesKg[n], 0) / mix.length : (co2.averageKgPerTree || 22);
    $('fpMixKg').textContent = String(Math.round(mixKg));

    const num = (id) => { const v = parseFloat($(id).value); return isFinite(v) && v > 0 ? Math.min(v, 1e7) : 0; };
    const mode = () => (form.querySelector('input[name="mode"]:checked') || {}).value || 'home';
    const fmt = (n, d) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });

    function compute() {
        const m = mode();
        const carF = { petrol: f.petrolCarKgPerKm, diesel: f.dieselCarKgPerKm, cng: f.cngCarKgPerKm }[$('fpFuel').value] || f.petrolCarKgPerKm;
        const parts = {
            elec: num('fpKwh') * 12 * f.electricityKgPerKwh,
            road: num('fpCarKm') * 12 * carF + num('fpBikeKm') * 12 * f.twoWheelerKgPerKm,
            lpg: num('fpLpg') * (m === 'business' ? f.lpgKgPerCommercialCylinder : f.lpgKgPerDomesticCylinder),
            air: num('fpDomFlights') * f.domesticFlightKgPerTrip + num('fpIntFlights') * f.internationalFlightKgPerTrip,
            diesel: m === 'business' ? num('fpDiesel') * 12 * f.dieselKgPerLitre : 0
        };
        const total = Object.values(parts).reduce((a, b) => a + b, 0);
        const trees = total > 0 ? Math.ceil(total / mixKg) : 0;
        return { m, parts, total, trees, people: Math.round(num('fpPeople')) };
    }

    function mixSplit(trees) {
        if (!trees || !mix.length) return [];
        const each = Math.floor(trees / mix.length);
        let rem = trees - each * mix.length;
        return mix.map(n => { const q = each + (rem > 0 ? 1 : 0); if (rem > 0) rem--; return { name: n, qty: q }; }).filter(x => x.qty > 0);
    }

    let last = null;
    function render() {
        const r = compute();
        last = r;
        $('fpTonnes').textContent = fmt(r.total / 1000, 1);
        const per = $('fpPerPerson');
        if (r.people > 1 && r.total > 0) {
            per.hidden = false;
            per.textContent = `≈ ${fmt(r.total / 1000 / r.people, 2)} t per ${r.m === 'business' ? 'employee' : 'person'}`;
        } else per.hidden = true;
        const bar = $('fpBar');
        const legend = $('fpLegend');
        const shown = SOURCES.filter(s => r.parts[s.key] > 0);
        bar.innerHTML = r.total > 0
            ? shown.map(s => `<span style="--w:${(r.parts[s.key] / r.total * 100).toFixed(2)}%;--c:${s.color}" title="${s.label}"></span>`).join('')
            : '<span class="fp-bar-empty"></span>';
        bar.setAttribute('aria-label', r.total > 0 ? 'Breakdown: ' + shown.map(s => `${s.label} ${Math.round(r.parts[s.key] / r.total * 100)}%`).join(', ') : 'No data yet');
        legend.innerHTML = shown.map(s => `<li><i style="background:${s.color}" aria-hidden="true"></i>${s.label}<b>${fmt(r.parts[s.key])} kg</b></li>`).join('');
        $('fpTrees').textContent = fmt(r.trees);
        $('fpLiveT').textContent = fmt(r.total / 1000, 1) + ' t';
        $('fpLiveTrees').textContent = fmt(r.trees);
        const split = mixSplit(r.trees);
        $('fpMix').innerHTML = (split.length ? split : mix.map(n => ({ name: n, qty: 0 })))
            .map(x => `<li><i class="fas fa-tree" aria-hidden="true"></i> ${x.name}${x.qty ? ` <b>× ${fmt(x.qty)}</b>` : ''}</li>`).join('');
        $('fpWhatsApp').disabled = r.total <= 0;
        $('fpShare').disabled = r.total <= 0;
    }

    function applyMode() {
        const m = mode();
        form.querySelectorAll('[data-mode-text]').forEach(el => { el.hidden = el.dataset.modeText !== m; });
        form.querySelectorAll('[data-mode-only]').forEach(el => { el.hidden = el.dataset.modeOnly !== m; });
    }

    // ------------------------------------------------------------ URL state
    function stateQuery() {
        const p = new URLSearchParams();
        p.set('m', mode());
        Object.keys(FIELDS).forEach(k => { const v = num(FIELDS[k]); if (v) p.set(k, String(v)); });
        if ($('fpFuel').value !== 'petrol') p.set('fuel', $('fpFuel').value);
        return p.toString();
    }
    let urlTimer;
    function saveUrl() {
        clearTimeout(urlTimer);
        urlTimer = setTimeout(() => {
            history.replaceState(null, '', location.pathname + '?' + stateQuery() + (location.hash || '#footprint'));
        }, 400);
    }
    function loadUrl() {
        const p = new URLSearchParams(location.search);
        if (p.get('m') === 'business') form.querySelector('input[name="mode"][value="business"]').checked = true;
        Object.keys(FIELDS).forEach(k => { const v = parseFloat(p.get(k)); if (isFinite(v) && v > 0) $(FIELDS[k]).value = String(v); });
        const fuel = p.get('fuel');
        if (fuel && $('fpFuel').querySelector(`option[value="${CSS.escape(fuel)}"]`)) $('fpFuel').value = fuel;
        return p.has('kwh') || p.has('car') || p.has('m');
    }

    form.addEventListener('input', () => { applyMode(); render(); saveUrl(); });
    form.addEventListener('change', () => { applyMode(); render(); saveUrl(); });
    form.addEventListener('submit', (e) => e.preventDefault());
    $('fpReset').addEventListener('click', () => {
        Object.values(FIELDS).forEach(id => { $(id).value = '0'; });
        $('fpFuel').value = 'petrol';
        applyMode(); render();
        history.replaceState(null, '', location.pathname + '#footprint');
    });

    // audience chips set the mode
    document.querySelectorAll('[data-mode-link]').forEach(a => a.addEventListener('click', () => {
        const r = form.querySelector(`input[name="mode"][value="${a.dataset.modeLink}"]`);
        if (r) { r.checked = true; applyMode(); render(); }
    }));

    // ------------------------------------------------------------ actions
    function message(r) {
        const lines = [`Hello ${business.name},`, '', `I used the carbon footprint calculator on your website (${r.m === 'business' ? 'business / office' : 'home'}).`, ''];
        lines.push(`Estimated footprint: ${fmt(r.total / 1000, 1)} tonnes CO₂ per year`);
        SOURCES.forEach(s => { if (r.parts[s.key] > 0) lines.push(`- ${s.label}: ${fmt(r.parts[s.key])} kg`); });
        lines.push('', `Trees to offset it: about ${fmt(r.trees)} mature trees`);
        const split = mixSplit(r.trees);
        if (split.length) lines.push(`Suggested mix: ${split.map(x => `${x.name} × ${x.qty}`).join(', ')}`);
        lines.push('', 'I would like to plan a tree plantation.', 'Location: ', 'Planting site (home / farm / school / office): ', '', 'Please share options, charges and the plantation certificate details.', '', 'Thank you.');
        return lines.join('\n');
    }
    $('fpWhatsApp').addEventListener('click', () => {
        if (!last || last.total <= 0) return;
        if (window.SGAnalytics) SGAnalytics.event('footprint_whatsapp', `${Math.round(last.total)}kg`);
        SGWhatsApp.openWhatsApp(business.whatsappNumber, message(last));
    });
    $('fpShare').addEventListener('click', async () => {
        const url = location.origin + location.pathname + '?' + stateQuery() + '#footprint';
        let ok = false;
        try {
            if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
                await navigator.share({ title: 'My carbon footprint', text: `My footprint is ${fmt(last.total / 1000, 1)} t CO₂/year – ${fmt(last.trees)} trees would offset it.`, url });
                return;
            }
            await navigator.clipboard.writeText(url); ok = true;
        } catch (e) { if (e && e.name === 'AbortError') return; }
        if (window.SGCart && SGCart.toast) SGCart.toast(ok ? '<i class="fas fa-check" aria-hidden="true"></i> Link copied' : `Copy this link: ${SG.esc(url)}`);
    });

    loadUrl();
    applyMode();
    render();
})();
