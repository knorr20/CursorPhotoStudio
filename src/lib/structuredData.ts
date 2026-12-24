import { SITE_ORIGIN, DEFAULT_OG_IMAGE } from './seoConstants';
import { CLOSING_HOUR_24, OPENING_HOUR_24 } from '../utils/studioHours';
import { interiorPhotos, floorPlan } from '../data/studioMedia';

const root = SITE_ORIGIN + '/';
const businessId = root + '#studio';
const websiteId = root + '#website';
const name = '23 Photo Studio';
const toTime = (h: number) => String(h).padStart(2, '0') + ':00';
const pages: Record<string, string> = {
  '/studio': 'Studio Tour', '/terms': 'Terms of Service', '/privacy': 'Privacy Policy',
};

export function structuredData(path: string, title: string, description: string) {
  const url = SITE_ORIGIN + path;
  const tour = path === '/studio';
  const graph: object[] = [
    {
      '@type': 'WebSite', '@id': websiteId, url: root, name,
      publisher: { '@id': businessId },
    },
    {
      '@type': tour ? 'ImageGallery' : 'WebPage', '@id': url + '#page',
      url, name: title, description, inLanguage: 'en-US',
      isPartOf: { '@id': websiteId }, about: { '@id': businessId },
      ...(pages[path] && { breadcrumb: { '@id': url + '#breadcrumbs' } }),
      ...(tour && {
        image: [...interiorPhotos, floorPlan].map(photo => ({
          '@type': 'ImageObject', contentUrl: SITE_ORIGIN + photo.src, name: photo.alt,
        })),
      }),
    },
  ];
  if (path === '/' || tour) {
    graph.push({
      '@type': 'LocalBusiness', '@id': businessId, name, url: root,
      legalName: '23 Production LLC', image: DEFAULT_OG_IMAGE,
      logo: root + 'IMG_2896-2.png', telephone: '+12133359103', email: 'la23production@gmail.com',
      address: {
        '@type': 'PostalAddress', streetAddress: '10710 Burbank Blvd', addressLocality: 'North Hollywood',
        addressRegion: 'CA', postalCode: '91601', addressCountry: 'US',
      },
      areaServed: 'Los Angeles, CA',
      openingHoursSpecification: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: toTime(OPENING_HOUR_24), closes: toTime(CLOSING_HOUR_24),
      },
      priceRange: '$40–$60 per hour', currenciesAccepted: 'USD',
      sameAs: ['https://www.instagram.com/23rental/'],
      hasOfferCatalog: {
        '@type': 'OfferCatalog', name: 'Studio rentals',
        itemListElement: ['Photo studio rental', 'Video studio rental'].map(service => ({
          '@type': 'Offer', url: root + '#booking',
          itemOffered: { '@type': 'Service', name: service, provider: { '@id': businessId } },
          priceSpecification: { '@type': 'UnitPriceSpecification', minPrice: 40, maxPrice: 60, priceCurrency: 'USD', unitText: 'hour' },
        })),
      },
    });
  }
  if (pages[path]) {
    graph.push({
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumbs',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name, item: root },
        { '@type': 'ListItem', position: 2, name: pages[path], item: url },
      ],
    });
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}
