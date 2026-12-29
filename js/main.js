// Shared page behaviour for Shri Govindam Nursery and Farms:
// navigation, optional AOS animations, smooth in-page scrolling and the contact form (→ WhatsApp).

document.addEventListener('DOMContentLoaded', function () {
    initializeNavigation();
    initializeAOS();
    initializeSmoothScrolling();
    initializeContactForm();
});

// Navigation: mobile menu toggle + sticky style on scroll
function initializeNavigation() {
    const hamburger = document.getElementById('hamburger');
    const navMenu = document.getElementById('nav-menu');
    const navbar = document.getElementById('navbar');

    function setOpen(open) {
        hamburger.classList.toggle('active', open);
        navMenu.classList.toggle('active', open);
        hamburger.setAttribute('aria-expanded', open ? 'true' : 'false');
        hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }

    if (hamburger && navMenu) {
        hamburger.addEventListener('click', function () {
            setOpen(!navMenu.classList.contains('active'));
        });
        navMenu.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => setOpen(false));
        });
        document.addEventListener('click', function (event) {
            if (!hamburger.contains(event.target) && !navMenu.contains(event.target)) setOpen(false);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && navMenu.classList.contains('active')) { setOpen(false); hamburger.focus(); }
        });
    }

    if (navbar) {
        const onScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 40);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }
}

// AOS (only on pages that load it). Disabled on mobile and for reduced-motion users.
function initializeAOS() {
    if (typeof AOS === 'undefined') return;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    AOS.init({ duration: 600, easing: 'ease-out', once: true, offset: 60, disable: reduce || window.innerWidth <= 768 });
}

// Smooth scrolling for same-page anchors (#section) only
function initializeSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener('click', function (e) {
            const id = this.getAttribute('href');
            if (!id || id.length < 2) return;
            const target = document.querySelector(id);
            if (!target) return;
            e.preventDefault();
            window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
        });
    });
}

// Contact form → opens a WhatsApp message (nothing is stored or sent to a server)
function initializeContactForm() {
    const contactForm = document.getElementById('contactForm');
    if (!contactForm) return;

    contactForm.querySelectorAll('.form-input').forEach(input => {
        const group = input.parentNode;
        const sync = () => group.classList.toggle('focused', input.value !== '' || input.tagName === 'SELECT' || document.activeElement === input);
        input.addEventListener('focus', () => group.classList.add('focused'));
        input.addEventListener('blur', sync);
        input.addEventListener('change', sync);
        sync();
    });

    contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(this).entries());
        if (!validateContactForm(data)) return;

        const biz = (window.CATALOG && window.CATALOG.business) || {};
        const lines = [
            `Hello ${biz.name || 'Shri Govindam Nursery and Farms'},`,
            '',
            data.message.trim(),
            '',
            `Name: ${data.name.trim()}`
        ];
        if (data.phone) lines.push(`Phone: ${data.phone.trim()}`);
        if (data.email) lines.push(`Email: ${data.email.trim()}`);
        if (data.subject) lines.push(`Subject: ${data.subject}`);
        lines.push('', 'Thank you.');
        if (window.SGAnalytics) window.SGAnalytics.event('whatsapp-general', 'Contact form');
        window.SGWhatsApp.openWhatsApp(biz.whatsappNumber || '918290038052', lines.join('\n'));

        const formSuccess = document.getElementById('formSuccess');
        if (formSuccess) {
            formSuccess.classList.add('show');
            setTimeout(() => formSuccess.classList.remove('show'), 8000);
        }
        contactForm.reset();
    });
}

function validateContactForm(data) {
    let isValid = true;
    document.querySelectorAll('#contactForm .form-group').forEach(group => group.classList.remove('error'));
    ['name', 'message'].forEach(field => {
        if (!data[field] || data[field].trim() === '') {
            isValid = false;
            const el = document.querySelector(`#contactForm [name="${field}"]`);
            if (el) el.parentNode.classList.add('error');
        }
    });
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
        isValid = false;
        const el = document.querySelector('#contactForm [name="email"]');
        if (el) el.parentNode.classList.add('error');
    }
    if (!isValid) showNotification('Please enter your name and message (and a valid email if you add one).', 'error');
    return isValid;
}

// Small notification used by the contact form and the carbon calculator
function showNotification(message, type = 'info') {
    if (window.SGCart && window.SGCart.toast) {
        const icon = type === 'success' ? 'circle-check' : type === 'error' ? 'circle-exclamation' : 'circle-info';
        window.SGCart.toast(`<i class="fas fa-${icon}" aria-hidden="true"></i> ${message}`);
        return;
    }
    alert(message);
}
