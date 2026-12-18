// Espace pro : connexion, liste des réservations par jour / service, capacité, ajout manuel.
import { readBookingConfig, getStore } from '../lib/booking/client';
import { computeLoad } from '../lib/booking/reservationsStore';
import { isPastCutoff, isServiceOpenThatDay } from '../lib/booking/rules';
import { addDays, formatDayFr, formatTimeFr, zonedNow } from '../lib/booking/time';
import type { Reservation, Service, Status, StoreSettings } from '../lib/booking/types';

const cfg = readBookingConfig();
const store = getStore(cfg);
const SERVICES: Service[] = ['midi', 'soir'];
const SESSION_KEY = 'odelisa.pro.session';
const SESSION_HOURS = 12;

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const svg = (d: string, size = 18) =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
  trash: svg('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
  mic: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/>', 14),
  lock: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', 16),
  unlock: svg('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>', 16),
  note: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', 13),
  alert: svg('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>', 14),
};
const STATUS: Record<Status, string> = { pending: 'En attente', confirmed: 'Confirmée', cancelled: 'Annulée' };

/* ------------------------------------------------------------------ Connexion */
const body = document.body;
const sha256 = async (txt: string) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
};
const isLogged = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    return s && s.h === body.dataset.pinHash && s.exp > Date.now();
  } catch {
    return false;
  }
};
function showLogin() {
  $('[data-app]').hidden = true;
  $('[data-login]').hidden = false;
  $<HTMLInputElement>('#pin').focus();
}
function showApp() {
  $('[data-login]').hidden = true;
  $('[data-app]').hidden = false;
  startApp();
}
$<HTMLFormElement>('[data-login-form]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>('#pin');
  const err = $('[data-login-error]');
  if (!crypto.subtle) {
    err.textContent = 'Connexion impossible : la page doit être ouverte en HTTPS.';
    return;
  }
  if ((await sha256(input.value.trim())) === body.dataset.pinHash) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ h: body.dataset.pinHash, exp: Date.now() + SESSION_HOURS * 3600e3 }));
    input.value = '';
    err.textContent = '';
    showApp();
  } else {
    err.textContent = 'Code incorrect.';
    input.select();
  }
});
$$('[data-logout]').forEach((b) =>
  b.addEventListener('click', () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  })
);

/* ------------------------------------------------------------------ Application */
type Filter = 'upcoming' | 'today' | 'all' | 'past' | 'day';
let filter: Filter = 'upcoming';
let gotoDate = '';
let knownIds: Set<string> | null = null;
let started = false;

function startApp() {
  if (started) return;
  started = true;

  $$<HTMLButtonElement>('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.filter as Filter;
      gotoDate = '';
      $<HTMLInputElement>('[data-goto]').value = '';
      render();
    })
  );
  $<HTMLInputElement>('[data-goto]').addEventListener('change', (e) => {
    gotoDate = (e.target as HTMLInputElement).value;
    filter = gotoDate ? 'day' : 'upcoming';
    render();
  });
  $('[data-reset]').addEventListener('click', async () => {
    if (!confirm('Effacer toutes les réservations et réglages de ce navigateur, et recharger les exemples ?')) return;
    knownIds = null;
    await store.resetDemo();
    toast('Données de démo réinitialisées');
  });

  // Délégation des actions sur les cartes et services
  $('[data-days]').addEventListener('click', async (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!t) return;
    const { action, id, date, service } = t.dataset;
    if (action === 'status' && id) await store.update(id, { status: t.dataset.value as Status });
    if (action === 'delete' && id) {
      const card = t.closest('.pro-resa');
      const name = card?.querySelector('.pro-resa__name')?.textContent;
      if (confirm(`Supprimer définitivement la réservation de ${name} ?`)) await store.remove(id);
    }
    if (action === 'toggle-closed' && date && service) {
      const closed = t.dataset.closed === '1';
      await store.setServiceClosed(date, service as Service, !closed);
      toast(closed ? 'Service rouvert à la réservation en ligne' : 'Service marqué complet : réservation en ligne fermée');
    }
    if (action === 'add-here' && date && service) openAdd(date, service as Service);
  });

  setupAddDialog();
  setupSettingsDialog();
  store.subscribe(render);
  setInterval(() => {
    tickClock();
    render();
  }, 60_000);
  tickClock();
  render();

  // Robustesse responsive : bascule mobile ↔ ordinateur, rotation, retour d'onglet.
  // On mesure la vraie hauteur de la barre et on redessine la liste une fois le
  // redimensionnement terminé, pour forcer un rendu propre quel que soit le moteur.
  syncBarHeight();
  let resizeTimer = 0;
  const onViewportChange = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      syncBarHeight();
      render();
    }, 150);
  };
  window.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('orientationchange', onViewportChange);
  window.visualViewport?.addEventListener('resize', onViewportChange, { passive: true });
  window.addEventListener('pageshow', (e) => e.persisted && onViewportChange());
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && onViewportChange());
}

function syncBarHeight() {
  const bar = document.querySelector<HTMLElement>('.pro-bar');
  if (bar) document.body.style.setProperty('--pro-bar-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
}

function tickClock() {
  const now = zonedNow(cfg.timeZone);
  $('[data-clock]').textContent = `${capitalize(formatDayFr(now.date))} · ${formatTimeFr(now.time)}`;
}
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function dayLabel(date: string, today: string) {
  const base = capitalize(formatDayFr(date));
  if (date === today) return { tag: 'Aujourd’hui', text: base };
  if (date === addDays(today, 1)) return { tag: 'Demain', text: base };
  if (date === addDays(today, -1)) return { tag: 'Hier', text: base };
  return { tag: '', text: base };
}

const sortKey = (r: Reservation) => {
  const ev = cfg.events.find((e) => e.id === r.eventId);
  const t = r.time || (ev ? ev.start : r.service === 'midi' ? '12:00' : '19:30');
  return `${r.status === 'cancelled' ? 1 : 0}|${t}|${r.createdAt}`;
};

let renderQueued: Promise<void> | null = null;
let renderAgain = false;
function render(): Promise<void> {
  if (renderQueued) {
    renderAgain = true;
    return renderQueued;
  }
  renderQueued = (async () => {
    do {
      renderAgain = false;
      await renderNow();
    } while (renderAgain);
  })().finally(() => (renderQueued = null));
  return renderQueued;
}

async function renderNow() {
  const [list, settings] = await Promise.all([store.list(), store.getSettings()]);
  const now = zonedNow(cfg.timeZone);
  const today = now.date;

  // Nouvelle réservation arrivée (autre onglet / formulaire public) → mise en avant
  const fresh = new Set<string>();
  if (knownIds) list.forEach((r) => !knownIds!.has(r.id) && fresh.add(r.id));
  knownIds = new Set(list.map((r) => r.id));
  const freshWeb = list.filter((r) => fresh.has(r.id) && r.source === 'web');
  if (freshWeb.length) toast(`Nouvelle réservation web : ${freshWeb[0].name} (${freshWeb[0].guests} couv.)`);

  $$<HTMLButtonElement>('[data-filter]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === filter)));

  // Jours à afficher
  let dates = [...new Set(list.map((r) => r.date))];
  if (filter === 'upcoming') dates = [...new Set([today, ...dates.filter((d) => d >= today)])];
  if (filter === 'today') dates = [today];
  if (filter === 'past') dates = dates.filter((d) => d < today);
  if (filter === 'day') dates = [gotoDate];
  dates.sort();
  if (filter === 'past') dates.reverse();

  // Résumé du jour
  const todayLoads = SERVICES.map((s) => ({ s, l: computeLoad(list, settings, today, s) }));
  const notes = list.filter((r) => r.date === today && r.status !== 'cancelled' && r.comment?.trim()).length;
  $('[data-summary]').innerHTML = `
    ${todayLoads
      .map(
        ({ s, l }) =>
          `<div class="pro-kpi"><span class="pro-kpi__label">${s === 'midi' ? 'Ce midi' : 'Ce soir'}</span><span class="pro-kpi__value">${l.covers}<small> / ${l.capacity} couv.</small></span></div>`
      )
      .join('')}
    <div class="pro-kpi ${notes ? 'is-warn' : ''}"><span class="pro-kpi__label">Notes du jour</span><span class="pro-kpi__value">${notes}<small> demande${notes > 1 ? 's' : ''}</small></span></div>`;

  const html = dates
    .map((d) => {
      try {
        return renderDay(d, list, settings, now);
      } catch (err) {
        console.error('[espace-pro] rendu du jour impossible', d, err);
        return `<p class="pro-empty">Impossible d’afficher le ${esc(d)}.</p>`;
      }
    })
    .join('');
  $('[data-days]').innerHTML =
    html ||
    `<p class="pro-empty">${filter === 'past' ? 'Aucune réservation passée.' : 'Aucune réservation pour le moment.'}</p>`;
  fresh.forEach((id) => document.getElementById(`r-${id}`)?.classList.add('is-new'));
}

function renderDay(date: string, list: Reservation[], settings: StoreSettings, now: ReturnType<typeof zonedNow>) {
  const label = dayLabel(date, now.date);
  const dayRes = list.filter((r) => r.date === date);
  const covers = dayRes.filter((r) => r.status !== 'cancelled').reduce((n, r) => n + r.guests, 0);
  const services = SERVICES.map((s) => renderService(date, s, dayRes, settings, now)).join('');
  return `
  <section class="pro-day ${date === now.date ? 'is-today' : ''} ${date < now.date ? 'is-past' : ''}" aria-label="${esc(label.text)}">
    <h2 class="pro-day__title">
      ${label.tag ? `<span class="pro-day__tag">${label.tag}</span>` : ''}
      <span>${esc(label.text)}</span>
      <span class="pro-day__total">${covers} couvert${covers > 1 ? 's' : ''}</span>
    </h2>
    <div class="pro-services">${services}</div>
  </section>`;
}

function renderService(date: string, s: Service, dayRes: Reservation[], settings: StoreSettings, now: ReturnType<typeof zonedNow>) {
  const res = dayRes.filter((r) => r.service === s).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const load = computeLoad(dayRes, settings, date, s);
  const label = cfg.services[s].label;
  const open = isServiceOpenThatDay(cfg, date, s);
  if (!open && !res.length) {
    return `<div class="pro-service is-off"><h3 class="pro-service__title">Service du ${esc(label)}</h3><p class="muted">Pas de service ce jour-là.</p></div>`;
  }
  const pct = load.capacity ? Math.min(100, Math.round((load.covers / load.capacity) * 100)) : 100;
  const level = load.covers > load.capacity ? 'over' : pct >= 90 ? 'high' : pct >= 70 ? 'mid' : 'low';
  const past = date < now.date;
  const cutoff = isPastCutoff(cfg, now, date, s);
  let online = '';
  if (!past) {
    if (load.closed) online = `<span class="pro-chip is-closed">${ICON.lock} Complet (fermé manuellement)</span>`;
    else if (load.remaining <= 0) online = `<span class="pro-chip is-closed">${ICON.lock} Complet en ligne</span>`;
    else if (cutoff) online = `<span class="pro-chip">${ICON.lock} En ligne fermé depuis ${formatTimeFr(cfg.sameDayCutoff[s])}</span>`;
    else online = `<span class="pro-chip is-open">En ligne : ${load.remaining} place${load.remaining > 1 ? 's' : ''}</span>`;
  }
  return `
  <div class="pro-service ${load.closed ? 'is-closed' : ''}">
    <div class="pro-service__head">
      <h3 class="pro-service__title">Service du ${esc(label)}</h3>
      <p class="pro-service__count"><strong>${esc(label)} : ${load.tables} table${load.tables > 1 ? 's' : ''} • ${load.covers} couvert${load.covers > 1 ? 's' : ''}</strong></p>
      <div class="pro-gauge pro-gauge--${level}" role="meter" aria-valuemin="0" aria-valuemax="${load.capacity}" aria-valuenow="${load.covers}" aria-label="Remplissage du service du ${esc(label)}">
        <span class="pro-gauge__bar" style="width:${pct}%"></span>
      </div>
      <div class="pro-service__meta">
        <span class="pro-gauge__text">${load.covers} / ${load.capacity} couverts${load.covers > load.capacity ? ` · ${ICON.alert} surbooking +${load.covers - load.capacity}` : ''}</span>
        ${online}
      </div>
      ${
        past
          ? ''
          : `<div class="pro-service__actions">
        <button type="button" class="pro-btn ${load.closed ? 'pro-btn--reopen' : 'pro-btn--close'}" data-action="toggle-closed" data-date="${date}" data-service="${s}" data-closed="${load.closed ? 1 : 0}">
          ${load.closed ? `${ICON.unlock} Rouvrir` : `${ICON.lock} Marquer comme complet`}
        </button>
        <button type="button" class="pro-btn" data-action="add-here" data-date="${date}" data-service="${s}">+ Réservation</button>
      </div>`
      }
    </div>
    ${res.length ? `<ul class="pro-resas">${res.map(renderResa).join('')}</ul>` : '<p class="pro-empty pro-empty--sm">Aucune réservation.</p>'}
  </div>`;
}

function renderResa(r: Reservation) {
  const ev = cfg.events.find((e) => e.id === r.eventId);
  const time = r.time ? formatTimeFr(r.time) : ev ? `Spectacle ${formatTimeFr(ev.start)}` : '';
  const allergy = /allerg|intol|sans gluten|vegan|végé/i.test(r.comment || '');
  const tel = r.phone.replace(/[^\d+]/g, '');
  return `
  <li class="pro-resa is-${r.status}" id="r-${esc(r.id)}">
    <div class="pro-resa__covers"><strong>${r.guests}</strong><span>couv.</span></div>
    <div class="pro-resa__main">
      <p class="pro-resa__name">${esc(r.name)}</p>
      <p class="pro-resa__meta">
        ${time ? `<span>${esc(time)}</span>` : ''}
        <span class="pro-src pro-src--${r.source}">${r.source === 'web' ? 'Web' : 'Téléphone'}</span>
        ${r.eventTitle ? `<span class="pro-event">${ICON.mic} ${esc(r.eventTitle)}</span>` : ''}
        ${r.comment?.trim() ? `<span class="pro-note-badge">${ICON.note} Note / Demande</span>` : ''}
      </p>
      ${r.comment?.trim() ? `<p class="pro-resa__comment ${allergy ? 'is-allergy' : ''}">${allergy ? ICON.alert + ' ' : ''}${esc(r.comment)}</p>` : ''}
      <div class="pro-status" role="group" aria-label="Statut">
        ${(Object.keys(STATUS) as Status[])
          .map(
            (st) =>
              `<button type="button" class="pro-status__btn pro-status__btn--${st}" data-action="status" data-id="${esc(r.id)}" data-value="${st}" aria-pressed="${r.status === st}">${STATUS[st]}</button>`
          )
          .join('')}
      </div>
    </div>
    <div class="pro-resa__actions">
      <a class="pro-call" href="tel:${esc(tel)}" aria-label="Appeler ${esc(r.name)} au ${esc(r.phone)}">${ICON.phone}<span>${esc(r.phone)}</span></a>
      <button type="button" class="pro-del" data-action="delete" data-id="${esc(r.id)}" aria-label="Supprimer la réservation de ${esc(r.name)}">${ICON.trash}</button>
    </div>
  </li>`;
}

/* ------------------------------------------------------------------ Ajout manuel */
function setupAddDialog() {
  const dlg = $<HTMLDialogElement>('[data-add-dialog]');
  const form = $<HTMLFormElement>('[data-add-form]');
  const warn = $('[data-add-warning]', dlg);
  $('[data-open-add]').addEventListener('click', () => openAdd());
  $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));

  const evSel = form.elements.namedItem('eventId') as HTMLSelectElement;
  evSel.addEventListener('change', () => {
    const d = evSel.selectedOptions[0]?.dataset.date;
    if (d) {
      (form.elements.namedItem('date') as HTMLInputElement).value = d;
      (form.elements.namedItem('service') as HTMLSelectElement).value = 'soir';
    }
    checkWarn();
  });
  form.addEventListener('input', checkWarn);

  async function checkWarn() {
    const fd = new FormData(form);
    const date = String(fd.get('date') || '');
    const service = fd.get('service') as Service;
    const guests = Number(fd.get('guests') || 0);
    if (!date || !guests) return (warn.hidden = true);
    const l = await store.getServiceLoad(date, service);
    const msgs: string[] = [];
    if (guests > l.remaining) msgs.push(`Attention : il ne reste que ${l.remaining} couvert(s) sur ${l.capacity} pour ce service — cette réservation créera un surbooking.`);
    if (l.closed) msgs.push('Ce service est marqué « complet » (la réservation reste possible depuis l’espace pro).');
    if (!isServiceOpenThatDay(cfg, date, service)) msgs.push('Habituellement, pas de service à ce moment-là.');
    warn.textContent = msgs.join(' ');
    warn.hidden = !msgs.length;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      form.querySelector<HTMLElement>(':invalid')?.focus();
      return;
    }
    const fd = new FormData(form);
    const ev = cfg.events.find((x) => x.id === fd.get('eventId'));
    const r = await store.add({
      date: String(fd.get('date')),
      service: fd.get('service') as Service,
      guests: Number(fd.get('guests')),
      time: String(fd.get('time') || '') || undefined,
      name: String(fd.get('name')).trim(),
      phone: String(fd.get('phone')).trim(),
      comment: String(fd.get('comment') || '').trim(),
      eventId: ev?.id,
      eventTitle: ev?.title,
      status: fd.get('status') as Status,
      source: 'phone',
    });
    dlg.close();
    // Affiche le jour concerné si le filtre courant le masque
    const today = zonedNow(cfg.timeZone).date;
    if ((filter === 'today' && r.date !== today) || (filter === 'past' && r.date >= today) || (filter === 'day' && r.date !== gotoDate)) {
      filter = 'upcoming';
      if (r.date < today) filter = 'all';
    }
    knownIds?.add(r.id);
    await render();
    const el = document.getElementById(`r-${r.id}`);
    el?.classList.add('is-new');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(`Réservation ajoutée : ${r.name}`);
  });
}

function openAdd(date?: string, service?: Service) {
  const dlg = $<HTMLDialogElement>('[data-add-dialog]');
  const form = $<HTMLFormElement>('[data-add-form]');
  form.reset();
  form.classList.remove('was-validated');
  $('[data-add-warning]', dlg).hidden = true;
  (form.elements.namedItem('date') as HTMLInputElement).value = date || zonedNow(cfg.timeZone).date;
  if (service) (form.elements.namedItem('service') as HTMLSelectElement).value = service;
  dlg.showModal();
  (form.elements.namedItem(date ? 'guests' : 'date') as HTMLInputElement).focus();
}

/* ------------------------------------------------------------------ Capacité */
function setupSettingsDialog() {
  const dlg = $<HTMLDialogElement>('[data-settings-dialog]');
  const form = $<HTMLFormElement>('[data-settings-form]');
  $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
  $('[data-open-settings]').addEventListener('click', async () => {
    const s = await store.getSettings();
    (form.elements.namedItem('midi') as HTMLInputElement).value = String(s.capacity.midi);
    (form.elements.namedItem('soir') as HTMLInputElement).value = String(s.capacity.soir);
    dlg.showModal();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) return form.reportValidity();
    const fd = new FormData(form);
    await store.setCapacity({ midi: Number(fd.get('midi')), soir: Number(fd.get('soir')) });
    dlg.close();
    toast('Capacité enregistrée');
  });
}

/* ------------------------------------------------------------------ Toast */
let toastTimer: number | undefined;
function toast(msg: string) {
  const t = $('[data-toast]');
  t.textContent = msg;
  t.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('is-visible'), 3500);
}

/* ------------------------------------------------------------------ Démarrage
 * IMPORTANT : doit rester la DERNIÈRE instruction du module. Au rechargement d'une
 * session déjà ouverte, showApp() démarre l'application immédiatement : toutes
 * les variables et fonctions du module (filtre, tri, formatage…) doivent déjà être
 * initialisées, sinon le rendu des cartes plante après l'affichage des compteurs. */
// Chrome peut restaurer la valeur des champs au rechargement : on repart d'un état propre.
$<HTMLInputElement>('[data-goto]').value = '';
isLogged() ? showApp() : showLogin();
