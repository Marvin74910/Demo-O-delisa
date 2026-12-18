// Heure française, indépendante du fuseau de l'appareil du visiteur.

export interface ZonedNow {
  /** 'AAAA-MM-JJ' en heure française */
  date: string;
  /** 'HH:MM' en heure française */
  time: string;
  /** 0 = dimanche … 6 = samedi */
  weekday: number;
}

export function zonedNow(timeZone = 'Europe/Paris', at: Date = new Date()): ZonedNow {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, time: `${parts.hour}:${parts.minute}`, weekday: weekdayOf(date) };
}

export const weekdayOf = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay();

export function addDays(date: string, days: number): string {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const formatDayFr = (date: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('fr-FR', { ...opts, timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'));

export const formatTimeFr = (t: string) => t.replace(/^0(\d)/, '$1').replace(':', 'h').replace(/h00$/, 'h');
