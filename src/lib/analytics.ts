import { SITE_ORIGIN } from './seoConstants';
import { loadCookieNotice } from './cookieNotice';

// The public web stream ID, never a Measurement Protocol API secret.
const streamId: string = 'G-T9KLWELJ72';
const pages: Record<string, string> = {
  '/': '23 Photo Studio', '/studio': 'Studio tour', '/privacy': 'Privacy Policy', '/terms': 'Terms of Service',
};
const domains = ['www.23photostudio.com', '23photostudio.com'];
type AnalyticsWindow = Window & {
  dataLayer?: IArguments[];
  [key: `ga-disable-${string}`]: boolean;
};
type Step = 'calendar_view' | 'select_date' | 'select_time' | 'begin_checkout' | 'payment_ready';
let active = false;
let initialized = false;
let path = '';

function send(...args: unknown[]) {
  if (!args.length) return;
  const win = window as unknown as AnalyticsWindow;
  // gtag's queue uses arguments objects, not arrays.
  // eslint-disable-next-line prefer-rest-params
  (win.dataLayer ??= []).push(arguments);
}

function clearCookies() {
  for (const part of document.cookie.split(';')) {
    const key = part.split('=')[0].trim();
    if (key !== '_ga' && key !== '_ga_' + streamId.slice(2)) continue;
    for (const domain of ['', '; Domain=23photostudio.com', '; Domain=www.23photostudio.com']) {
      document.cookie = key + '=; Max-Age=0; Path=/; Secure' + domain;
    }
  }
}

function referrer(): string {
  try {
    const u = new URL(document.referrer);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    // Only send known source origins. Referrer paths can contain account names or tokens.
    const ok = /(^|\.)(google\.com|google\.ca|bing\.com|instagram\.com|facebook\.com|t\.co|yahoo\.com|duckduckgo\.com|23films\.studio|peerspace\.com)$/;
    const source = u.hostname.match(ok);
    return source ? 'https://' + source[2] + '/' : '';
  } catch { return ''; }
}

function landingUrl(route: string) {
  const u = new URL(route, SITE_ORIGIN);
  // Copy only recognized public campaign values. Never forward arbitrary URLs or form values.
  const keys = {
    utm_source: ['google', 'instagram', 'bing', 'facebook', '23films'],
    utm_medium: ['organic', 'social', 'referral', 'organic_social'],
    utm_campaign: ['gbp', 'google_business_profile', 'instagram_bio', 'profile', 'studio'],
    utm_content: ['website', 'booking', 'book', 'bio', 'story'],
  };
  const raw = new URLSearchParams(window.location.search);
  for (const [key, choices] of Object.entries(keys)) {
    const value = raw.get(key)?.toLowerCase();
    if (value && choices.includes(value)) u.searchParams.set(key, value);
  }
  return u.href;
}

function sensitiveLink() {
  return /(?:payment_intent|setup_intent|client_secret|access_token|refresh_token|recovery_token|token_hash|code=|@|%40)/i.test(location.search + location.hash);
}

export function updateAnalytics(consent: boolean, route: string) {
  try {
    const win = window as unknown as AnalyticsWindow;
    const disable = `ga-disable-${streamId}` as const;
    consent = consent && loadCookieNotice() === 'all';
    if (!consent || !Object.prototype.hasOwnProperty.call(pages, route) || !domains.includes(location.hostname)
      || location.protocol !== 'https:' || !/^G-[A-Z0-9]{6,15}$/.test(streamId)
      || !import.meta.env.PROD || sensitiveLink()) {
      win[disable] = true;
      if (active) send('consent', 'update', { analytics_storage: 'denied' });
      path = '';
      active = false;
      if (!consent && streamId) clearCookies();
      return;
    }
    if (active && path === route) return;
    win[disable] = false;
    const page = {
      page_location: landingUrl(route),
      page_title: pages[route],
      page_referrer: path ? SITE_ORIGIN + path : referrer(),
    };
    if (!initialized) {
      send('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied',
      });
      send('js', new Date());
      send('config', streamId, {
        ...page, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        cookie_flags: 'SameSite=Lax;Secure', cookie_expires: 60 * 60 * 24 * 90,
      });
      const script = document.createElement('script');
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + streamId;
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      document.head.appendChild(script);
      initialized = true;
    } else if (!active) {
      send('consent', 'update', { analytics_storage: 'granted' });
    }
    active = true;
    path = route;
    send('event', 'page_view', { ...page, send_to: streamId });
  } catch { active = false; }
}

export function bookingStep(name: Step, hours?: number, value?: number) {
  try {
    if (!active || sensitiveLink() || path !== '/' || location.pathname !== '/' || loadCookieNotice() !== 'all') return;
    const data: Record<string, unknown> = {
      send_to: streamId, page_location: landingUrl('/'), page_title: pages['/'], page_referrer: referrer(),
    };
    if (hours && value && Number.isFinite(hours) && Number.isFinite(value)) {
      data.rental_hours = hours;
      data.currency = 'USD';
      data.value = value;
      if (name === 'begin_checkout') {
        data.items = [{ item_id: 'studio_rental', item_name: 'Studio rental', price: value, quantity: 1 }];
      }
    }
    send('event', name, data);
  } catch { /* Analytics must never prevent a booking. */ }
}
