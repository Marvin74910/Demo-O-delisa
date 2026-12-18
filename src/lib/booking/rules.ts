// Règles de réservation en ligne (fonctions pures, testables).
import type { BookingClientConfig, Service, ServiceLoad } from './types';
import { formatTimeFr, weekdayOf, type ZonedNow } from './time';

export type BlockReason = 'incomplete' | 'past' | 'dayclosed' | 'cutoff' | 'closed' | 'full' | 'capacity' | 'group';

export interface Availability {
  ok: boolean;
  reason?: BlockReason;
  message?: string;
  /** true → proposer le bouton « Appeler le restaurant » */
  call?: boolean;
}

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

/** Le service est-il fermé en ligne pour aujourd'hui à cause de l'heure limite ? */
export const isPastCutoff = (cfg: BookingClientConfig, now: ZonedNow, date: string, service: Service) =>
  date === now.date && now.time >= cfg.sameDayCutoff[service];

export const isServiceOpenThatDay = (cfg: BookingClientConfig, date: string, service: Service) =>
  (cfg.openServices[weekdayOf(date)] || []).includes(service);

export function checkOnlineBooking(
  cfg: BookingClientConfig,
  now: ZonedNow,
  req: { date: string; service?: Service | ''; guests: number | '13+' },
  load?: ServiceLoad
): Availability {
  const { date, service, guests } = req;
  if (!date) return { ok: false, reason: 'incomplete' };
  if (date < now.date) return { ok: false, reason: 'past', message: 'Cette date est passée : choisissez une date à partir d’aujourd’hui.' };

  const wd = weekdayOf(date);
  if (!(cfg.openServices[wd] || []).length)
    return { ok: false, reason: 'dayclosed', message: `Le restaurant est fermé le ${DAYS[wd]}. Choisissez une autre date.` };
  if (!service) return { ok: false, reason: 'incomplete' };
  if (!isServiceOpenThatDay(cfg, date, service))
    return { ok: false, reason: 'dayclosed', message: `Pas de service du ${cfg.services[service].label.toLowerCase()} le ${DAYS[wd]}.` };

  if (isPastCutoff(cfg, now, date, service)) {
    const label = service === 'midi' ? 'du midi' : 'du soir';
    return {
      ok: false,
      reason: 'cutoff',
      call: true,
      message: `Pour aujourd’hui, la réservation en ligne du service ${label} est fermée depuis ${formatTimeFr(
        cfg.sameDayCutoff[service]
      )}. Appelez-nous : nous vous trouverons une table si c’est possible !`,
    };
  }

  if (guests === '13+')
    return { ok: false, reason: 'group', call: true, message: 'Pour 13 personnes et plus, contactez-nous ou demandez un devis de privatisation.' };

  if (load) {
    if (load.closed || load.remaining <= 0)
      return { ok: false, reason: load.closed ? 'closed' : 'full', call: true, message: 'Ce service est complet en ligne, appelez-nous directement.' };
    if (guests > load.remaining)
      return {
        ok: false,
        reason: 'capacity',
        call: true,
        message: `Ce service est complet en ligne pour ${guests} personnes (il reste ${load.remaining} place${load.remaining > 1 ? 's' : ''}). Appelez-nous directement.`,
      };
  }
  return { ok: true };
}
