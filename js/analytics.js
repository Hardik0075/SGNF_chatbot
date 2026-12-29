/**
 * Privacy-friendly analytics with GoatCounter (free, no cookies, no personal data).
 * Off until a GoatCounter code is set in content/settings/business.json → analytics.goatcounterCode.
 * Tracks page views (GoatCounter reads ?utm_source=… automatically as the campaign/referrer)
 * plus these events: add-to-cart, whatsapp-product, whatsapp-cart, whatsapp-general, share-product.
 */
(function () {
    const biz = (window.CATALOG && window.CATALOG.business) || {};
    const code = biz.analytics && String(biz.analytics.goatcounterCode || '').trim();
    const local = ['localhost', '127.0.0.1', ''].indexOf(location.hostname) !== -1;
    const queue = [];

    window.SGAnalytics = {
        event(name, title) {
            if (!code || local) return;
            const send = () => window.goatcounter.count({ path: name, title: title || name, event: true });
            if (window.goatcounter && window.goatcounter.count) send();
            else queue.push(send);
        }
    };

    if (!code || local || !/^[a-z0-9-]+$/i.test(code)) return;
    window.goatcounter = window.goatcounter || {};
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', `https://${code}.goatcounter.com/count`);
    s.onload = () => { while (queue.length) queue.shift()(); };
    document.head.appendChild(s);
})();
