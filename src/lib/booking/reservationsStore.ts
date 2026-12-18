/**
 * reservationsStore — couche de stockage des réservations.
 * ---------------------------------------------------------------------------
 * VERSION DÉMO : tout est enregistré dans le `localStorage` du navigateur.
 *   → Les réservations n'existent que sur l'appareil / le navigateur utilisé :
 *     une réservation faite sur le téléphone d'un client n'apparaîtra PAS sur
 *     la tablette du restaurant. C'est voulu pour une démo sans serveur.
 *
 * PASSAGE EN PRODUCTION : remplacer uniquement l'implémentation de
 * `createReservationsStore` (Supabase, Vercel KV, API maison…) en gardant la
 * même interface `ReservationsStore` — tout est déjà asynchrone, aucune autre
 * partie du site n'a besoin de changer. Exemple avec Supabase :
 *   list:   supabase.from('reservations').select('*')
 *   add:    supabase.from('reservations').insert(row).select().single()
 *   update: supabase.from('reservations').update(patch).eq('id', id)
 *   subscribe: supabase.channel('resa').on('postgres_changes', …)
 * La vérification de capacité doit alors AUSSI être faite côté serveur.
 * ------------------------------------------------------------------------- */
import type { NewReservation, Reservation, Service, ServiceLoad, StoreSettings } from './types';
import { addDays } from './time';

export interface ReservationsStore {
  list(): Promise<Reservation[]>;
  add(input: NewReservation): Promise<Reservation>;
  update(id: string, patch: Partial<Reservation>): Promise<Reservation | undefined>;
  remove(id: string): Promise<void>;
  getSettings(): Promise<StoreSettings>;
  setCapacity(capacity: Partial<Record<Service, number>>): Promise<StoreSettings>;
  setServiceClosed(date: string, service: Service, closed: boolean): Promise<StoreSettings>;
  getServiceLoad(date: string, service: Service): Promise<ServiceLoad>;
  resetDemo(): Promise<void>;
  /** Appelé à chaque changement (même onglet ou autre onglet). Renvoie la fonction de désabonnement. */
  subscribe(cb: () => void): () => void;
}

export interface StoreOptions {
  defaultCapacity: Record<Service, number>;
  /** Génère les réservations de démo (appelé si le stockage est vide). */
  seed?: () => NewReservation[];
}

const KEY_RES = 'odelisa.reservations.v1';
const KEY_SET = 'odelisa.reservations.settings.v1';
const CHANGE_EVENT = 'odelisa:reservations-changed';

const uid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const loadKey = (date: string, service: Service) => `${date}|${service}`;

/** Calcule la charge d'un service à partir d'une liste (utilisable sans store). */
export function computeLoad(list: Reservation[], settings: StoreSettings, date: string, service: Service): ServiceLoad {
  const active = list.filter((r) => r.date === date && r.service === service && r.status !== 'cancelled');
  const covers = active.reduce((n, r) => n + r.guests, 0);
  const capacity = settings.capacity[service];
  return {
    covers,
    tables: active.length,
    capacity,
    remaining: Math.max(0, capacity - covers),
    closed: Boolean(settings.closed[loadKey(date, service)]),
  };
}

export function createReservationsStore(opts: StoreOptions): ReservationsStore {
  const ls = typeof localStorage !== 'undefined' ? localStorage : undefined;

  const read = <T>(key: string, fallback: T): T => {
    try {
      const raw = ls?.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  };
  const write = (key: string, value: unknown) => {
    ls?.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  };

  const build = (input: NewReservation): Reservation => ({
    status: 'pending',
    source: 'web',
    ...input,
    id: uid(),
    createdAt: new Date().toISOString(),
  });

  const ensureSeeded = () => {
    if (ls && ls.getItem(KEY_RES) === null) {
      const seeded = (opts.seed?.() ?? []).map(build);
      ls.setItem(KEY_RES, JSON.stringify(seeded));
    }
  };

  const readAll = (): Reservation[] => {
    ensureSeeded();
    return read<Reservation[]>(KEY_RES, []);
  };

  const readSettings = (): StoreSettings => {
    const s = read<Partial<StoreSettings>>(KEY_SET, {});
    return { capacity: { ...opts.defaultCapacity, ...(s.capacity || {}) }, closed: s.closed || {} };
  };

  return {
    async list() {
      return readAll();
    },
    async add(input) {
      const r = build(input);
      write(KEY_RES, [...readAll(), r]);
      return r;
    },
    async update(id, patch) {
      let updated: Reservation | undefined;
      const all = readAll().map((r) => (r.id === id ? (updated = { ...r, ...patch, id: r.id }) : r));
      write(KEY_RES, all);
      return updated;
    },
    async remove(id) {
      write(KEY_RES, readAll().filter((r) => r.id !== id));
    },
    async getSettings() {
      return readSettings();
    },
    async setCapacity(capacity) {
      const s = readSettings();
      s.capacity = { ...s.capacity, ...capacity };
      write(KEY_SET, s);
      return s;
    },
    async setServiceClosed(date, service, closed) {
      const s = readSettings();
      if (closed) s.closed[loadKey(date, service)] = true;
      else delete s.closed[loadKey(date, service)];
      write(KEY_SET, s);
      return s;
    },
    async getServiceLoad(date, service) {
      return computeLoad(readAll(), readSettings(), date, service);
    },
    async resetDemo() {
      ls?.removeItem(KEY_RES);
      ls?.removeItem(KEY_SET);
      ensureSeeded();
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    },
    subscribe(cb) {
      const onStorage = (e: StorageEvent) => (e.key === null || e.key.startsWith('odelisa.reservations')) && cb();
      window.addEventListener(CHANGE_EVENT, cb);
      window.addEventListener('storage', onStorage); // autres onglets
      return () => {
        window.removeEventListener(CHANGE_EVENT, cb);
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}

/** Réservations d'exemple, toujours datées par rapport au jour courant. */
export function demoSeed(today: string, comedyEvent?: { id: string; title: string; date: string }): NewReservation[] {
  const tomorrow = addDays(today, 1);
  const nextWeek = addDays(today, 7);
  return [
    { date: today, service: 'midi', guests: 4, name: 'Martin Delorme', phone: '06 12 34 56 78', time: '12:15', comment: 'Table près de la fenêtre si possible', status: 'confirmed', source: 'phone' },
    { date: today, service: 'soir', guests: 2, name: 'Camille Rey', phone: '06 98 76 54 32', time: '19:30', comment: 'Allergie aux fruits à coque', status: 'pending', source: 'web' },
    { date: today, service: 'soir', guests: 6, name: 'Famille Garnier', phone: '07 11 22 33 44', time: '20:00', comment: 'Anniversaire (40 ans) — gâteau apporté par le client', status: 'confirmed', source: 'phone' },
    { date: tomorrow, service: 'midi', guests: 8, name: 'Transports Bovagne (repas d’équipe)', phone: '04 50 12 34 56', time: '12:00', comment: 'Facture au nom de la société', status: 'confirmed', source: 'phone' },
    { date: nextWeek, service: 'soir', guests: 3, name: 'Lucas Perrin', phone: '06 45 67 89 01', comment: '1 menu végétarien', status: 'pending', source: 'web' },
    comedyEvent
      ? { date: comedyEvent.date, service: 'soir', guests: 4, name: 'Sarah Benali', phone: '06 23 45 67 89', time: '19:30', eventId: comedyEvent.id, eventTitle: comedyEvent.title, comment: 'Dîner avant le spectacle', status: 'pending', source: 'web' }
      : { date: addDays(today, 3), service: 'soir', guests: 4, name: 'Sarah Benali', phone: '06 23 45 67 89', comment: '', status: 'pending', source: 'web' },
  ];
}
