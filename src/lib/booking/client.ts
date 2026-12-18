// Point d'entrée partagé côté navigateur : lit la config injectée dans la page et crée le store.
import type { BookingClientConfig } from './types';
import { createReservationsStore, demoSeed } from './reservationsStore';
import { zonedNow } from './time';

export function readBookingConfig(): BookingClientConfig {
  const el = document.getElementById('booking-config');
  return JSON.parse(el?.textContent || '{}');
}

export function getStore(cfg: BookingClientConfig) {
  return createReservationsStore({
    defaultCapacity: cfg.capacity,
    seed: cfg.demoSeed
      ? () => {
          const today = zonedNow(cfg.timeZone).date;
          const comedy = cfg.events.find((e) => e.type === 'standup' && e.date >= today) ?? cfg.events[0];
          return demoSeed(today, comedy);
        }
      : undefined,
  });
}
