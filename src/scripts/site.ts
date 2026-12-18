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

/* 3. Formulaire de privatisation : service (Formspree…) si configuré, sinon e-mail pré-rempli
   (le formulaire de réservation a son propre script : reservation.ts) */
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

/* 4. Onglets de la carte (accessibles clavier + lien direct #onglet) */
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

/* 5. Apparition douce au défilement */
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('is-in'), io.unobserve(en.target))),
    { rootMargin: '0px 0px -8% 0px' }
  );
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  document.documentElement.classList.add('js-reveal');
}
