import { createContext } from 'react';

export type CookieNoticeChoice = 'all' | 'essential' | 'dismissed';

// Consent before v3 did not cover linking visits to payments. Ask for a new choice.
export const STORAGE_KEY = 'studio_cookie_notice_v3';

export function loadCookieNotice(): CookieNoticeChoice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'all' || raw === 'essential' || raw === 'dismissed') return raw;
    return null;
  } catch {
    return null;
  }
}

export function saveCookieNotice(choice: CookieNoticeChoice): void {
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    /* ignore */
  }
}

export const OptionalWidgets = createContext<{
  allowAll: boolean;
  reviews: boolean;
  chat: boolean;
  openSettings: () => void;
  enableReviews: () => void;
  enableChat: () => void;
}>({
  allowAll: false, reviews: false, chat: false,
  openSettings: () => {}, enableReviews: () => {}, enableChat: () => {},
});
