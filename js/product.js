/** Product detail page: image gallery and quantity stepper. Cart and WhatsApp clicks are handled by cart.js. */
(function () {
    const main = document.getElementById('pdMainImage');
    document.querySelectorAll('.pd-thumb').forEach(btn => {
        btn.addEventListener('click', () => {
            if (main) main.src = btn.getAttribute('data-full');
            document.querySelectorAll('.pd-thumb').forEach(b => b.classList.toggle('active', b === btn));
        });
    });

    const qty = document.getElementById('pdQty');
    if (!qty) return;
    const clamp = () => {
        let v = parseInt(qty.value, 10);
        if (!isFinite(v) || v < 1) v = 1;
        if (v > 999) v = 999;
        qty.value = v;
    };
    document.querySelectorAll('[data-qty-step]').forEach(btn => {
        btn.addEventListener('click', () => {
            qty.value = (parseInt(qty.value, 10) || 1) + parseInt(btn.getAttribute('data-qty-step'), 10);
            clamp();
        });
    });
    qty.addEventListener('change', clamp);
})();
