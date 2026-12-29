/**
 * Shri Govindam Nursery and Farms – site configuration.
 *
 * Business details (phone, WhatsApp, address, hours, delivery) are edited in
 * content/settings/business.json (or at /admin) and reach the browser through
 * window.CATALOG.business (js/generated/catalog.js). The values below are only a
 * fallback if the catalogue file is missing.
 */
(function () {
    const biz = (window.CATALOG && window.CATALOG.business) || {};
    const number = biz.whatsappNumber || '918290038052';

    window.SITE_CONFIG = {
        businessName: biz.name || 'Shri Govindam Nursery and Farms',
        tagline: biz.tagline || 'Bringing Green to Life - One Tree at a Time!',
        whatsapp: {
            number,
            displayNumber: biz.phone || '+91 82900 38052',
            defaultMessage: `Hello ${biz.name || 'Shri Govindam Nursery and Farms'}, I am interested in your plants.`,
            getChatUrl(customMessage) {
                return `https://wa.me/${this.number}?text=${encodeURIComponent(customMessage || this.defaultMessage)}`;
            }
        },
        contact: {
            phone: biz.phone || '+91 82900 38052',
            phoneRaw: biz.phoneRaw || '+918290038052',
            email: biz.email || 'sgnd1997@gmail.com',
            address: (biz.address && biz.address.display) || 'Dhodhsar, Jaipur, Rajasthan 303712, India',
            hours: biz.hours || {}
        },
        social: Object.assign({ whatsapp: `https://wa.me/${number}` }, biz.social || {}),
        api: {
            // AI chatbot backend (Cloudflare Worker, see worker/)
            chatbotEndpoint: 'https://shri-govindam-chatbot.hardiksharma96633.workers.dev/api/chat'
        }
    };

    /** Keeps hand-written wa.me / tel: links pointing at the configured number. */
    function hydrateSiteConfig() {
        document.querySelectorAll('a[href*="wa.me/"]').forEach(link => {
            const href = link.getAttribute('href');
            // Share links (wa.me/?text=…) go to the customer's own contacts – leave them alone.
            if (link.hasAttribute('data-share-product') || /wa\.me\/\?/.test(href)) return;
            const m = href.match(/[?&]text=([^&]+)/);
            link.href = m ? `https://wa.me/${number}?text=${m[1]}` : SITE_CONFIG.whatsapp.getChatUrl();
        });
        document.querySelectorAll('a[href^="tel:"]').forEach(link => { link.href = `tel:${SITE_CONFIG.contact.phoneRaw}`; });
        document.querySelectorAll('[data-config="phone"]').forEach(el => { el.textContent = SITE_CONFIG.contact.phone; });
        document.querySelectorAll('[data-config="whatsapp"]').forEach(el => { el.textContent = SITE_CONFIG.whatsapp.displayNumber; });
        document.querySelectorAll('[data-config="email"]').forEach(el => { el.textContent = SITE_CONFIG.contact.email; });
        document.querySelectorAll('[data-config="address"]').forEach(el => { el.textContent = SITE_CONFIG.contact.address; });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hydrateSiteConfig);
    else hydrateSiteConfig();
})();
