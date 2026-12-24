export const SITE_ORIGIN = 'https://www.23photostudio.com';
export const DEFAULT_OG_IMAGE = SITE_ORIGIN + '/studio/space.jpg';

export function canonicalUrlFromPath(path: string): string {
  return SITE_ORIGIN + (path.startsWith('/') ? path : '/' + path);
}

export const HOME_PAGE_SEO = {
  title: 'Photo Studio Rental in North Hollywood, Los Angeles | 23 Photo Studio',
  description: 'Rent a North Hollywood photo and video studio with three Profoto lights and backdrops. Two hours from $100 on weekdays or $120 on weekends. Check availability.',
  canonicalPath: '/',
  ogTitle: '23 Photo Studio | North Hollywood Photo & Video Studio Rental',
  ogDescription: 'See the space, check hourly rates and book a shoot in North Hollywood. Profoto lights, modifiers and backdrops included.',
} as const;
