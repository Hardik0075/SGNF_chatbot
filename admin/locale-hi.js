/**
 * Hindi text for Decap CMS's own buttons and messages (Decap has no Hindi built in).
 * Anything not listed here falls back to English automatically.
 * Keys follow Decap 3.x's English locale.
 */
window.SG_DECAP_HI = {
    auth: {
        login: 'लॉग इन करें',
        loggingIn: 'लॉग इन हो रहा है…',
        errors: {
            email: 'कृपया अपना ईमेल लिखें।',
            password: 'कृपया पासवर्ड लिखें।'
        }
    },
    app: {
        header: {
            content: 'सामग्री',
            workflow: 'वर्कफ़्लो',
            deploys: 'प्रकाशन',
            media: 'फ़ोटो',
            quickAdd: 'जल्दी जोड़ें'
        },
        app: {
            errorHeader: 'सेटिंग लोड करने में समस्या',
            configErrors: 'सेटिंग में ग़लती',
            loadingConfig: 'सेटिंग लोड हो रही है…',
            waitingBackend: 'सर्वर का इंतज़ार…'
        },
        notFoundPage: { header: 'नहीं मिला' }
    },
    collection: {
        sidebar: {
            collections: 'सेक्शन',
            allCollections: 'सभी सेक्शन',
            searchAll: 'सब में खोजें',
            searchIn: 'इसमें खोजें'
        },
        collectionTop: {
            sortBy: 'क्रम',
            viewAs: 'ऐसे देखें',
            viewAsList: 'सूची',
            viewAsGrid: 'ग्रिड',
            newButton: '＋ नया %{collectionLabel}',
            newButtonAriaLabel: 'नया %{collectionLabel} बनाएँ',
            ascending: 'बढ़ते क्रम में',
            descending: 'घटते क्रम में',
            searchResults: '"%{searchTerm}" के नतीजे',
            searchResultsInCollection: '%{collection} में "%{searchTerm}" के नतीजे',
            filterBy: 'छाँटें',
            groupBy: 'समूह बनाएँ'
        },
        entries: {
            loadingEntries: 'सूची लोड हो रही है…',
            cachingEntries: 'सूची तैयार हो रही है…',
            longerLoading: 'इसमें कुछ मिनट लग सकते हैं',
            noEntries: 'कुछ नहीं मिला'
        },
        groups: { other: 'अन्य', negateLabel: '%{label} नहीं' },
        defaultFields: { author: { label: 'लेखक' }, updatedOn: { label: 'आख़िरी बदलाव' } }
    },
    editor: {
        editorControl: { field: { optional: 'ज़रूरी नहीं' } },
        editorControlPane: {
            widget: {
                required: '"%{fieldLabel}" भरना ज़रूरी है।',
                regexPattern: '"%{fieldLabel}" सही तरीक़े से नहीं लिखा गया: %{pattern}',
                processing: '"%{fieldLabel}" तैयार हो रहा है।',
                range: '"%{fieldLabel}" %{minValue} और %{maxValue} के बीच होना चाहिए।',
                min: '"%{fieldLabel}" कम से कम %{minValue} होना चाहिए।',
                max: '"%{fieldLabel}" %{maxValue} या उससे कम होना चाहिए।',
                invalidPath: "'%{path}' सही पता नहीं है",
                pathExists: "'%{path}' पहले से मौजूद है"
            }
        },
        editor: {
            onLeavePage: 'क्या आप सच में यह पेज छोड़ना चाहते हैं? बिना सेव किए बदलाव मिट जाएँगे।',
            onPublishing: 'क्या इसे वेबसाइट पर प्रकाशित करें?',
            onPublishingWithUnsavedChanges: 'कुछ बदलाव सेव नहीं हुए हैं, पहले सेव करें।',
            onDeleteWithUnsavedChanges: 'क्या यह आइटम और बिना सेव किए बदलाव, दोनों डिलीट करें?',
            onDeletePublishedEntry: 'क्या आप सच में यह आइटम डिलीट करना चाहते हैं? यह वेबसाइट से हट जाएगा।',
            loadingEntry: 'लोड हो रहा है…',
            confirmLoadBackup: 'इस आइटम का बिना सेव किया बैकअप मिला है। क्या उसे इस्तेमाल करें?'
        },
        editorInterface: {
            togglePreview: 'झलक दिखाएँ / छिपाएँ',
            toggleScrollSync: 'साथ में स्क्रॉल'
        },
        editorToolbar: {
            publishing: 'प्रकाशित हो रहा है…',
            publish: 'प्रकाशित करें',
            published: 'प्रकाशित',
            duplicate: 'कॉपी बनाएँ',
            publishAndCreateNew: 'प्रकाशित करें और नया बनाएँ',
            publishAndDuplicate: 'प्रकाशित करें और कॉपी बनाएँ',
            deletePublishedEntry: 'यह आइटम डिलीट करें',
            deleteEntry: 'डिलीट करें',
            saving: 'सेव हो रहा है…',
            save: 'सेव करें',
            deleting: 'डिलीट हो रहा है…',
            updating: 'अपडेट हो रहा है…',
            backCollection: ' %{collectionLabel} में लिख रहे हैं',
            unsavedChanges: 'बदलाव सेव नहीं हुए',
            changesSaved: 'बदलाव सेव हो गए',
            publishNow: 'अभी प्रकाशित करें',
            deployButtonLabel: 'वेबसाइट पर देखें'
        },
        editorWidgets: {
            image: {
                choose: 'फ़ोटो चुनें',
                chooseMultiple: 'फ़ोटो चुनें',
                chooseDifferent: 'दूसरी फ़ोटो चुनें',
                addMore: 'और फ़ोटो जोड़ें',
                remove: 'फ़ोटो हटाएँ',
                removeAll: 'सभी फ़ोटो हटाएँ'
            },
            file: {
                choose: 'फ़ाइल चुनें',
                chooseDifferent: 'दूसरी फ़ाइल चुनें',
                remove: 'फ़ाइल हटाएँ'
            },
            list: { add: '＋ %{item} जोड़ें', addType: '＋ %{item} जोड़ें' },
            object: { expand: 'खोलें', collapse: 'बंद करें' },
            datetime: { now: 'अभी', clear: 'साफ़ करें' }
        }
    },
    mediaLibrary: {
        mediaLibraryCard: { draft: 'ड्राफ़्ट', copy: 'कॉपी', copyUrl: 'लिंक कॉपी', copyPath: 'पता कॉपी', copyName: 'नाम कॉपी', copied: 'कॉपी हो गया' },
        mediaLibrary: {
            onDelete: 'क्या चुनी हुई फ़ोटो डिलीट करें?',
            fileTooLarge: 'फ़ाइल बहुत बड़ी है।\n%{size} kB से बड़ी फ़ाइल नहीं चलेगी।'
        },
        mediaLibraryModal: {
            loading: 'लोड हो रहा है…',
            close: 'बंद करें',
            noResults: 'कुछ नहीं मिला।',
            noAssetsFound: 'कोई फ़ाइल नहीं मिली।',
            noImagesFound: 'कोई फ़ोटो नहीं मिली।',
            images: 'फ़ोटो',
            mediaAssets: 'फ़ाइलें',
            search: 'खोजें…',
            uploading: 'अपलोड हो रहा है…',
            upload: 'नई फ़ोटो अपलोड करें',
            download: 'डाउनलोड',
            deleting: 'डिलीट हो रहा है…',
            deleteSelected: 'चुनी हुई डिलीट करें',
            chooseSelected: 'चुनी हुई लगाएँ'
        }
    },
    ui: {
        default: { goBackToSite: 'वेबसाइट पर वापस जाएँ' },
        settingsDropdown: { logOut: 'लॉग आउट', account: 'खाते के विकल्प' },
        deploys: { heading: 'प्रकाशन', refresh: 'रीफ़्रेश', viewSite: 'वेबसाइट देखें' },
        toast: {
            onFailToLoadEntries: 'आइटम लोड नहीं हुआ: %{details}',
            onFailToPersist: 'सेव नहीं हो पाया: %{details}',
            onFailToDelete: 'डिलीट नहीं हो पाया: %{details}',
            missingRequiredField: 'कोई ज़रूरी खाना ख़ाली है। सेव करने से पहले भरें।',
            entrySaved: 'सेव हो गया ✔ वेबसाइट 1–2 मिनट में अपडेट होगी',
            entryPublishing: 'सेव हो गया · प्रकाशित हो रहा है…',
            entryLive: '“%{entry}” का बदलाव वेबसाइट पर आ गया',
            entryPublished: 'प्रकाशित हो गया',
            entryDeployFailed: 'वेबसाइट अपडेट नहीं हो पाई',
            viewSite: 'देखें',
            onLoggedOut: 'आप लॉग आउट हो गए हैं, कृपया फिर से लॉग इन करें',
            onBackendDown: 'सर्वर में अभी दिक्कत है। जानकारी: %{details}'
        }
    }
};
