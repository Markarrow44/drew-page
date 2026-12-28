import type { Docs } from './content';

export const SITE = 'https://www.brydonhomes.com';
const BUSINESS = `${SITE}/#business`;
const plain = (s: string) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Business details for Google. Only facts that are shown on the site itself. */
function business(docs: Docs) {
  const f = docs.site.footer;
  return {
    '@type': 'GeneralContractor',
    '@id': BUSINESS,
    name: 'Brydon Homes',
    legalName: 'Brydon Homes, LLC',
    url: `${SITE}/`,
    logo: `${SITE}/images/webclip-brydon.png`,
    image: `${SITE}/images/share.jpg`,
    telephone: f.phone,
    email: f.email,
    founder: { '@type': 'Person', name: 'Drew Brydon' },
    areaServed: ['Charlotte, NC', 'South Charlotte', 'Foxcroft', 'Cotswold', 'Myers Park', 'SouthPark', 'Lake Norman'].map(
      (name) => ({ '@type': 'Place', name }),
    ),
    hasCredential: { '@type': 'EducationalOccupationalCredential', credentialCategory: 'license', name: f.license },
    sameAs: f.social.map((s: any) => s.url).filter((u: string) => /^https:/.test(u)),
  };
}

export function homeSchema(docs: Docs) {
  const h = docs.home;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        ...business(docs),
        description: h.seo.description,
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Services',
          itemListElement: h.services.items.map((s: any) => ({
            '@type': 'Offer',
            itemOffered: { '@type': 'Service', name: plain(s.title), description: plain(s.text) },
          })),
        },
      },
      { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Brydon Homes', publisher: { '@id': BUSINESS }, inLanguage: 'en-US' },
      {
        '@type': 'FAQPage',
        mainEntity: h.faq.items.map((f: any) => ({
          '@type': 'Question',
          name: plain(f.q),
          acceptedAnswer: { '@type': 'Answer', text: plain(f.a) },
        })),
      },
    ],
  };
}

export function portfolioSchema(docs: Docs) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      business(docs),
      { '@type': 'CollectionPage', name: docs.portfolio.seo.title, description: docs.portfolio.seo.description, url: `${SITE}/portfolio`, about: { '@id': BUSINESS } },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: 'Portfolio', item: `${SITE}/portfolio` },
        ],
      },
    ],
  };
}
