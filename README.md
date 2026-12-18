# O'deli'sa — site vitrine

Site du restaurant **O'deli'sa** (Restaurant, Café-Théâtre & Comedy Club) — 94 route de Grange Bulod, 74270 Clarafond-Arcine.

Site statique [Astro](https://astro.build) : HTML pré-généré, CSS inline, ~3 ko de JavaScript, polices auto-hébergées. Très rapide, et bien lu par Google.

## Pages

| URL | Rôle SEO |
| --- | --- |
| `/` | Accueil : H1 « Restaurant, Café-Théâtre & Comedy Club près de Valserhône et Frangy », note 4,8★, 3 univers, prochaines soirées, avis, accès |
| `/la-carte/` | Carte à onglets (Menu & Plats, Planches & Happy Hour, Goûter, Boissons & Cocktails), badges, schéma `Menu` |
| `/soirees-comedy-club/` | Agenda + formulaire de réservation pré-rempli selon la soirée, schémas `Event` |
| `/privatisation-salle-privee/` | Salle privée, formulaire de devis, FAQ (schéma `FAQPage`) |
| `/acces-infos-pratiques/` | Adresse, horaires, carte, itinéraire, temps de trajet depuis les villes voisines, FAQ |
| `/reservation/` | Réservation directe (cible du bouton « Réserver » toujours visible) |

Chaque page a son `<title>`, sa meta description, un H1 unique, une URL canonique, un fil d'Ariane et du JSON-LD (`Restaurant` sur toutes les pages). `sitemap.xml` et `robots.txt` sont générés automatiquement.

## Mise à jour mensuelle : un seul fichier

👉 **`src/data/siteData.mjs`**

- **Ajouter une soirée** : copier un bloc dans `events`, puis changer `id`, `title`, `date`, `start`, `price` et `description`. Elle s'affiche dans l'agenda, sur l'accueil, dans la liste du formulaire et dans les données Google (`Event`). Une soirée passée disparaît toute seule.
- **Modifier un plat ou un prix** : tableau `menu`.
- **Horaires, téléphone, e-mail, note Google** : objet `site`.
- **Photos** : déposer les fichiers dans `public/images/`, puis renseigner `image: '/images/xxx.jpg'` (soirées). Pour les visuels des pages, ajouter `src="/images/xxx.jpg"` sur les composants `<Photo>`.

## Formulaires

Par défaut, les formulaires ouvrent l'application e-mail du visiteur avec un message déjà rempli, adressé à `site.email`. Pour recevoir les demandes sans cette étape, créez un formulaire sur Formspree (ou un service équivalent), puis collez son URL dans `site.formEndpoint`.

## Commandes

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # génère dist/ (à déployer sur Vercel, Netlify, OVH…)
node scripts/make-images.cjs   # régénère og-image.png / apple-touch-icon.png
```

## ⚠️ À vérifier avant la mise en ligne

Les valeurs suivantes sont des **valeurs de démonstration**, marquées « À VÉRIFIER » dans `siteData.mjs` :
téléphone, e-mail, domaine (`site.url`), coordonnées GPS, horaires, plats et prix, dates des soirées, temps de trajet.
Les **avis du bandeau sont des exemples** : remplacez-les par de vrais avis, puis passez `reviews.demo` à `false`. Complétez aussi la page `/mentions-legales/`.
