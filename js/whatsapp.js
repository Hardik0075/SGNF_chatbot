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
     * lines: [{ kind: 'product', product, qty }] or [{ kind: 'combo', name, qty, items: [{ product, qty }], extras, occasion, note }]
     * customer: { name, mobile, location, preference, notes }
     */
    function buildCartMessage(lines, customer, business, opts) {
        opts = opts || {};
        const withLinks = opts.withLinks !== false;
        let total = 0;
        let unpriced = 0;
        const out = [`Hello ${business.name},`, '', 'I would like to enquire about the following plants:', ''];

        lines.forEach((l, i) => {
            if (l.kind === 'combo') {
                const sum = comboSums(l.items, l.qty);
                total += sum.total;
                if (sum.unpriced || (l.extras || []).length) unpriced += 1;
                out.push(`${i + 1}. Custom combo: ${l.name}${l.qty > 1 ? ` (${l.qty} sets)` : ''}`);
                comboItemLines(l.items, l.extras).forEach(t => out.push('   ' + t));
                if (l.occasion) out.push(`   Occasion: ${l.occasion}`);
                if (l.note) out.push(`   Note: ${l.note}`);
                out.push(`   Plants: ${sum.plants}`);
                if (sum.total > 0) out.push(`   Subtotal: ${inr(sum.total)}${sum.unpriced || (l.extras || []).length ? ' (+ prices to be confirmed)' : ''}`);
                out.push('');
                return;
            }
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


    /** Totals for combo contents: [{ product, qty }] × number of sets. */
    function comboSums(items, times) {
        let total = 0, unpriced = 0, plants = 0, co2 = 0;
        (items || []).forEach(x => {
            plants += x.qty;
            co2 += (x.product.co2KgPerYear || 0) * x.qty;
            if (priced(x.product)) total += x.product.price * x.qty;
            else unpriced += 1;
        });
        const t = times || 1;
        return { total: total * t, unpriced, plants: plants * t, co2: co2 * t };
    }

    function comboItemLines(items, extras) {
        return (items || []).map(x => {
            const p = x.product;
            const name = p.variety ? `${p.name} (${p.variety})` : p.name;
            return `- ${name} × ${x.qty}${priced(p) ? ` @ ${inr(p.price)}` : ', price to be confirmed'}`;
        }).concat((extras || []).map(e => `- ${e}`));
    }

    /**
     * Custom combo from the builder.
     * combo: { name, occasion, budget, note, items: [{ product, qty }], extras: [] }
     * customer: { name, location, preference }
     */
    function buildComboMessage(combo, customer, business) {
        const sum = comboSums(combo.items, 1);
        const out = [`Hello ${business.name},`, '', 'I would like to order a custom plant combo:', ''];
        out.push(`Combo: ${combo.name || 'My custom combo'}`);
        if (combo.occasion) out.push(`Occasion: ${combo.occasion}`);
        if (combo.budget) out.push(`Budget: ${combo.budget}`);
        out.push('');
        comboItemLines(combo.items, combo.extras).forEach(t => out.push(t));
        out.push('');
        out.push(`Total plants: ${sum.plants}${(combo.extras || []).length ? ` (+ ${combo.extras.length} more from a ready-made combo)` : ''}`);
        if (sum.total > 0) out.push(`Estimated total: ${inr(sum.total)}${sum.unpriced || (combo.extras || []).length ? ' (+ items with price to be confirmed)' : ''}`);
        else out.push('Estimated total: To be confirmed');
        if (sum.co2 > 0) out.push(`Estimated CO₂ absorption: ~${Math.round(sum.co2).toLocaleString('en-IN')} kg per year once the trees are mature`);
        if (combo.note) out.push('', `Note: ${combo.note}`);
        out.push('');
        if (customer) {
            if (customer.name) out.push(`Name: ${customer.name}`);
            if (customer.location) out.push(`Location: ${customer.location}`);
            if (customer.preference) out.push(`${homeDelivery(business) ? 'Delivery Preference' : 'Collection'}: ${customer.preference}`);
            out.push('');
        }
        out.push('Please confirm availability, final price and ' + (homeDelivery(business) ? 'delivery or pickup.' : 'when I can pick it up.'), '', 'Thank you.');
        return out.join('\n');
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

    return { waUrl, buildProductMessage, buildCartMessage, buildComboMessage, buildGeneralMessage, openWhatsApp, comboSums };
});
