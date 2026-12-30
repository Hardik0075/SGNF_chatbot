/**
 * Tree CO₂ calculator (carbon.html#trees): species × count → yearly and 10/20-year estimates.
 * Species and kg/year come from content/settings/co2.json via window.CATALOG.co2.species.
 */
(function () {
    'use strict';
    const rowsEl = document.getElementById('tcRows');
    if (!rowsEl || !window.CATALOG || !CATALOG.co2) return;

    const species = (CATALOG.co2.species || []).slice();
    const groups = [...new Set(species.map(s => s.group))];
    const kgOf = {};
    species.forEach(s => { kgOf[s.name] = s.kg; });
    const business = CATALOG.business || {};
    const $ = (id) => document.getElementById(id);
    const esc = SG.esc;
    const fmt = (n, d) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
    let uid = 0;

    // Years 1–10 ramp up linearly to full absorption; after that, full rate.
    const RAMP_10 = 5.5;   // sum of y/10 for y = 1..10
    const RAMP_20 = 15.5;  // 5.5 + 10 full years

    function options(selected) {
        return groups.map(g => `<optgroup label="${esc(g)}">${species.filter(s => s.group === g)
            .map(s => `<option value="${esc(s.name)}"${s.name === selected ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>`).join('');
    }

    function addRow(name, count) {
        const id = 'tc' + (++uid);
        const li = document.createElement('li');
        li.className = 'tc-row';
        li.innerHTML = `<div class="field"><label for="${id}s">Species</label><select id="${id}s" data-tc-species>${options(name)}</select></div>
            <div class="field tc-count"><label for="${id}n">Trees</label><input id="${id}n" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${count}" data-tc-count></div>
            <button type="button" class="nav-icon-btn tc-remove" data-tc-remove aria-label="Remove this species"><i class="fas fa-xmark" aria-hidden="true"></i></button>
            <p class="tc-kg" data-tc-kg></p>`;
        rowsEl.appendChild(li);
        update();
        return li;
    }

    function rows() {
        return Array.from(rowsEl.querySelectorAll('.tc-row')).map(r => {
            const n = parseInt(r.querySelector('[data-tc-count]').value, 10);
            const name = r.querySelector('[data-tc-species]').value;
            return { name, count: isFinite(n) && n > 0 ? Math.min(n, 100000) : 0, kg: kgOf[name] || 0 };
        });
    }

    function update() {
        const list = rows();
        const trees = list.reduce((a, r) => a + r.count, 0);
        const year = list.reduce((a, r) => a + r.count * r.kg, 0);
        $('tcTrees').textContent = fmt(trees);
        $('tcYear').textContent = year >= 10000 ? `${fmt(year / 1000, 1)} t` : `${fmt(year)} kg`;
        $('tc10').textContent = `${fmt(year * RAMP_10 / 1000, 1)} t`;
        $('tc20').textContent = `${fmt(year * RAMP_20 / 1000, 1)} t`;
        $('tcWhatsApp').disabled = trees === 0;
        rowsEl.querySelectorAll('.tc-row').forEach(r => {
            const kg = kgOf[r.querySelector('[data-tc-species]').value];
            r.querySelector('[data-tc-kg]').textContent = kg ? `≈ ${kg} kg CO₂ / year per tree once mature` : '';
        });
        rowsEl.querySelectorAll('[data-tc-remove]').forEach(b => { b.hidden = rowsEl.children.length < 2; });
    }

    rowsEl.addEventListener('input', update);
    rowsEl.addEventListener('change', update);
    rowsEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-tc-remove]');
        if (!b) return;
        const row = b.closest('.tc-row');
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        update();
        if (next) next.querySelector('select').focus();
    });
    $('tcAdd').addEventListener('click', () => {
        const used = rows().map(r => r.name);
        const mix = (CATALOG.co2.suggestedMix || []).concat(species.map(s => s.name));
        const name = mix.find(n => kgOf[n] && used.indexOf(n) === -1) || species[0].name;
        addRow(name, 5).querySelector('select').focus();
    });

    $('tcWhatsApp').addEventListener('click', () => {
        const list = rows().filter(r => r.count > 0);
        if (!list.length) return;
        const year = list.reduce((a, r) => a + r.count * r.kg, 0);
        const text = [`Hello ${business.name},`, '', 'I would like to plant these trees:', '']
            .concat(list.map(r => `- ${r.name} × ${r.count}`))
            .concat(['', `Estimated CO₂ absorption: ~${fmt(year)} kg per year once mature`, '', 'Location: ', 'Do you also plant them? Please share the price.', '', 'Thank you.']).join('\n');
        if (window.SGAnalytics) SGAnalytics.event('tree_calc_whatsapp', `${list.length} species`);
        SGWhatsApp.openWhatsApp(business.whatsappNumber, text);
    });

    const start = (CATALOG.co2.suggestedMix || []).filter(n => kgOf[n]).slice(0, 2);
    (start.length ? start : [species[0].name]).forEach((n, i) => addRow(n, i === 0 ? 10 : 5));
})();
