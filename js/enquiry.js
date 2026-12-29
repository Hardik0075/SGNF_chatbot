/**
 * Enquiry page (cart.html): review items, enter details, send everything on WhatsApp.
 * Customer details are used only to build the WhatsApp message. They are not stored or sent anywhere else.
 */
(function () {
    const catalog = window.CATALOG;
    if (!catalog || !window.SGCart) return;
    const business = catalog.business;
    const list = document.getElementById('cartPageLines');
    const form = document.getElementById('enquiryForm');
    const formWrap = document.getElementById('enquiryFormWrap');
    const sent = document.getElementById('enquirySent');

    function render() {
        SGCart.renderLines(list, true);
        const has = SGCart.lines().length > 0;
        formWrap.hidden = !has;
        document.getElementById('cartClear').hidden = !has;
    }
    SGCart.onChange(render);
    render();

    document.getElementById('cartClear').addEventListener('click', () => {
        if (confirm('Remove all items from your enquiry?')) SGCart.clear();
    });

    function setError(field, msg) {
        const group = field.closest('.field');
        const err = group.querySelector('.field-error');
        group.classList.toggle('has-error', !!msg);
        field.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (err) err.textContent = msg || '';
    }

    function validate() {
        const f = form.elements;
        let firstBad = null;
        const check = (el, msg) => { setError(el, msg); if (msg && !firstBad) firstBad = el; };

        check(f.name, f.name.value.trim().length < 2 ? 'Please enter your name.' : '');
        const mobile = f.mobile.value.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
        check(f.mobile, f.mobile.value.trim() && !/^[6-9]\d{9}$/.test(mobile) ? 'Please enter a valid 10-digit mobile number, or leave it empty.' : '');
        const pref = form.querySelector('input[name="preference"]:checked');
        const prefGroup = form.querySelector('[data-pref-group]');
        prefGroup.classList.toggle('has-error', !pref);
        prefGroup.querySelector('.field-error').textContent = pref ? '' : 'Please choose delivery or pickup.';
        if (!pref && !firstBad) firstBad = form.querySelector('input[name="preference"]');
        // Location is needed only when the customer wants the plants delivered.
        const needLocation = !!pref && pref.value !== 'Nursery Pickup';
        check(f.location, needLocation && f.location.value.trim().length < 2 ? 'Please enter your location so we can confirm delivery.' : '');

        if (firstBad) firstBad.focus();
        return firstBad ? null : {
            name: f.name.value.trim(),
            mobile: f.mobile.value.trim() ? mobile : '',
            location: f.location.value.trim(),
            preference: pref.value,
            notes: f.notes.value.trim()
        };
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const lines = SGCart.lines();
        if (!lines.length) return;
        const customer = validate();
        if (!customer) return;
        const text = SGWhatsApp.buildCartMessage(lines, customer, business);
        if (window.SGAnalytics) SGAnalytics.event('whatsapp-cart', `${lines.length} items`);
        const url = SGWhatsApp.openWhatsApp(business.whatsappNumber, text);
        const fallback = document.getElementById('enquiryFallback');
        fallback.href = url;
        document.getElementById('enquiryText').value = text;
        sent.hidden = false;
        sent.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    form.addEventListener('input', (e) => {
        const group = e.target.closest('.field');
        if (group && group.classList.contains('has-error')) setError(e.target, '');
    });

    document.getElementById('enquiryCopy').addEventListener('click', () => {
        const ta = document.getElementById('enquiryText');
        ta.hidden = false;
        ta.select();
        const done = () => SGCart.toast('Message copied. Paste it in WhatsApp to ' + business.phone + '.');
        if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(done, () => document.execCommand('copy') && done());
        else if (document.execCommand('copy')) done();
    });

    document.getElementById('enquiryDone').addEventListener('click', () => {
        SGCart.clear();
        form.reset(); // restores the default choice (e.g. Nursery Pickup when delivery is off)
        sent.hidden = true;
        SGCart.toast('Enquiry cleared. Thank you!');
    });
})();
