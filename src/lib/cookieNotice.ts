import { createContext } from 'react';

export type CookieNoticeChoice = 'all' | 'essential' | 'dismissed';

const STORAGE_KEY = 'studio_cookie_notice_v2';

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
  enableReviews: () => void;
  enableChat: () => void;
}>({
  allowAll: false, reviews: false, chat: false,
  enableReviews: () => {}, enableChat: () => {},
});
