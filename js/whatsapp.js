/**
 * WhatsApp message builders, shared by the browser and the build script.
 * Every message is generated from catalogue data and sent with click-to-chat (wa.me).
 * Nothing is sent to any server: the customer reviews and sends the message in WhatsApp.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SGWhatsApp = api;
})(typeof self !== 'undefined' ? self : this, function () {
    const NON_PLANT = ['seeds', 'pots-planters', 'soil-fertilisers', 'gardening-accessories', 'combo-packages'];
    const MAX_URL_TEXT = 1800; // keep links comfortably below WhatsApp/browser URL limits

    function inr(n) {
        return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    }

    function priced(p) {
        return typeof p.price === 'number' && isFinite(p.price) && p.price > 0;
    }

    function link(p, business) {
        return business && business.siteUrl ? `${business.siteUrl}/products/${p.slug}/` : '';
    }

    function waUrl(number, text) {
        return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
    }

    const homeDelivery = (business) => !!(business && business.delivery && business.delivery.homeDelivery);

    function buildProductMessage(p, qty, business) {
        const name = business.name;
        const kind = p.category === 'garden-services' ? 'service'
            : (NON_PLANT.indexOf(p.category) !== -1 ? 'product' : 'plant');
        const lines = [
            `Hello ${name},`,
            '',
            `I am interested in ${kind === 'service' ? 'the following service' : `purchasing the following ${kind}`}:`,
            '',
            `${kind === 'service' ? 'Service' : 'Product'}: ${p.name}`
        ];
        if (p.variety) lines.push(`Variety: ${p.variety}`);
        lines.push(`Price: ${priced(p) ? inr(p.price) : 'Please share the price'}`);
        if (kind !== 'service') lines.push(`Quantity: ${qty || 1}`);
        const url = link(p, business);
        if (url) lines.push(`Link: ${url}`);
        lines.push('', kind === 'service'
            ? 'Please share the details and charges.'
            : (homeDelivery(business) ? 'Please confirm availability and delivery details.' : 'Please confirm availability and when I can pick it up from the nursery.'), '', 'Thank you.');
        return lines.join('\n');
    }

    /**
     * lines: [{ product, qty }]
     * customer: { name, mobile, location, preference, notes }
     */
    function buildCartMessage(lines, customer, business, opts) {
        opts = opts || {};
        const withLinks = opts.withLinks !== false;
        let total = 0;
        let unpriced = 0;
        const out = [`Hello ${business.name},`, '', 'I would like to enquire about the following plants:', ''];

        lines.forEach((l, i) => {
            const p = l.product;
            out.push(`${i + 1}. ${p.name}`);
            if (p.variety) out.push(`   Variety: ${p.variety}`);
            if (priced(p)) {
                const sub = p.price * l.qty;
                total += sub;
                out.push(`   Price: ${inr(p.price)}`);
                out.push(`   Quantity: ${l.qty}`);
                out.push(`   Subtotal: ${inr(sub)}`);
            } else {
                unpriced += 1;
                out.push('   Price: To be confirmed');
                out.push(`   Quantity: ${l.qty}`);
            }
            const url = withLinks ? link(p, business) : '';
            if (url) out.push(`   Link: ${url}`);
            out.push('');
        });

        if (total > 0) {
            out.push(`Estimated Total: ${inr(total)}${unpriced ? ` (+ ${unpriced} item${unpriced > 1 ? 's' : ''} with price to be confirmed)` : ''}`);
        } else {
            out.push('Estimated Total: To be confirmed');
        }
        out.push('', 'Please confirm:', '- Product availability.', '- Final pricing.');
        if (homeDelivery(business)) out.push('- Delivery charges.', '- Expected delivery time.');
        else out.push('- When I can pick up the plants from the nursery.');
        out.push('');
        out.push('Customer Details:');
        out.push(`Name: ${customer.name}`);
        if (customer.mobile) out.push(`Mobile: ${customer.mobile}`);
        if (customer.location) out.push(`Location: ${customer.location}`);
        out.push(`${homeDelivery(business) ? 'Delivery Preference' : 'Collection'}: ${customer.preference}`);
        if (customer.notes) out.push(`Additional Instructions: ${customer.notes}`);
        out.push('', 'Please contact me regarding this order.', '', 'Thank you.');

        const text = out.join('\n');
        // Very large carts: drop the product links so the WhatsApp link still opens.
        if (withLinks && encodeURIComponent(text).length > MAX_URL_TEXT * 3) {
            return buildCartMessage(lines, customer, business, { withLinks: false });
        }
        return text;
    }

    function buildGeneralMessage(location, business) {
        return [
            `Hello ${business.name},`,
            '',
            'I visited your website and would like to enquire about your plants and nursery products.',
            '',
            'Please share the available products and pricing.',
            '',
            `My location: ${location || '[Please add your location]'}`,
            '',
            'Thank you.'
        ].join('\n');
    }

    /**
     * Opens WhatsApp. Call directly inside a click/submit handler so pop-up blockers allow it.
     * Mobile: opens the app in the same tab. Desktop: opens WhatsApp Web in a new tab.
     */
    function openWhatsApp(number, text) {
        const url = waUrl(number, text);
        if (typeof window === 'undefined') return url;
        const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        if (mobile) {
            window.location.href = url;
        } else {
            // No 'noopener' feature here: with it, window.open always returns null
            // and we could not detect a blocked pop-up.
            const w = window.open(url, '_blank');
            if (w) { try { w.opener = null; } catch (e) { /* ignore */ } }
            else window.location.href = url;
        }
        return url;
    }

    return { waUrl, buildProductMessage, buildCartMessage, buildGeneralMessage, openWhatsApp };
});
