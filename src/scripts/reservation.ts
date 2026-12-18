// Formulaire public de réservation : heure limite du jour même, capacité, enregistrement.
import { readBookingConfig, getStore } from '../lib/booking/client';
import { checkOnlineBooking, isPastCutoff, isServiceOpenThatDay } from '../lib/booking/rules';
import { zonedNow, formatDayFr, formatTimeFr } from '../lib/booking/time';
import type { Service } from '../lib/booking/types';

const root = document.querySelector<HTMLElement>('[data-booking]');
if (root) init(root);

function init(root: HTMLElement) {
  const cfg = readBookingConfig();
  const store = getStore(cfg);
  const form = root.querySelector<HTMLFormElement>('[data-booking-form]')!;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const dateInput = form.elements.namedItem('date') as HTMLInputElement;
  const guestsSel = form.elements.namedItem('guests') as HTMLSelectElement;
  const soireeSel = $<HTMLSelectElement>('[data-soiree-select]');
  const submit = $<HTMLButtonElement>('[data-submit]');
  const status = $<HTMLElement>('[data-status]');
  const avail = $<HTMLElement>('[data-availability]');
  const serviceRadios = Array.from(form.querySelectorAll<HTMLInputElement>('input[name=service]'));
  const currentService = () => (serviceRadios.find((r) => r.checked)?.value || '') as Service | '';
  const currentGuests = () => (guestsSel.value === '13+' ? '13+' : Number(guestsSel.value)) as number | '13+';

  // Soirées passées retirées de la liste (si le site n'a pas été reconstruit)
  const today0 = zonedNow(cfg.timeZone).date;
  soireeSel.querySelectorAll<HTMLOptionElement>('option[data-date]').forEach((o) => (o.dataset.date! < today0 ? o.remove() : null));

  let lastOk = false;

  async function refresh() {
    const now = zonedNow(cfg.timeZone);
    dateInput.min = now.date;
    const date = dateInput.value;

    // État de chaque bouton de service pour la date choisie
    for (const r of serviceRadios) {
      const s = r.value as Service;
      const opt = r.closest<HTMLElement>('[data-service-option]')!;
      const state = opt.querySelector<HTMLElement>('[data-service-state]')!;
      let text = '';
      let blocked = false;
      if (date && date >= now.date) {
        const load = await store.getServiceLoad(date, s);
        if (!isServiceOpenThatDay(cfg, date, s)) (text = 'Pas de service'), (blocked = true);
        else if (isPastCutoff(cfg, now, date, s)) (text = 'Fermé en ligne · appelez-nous'), (blocked = true);
        else if (load.closed || load.remaining <= 0) (text = 'Complet en ligne'), (blocked = true);
        else if (load.remaining <= 10) text = `Plus que ${load.remaining} places`;
        else text = 'Disponible';
      }
      state.textContent = text;
      opt.classList.toggle('is-blocked', blocked);
    }

    const service = currentService();
    const load = date && service ? await store.getServiceLoad(date, service) : undefined;
    const res = checkOnlineBooking(cfg, now, { date, service, guests: currentGuests() }, load);
    lastOk = res.ok;

    const showMsg = !res.ok && res.reason !== 'incomplete';
    avail.hidden = !showMsg;
    avail.classList.toggle('is-call', Boolean(res.call));
    $<HTMLElement>('[data-availability-msg]').textContent = res.message || '';
    $<HTMLElement>('[data-availability-call]').hidden = !res.call;
    $<HTMLElement>('[data-availability-group]').hidden = res.reason !== 'group';
    submit.disabled = showMsg;
    return res;
  }

  function applySoiree(id: string, focus = false) {
    const opt = Array.from(soireeSel.options).find((o) => o.value === id);
    if (!opt) return;
    soireeSel.value = id;
    const hint = root.querySelector<HTMLElement>('[data-soiree-hint]');
    if (opt.dataset.date) {
      dateInput.value = opt.dataset.date;
      const soir = serviceRadios.find((r) => r.value === 'soir');
      if (soir) soir.checked = true;
      hint?.removeAttribute('hidden');
    } else hint?.setAttribute('hidden', '');
    root.classList.add('is-highlighted');
    setTimeout(() => root.classList.remove('is-highlighted'), 1600);
    if (focus) (form.elements.namedItem('name') as HTMLInputElement).focus({ preventScroll: true });
    refresh();
  }

  soireeSel.addEventListener('change', () => applySoiree(soireeSel.value));
  form.addEventListener('change', (e) => e.target !== soireeSel && refresh());
  dateInput.addEventListener('input', refresh);

  const fromUrl = new URLSearchParams(location.search).get('soiree');
  if (fromUrl) applySoiree(fromUrl);

  // Boutons « Réserver ma table pour cette soirée » présents sur la même page
  document.querySelectorAll<HTMLAnchorElement>('[data-book-event]').forEach((a) =>
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      const id = a.dataset.bookEvent!;
      showForm();
      applySoiree(id, true);
      history.replaceState(null, '', `?soiree=${id}#reserver`);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    })
  );

  // L'heure tourne : on revérifie chaque minute, et si l'espace pro change quelque chose
  setInterval(refresh, 60_000);
  store.subscribe(refresh);
  refresh();

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    status.textContent = '';
    status.className = 'form__status';
    if ((form.elements.namedItem('_gotcha') as HTMLInputElement).value) return;

    const res = await refresh(); // revérification au moment exact de l'envoi
    if (!form.checkValidity() || !currentService()) {
      form.classList.add('was-validated');
      (form.querySelector<HTMLElement>(':invalid') || serviceRadios[0]).focus();
      status.textContent = 'Merci de compléter les champs obligatoires (*).';
      status.className = 'form__status is-error';
      return;
    }
    if (!res.ok || !lastOk) {
      avail.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const fd = new FormData(form);
    const event = cfg.events.find((e) => e.id === fd.get('soiree'));
    submit.disabled = true;
    try {
      const saved = await store.add({
        date: String(fd.get('date')),
        service: currentService() as Service,
        guests: Number(fd.get('guests')),
        name: String(fd.get('name')).trim(),
        phone: String(fd.get('phone')).trim(),
        comment: String(fd.get('comment') || '').trim(),
        eventId: event?.id,
        eventTitle: event?.title,
        status: 'confirmed', // confirmation automatique (capacité et heures limites déjà vérifiées)
        source: 'web',
      });

      // Notification e-mail optionnelle (Formspree…) si configurée
      if (cfg.formEndpoint) {
        const mail = new FormData();
        mail.set('_subject', `Réservation web — ${saved.name} — ${saved.date} (${saved.service})`);
        Object.entries(saved).forEach(([k, v]) => v !== undefined && mail.set(k, String(v)));
        fetch(cfg.formEndpoint, { method: 'POST', body: mail, headers: { Accept: 'application/json' } }).catch(() => {});
      }

      const day = formatDayFr(saved.date);
      const rows: [string, string][] = [
        ['Date', day.charAt(0).toUpperCase() + day.slice(1)],
        ['Service', `${cfg.services[saved.service].label} (${cfg.services[saved.service].hours})`],
        ['Nombre de personnes', `${saved.guests} personne${saved.guests > 1 ? 's' : ''}`],
        ['Au nom de', saved.name],
      ];
      if (event) rows.push(['Soirée', `${event.title} (${formatTimeFr(event.start)})`]);
      const recap = $<HTMLElement>('[data-success-recap]');
      recap.replaceChildren(
        ...rows.flatMap(([k, v]) => {
          const dt = document.createElement('dt');
          dt.textContent = k;
          const dd = document.createElement('dd');
          dd.textContent = v;
          return [dt, dd];
        })
      );
      form.reset();
      form.hidden = true;
      root.querySelector<HTMLElement>('.form-card__head')!.hidden = true;
      const ok = $<HTMLElement>('[data-success]');
      ok.hidden = false;
      ok.focus();
    } catch {
      status.textContent = "L'enregistrement a échoué. Appelez-nous directement, nous serons ravis de vous répondre.";
      status.className = 'form__status is-error';
    } finally {
      submit.disabled = false;
    }
  });

  function showForm() {
    form.hidden = false;
    root.querySelector<HTMLElement>('.form-card__head')!.hidden = false;
    $<HTMLElement>('[data-success]').hidden = true;
  }
  $<HTMLButtonElement>('[data-success-again]').addEventListener('click', () => {
    showForm();
    refresh();
    (form.elements.namedItem('date') as HTMLInputElement).focus();
  });
}
