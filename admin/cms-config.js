/**
 * Decap CMS configuration, built in JavaScript so every label and hint exists in
 * English and Hindi. This replaces admin/config.yml (there is only one source now).
 *
 * window.SGAdmin.lang      'en' | 'hi' (saved in localStorage)
 * window.SGAdmin.buildConfig(lang) -> Decap config object
 *
 * Product files live in content/products/plants, /combos and /services.
 * The site build (scripts/build.mjs) checks every save; a wrong value fails the
 * deploy with a clear message instead of breaking the live site.
 */
(function () {
    'use strict';
    const LANG_KEY = 'sgnf_admin_lang';
    let lang = 'en';
    try { lang = localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch (e) { /* private mode */ }

    // t(English, Hindi)
    const t = (en, hi) => (lang === 'hi' && hi ? hi : en);

    // ------------------------------------------------------------------ categories
    const HI_CATEGORY = {
        'fruit-plants': 'फल के पौधे', 'flowering-plants': 'फूलों के पौधे', 'indoor-plants': 'इनडोर पौधे',
        'outdoor-plants': 'आउटडोर पौधे', 'medicinal-plants': 'औषधीय पौधे', 'decorative-plants': 'सजावटी पौधे',
        'vegetable-plants': 'सब्ज़ी के पौधे', 'timber-shade-trees': 'इमारती व छायादार पेड़', 'seeds': 'बीज',
        'pots-planters': 'गमले', 'soil-fertilisers': 'मिट्टी, खाद व उर्वरक', 'gardening-accessories': 'बागवानी के औज़ार',
        'combo-packages': 'कॉम्बो पैक', 'garden-services': 'बागवानी सेवाएँ'
    };
    const FALLBACK_CATEGORIES = [
        ['fruit-plants', 'Fruit Plants'], ['flowering-plants', 'Flowering Plants'], ['indoor-plants', 'Indoor Plants'],
        ['outdoor-plants', 'Outdoor Plants'], ['medicinal-plants', 'Medicinal Plants'], ['decorative-plants', 'Decorative Plants'],
        ['vegetable-plants', 'Vegetable Plants'], ['timber-shade-trees', 'Timber & Shade Trees'], ['seeds', 'Seeds'],
        ['pots-planters', 'Pots & Planters'], ['soil-fertilisers', 'Soil, Compost & Fertilisers'],
        ['gardening-accessories', 'Gardening Tools & Accessories'], ['combo-packages', 'Combo Packages'], ['garden-services', 'Garden Services']
    ];
    function categoryList() {
        const live = window.CATALOG && Array.isArray(window.CATALOG.categories) ? window.CATALOG.categories : null;
        return live && live.length ? live.map(c => [c.slug, c.name]) : FALLBACK_CATEGORIES;
    }
    const SPECIAL = ['combo-packages', 'garden-services'];
    const categoryOptions = () => categoryList()
        .filter(([slug]) => SPECIAL.indexOf(slug) === -1)
        .map(([value, name]) => ({ value, label: lang === 'hi' && HI_CATEGORY[value] ? `${HI_CATEGORY[value]} (${name})` : name }));

    // ------------------------------------------------------------------ form sections
    // A section heading inside a form (numbered automatically by admin.css). It is a
    // display-only widget (admin/admin-ui.js): it has no default and never sets a value,
    // so nothing is ever saved for it and the content files keep exactly the same shape.
    const sec = (key, title, hint) => ({ label: title, name: `sec_${key}`, widget: 'sg-section', required: false, hint });

    // ------------------------------------------------------------------ reusable fields
    // Built on every buildConfig() call, so they follow the current language.
    function defs() {
    const F = {
        name: (eg) => ({ label: t('Name', 'नाम'), name: 'name', widget: 'string', hint: t(`e.g. ${eg}`, `जैसे: ${eg}`) }),
        slug: (eg) => ({
            label: t('Web address (slug)', 'वेब पता (slug)'), name: 'slug', widget: 'string',
            pattern: ['^[a-z0-9-]+$', t('Only small English letters, numbers and dashes', 'सिर्फ़ छोटे अंग्रेज़ी अक्षर, अंक और डैश (-)')],
            hint: t(`e.g. ${eg}. Set once; do not change it after the item is live, or old links will break.`,
                `जैसे: ${eg}। एक बार लिखें; वेबसाइट पर आने के बाद न बदलें, वरना पुराने लिंक टूट जाएँगे।`)
        }),
        id: { label: 'ID', name: 'id', widget: 'hidden', required: false },
        seller: { label: 'Seller', name: 'seller', widget: 'hidden', default: 'sgnf' },
        variety: { label: t('Variety', 'किस्म'), name: 'variety', widget: 'string', required: false, hint: t('e.g. Kagzi Lemon', 'जैसे: कागज़ी नींबू') },
        localName: {
            label: t('Local / Hindi name', 'देसी / हिंदी नाम'), name: 'localName', widget: 'string', required: false,
            hint: t('e.g. Nimbu. Helps customers find it in search.', 'जैसे: Nimbu। ग्राहक इसी नाम से खोज पाएँगे (अंग्रेज़ी अक्षरों में लिखें)।')
        },
        description: { label: t('Description', 'विवरण'), name: 'description', widget: 'text', required: false, hint: t('2–3 short sentences about the item.', 'इस पौधे/चीज़ के बारे में 2–3 छोटे वाक्य।') },
        price: {
            label: t('Price (₹)', 'कीमत (₹)'), name: 'price', widget: 'number', value_type: 'float', min: 0, required: false,
            hint: t('Leave empty to show "Price on request".', 'खाली छोड़ें तो वेबसाइट पर "Price on request" (कीमत पूछें) दिखेगा।')
        },
        priceUnit: (def) => ({
            label: t('Price unit', 'कीमत किसकी'), name: 'priceUnit', widget: 'string', required: false, default: def,
            hint: t('e.g. per plant, per package, per kg', 'जैसे: per plant (प्रति पौधा), per package, per kg')
        }),
        originalPrice: {
            label: t('Old price (₹, optional)', 'पुरानी कीमत (₹, ज़रूरी नहीं)'), name: 'originalPrice', widget: 'number', value_type: 'float', min: 0, required: false,
            hint: t('Only for a real, current discount. Shown struck through.', 'सिर्फ़ असली छूट के लिए भरें। यह कटी हुई दिखेगी।')
        },
        images: {
            label: t('Photos', 'फ़ोटो'), name: 'images', widget: 'list', label_singular: t('photo', 'फ़ोटो'), required: false, collapsed: false,
            hint: t('The first photo is the main one. Use real photos (JPG, under 2 MB).', 'पहली फ़ोटो मुख्य फ़ोटो होगी। असली फ़ोटो लगाएँ (JPG, 2 MB से कम)।'),
            field: { label: t('Photo', 'फ़ोटो'), name: 'image', widget: 'image', choose_url: false }
        },
        availability: {
            label: t('Stock status', 'स्टॉक की स्थिति'), name: 'availability', widget: 'select', required: false, default: '',
            hint: t('Leave as "(not shown)" to show "Check availability on WhatsApp". Out of stock hides the item from the shop.',
                '"(नहीं दिखाना)" रखें तो "WhatsApp पर पूछें" दिखेगा। "स्टॉक ख़त्म" चुनने पर यह शॉप से छिप जाएगा।'),
            options: [
                { label: t('(not shown)', '(नहीं दिखाना)'), value: '' },
                { label: t('Available', 'उपलब्ध'), value: 'available' },
                { label: t('Limited stock', 'कम स्टॉक'), value: 'limited' },
                { label: t('Out of stock', 'स्टॉक ख़त्म'), value: 'out_of_stock' },
                { label: t('Pre-order', 'पहले से बुकिंग'), value: 'preorder' }
            ]
        },
        featured: {
            label: t('Show as "Our pick" (home page)', '"हमारी पसंद" में दिखाएँ (होम पेज)'), name: 'featured', widget: 'boolean', default: false, required: false,
            hint: t('Featured items appear on the home page.', 'चुने गए आइटम होम पेज पर दिखेंगे।')
        },
        published: {
            label: t('Show on website', 'वेबसाइट पर दिखाएँ'), name: 'published', widget: 'boolean', default: true, required: false,
            hint: t('Turn off to hide without deleting.', 'बिना डिलीट किए छिपाने के लिए बंद करें।')
        },
        note: (egEn, egHi) => ({ label: t('Extra note', 'अतिरिक्त नोट'), name: 'note', widget: 'string', required: false, hint: t(`e.g. ${egEn}`, `जैसे: ${egHi}`) }),
        delivery: {
            label: t('Delivery options', 'डिलीवरी विकल्प'), name: 'deliveryOptions', widget: 'select', multiple: true, default: ['jaipur', 'pickup', 'other'],
            options: [
                { label: t('Nearby delivery', 'नज़दीकी डिलीवरी'), value: 'jaipur' },
                { label: t('Pickup from nursery', 'नर्सरी से ले जाएँ'), value: 'pickup' },
                { label: t('Farther: ask on WhatsApp', 'दूर: WhatsApp पर पूछें'), value: 'other' }
            ]
        },
        keywords: {
            label: t('Search words', 'खोज के शब्द'), name: 'keywords', widget: 'list', required: false,
            hint: t('Other names customers type, separated by commas, e.g. nimbu, citrus', 'ग्राहक जो दूसरे नाम लिखते हैं, कॉमा से अलग करें, जैसे: nimbu, citrus')
        }
    };

    const specs = {
        label: t('Size, sunlight & water', 'साइज़, धूप व पानी'), name: 'specifications', widget: 'object', required: false, collapsed: false,
        fields: [
            { label: t('Plant height', 'पौधे की ऊँचाई'), name: 'plantHeight', widget: 'string', required: false, hint: t('e.g. 2–3 ft', 'जैसे: 2–3 फ़ुट') },
            { label: t('Plant age', 'पौधे की उम्र'), name: 'plantAge', widget: 'string', required: false, hint: t('e.g. 1 year', 'जैसे: 1 साल') },
            { label: t('Pot / bag size', 'गमला / थैली का साइज़'), name: 'potSize', widget: 'string', required: false, hint: t('e.g. 10 inch bag', 'जैसे: 10 इंच थैली') },
            { label: t('Sunlight', 'धूप'), name: 'sunlight', widget: 'string', required: false },
            { label: t('Watering', 'पानी'), name: 'watering', widget: 'string', required: false },
            { label: t('Soil & growing conditions', 'मिट्टी व उगाने की स्थिति'), name: 'growingConditions', widget: 'string', required: false }
        ]
    };

    const co2Plant = {
        label: t('CO₂ absorbed per year (kg, trees only)', 'हर साल CO₂ सोखना (किलो, सिर्फ़ पेड़)'), name: 'co2KgPerYear', widget: 'number', value_type: 'int', min: 0, required: false,
        hint: t('Estimate for a mature tree, e.g. Neem 26, Mango 22. Leave empty for small plants.', 'बड़े पेड़ का अनुमान, जैसे नीम 26, आम 22। छोटे पौधों के लिए ख़ाली छोड़ें।')
    };

    // ------------------------------------------------------------------ list helpers
    // e.g. "Lemon Plant Kagzi  ·  ₹250" or "Areca Palm  ·  No price yet"
    const summary = `{{name}} {{variety}}  ·  {{price | ternary('₹', '')}}{{price | default('${t('No price yet', 'कीमत नहीं डाली')}')}}`;
    const filters = [
        { label: t('⭐ Our picks', '⭐ हमारी पसंद'), field: 'featured', pattern: 'true' },
        { label: t('No price yet', 'कीमत नहीं डाली'), field: 'price', pattern: '^(null|)$' },
        { label: t('Out of stock', 'स्टॉक ख़त्म'), field: 'availability', pattern: 'out_of_stock' },
        { label: t('Hidden from website', 'वेबसाइट से छिपे'), field: 'published', pattern: 'false' }
    ];
    const sortable = ['name', 'price', 'category'];
    const productCollection = (o) => Object.assign({
        extension: 'json', format: 'json', create: true, delete: true,
        slug: '{{fields.slug}}', identifier_field: 'name', summary, sortable_fields: sortable, view_filters: filters
    }, o);

    // Section headings shared by plants, combos and services
    const S = {
        basics: sec('basics', t('Basic details', 'मुख्य जानकारी'), t('Name and a short description customers will read.', 'नाम और छोटा विवरण, जो ग्राहक पढ़ेंगे।')),
        photos: sec('photos', t('Photos', 'फ़ोटो'), t('Clear, real photos help customers decide.', 'साफ़, असली फ़ोटो से ग्राहक जल्दी तय करते हैं।')),
        price: sec('price', t('Price & stock', 'कीमत व स्टॉक'), t('Everything is optional: empty price shows "Price on request".', 'सब ज़रूरी नहीं: कीमत ख़ाली हो तो "कीमत पूछें" दिखेगा।')),
        website: sec('website', t('Show on website', 'वेबसाइट पर दिखाना'), t('Hide an item, or feature it on the home page.', 'आइटम छिपाएँ, या होम पेज पर दिखाएँ।')),
        extras: sec('extras', t('Search & extra details', 'खोज व अतिरिक्त जानकारी'), t('Optional. Helps customers find the item.', 'ज़रूरी नहीं। ग्राहक को आइटम ढूँढने में मदद करता है।'))
    };

    return { F, S, specs, co2Plant, filters, productCollection };
    }

    // ------------------------------------------------------------------ collections
    function collections() {
        const { F, S, specs, co2Plant, filters, productCollection } = defs();
        const plants = productCollection({
            name: 'plants',
            label: t('🌱 Plants & supplies', '🌱 पौधे व सामान'),
            label_singular: t('Plant', 'पौधा'),
            description: t('Plants, seeds, pots and garden supplies shown on the Plants page. Leave Price empty to show "Price on request".',
                'पौधे, बीज, गमले और बागवानी का सामान जो "Plants" पेज पर दिखता है। कीमत ख़ाली छोड़ें तो "कीमत पूछें" दिखेगा।'),
            folder: 'content/products/plants',
            view_groups: [{ label: t('Category', 'श्रेणी'), field: 'category' }],
            fields: [
                S.basics,
                F.name('Lemon Plant'),
                F.variety,
                F.localName,
                {
                    label: t('Main category', 'मुख्य श्रेणी'), name: 'category', widget: 'select', options: categoryOptions(),
                    hint: t('Combos and services have their own sections in the menu.', 'कॉम्बो और सेवाओं के लिए मेन्यू में अलग सेक्शन हैं।')
                },
                F.description,
                F.slug('lemon-kagzi'),
                S.photos,
                F.images,
                S.price,
                F.price, F.priceUnit('per plant'),
                F.originalPrice,
                F.availability,
                S.website,
                F.published, F.featured,
                {
                    label: t('Also show in categories', 'इन श्रेणियों में भी दिखाएँ'), name: 'alsoIn', widget: 'select', multiple: true, required: false, options: categoryOptions()
                },
                sec('care', t('Plant details & care', 'पौधे की जानकारी व देखभाल'), t('Fill only what you know. Empty boxes are not shown on the website.', 'जो पता हो वही भरें। ख़ाली खाने वेबसाइट पर नहीं दिखते।')),
                specs,
                co2Plant,
                S.extras,
                F.keywords,
                F.note('Grafted plant', 'कलमी पौधा'),
                F.delivery,
                F.id, F.seller
            ]
        });

        const combos = productCollection({
            name: 'combos',
            label: t('🎁 Combos', '🎁 कॉम्बो पैक'),
            label_singular: t('Combo', 'कॉम्बो'),
            description: t('Ready-made combos on the Combos page. Customers can press "Customise" to change the plants.',
                '"Combos" पेज के तैयार पैक। ग्राहक "Customise" दबाकर पौधे बदल सकते हैं।'),
            folder: 'content/products/combos',
            fields: [
                S.basics,
                F.name('Fruit Lovers Combo'),
                F.description,
                F.slug('fruit-lovers-combo'),
                sec('plants', t('Plants in the combo', 'कॉम्बो के पौधे'), t('What the customer gets.', 'ग्राहक को क्या-क्या मिलेगा।')),
                {
                    label: t('Plants in this combo', 'कॉम्बो में कौन-से पौधे'), name: 'includes', widget: 'list', label_singular: t('plant', 'पौधा'), required: false, collapsed: false, summary: '{{fields.plant}}',
                    hint: t('One plant name per line, e.g. Mango. Names matching our plants let customers customise the combo.',
                        'हर लाइन में एक पौधे का नाम, जैसे Mango। हमारे पौधों जैसे नाम लिखेंगे तो ग्राहक कॉम्बो बदल सकेगा।'),
                    field: { label: t('Plant', 'पौधा'), name: 'plant', widget: 'string' }
                },
                { label: t('Number of plants', 'कुल पौधे'), name: 'plantCount', widget: 'number', value_type: 'int', min: 0, required: false },
                {
                    label: t('Estimated CO₂ per year (kg)', 'हर साल अनुमानित CO₂ (किलो)'), name: 'co2EstimateKgPerYear', widget: 'number', value_type: 'int', min: 0, required: false,
                    hint: t('Total for the whole combo once grown. Leave empty if unsure.', 'पूरे कॉम्बो का कुल अनुमान। पक्का न हो तो ख़ाली छोड़ें।')
                },
                S.photos,
                F.images,
                S.price,
                F.price, F.priceUnit('per package'),
                F.originalPrice,
                F.availability,
                S.website,
                F.published, F.featured,
                S.extras,
                F.note('Free plant care guide included', 'देखभाल की जानकारी साथ में'),
                F.keywords,
                F.delivery,
                { label: 'Category', name: 'category', widget: 'hidden', default: 'combo-packages' },
                F.id, F.seller
            ]
        });

        const services = productCollection({
            name: 'services',
            label: t('🛠 Services & plantation', '🛠 सेवाएँ व पौधारोपण'),
            label_singular: t('Service', 'सेवा'),
            description: t('Garden and plantation services (CSR drives, landscaping...). Shown on the CO₂ page and in the shop.',
                'बागवानी व पौधारोपण सेवाएँ (CSR ड्राइव, लैंडस्केपिंग…)। CO₂ पेज और शॉप पर दिखती हैं।'),
            folder: 'content/products/services',
            fields: [
                S.basics,
                F.name('Corporate CSR Plantation Drive'),
                F.description,
                F.note('Minimum 500 plants', 'कम से कम 500 पौधे'),
                F.slug('csr-plantation'),
                S.photos,
                F.images,
                sec('price', t('Price', 'कीमत'), t('Optional: empty price shows "Price on request".', 'ज़रूरी नहीं: कीमत ख़ाली हो तो "कीमत पूछें" दिखेगा।')),
                F.price, F.priceUnit('per service'),
                S.website,
                F.published, F.featured,
                S.extras,
                F.keywords,
                F.delivery,
                { label: 'Category', name: 'category', widget: 'hidden', default: 'garden-services' },
                F.id, F.seller
            ]
        });

        const home = {
            name: 'homepage',
            label: t('🏠 Home page', '🏠 होम पेज'),
            editor: { preview: false },
            files: [{
                name: 'home', label: t('Home page text & tiles', 'होम पेज का टेक्स्ट व टाइल'), file: 'content/settings/home.json',
                fields: [
                    {
                        label: t('Announcement bar (top strip)', 'सूचना पट्टी (सबसे ऊपर)'), name: 'announcement', widget: 'object',
                        hint: t('A short message shown at the very top of every page, e.g. "Monsoon planting season: mango plants available".',
                            'हर पेज के सबसे ऊपर छोटा संदेश, जैसे "बरसात का मौसम: आम के पौधे उपलब्ध"।'),
                        fields: [
                            { label: t('Show it', 'दिखाएँ'), name: 'enabled', widget: 'boolean', default: false, required: false },
                            { label: t('Message', 'संदेश'), name: 'text', widget: 'string', required: false },
                            { label: t('Link text', 'लिंक का टेक्स्ट'), name: 'linkText', widget: 'string', required: false, hint: t('e.g. Build a combo', 'जैसे: Build a combo') },
                            { label: t('Link address', 'लिंक का पता'), name: 'link', widget: 'string', required: false, hint: t('e.g. /combos.html#build or /category/fruit-plants/', 'जैसे: /combos.html#build') }
                        ]
                    },
                    {
                        label: t('Top banner (hero)', 'मुख्य बैनर'), name: 'hero', widget: 'object',
                        fields: [
                            { label: t('Small line above the title', 'शीर्षक के ऊपर छोटी लाइन'), name: 'kicker', widget: 'string', required: false },
                            { label: t('Title', 'शीर्षक'), name: 'title', widget: 'string' },
                            { label: t('Text under the title', 'शीर्षक के नीचे का टेक्स्ट'), name: 'subtitle', widget: 'text' }
                        ]
                    },
                    {
                        label: t('"Plants for every purpose" tiles', '"हर ज़रूरत के पौधे" टाइल'), name: 'needTiles', widget: 'list', label_singular: t('tile', 'टाइल'),
                        summary: '{{fields.title}}',
                        hint: t('The first tile is shown large. Drag to reorder.', 'पहली टाइल बड़ी दिखती है। खींचकर क्रम बदलें।'),
                        fields: [
                            { label: t('Show', 'दिखाएँ'), name: 'enabled', widget: 'boolean', default: true, required: false },
                            { label: t('Title', 'शीर्षक'), name: 'title', widget: 'string' },
                            { label: t('Short text', 'छोटा टेक्स्ट'), name: 'subtitle', widget: 'string', required: false },
                            { label: t('Photo', 'फ़ोटो'), name: 'image', widget: 'image', required: false, choose_url: false },
                            { label: t('Icon (Font Awesome name)', 'आइकन (Font Awesome नाम)'), name: 'icon', widget: 'string', required: false, hint: t('e.g. fa-seedling, fa-gift', 'जैसे: fa-seedling, fa-gift') },
                            { label: t('Opens page', 'कौन-सा पेज खुले'), name: 'link', widget: 'string', hint: t('e.g. /category/fruit-plants/ or /combos.html', 'जैसे: /category/fruit-plants/') }
                        ]
                    },
                    {
                        label: t('Number of FAQs on the home page', 'होम पेज पर कितने सवाल-जवाब'), name: 'homeFaqCount', widget: 'number', value_type: 'int', min: 0, max: 10, default: 4,
                        hint: t('The rest are on the Contact page.', 'बाकी Contact पेज पर दिखते हैं।')
                    }
                ]
            }]
        };

        const num = (label, name, hint) => ({ label, name, widget: 'number', value_type: 'float', min: 0, hint });
        const co2 = {
            name: 'co2',
            label: t('🌍 CO₂ & plantation page', '🌍 CO₂ व पौधारोपण पेज'),
            editor: { preview: false },
            files: [{
                name: 'co2', label: t('Calculator numbers, trees & FAQ', 'कैलकुलेटर के आँकड़े, पेड़ व सवाल-जवाब'), file: 'content/settings/co2.json',
                fields: [
                    sec('co2home', t('Home page number', 'होम पेज का आँकड़ा')),
                    num(t('CO₂ per mature tree per year (kg)', 'एक बड़ा पेड़ हर साल कितना CO₂ सोखता है (किलो)'), 'averageKgPerTree', t('Used on the home page teaser. Commonly 22.', 'होम पेज पर इस्तेमाल होता है। आम तौर पर 22।')),
                    { label: t('Note about trees', 'पेड़ों के बारे में नोट'), name: 'treeNote', widget: 'text', required: false },
                    sec('calc', t('Calculators', 'कैलकुलेटर'), t('Numbers used by the carbon and tree calculators.', 'कार्बन व पेड़ कैलकुलेटर के आँकड़े।')),
                    {
                        label: t('Emission factors (change only with a source)', 'उत्सर्जन आँकड़े (सिर्फ़ स्रोत के साथ बदलें)'), name: 'factors', widget: 'object', collapsed: true,
                        hint: t('These drive the carbon footprint calculator. Wrong values give wrong results.', 'इन्हीं से कार्बन कैलकुलेटर चलता है। ग़लत आँकड़े = ग़लत नतीजा।'),
                        fields: [
                            num(t('Electricity, kg per unit (kWh)', 'बिजली, किलो प्रति यूनिट'), 'electricityKgPerKwh'),
                            num(t('Petrol car, kg per km', 'पेट्रोल कार, किलो प्रति किमी'), 'petrolCarKgPerKm'),
                            num(t('Diesel car, kg per km', 'डीज़ल कार, किलो प्रति किमी'), 'dieselCarKgPerKm'),
                            num(t('CNG car, kg per km', 'CNG कार, किलो प्रति किमी'), 'cngCarKgPerKm'),
                            num(t('Two-wheeler, kg per km', 'दोपहिया, किलो प्रति किमी'), 'twoWheelerKgPerKm'),
                            num(t('LPG domestic cylinder (14.2 kg), kg', 'घरेलू LPG सिलेंडर (14.2 किलो), किलो'), 'lpgKgPerDomesticCylinder'),
                            num(t('LPG commercial cylinder (19 kg), kg', 'कमर्शियल LPG सिलेंडर (19 किलो), किलो'), 'lpgKgPerCommercialCylinder'),
                            num(t('Diesel, kg per litre', 'डीज़ल, किलो प्रति लीटर'), 'dieselKgPerLitre'),
                            num(t('Domestic flight, kg per trip', 'देश के अंदर उड़ान, किलो प्रति यात्रा'), 'domesticFlightKgPerTrip'),
                            num(t('International flight, kg per trip', 'विदेश उड़ान, किलो प्रति यात्रा'), 'internationalFlightKgPerTrip')
                        ]
                    },
                    {
                        label: t('Tree species (tree calculator)', 'पेड़ों की किस्में (पेड़ कैलकुलेटर)'), name: 'species', widget: 'list', label_singular: t('tree', 'पेड़'), summary: '{{fields.name}} · {{fields.kg}} kg',
                        fields: [
                            { label: t('Tree name', 'पेड़ का नाम'), name: 'name', widget: 'string' },
                            { label: t('kg CO₂ per year', 'किलो CO₂ हर साल'), name: 'kg', widget: 'number', value_type: 'float', min: 0 },
                            {
                                label: t('Group', 'समूह'), name: 'group', widget: 'select',
                                options: ['Shade & sacred', 'Timber', 'Fruit'].map(v => ({ value: v, label: lang === 'hi' ? ({ 'Shade & sacred': 'छायादार व पवित्र', Timber: 'इमारती लकड़ी', Fruit: 'फल' })[v] : v }))
                            }
                        ]
                    },
                    {
                        label: t('Suggested mix (names from the list above)', 'सुझाया मिश्रण (ऊपर की सूची के नाम)'), name: 'suggestedMix', widget: 'list',
                        hint: t('Shown with the calculator result. Use names exactly as in the species list.', 'कैलकुलेटर के नतीजे के साथ दिखता है। नाम बिल्कुल ऊपर की सूची जैसे लिखें।')
                    },
                    sec('page', t('Page content', 'पेज की सामग्री'), t('Cards, sources and questions shown on the CO₂ page.', 'CO₂ पेज पर दिखने वाले कार्ड, स्रोत व सवाल-जवाब।')),
                    {
                        label: t('Plantation options (cards)', 'पौधारोपण के विकल्प (कार्ड)'), name: 'plantationOptions', widget: 'list', summary: '{{fields.title}}',
                        fields: [
                            { label: t('Title', 'शीर्षक'), name: 'title', widget: 'string' },
                            { label: t('Icon (Font Awesome name)', 'आइकन'), name: 'icon', widget: 'string', required: false, hint: 'fa-tree, fa-school, fa-building' },
                            { label: t('Text', 'टेक्स्ट'), name: 'text', widget: 'text' },
                            { label: t('WhatsApp message start', 'WhatsApp संदेश की शुरुआत'), name: 'message', widget: 'string', required: false }
                        ]
                    },
                    {
                        label: t('Sources', 'स्रोत'), name: 'sources', widget: 'list', summary: '{{fields.label}}',
                        fields: [
                            { label: t('Name', 'नाम'), name: 'label', widget: 'string' },
                            { label: t('Link', 'लिंक'), name: 'url', widget: 'string', required: false }
                        ]
                    },
                    {
                        label: t('Questions & answers', 'सवाल-जवाब'), name: 'faqs', widget: 'list', label_singular: t('question', 'सवाल'), summary: '{{fields.question}}',
                        fields: [
                            { label: t('Question', 'सवाल'), name: 'question', widget: 'string' },
                            { label: t('Answer', 'जवाब'), name: 'answer', widget: 'text' }
                        ]
                    }
                ]
            }]
        };

        const str = (label, name, extra) => Object.assign({ label, name, widget: 'string' }, extra || {});
        const settings = {
            name: 'settings',
            label: t('⚙️ Business settings', '⚙️ व्यापार की सेटिंग'),
            editor: { preview: false },
            files: [
                {
                    name: 'business', label: t('Business details, hours & delivery', 'व्यापार की जानकारी, समय व डिलीवरी'), file: 'content/settings/business.json',
                    fields: [
                        sec('contact', t('Name & contact', 'नाम व संपर्क'), t('Shown in the header, footer and WhatsApp buttons.', 'हेडर, फ़ुटर और WhatsApp बटन में दिखता है।')),
                        str(t('Business name', 'व्यापार का नाम'), 'name'),
                        str(t('Tagline', 'टैगलाइन'), 'tagline'),
                        str(t('Website address', 'वेबसाइट का पता'), 'siteUrl'),
                        str(t('Phone (as shown)', 'फ़ोन (जैसा दिखे)'), 'phone'),
                        str(t('Phone for call links, e.g. +918290038052', 'कॉल लिंक के लिए फ़ोन, जैसे +918290038052'), 'phoneRaw'),
                        str(t('WhatsApp number (country code, no + or spaces)', 'WhatsApp नंबर (91 के साथ, + या स्पेस नहीं)'), 'whatsappNumber', { pattern: ['^[0-9]{10,15}$', t('Digits only, e.g. 918290038052', 'सिर्फ़ अंक, जैसे 918290038052')] }),
                        str(t('Email', 'ईमेल'), 'email'),
                        sec('location', t('Address & map', 'पता व नक्शा')),
                        {
                            label: t('Address', 'पता'), name: 'address', widget: 'object', collapsed: true,
                            fields: [
                                str(t('Street / village', 'गली / गाँव'), 'street'), str(t('City', 'शहर'), 'locality'), str(t('State', 'राज्य'), 'region'),
                                str(t('PIN code', 'पिन कोड'), 'postalCode'), str(t('Country code', 'देश कोड'), 'country'), str(t('Address as shown on site', 'वेबसाइट पर दिखने वाला पता'), 'display')
                            ]
                        },
                        {
                            label: t('Map location', 'नक्शे पर जगह'), name: 'geo', widget: 'object', collapsed: true,
                            fields: [
                                { label: t('Latitude', 'अक्षांश'), name: 'lat', widget: 'number', value_type: 'float' },
                                { label: t('Longitude', 'देशांतर'), name: 'lng', widget: 'number', value_type: 'float' }
                            ]
                        },
                        str(t('Landmark (shown with address)', 'पहचान की जगह (पते के साथ)'), 'landmark', { required: false, hint: t('e.g. Right on NH-52 at Dhodhsar, easy to reach for pickup', 'जैसे: Right on NH-52 at Dhodhsar') }),
                        str(t('Short landmark', 'छोटी पहचान'), 'landmarkShort', { required: false, hint: t('e.g. On NH-52', 'जैसे: On NH-52') }),
                        str(t('Google Maps link', 'Google Maps लिंक'), 'mapsUrl'),
                        str(t('Google Maps embed URL', 'Google Maps embed लिंक'), 'mapEmbedUrl'),
                        sec('hours', t('Hours & delivery', 'समय व डिलीवरी')),
                        {
                            label: t('Hours', 'समय'), name: 'hours', widget: 'object',
                            fields: [
                                str(t('Sales hours text', 'बिक्री का समय'), 'sales'),
                                str(t('Support text', 'सहायता का समय'), 'support'),
                                str(t('Hours for Google (e.g. Mo-Su 08:00-20:00)', 'Google के लिए समय (जैसे Mo-Su 08:00-20:00)'), 'schemaOpeningHours')
                            ]
                        },
                        {
                            label: t('Delivery', 'डिलीवरी'), name: 'delivery', widget: 'object',
                            fields: [
                                {
                                    label: t('Home delivery available?', 'घर तक डिलीवरी उपलब्ध?'), name: 'homeDelivery', widget: 'boolean', default: false, required: false,
                                    hint: t('OFF = pickup only. The cart, product pages, FAQ and WhatsApp messages switch automatically.', 'बंद = सिर्फ़ नर्सरी से ले जाना। कार्ट, पौधों के पेज और WhatsApp संदेश अपने-आप बदल जाएँगे।')
                                },
                                { label: t('Note when delivery is ON (charges)', 'डिलीवरी चालू होने पर नोट (चार्ज)'), name: 'chargesNote', widget: 'text', required: false },
                                { label: t('Note when delivery is OFF (pickup)', 'डिलीवरी बंद होने पर नोट (पिकअप)'), name: 'noDeliveryNote', widget: 'text', required: false },
                                {
                                    label: t('Options', 'विकल्प'), name: 'options', widget: 'list', summary: '{{fields.label}}',
                                    fields: [
                                        str(t('ID (pickup / jaipur / other)', 'ID (pickup / jaipur / other)'), 'id', { hint: t('jaipur = home delivery; hidden automatically while delivery is OFF.', 'jaipur = घर तक डिलीवरी; डिलीवरी बंद हो तो अपने-आप छिप जाता है।') }),
                                        str(t('Label', 'नाम'), 'label'),
                                        str(t('Description', 'विवरण'), 'description'),
                                        { label: t('Show on website', 'वेबसाइट पर दिखाएँ'), name: 'enabled', widget: 'boolean', default: true, required: false }
                                    ]
                                }
                            ]
                        },
                        sec('online', t('Reviews, social & more', 'रिव्यू, सोशल मीडिया व अन्य')),
                        { label: t('Year established', 'स्थापना वर्ष'), name: 'establishedYear', widget: 'number', value_type: 'int', required: false, hint: t('Shown as "Since …". Leave empty to hide.', '"Since …" के रूप में दिखता है। छिपाने के लिए ख़ाली छोड़ें।') },
                        {
                            label: t('Google reviews', 'Google रिव्यू'), name: 'googleReviews', widget: 'object', collapsed: true,
                            hint: t('Copy the rating and number of reviews from your Google Business Profile. Leave empty to hide.', 'Google Business Profile से रेटिंग और रिव्यू की संख्या लिखें। छिपाने के लिए ख़ाली छोड़ें।'),
                            fields: [
                                { label: t('Rating (e.g. 4.8)', 'रेटिंग (जैसे 4.8)'), name: 'rating', widget: 'number', value_type: 'float', required: false },
                                { label: t('Number of reviews', 'रिव्यू की संख्या'), name: 'count', widget: 'number', value_type: 'int', required: false },
                                str(t('Reviews link', 'रिव्यू का लिंक'), 'url')
                            ]
                        },
                        {
                            label: t('Social links', 'सोशल मीडिया लिंक'), name: 'social', widget: 'object', collapsed: true,
                            fields: [str('Instagram', 'instagram'), str('Facebook', 'facebook'), str('X (Twitter)', 'twitter')]
                        },
                        {
                            label: t('Analytics', 'विज़िटर गिनती'), name: 'analytics', widget: 'object', collapsed: true,
                            fields: [str(t('GoatCounter code (before .goatcounter.com)', 'GoatCounter कोड'), 'goatcounterCode', { required: false })]
                        }
                    ]
                },
                {
                    name: 'categories', label: t('Categories', 'श्रेणियाँ'), file: 'content/settings/categories.json',
                    fields: [{
                        label: t('Categories', 'श्रेणियाँ'), name: 'categories', widget: 'list', label_singular: t('category', 'श्रेणी'), summary: '{{fields.name}}',
                        fields: [
                            str(t('Name', 'नाम'), 'name'),
                            str(t('Slug', 'Slug'), 'slug', { hint: t('Do not change for existing categories.', 'पुरानी श्रेणियों का slug न बदलें।') }),
                            str(t('Icon (Font Awesome name)', 'आइकन'), 'icon', { required: false, hint: 'fa-seedling' }),
                            { label: t('Image', 'फ़ोटो'), name: 'image', widget: 'image', required: false, choose_url: false },
                            str(t('Short description', 'छोटा विवरण'), 'description'),
                            { label: t('Intro text (category page, good for Google)', 'परिचय (श्रेणी पेज, Google के लिए अच्छा)'), name: 'intro', widget: 'text', required: false }
                        ]
                    }]
                },
                {
                    name: 'faq', label: t('FAQ (questions & answers)', 'सवाल-जवाब (FAQ)'), file: 'content/settings/faq.json',
                    fields: [{
                        label: t('Questions', 'सवाल'), name: 'faqs', widget: 'list', label_singular: t('question', 'सवाल'), summary: '{{fields.question}}',
                        hint: t('The first ones also appear on the home page.', 'शुरू के सवाल होम पेज पर भी दिखते हैं।'),
                        fields: [str(t('Question', 'सवाल'), 'question'), { label: t('Answer', 'जवाब'), name: 'answer', widget: 'text' }]
                    }]
                }
            ]
        };

        return [plants, combos, services, home, co2, settings];
    }

    // ------------------------------------------------------------------ config
    function buildConfig(l) {
        if (l) lang = l;
        return {
            load_config_file: false,
            locale: lang,
            // DecapBridge login (Google, Microsoft or email + password). Saves become GitHub commits.
            backend: {
                name: 'git-gateway',
                repo: 'Hardik0075/ShreeGovindamNurseryandFarm',
                branch: 'main',
                auth_type: 'pkce',
                base_url: 'https://auth.decapbridge.com',
                auth_endpoint: '/sites/d9d70f37-5567-4828-8eac-be7adb50b732/pkce',
                auth_token_endpoint: '/sites/d9d70f37-5567-4828-8eac-be7adb50b732/token',
                gateway_url: 'https://gateway.decapbridge.com',
                commit_messages: {
                    create: 'Create {{collection}} “{{slug}}” - {{author-name}} <{{author-login}}> via DecapBridge',
                    update: 'Update {{collection}} “{{slug}}” - {{author-name}} <{{author-login}}> via DecapBridge',
                    delete: 'Delete {{collection}} “{{slug}}” - {{author-name}} <{{author-login}}> via DecapBridge',
                    uploadMedia: 'Upload “{{path}}” - {{author-name}} <{{author-login}}> via DecapBridge',
                    deleteMedia: 'Delete “{{path}}” - {{author-name}} <{{author-login}}> via DecapBridge',
                    openAuthoring: 'Message {{message}} - {{author-name}} <{{author-login}}> via DecapBridge'
                }
            },
            auth: { email_claim: 'email', first_name_claim: 'first_name', last_name_claim: 'last_name', avatar_url_claim: 'avatar_url' },
            // Lets you test on your own computer with `npx decap-server` (no login on localhost).
            local_backend: true,
            site_url: 'https://shrigovindamnurseryandfarms.netlify.app',
            display_url: 'https://shrigovindamnurseryandfarms.netlify.app',
            logo_url: '/assets/logo.svg',
            media_folder: 'assets/products',
            public_folder: '/assets/products',
            collections: collections()
        };
    }

    // ------------------------------------------------------------------ language switch
    // Switching language must not log the owner out. A page reload would ask DecapBridge
    // to restore the session, and once its access token has expired that means logging in
    // again. So the language is changed in place: the labels of the running config are
    // swapped and Decap re-renders (its own buttons follow config.locale). The session,
    // open entry and unsaved edits stay as they are. A reload is only the fallback.

    // Decap's Redux store, found through React's internal tree under #nc-root.
    function findStore() {
        const root = document.getElementById('nc-root');
        if (!root) return null;
        const key = Object.keys(root).find(k => k.indexOf('__reactContainer$') === 0);
        const stack = key ? [root[key]] : [];
        let guard = 0;
        while (stack.length && guard++ < 20000) {
            const f = stack.pop();
            if (!f) continue;
            const p = f.memoizedProps;
            if (p && p.store && typeof p.store.dispatch === 'function' && typeof p.store.getState === 'function') return p.store;
            if (f.sibling) stack.push(f.sibling);
            if (f.child) stack.push(f.child);
        }
        return null;
    }

    // A translated copy of Decap's (already normalised) config. `src` and `dst` are our own
    // config built in the old and the new language. They are walked side by side with the
    // running config: collections and fields are matched by `name`, list items by position.
    // A text is replaced only where it is still exactly our old-language text.
    function translate(node, src, dst) {
        if (typeof node === 'string') return node === src && typeof dst === 'string' ? dst : node;
        if (Array.isArray(node)) {
            const pick = (arr, el, i) => {
                if (!Array.isArray(arr)) return undefined;
                if (el && typeof el === 'object' && !Array.isArray(el)) {
                    if (el.name !== undefined) return arr.find(r => r && r.name === el.name);
                    if (el.value !== undefined) return arr.find(r => r && r.value === el.value);
                    if (el.field !== undefined) return arr.find(r => r && r.field === el.field && r.pattern === el.pattern);
                }
                return arr[i];
            };
            return node.map((el, i) => translate(el, pick(src, el, i), pick(dst, el, i)));
        }
        if (node && typeof node === 'object' && Object.getPrototypeOf(node) === Object.prototype) {
            const out = {};
            Object.keys(node).forEach(k => { out[k] = translate(node[k], src && src[k], dst && dst[k]); });
            return out;
        }
        return node;
    }

    function setLang(l) {
        const next = l === 'hi' ? 'hi' : 'en';
        const prev = lang;
        try { localStorage.setItem(LANG_KEY, next); } catch (e) { /* ignore */ }
        if (next === prev) return true;
        try {
            const store = findStore();
            const state = store && store.getState();
            if (!state || !state.config || state.config.isFetching || !Array.isArray(state.config.collections)) throw new Error('Decap not ready');
            const src = buildConfig(prev);
            const dst = buildConfig(next); // leaves `lang` set to `next`
            const { isFetching, error, ...current } = state.config;
            const updated = translate(current, src, dst);
            updated.locale = next;
            store.dispatch({ type: 'CONFIG_SUCCESS', payload: updated });
            document.documentElement.lang = next;
            document.dispatchEvent(new CustomEvent('sg:lang', { detail: { lang: next } }));
            return true;
        } catch (e) {
            console.warn('In-place language switch failed, reloading', e);
            window.location.reload();
            return false;
        }
    }

    window.SGAdmin = { get lang() { return lang; }, t, buildConfig, setLang, HI_CATEGORY };
})();
