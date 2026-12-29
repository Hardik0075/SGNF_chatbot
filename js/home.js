/** Home page: the one-input CO₂ teaser (electricity units → yearly CO₂ → trees to offset it). */
(function () {
    const form = document.getElementById('co2Mini');
    if (!form) return;
    const co2 = (window.CATALOG && window.CATALOG.co2) || {};
    const factor = (co2.factors && co2.factors.electricityKgPerKwh) || 0.72;
    const perTree = co2.averageKgPerTree || 22;
    const units = document.getElementById('co2Units');
    const range = document.getElementById('co2Range');
    const kgOut = document.getElementById('co2Kg');
    const treesOut = document.getElementById('co2Trees');
    const plan = document.getElementById('co2MiniPlan');

    function update(from) {
        let v = parseFloat(from.value);
        if (!isFinite(v) || v < 0) v = 0;
        if (from === units) range.value = Math.min(v, 1000);
        else units.value = v;
        const kg = Math.round(v * 12 * factor);
        const trees = Math.ceil(kg / perTree);
        kgOut.textContent = kg.toLocaleString('en-IN');
        treesOut.textContent = trees.toLocaleString('en-IN');
        plan.href = `/carbon.html?kwh=${encodeURIComponent(v)}#footprint`;
        [kgOut, treesOut].forEach(el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); });
    }
    units.addEventListener('input', () => update(units));
    range.addEventListener('input', () => update(range));
    update(units);
})();
