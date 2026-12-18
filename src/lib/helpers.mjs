// Fonctions utilitaires : formatage, filtrage des soirées, données structurées.
// Rien à modifier ici pour la gestion courante : tout passe par src/data/siteData.mjs
import { site, events, eventTypes, menu, menuTags } from '../data/siteData.mjs';

const TZ_OFFSET = (dateStr) => {
  // Heure de Paris : +01:00 en hiver, +02:00 en été (dernier dimanche de mars → dernier dimanche d'octobre)
  const d = new Date(dateStr + 'T12:00:00Z');
  const y = d.getUTCFullYear();
  const lastSunday = (m) => {
    const x = new Date(Date.UTC(y, m + 1, 0));
    x.setUTCDate(x.getUTCDate() - x.getUTCDay());
    return x;
  };
  return d >= lastSunday(2) && d < lastSunday(9) ? '+02:00' : '+01:00';
};

export const isoDateTime = (date, time) => `${date}T${time}:00${TZ_OFFSET(date)}`;

export const formatPrice = (p) =>
  typeof p === 'number' ? `${p.toFixed(p % 1 ? 2 : 0).replace('.', ',')} €` : /\d/.test(p) ? `${p} €` : p;

export const formatTime = (t) => t.replace(/^0(\d)/, '$1').replace(':', 'h').replace(/h00$/, 'h');

export const formatDate = (date, opts = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('fr-FR', { ...opts, timeZone: 'Europe/Paris' }).format(new Date(date + 'T12:00:00Z'));

export const dateParts = (date) => {
  const d = new Date(date + 'T12:00:00Z');
  const f = (o) => new Intl.DateTimeFormat('fr-FR', { ...o, timeZone: 'Europe/Paris' }).format(d).replace('.', '');
  return { weekday: f({ weekday: 'short' }), day: f({ day: 'numeric' }), month: f({ month: 'short' }) };
};

/** Soirées à venir (ou du jour), triées par date. */
export const upcomingEvents = (limit) => {
  const today = new Date().toISOString().slice(0, 10);
  const list = events
    .filter((e) => (e.endDate || e.date) >= today)
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .map((e) => ({ ...e, typeInfo: eventTypes[e.type] || { label: e.type, icon: 'mic', color: '#4A2B5F' } }));
  return limit ? list.slice(0, limit) : list;
};

export const fullAddress = `${site.address.street}, ${site.address.postalCode} ${site.address.city}`;
export const mapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
  `${site.name} ${fullAddress}`
)}`;
export const mapsEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(fullAddress)}&output=embed`;
export const telHref = `tel:${site.phoneIntl}`;

/** Regroupe les jours aux horaires identiques : « Mardi – Samedi : 11h30 – 22h30 ». */
export const groupedHours = () => {
  const groups = [];
  for (const h of site.hours) {
    const key = JSON.stringify(h.slots);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.days.push(h.label);
    else groups.push({ key, days: [h.label], slots: h.slots });
  }
  return groups.map((g) => ({
    days: g.days.length > 2 ? `${g.days[0]} – ${g.days[g.days.length - 1]}` : g.days.join(', '),
    text: g.slots.length ? g.slots.map(([a, b]) => `${formatTime(a)} – ${formatTime(b)}`).join(' / ') : 'Fermé',
    closed: !g.slots.length,
  }));
};

/* -------------------------------------------------------------------------
 *  Données structurées Schema.org (JSON-LD)
 * ----------------------------------------------------------------------- */
const DAY_URI = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const abs = (path) => new URL(path, site.url + '/').href;

const postalAddress = {
  '@type': 'PostalAddress',
  streetAddress: site.address.street,
  postalCode: site.address.postalCode,
  addressLocality: site.address.city,
  addressRegion: site.address.region,
  addressCountry: site.address.country,
};

export const restaurantSchema = () => ({
  '@context': 'https://schema.org',
  '@type': ['Restaurant', 'BarOrPub'],
  '@id': abs('/#restaurant'),
  name: site.name,
  alternateName: "O'Déli'sa Café-Théâtre & Comedy Club",
  description: site.shortDescription,
  url: abs('/'),
  image: [abs('/images/hero-restaurant-1350.jpg'), abs('/images/scene-theatre-1536.jpg'), abs('/og-image.jpg')],
  logo: abs('/images/logo.png'),
  telephone: site.phoneIntl,
  email: site.email,
  priceRange: site.priceRange,
  currenciesAccepted: 'EUR',
  servesCuisine: site.cuisine,
  acceptsReservations: true,
  hasMenu: abs('/la-carte/'),
  address: postalAddress,
  geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
  hasMap: mapsDirectionsUrl,
  areaServed: ['Clarafond-Arcine', 'Valserhône', 'Frangy', 'Valleiry', 'Vulbens', 'Éloise', 'Saint-Julien-en-Genevois'].map(
    (name) => ({ '@type': 'City', name })
  ),
  aggregateRating: {
    '@type': 'AggregateRating',
    ratingValue: site.rating.value,
    reviewCount: site.rating.count,
    bestRating: 5,
    worstRating: 1,
  },
  openingHoursSpecification: site.hours
    .filter((h) => h.slots.length)
    .flatMap((h) =>
      h.slots.map(([opens, closes]) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: `https://schema.org/${DAY_URI[h.day]}`,
        opens,
        closes,
      }))
    ),
  amenityFeature: [
    'Salle à manger privée',
    'Scène & spectacles',
    'Happy Hour',
    'Options végétariennes',
  ].map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })),
  sameAs: Object.values(site.social).filter(Boolean),
});

const placeSchema = {
  '@type': 'Place',
  name: site.name,
  address: postalAddress,
  geo: { '@type': 'GeoCoordinates', latitude: site.geo.lat, longitude: site.geo.lng },
};

export const eventsSchema = (list = upcomingEvents()) =>
  list.map((e) => ({
    '@context': 'https://schema.org',
    '@type': e.type === 'concert' ? 'MusicEvent' : e.type === 'standup' ? 'ComedyEvent' : e.type === 'theatre' || e.type === 'impro' ? 'TheaterEvent' : 'Event',
    name: `${e.title} — ${site.name}`,
    description: e.description,
    startDate: isoDateTime(e.date, e.start),
    ...(e.end ? { endDate: isoDateTime(e.endDate || e.date, e.end) } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: placeSchema,
    image: [abs(e.image || '/og-image.jpg')],
    url: abs(`/soirees-comedy-club/#${e.id}`),
    organizer: { '@type': 'Organization', name: site.name, url: abs('/') },
    performer: { '@type': 'PerformingGroup', name: e.performer || e.title },
    offers: {
      '@type': 'Offer',
      price: e.price || 0,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: abs(`/soirees-comedy-club/?soiree=${e.id}#reserver`),
      validFrom: isoDateTime(e.date, '00:00').replace(e.date, new Date(Date.parse(e.date) - 60 * 864e5).toISOString().slice(0, 10)),
    },
    isAccessibleForFree: !e.price,
  }));

export const menuSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Menu',
  name: `La carte — ${site.name}`,
  url: abs('/la-carte/'),
  inLanguage: 'fr',
  hasMenuSection: menu.map((tab) => ({
    '@type': 'MenuSection',
    name: tab.label,
    hasMenuSection: tab.sections.map((s) => ({
      '@type': 'MenuSection',
      name: s.title,
      hasMenuItem: s.items.map((i) => ({
        '@type': 'MenuItem',
        name: i.name,
        ...(i.desc ? { description: i.desc } : {}),
        ...(typeof i.price === 'number'
          ? { offers: { '@type': 'Offer', price: i.price.toFixed(2), priceCurrency: 'EUR' } }
          : {}),
        ...(i.tags.includes('veggie') ? { suitableForDiet: 'https://schema.org/VegetarianDiet' } : {}),
      })),
    })),
  })),
});

export const breadcrumbSchema = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Accueil', path: '/' }, ...items].map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: abs(it.path),
  })),
});

export const faqSchema = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a },
  })),
});

export { site, menuTags };
