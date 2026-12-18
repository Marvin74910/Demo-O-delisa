export type Service = 'midi' | 'soir';
export type Status = 'pending' | 'confirmed' | 'cancelled';
export type Source = 'web' | 'phone';

export interface Reservation {
  id: string;
  date: string; // AAAA-MM-JJ
  service: Service;
  guests: number;
  name: string;
  phone: string;
  time?: string; // HH:MM (optionnel, saisie manuelle)
  eventId?: string;
  eventTitle?: string;
  comment?: string;
  status: Status;
  source: Source;
  createdAt: string; // ISO
}

export type NewReservation = Omit<Reservation, 'id' | 'createdAt' | 'status' | 'source'> &
  Partial<Pick<Reservation, 'status' | 'source'>>;

export interface StoreSettings {
  capacity: Record<Service, number>;
  /** Services fermés manuellement : clé `${date}|${service}` */
  closed: Record<string, true>;
}

export interface ServiceLoad {
  covers: number; // couverts réservés (hors annulées)
  tables: number; // nombre de réservations (hors annulées)
  capacity: number;
  remaining: number;
  closed: boolean;
}

/** Configuration publique envoyée au navigateur (jamais le code PIN en clair). */
export interface BookingClientConfig {
  timeZone: string;
  services: Record<Service, { label: string; hours: string }>;
  sameDayCutoff: Record<Service, string>;
  capacity: Record<Service, number>;
  maxGuestsOnline: number;
  demoSeed: boolean;
  phone: string;
  phoneIntl: string;
  formEndpoint: string;
  /** Jours sans service : weekday → services ouverts */
  openServices: Record<number, Service[]>;
  events: { id: string; title: string; date: string; start: string; type: string; typeLabel: string }[];
}
