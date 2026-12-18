# O'Déli'sa — site vitrine

Site du restaurant **O'Déli'sa** (Restaurant, Café-Théâtre & Comedy Club) — 94 route de Grange Bulod, 74270 Clarafond-Arcine.

Site statique [Astro](https://astro.build) : HTML pré-généré, CSS inline, ~3 ko de JavaScript, polices auto-hébergées. Très rapide, et bien lu par Google.

## Identité visuelle

- **Palette** (variables CSS dans `src/styles/global.css`) :
  - fonds blanc `#FFFFFF` et blanc cassé `#FAF8F9` ;
  - rose poudré `#F2B5C4` / `#FCEEF2` ;
  - taupe `#8E737B` (grands titres, icônes) et `#6D565D` (petits textes, boutons, menu) ;
  - anthracite `#1E1B1C` ;
  - dégradé nuit `#2A1E3D → #4A2B5F`, réservé au café-théâtre / comedy club.
- **Typographies** : Jost pour les titres et Plus Jakarta Sans pour le texte, hébergées sur le site (paquets `@fontsource-variable`), sans appel à Google Fonts.
- **Visuels** :
  - logo : `public/images/logo.png`, plus une version transparente `logo-transparent.png` pour les fonds clairs ;
  - favicons : `public/favicon.ico`, `icon-192.png`, `apple-touch-icon.png` ;
  - photo du hero : `public/images/hero-restaurant-*.webp|jpg`.
- **Contraste** : le petit texte n'utilise jamais `#8E737B` sur blanc (4,3:1, sous le seuil AA). Ce ton est réservé aux grands titres et aux éléments décoratifs.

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

## Réservations & espace pro

**Formulaire public** (champs : soirée, date, service Midi/Soir, couverts, nom, téléphone, commentaire). Les règles se règlent dans `booking` de `siteData.mjs` :

- **Heure limite pour le jour même** (`sameDayCutoff`, heure de Paris) : midi jusqu'à 9h00, soir jusqu'à 15h00. Passé ce délai, l'envoi est bloqué et un bouton « Appeler le restaurant » s'affiche. Les dates futures restent ouvertes 24h/24. Les dates passées et les jours sans service (lundi, dimanche soir, déduits des `hours`) sont refusés.
- **Capacité** (`capacity`, 40 couverts par service par défaut, modifiable aussi dans l'espace pro) : l'envoi est bloqué si le service est marqué complet ou si le nombre de couverts demandé dépasse les places restantes. Le calcul additionne les réservations web et téléphone, sans compter les annulées.

**Espace pro : `/espace-pro/`.** On y accède par le lien discret « Accès pro » en bas de page. La page est en `noindex` et ne figure ni dans le menu ni dans le sitemap. Le code se règle dans `booking.adminPin` (`1234` en démo).

- Réservations groupées par jour (Aujourd'hui, Demain, puis les dates suivantes), avec les filtres À venir / Aujourd'hui / Toutes / Passées et un sélecteur de date.
- Chaque service affiche son compteur (tables et couverts), sa jauge `x / 40` et un bouton « Marquer comme complet / Rouvrir ».
- Chaque fiche propose l'appel direct, le changement de statut (Confirmée par défaut, En attente, Annulée), un badge « Note / Demande » quand le client a laissé un commentaire et la suppression. Les allergies sont signalées.
- On peut ajouter une réservation prise par téléphone, avec une alerte en cas de surbooking.

**Stockage (démo)** : `src/lib/booking/reservationsStore.ts` enregistre les données dans le `localStorage`. Six réservations d'exemple sont créées au premier chargement, et un bouton permet de les réinitialiser. ⚠️ En démo, les données restent **dans le navigateur où elles ont été saisies** : une réservation faite sur le téléphone d'un client n'arrive pas sur la tablette du restaurant. Pour la production, il faut remplacer l'implémentation de `createReservationsStore` (Supabase, Vercel KV…) en gardant la même interface asynchrone, refaire la vérification de capacité côté serveur et remplacer le code PIN par une vraie authentification. Les commentaires du fichier détaillent la marche à suivre.

## Formulaire de privatisation

Par défaut, il ouvre l'application e-mail du visiteur avec un message déjà rempli, adressé à `site.email`. Pour recevoir les demandes sans cette étape, collez une URL Formspree (ou d'un service équivalent) dans `site.formEndpoint`. Si elle est renseignée, cette URL envoie aussi un e-mail à chaque réservation web.

## Commandes

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # génère dist/ (à déployer sur Vercel, Netlify, OVH…)
node scripts/make-images.cjs   # régénère l’image de partage public/og-image.jpg
```

## ⚠️ À vérifier avant la mise en ligne

Les valeurs suivantes sont des **valeurs de démonstration**, marquées « À VÉRIFIER » dans `siteData.mjs` :
téléphone, e-mail, domaine (`site.url`), coordonnées GPS, horaires, plats et prix, dates des soirées, temps de trajet.
Les **avis du bandeau sont des exemples** : remplacez-les par de vrais avis, puis passez `reviews.demo` à `false`. Complétez aussi la page `/mentions-legales/`.

## Tests

```bash
npm run build && npm run test:e2e
```

`tests/espace-pro-reload.test.mjs` (Playwright / Chromium): logs in to the pro area, reloads the page twice, and checks that every reservation card (name, covers, call / delete / status buttons) stays visible and responds to a real click. It also checks that old or corrupted `localStorage` data is migrated without breaking the page.
