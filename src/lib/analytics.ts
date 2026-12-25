import { SITE_ORIGIN } from './seoConstants';
import { loadCookieNotice } from './cookieNotice';

// The public web stream ID, never a Measurement Protocol API secret.
const streamId: string = 'G-T9KLWELJ72';
const pages: Record<string, string> = {
  '/': '23 Photo Studio', '/studio': 'Studio tour', '/privacy': 'Privacy Policy', '/terms': 'Terms of Service',
};
const domains = ['www.23photostudio.com', '23photostudio.com'];
type AnalyticsWindow = Window & {
  studioAnalyticsQueue?: IArguments[];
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
  (win.studioAnalyticsQueue ??= []).push(arguments);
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
    syncWithdrawal(consent);
    if (!consent || !Object.prototype.hasOwnProperty.call(pages, route) || !domains.includes(location.hostname)
      || location.protocol !== 'https:' || !/^G-[A-Z0-9]{6,15}$/.test(streamId)
      || !import.meta.env.PROD || sensitiveLink()) {
      win[disable] = true;
      if (active) send('consent', 'update', { analytics_storage: 'denied' });
      epoch++;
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
    // The Google tag supplies the first view. Only route changes and re-acceptance
    // need an explicit view. Isolate the queue from the optional embedded widgets.
    const first = !initialized;
    if (first) {
      send('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied',
      });
      send('js', new Date());
      send('config', streamId, {
        ...page, send_page_view: true, allow_google_signals: false, allow_ad_personalization_signals: false,
        cookie_flags: 'SameSite=Lax;Secure', cookie_expires: 60 * 60 * 24 * 90,
      });
      const script = document.createElement('script');
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + streamId + '&l=studioAnalyticsQueue';
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      document.head.appendChild(script);
      initialized = true;
    } else if (!active) {
      send('consent', 'update', { analytics_storage: 'granted' });
    }
    active = true;
    path = route;
    if (!first) send('event', 'page_view', { ...page, send_to: streamId });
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

// A random handle allows opt-out across sessions without exposing GA IDs in the URL.
let epoch = 0;
const grantKey = 'studio_analytics_consent_v3';
const pendingKey = 'studio_analytics_withdraw_v3';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let revoking = false;

async function notifyStudio(data: Record<string, unknown>) {
  const response = await fetch(import.meta.env.VITE_SUPABASE_URL + '/functions/v1/studio-analytics-visit', {
    method: 'POST', keepalive: true, redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(6500),
    headers: { Authorization: 'Bearer ' + import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return response.ok;
}

async function withdraw(id: string) {
  if (revoking || !uuid.test(id)) return;
  revoking = true;
  try {
    if (await notifyStudio({ action: 'withdraw', consent_id: id }) && localStorage.getItem(pendingKey) === id) {
      localStorage.removeItem(pendingKey);
    }
  } catch { /* Retry on navigation, page load or reconnect. */ }
  finally { revoking = false; }
}

function syncWithdrawal(allowed: boolean) {
  try {
    const handle = localStorage.getItem(grantKey);
    if (!allowed && handle && uuid.test(handle)) {
      localStorage.setItem(pendingKey, handle);
      localStorage.removeItem(grantKey);
    }
    const pending = localStorage.getItem(pendingKey);
    if (pending) void withdraw(pending);
  } catch { /* Storage is optional. */ }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => syncWithdrawal(loadCookieNotice() === 'all'));
}

function identifier(key: 'client_id' | 'session_id') {
  return new Promise<string>(resolve => {
    const timer = setTimeout(() => resolve(''), 1500);
    send('get', streamId, key, (value: unknown) => {
      clearTimeout(timer);
      resolve(String(value));
    });
  });
}

// Runs independently after a new checkout is created. No server key, receipt, customer,
// payment secret or Stripe identifier is sent to Google. Never delay the payment form.
export async function linkCheckout(intent: string, secret: string) {
  try {
    const stamp = epoch;
    const allowed = () => active && epoch === stamp && path === '/' && location.pathname === '/'
      && !sensitiveLink() && loadCookieNotice() === 'all' && !localStorage.getItem(pendingKey);
    if (!allowed() || !/^pi_[A-Za-z0-9]{10,80}$/.test(intent) || !secret?.startsWith(intent + '_secret_')) return;
    const [client_id, session_id] = await Promise.all([identifier('client_id'), identifier('session_id')]);
    if (!allowed() || !/^\d{1,20}\.\d{1,20}$/.test(client_id) || !/^[1-9]\d{0,12}$/.test(session_id)) return;
    const consent_id = localStorage.getItem(grantKey) || crypto.randomUUID();
    if (!uuid.test(consent_id)) return;
    localStorage.setItem(grantKey, consent_id);
    const input = new TextEncoder().encode(JSON.stringify([secret, consent_id, client_id, session_id]));
    const digest = await crypto.subtle.digest('SHA-256', input);
    if (!allowed() || localStorage.getItem(grantKey) !== consent_id) return;
    const proof = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
    await notifyStudio({ action: 'link', consent_id, client_id, session_id, proof, intent, consent_version: 3 });
  } catch { /* Measurement must never interrupt checkout. */ }
}
