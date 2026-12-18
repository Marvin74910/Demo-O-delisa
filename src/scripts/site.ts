// Comportements globaux légers (≈ 2 ko) : formulaires, pré-remplissage des soirées,
// masquage automatique des soirées passées.

const today = (() => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
})();

/* 1. Soirées passées : masquées côté navigateur même si le site n'a pas été reconstruit */
document.querySelectorAll<HTMLElement>('[data-event-date]').forEach((el) => {
  if ((el.dataset.eventDate || '') < today) el.remove();
});
document.querySelectorAll<HTMLOptionElement>('[data-soiree-select] option[data-date]').forEach((o) => {
  if ((o.dataset.date || '') < today) o.remove();
});
document.querySelectorAll<HTMLElement>('[data-events-list]').forEach((list) => {
  if (!list.querySelector('[data-event-date]')) list.querySelector<HTMLElement>('[data-events-empty]')?.removeAttribute('hidden');
});

/* 2. Dates minimales */
document.querySelectorAll<HTMLInputElement>('input[data-min-today]').forEach((i) => (i.min = today));

/* 3. Pré-remplissage d'une soirée choisie */
const minus = (time: string, minutes: number) => {
  const [h, m] = time.split(':').map(Number);
  let t = h * 60 + m - minutes;
  t = Math.round(t / 30) * 30;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};

const applySoiree = (select: HTMLSelectElement, id: string, focus = false) => {
  const opt = Array.from(select.options).find((o) => o.value === id);
  if (!opt) return;
  select.value = id;
  const form = select.form!;
  const hint = form.querySelector<HTMLElement>('[data-soiree-hint]');
  if (opt.dataset.date) {
    (form.elements.namedItem('date') as HTMLInputElement).value = opt.dataset.date;
    const time = form.elements.namedItem('heure') as HTMLSelectElement;
    const wanted = minus(opt.dataset.start || '20:30', 60);
    if (Array.from(time.options).some((o) => o.value === wanted)) time.value = wanted;
    hint?.removeAttribute('hidden');
  } else hint?.setAttribute('hidden', '');
  select.closest('.form-card')?.classList.add('is-highlighted');
  setTimeout(() => select.closest('.form-card')?.classList.remove('is-highlighted'), 1600);
  if (focus) (form.elements.namedItem('nom') as HTMLInputElement)?.focus({ preventScroll: true });
};

const soireeSelect = document.querySelector<HTMLSelectElement>('[data-soiree-select]');
if (soireeSelect) {
  soireeSelect.addEventListener('change', () => applySoiree(soireeSelect, soireeSelect.value));
  const fromUrl = new URLSearchParams(location.search).get('soiree');
  if (fromUrl) applySoiree(soireeSelect, fromUrl);

  // Sur la même page : défilement doux + pré-remplissage sans rechargement
  document.querySelectorAll<HTMLAnchorElement>('[data-book-event]').forEach((a) =>
    a.addEventListener('click', (ev) => {
      ev.preventDefault();
      const id = a.dataset.bookEvent!;
      applySoiree(soireeSelect, id, true);
      history.replaceState(null, '', `?soiree=${id}#reserver`);
      soireeSelect.closest('.form-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    })
  );
}

/* 4. Groupes : suggestion de la salle privée */
document.querySelectorAll<HTMLSelectElement>('[data-guests]').forEach((s) =>
  s.addEventListener('change', () =>
    s.form?.querySelector('[data-group-hint]')?.toggleAttribute('hidden', !(s.value === '13+' || Number(s.value) >= 10))
  )
);

/* 5. Envoi des formulaires : service (Formspree…) si configuré, sinon e-mail pré-rempli */
const LABELS: Record<string, string> = {
  soiree: 'Soirée', date: 'Date', heure: 'Heure', personnes: 'Personnes', nom: 'Nom', telephone: 'Téléphone',
  email: 'E-mail', message: 'Message', type_evenement: "Type d'événement",
};

document.querySelectorAll<HTMLFormElement>('form[data-form]').forEach((form) => {
  const status = form.querySelector<HTMLElement>('[data-status]')!;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      form.querySelector<HTMLElement>(':invalid')?.focus();
      status.textContent = 'Merci de compléter les champs obligatoires (*).';
      status.className = 'form__status is-error';
      return;
    }
    const data = new FormData(form);
    if (data.get('_gotcha')) return; // anti-spam
    const soireeSel = form.querySelector<HTMLSelectElement>('[data-soiree-select]');
    if (soireeSel) data.set('soiree', soireeSel.selectedOptions[0]?.textContent?.trim() || '');

    const endpoint = form.dataset.endpoint;
    if (endpoint) {
      const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      btn.disabled = true;
      try {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.textContent = 'Merci ! Votre demande est bien envoyée, nous revenons vers vous très vite.';
        status.className = 'form__status is-success';
      } catch {
        status.textContent = "Oups, l'envoi a échoué. Appelez-nous directement, nous serons ravis de vous répondre.";
        status.className = 'form__status is-error';
      } finally {
        btn.disabled = false;
      }
      return;
    }
    const lines: string[] = [];
    data.forEach((v, k) => {
      if (!k.startsWith('_') && String(v).trim()) lines.push(`${LABELS[k] || k} : ${v}`);
    });
    const subject = String(data.get('_subject') || 'Demande depuis le site');
    location.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;
    status.textContent = 'Votre application e-mail s’ouvre avec la demande pré-remplie : il ne reste qu’à l’envoyer.';
    status.className = 'form__status is-success';
  });
});

/* 6. Onglets de la carte (accessibles clavier + lien direct #onglet) */
document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((root) => {
  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[role=tab]'));
  const select = (tab: HTMLButtonElement, push = true) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')!)!.hidden = !on;
    });
    tab.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    if (push) history.replaceState(null, '', `#${tab.dataset.slug}`);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });
  const initial = tabs.find((t) => `#${t.dataset.slug}` === location.hash);
  if (initial) select(initial, false);
});

/* 7. Apparition douce au défilement */
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('is-in'), io.unobserve(en.target))),
    { rootMargin: '0px 0px -8% 0px' }
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  document.documentElement.classList.add('js-reveal');
}
