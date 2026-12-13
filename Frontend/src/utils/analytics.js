const GA_ID = process.env.REACT_APP_GA_MEASUREMENT_ID;

export const isAnalyticsEnabled = () =>
    Boolean(GA_ID && /^G-[A-Z0-9]+$/i.test(GA_ID));

export const initAnalytics = () => {
    if (!isAnalyticsEnabled() || typeof window === 'undefined' || window.__sahajAnalyticsInitialized) {
        return;
    }

    window.__sahajAnalyticsInitialized = true;

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() {
        window.dataLayer.push(arguments);
    };

    window.gtag('js', new Date());
    window.gtag('config', GA_ID, {
        anonymize_ip: true,
        send_page_view: false,
        allow_google_signals: false,
    });
};

export const trackPageView = (path) => {
    if (!isAnalyticsEnabled() || typeof window.gtag !== 'function') {
        return;
    }

    window.gtag('config', GA_ID, { page_path: path });
};
