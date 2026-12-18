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
const KEY_AUTOCONFIRM = 'odelisa.reservations.autoconfirm.v1';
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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** Valide / migre une réservation lue dans le stockage. Renvoie null si inexploitable. */
export function normalizeReservation(input: unknown): Reservation | null {
  if (!input || typeof input !== 'object') return null;
  const r = input as Record<string, unknown>;
  const date = str(r.date).slice(0, 10);
  if (!DATE_RE.test(date)) return null;
  const service: Service = r.service === 'soir' ? 'soir' : r.service === 'midi' ? 'midi' : str(r.time) >= '16:00' ? 'soir' : 'midi';
  const guests = Math.max(1, Math.round(Number(r.guests ?? r.people ?? r.covers) || 1));
  const status = (['pending', 'confirmed', 'cancelled'] as const).includes(r.status as never) ? (r.status as Reservation['status']) : 'confirmed';
  const source = r.source === 'phone' ? 'phone' : 'web';
  const out: Reservation = {
    id: str(r.id) || uid(),
    date,
    service,
    guests,
    name: str(r.name).trim() || 'Sans nom',
    phone: str(r.phone).trim(),
    status,
    source,
    createdAt: str(r.createdAt) || new Date(0).toISOString(),
  };
  if (TIME_RE.test(str(r.time))) out.time = str(r.time);
  if (r.eventId) out.eventId = str(r.eventId);
  if (r.eventTitle) out.eventTitle = str(r.eventTitle);
  if (r.comment) out.comment = str(r.comment);
  return out;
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

  // Confirmation automatique : capacité et heures limites sont déjà contrôlées en ligne.
  const build = (input: NewReservation): Reservation => ({
    status: 'confirmed',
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
    let raw = read<unknown>(KEY_RES, []);
    // Migration unique : avant la confirmation automatique, les réservations web
    // arrivaient « En attente ». On les passe en « Confirmée » une seule fois.
    if (ls && ls.getItem(KEY_AUTOCONFIRM) === null) {
      if (Array.isArray(raw)) raw = raw.map((r) => (r && r.source === 'web' && r.status === 'pending' ? { ...r, status: 'confirmed' } : r));
      ls.setItem(KEY_AUTOCONFIRM, '1');
    }
    const list = Array.isArray(raw) ? raw.map(normalizeReservation).filter((r): r is Reservation => r !== null) : [];
    // Données d'une ancienne version, migrées ou corrompues : on réécrit la version nettoyée.
    if (ls && JSON.stringify(list) !== ls.getItem(KEY_RES)) {
      ls.setItem(KEY_RES, JSON.stringify(list));
    }
    return list;
  };

  const readSettings = (): StoreSettings => {
    const s = read<unknown>(KEY_SET, {});
    const obj = s && typeof s === 'object' ? (s as Partial<StoreSettings>) : {};
    const capacity = { ...opts.defaultCapacity };
    for (const sv of ['midi', 'soir'] as Service[]) {
      const n = Number((obj.capacity as Record<string, unknown> | undefined)?.[sv]);
      if (Number.isFinite(n) && n >= 0) capacity[sv] = Math.round(n);
    }
    const closed: Record<string, true> = {};
    if (obj.closed && typeof obj.closed === 'object') {
      for (const [k, v] of Object.entries(obj.closed)) if (v && /^\d{4}-\d{2}-\d{2}\|(midi|soir)$/.test(k)) closed[k] = true;
    }
    return { capacity, closed };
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
    { date: today, service: 'soir', guests: 2, name: 'Camille Rey', phone: '06 98 76 54 32', time: '19:30', comment: 'Allergie aux fruits à coque', status: 'confirmed', source: 'web' },
    { date: today, service: 'soir', guests: 6, name: 'Famille Garnier', phone: '07 11 22 33 44', time: '20:00', comment: 'Anniversaire (40 ans) — gâteau apporté par le client', status: 'confirmed', source: 'phone' },
    { date: tomorrow, service: 'midi', guests: 8, name: 'Transports Bovagne (repas d’équipe)', phone: '04 50 12 34 56', time: '12:00', comment: 'Facture au nom de la société', status: 'confirmed', source: 'phone' },
    { date: nextWeek, service: 'soir', guests: 3, name: 'Lucas Perrin', phone: '06 45 67 89 01', comment: '1 menu végétarien', status: 'confirmed', source: 'web' },
    comedyEvent
      ? { date: comedyEvent.date, service: 'soir', guests: 4, name: 'Sarah Benali', phone: '06 23 45 67 89', time: '19:30', eventId: comedyEvent.id, eventTitle: comedyEvent.title, comment: 'Dîner avant le spectacle', status: 'confirmed', source: 'web' }
      : { date: addDays(today, 3), service: 'soir', guests: 4, name: 'Sarah Benali', phone: '06 23 45 67 89', comment: '', status: 'confirmed', source: 'web' },
  ];
}
