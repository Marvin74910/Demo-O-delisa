// Côté build uniquement : prépare la configuration envoyée au navigateur.
// Le code PIN n'est jamais exposé en clair (seule son empreinte SHA-256 l'est, sur /espace-pro/).
import { createHash } from 'node:crypto';
import { site, booking } from '../../data/siteData.mjs';
import { upcomingEvents } from '../helpers.mjs';

const openServicesFromHours = () => {
  const out = {};
  for (const h of site.hours) {
    const s = [];
    if (h.slots.some(([a, b]) => a <= '13:30' && b >= '12:30')) s.push('midi');
    if (h.slots.some(([, b]) => b >= '20:30')) s.push('soir');
    out[h.day] = s;
  }
  return out;
};

export const bookingClientConfig = () => ({
  timeZone: booking.timeZone,
  services: booking.services,
  sameDayCutoff: booking.sameDayCutoff,
  capacity: booking.capacity,
  maxGuestsOnline: booking.maxGuestsOnline,
  demoSeed: booking.demoSeed,
  phone: site.phone,
  phoneIntl: site.phoneIntl,
  formEndpoint: site.formEndpoint,
  openServices: openServicesFromHours(),
  events: upcomingEvents().map((e) => ({
    id: e.id, title: e.title, date: e.date, start: e.start, type: e.type, typeLabel: e.typeInfo.label,
  })),
});

export const adminPinHash = () => createHash('sha256').update(String(booking.adminPin)).digest('hex');
