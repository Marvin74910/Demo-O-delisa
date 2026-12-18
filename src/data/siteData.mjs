/**
 * ============================================================================
 *  O'DELI'SA — FICHIER DE CONFIGURATION UNIQUE DU SITE
 * ============================================================================
 *  Tout ce qui change régulièrement se modifie ICI, et seulement ici :
 *    1. CONTACT & HORAIRES
 *    1 bis. RÉSERVATIONS (heures limites, capacité, code de l'espace pro)
 *    2. AGENDA DES SOIRÉES ← ajouter un spectacle
 *    3. LA CARTE ← modifier un plat / un prix
 *    4. AVIS CLIENTS
 *    5. VILLES VOISINES (SEO)
 *
 *  Après modification :  npm run build  (ou un simple push si le site est
 *  déployé sur Vercel / Netlify : la mise en ligne est automatique).
 *
 *  ⚠️ Les valeurs marquées « À VÉRIFIER » sont des valeurs de démonstration.
 * ============================================================================
 */

/* ---------------------------------------------------------------------------
 * 1. IDENTITÉ, CONTACT & HORAIRES
 * ------------------------------------------------------------------------- */
export const site = {
  name: "O'Déli'sa",
  // URL définitive du site (sans slash final) — À VÉRIFIER
  url: 'https://www.odelisa.fr',
  tagline: 'Restaurant, Café-Théâtre & Comedy Club',
  shortDescription:
    "Restaurant convivial, café-théâtre et comedy club à Clarafond-Arcine : cuisine maison, happy hour, soirées stand-up, impro, concerts et karaoké, salle privée pour vos groupes.",

  phone: '04 50 00 00 00', // À VÉRIFIER — affiché tel quel
  phoneIntl: '+33450000000', // À VÉRIFIER — utilisé pour le lien « Appeler »
  email: 'contact@odelisa.fr', // À VÉRIFIER — reçoit les demandes (repli mailto)

  address: {
    street: '94 route de Grange Bulod',
    postalCode: '74270',
    city: 'Clarafond-Arcine',
    region: 'Haute-Savoie',
    country: 'FR',
  },
  // Coordonnées GPS approximatives — À VÉRIFIER (clic droit sur Google Maps)
  geo: { lat: 46.1049, lng: 5.9097 },

  priceRange: '20-30 €',
  cuisine: ['Française', 'Bistrot', 'Savoyarde', 'Végétarienne'],

  rating: {
    value: 4.8,
    count: 99,
    // Lien vers la fiche Google (bouton « Voir les avis ») — À VÉRIFIER
    googleUrl:
      "https://www.google.com/maps/search/?api=1&query=O'Déli'sa+94+route+de+Grange+Bulod+74270+Clarafond-Arcine",
  },

  social: {
    facebook: '', // ex. 'https://www.facebook.com/odelisa'
    instagram: '', // ex. 'https://www.instagram.com/odelisa'
  },

  /**
   * Envoi des formulaires (réservation + privatisation).
   * - Laisser vide  → le formulaire ouvre l'application mail du client,
   *                    pré-remplie vers `email` ci-dessus (aucun service requis).
   * - Renseigner    → URL d'un service de formulaires (Formspree, Getform,
   *                    Basin…) : les demandes arrivent directement par e-mail.
   *   ex. 'https://formspree.io/f/xxxxxxx'
   */
  formEndpoint: '', // réservation : notification e-mail optionnelle en plus de l'espace pro

  /**
   * Horaires — `day` : 0 = dimanche … 6 = samedi. `slots` vide = fermé.
   * Format 24 h « HH:MM ». — À VÉRIFIER
   */
  hours: [
    { day: 1, label: 'Lundi', slots: [] },
    { day: 2, label: 'Mardi', slots: [['11:30', '22:30']] },
    { day: 3, label: 'Mercredi', slots: [['11:30', '22:30']] },
    { day: 4, label: 'Jeudi', slots: [['11:30', '22:30']] },
    { day: 5, label: 'Vendredi', slots: [['11:30', '22:30']] },
    { day: 6, label: 'Samedi', slots: [['11:30', '22:30']] },
    { day: 0, label: 'Dimanche', slots: [['11:30', '18:00']] },
  ],
  hoursNote: 'Les soirs de spectacle, la salle reste ouverte après le show.',

  // Créneaux spéciaux affichés sur la carte et l'accueil
  happyHour: { label: 'Happy Hour', when: 'Du mardi au samedi, 17h – 19h' },
  gouter: { label: 'Goûter', when: 'Tous les jours d’ouverture, 15h – 17h30' },
};

/* ---------------------------------------------------------------------------
 * 1 bis. RÉSERVATIONS EN LIGNE & ESPACE PRO (/espace-pro/)
 * ---------------------------------------------------------------------------
 *  Toutes les heures sont en heure française (Europe/Paris).
 * ------------------------------------------------------------------------- */
export const booking = {
  timeZone: 'Europe/Paris',

  services: {
    midi: { label: 'Midi', hours: '11h30 – 14h' },
    soir: { label: 'Soir', hours: '18h30 – 22h30' },
  },

  /**
   * Heure limite de réservation en ligne POUR LE JOUR MÊME uniquement.
   * Ex. midi: '09:00' → à partir de 9h00, plus de réservation en ligne pour le midi
   * du jour (le client est invité à appeler). Les dates futures restent ouvertes 24h/24.
   */
  sameDayCutoff: { midi: '09:00', soir: '15:00' },

  // Capacité maximale de couverts par service (modifiable aussi depuis l'espace pro)
  capacity: { midi: 40, soir: 40 },

  // Nombre maximal de couverts pour une réservation en ligne (au-delà : privatisation / appel)
  maxGuestsOnline: 12,

  /**
   * Code d'accès à l'espace pro (/espace-pro/). Seule son empreinte SHA-256 est envoyée
   * au navigateur. ⚠️ Protection de démonstration : pour la production, utiliser une
   * vraie authentification côté serveur (Supabase Auth, Vercel + middleware…).
   */
  adminPin: '1234',

  // Pré-remplit des réservations d'exemple si le stockage est vide (démo)
  demoSeed: true,
};

/* ---------------------------------------------------------------------------
 * 2. AGENDA DES SOIRÉES
 * ---------------------------------------------------------------------------
 *  Pour AJOUTER une soirée : copier un bloc { … }, changer les valeurs.
 *  - id     : identifiant unique, sans espace ni accent (sert au lien direct)
 *  - type   : une clé de `eventTypes` ci-dessous
 *  - date   : 'AAAA-MM-JJ'   - start / end : 'HH:MM'
 *  - price  : prix d'entrée en € (0 = entrée libre)
 *  - image  : chemin d'une photo dans /public (ex. '/images/concert.jpg') ou null
 *  Les soirées passées disparaissent automatiquement du site (et de Google).
 * ------------------------------------------------------------------------- */
// color : couleur d'accent sur fond blanc (contraste ≥ 4,5:1 requis pour rester lisible)
export const eventTypes = {
  standup: { label: 'Stand-up', icon: 'mic', color: '#4A2B5F' },
  concert: { label: 'Concert live', icon: 'guitar', color: '#8E4A63' },
  karaoke: { label: 'Karaoké', icon: 'music', color: '#A24C6C' },
  impro: { label: "Match d'impro", icon: 'masks', color: '#4E6E8E' },
  theatre: { label: 'Café-théâtre', icon: 'masks', color: '#6D565D' },
};

export const events = [
  {
    id: 'scene-ouverte-stand-up-janvier',
    type: 'standup',
    title: 'Scène ouverte Stand-up',
    date: '2027-01-08',
    start: '20:30',
    end: '23:00',
    price: 0,
    description:
      "Humoristes confirmés et jeunes talents se succèdent au micro pour 7 minutes chrono. Ambiance garantie, fous rires obligatoires.",
    image: null,
  },
  {
    id: 'karaoke-party-janvier',
    type: 'karaoke',
    title: 'Karaoké Party',
    date: '2027-01-15',
    start: '20:00',
    end: '23:30',
    price: 0,
    description:
      'Des tubes des années 80 aux hits du moment : prenez le micro (ou encouragez vos amis) entre deux planches à partager.',
    image: null,
  },
  {
    id: 'concert-live-folk-janvier',
    type: 'concert',
    title: 'Soirée Concert Live — Folk & Pop acoustique',
    date: '2027-01-22',
    start: '20:30',
    end: '23:00',
    price: 8,
    description:
      'Un duo guitare-voix pour une soirée chaleureuse : reprises folk, pop et chanson française, à savourer autour d’un bon repas.',
    image: null,
  },
  {
    id: 'match-impro-janvier',
    type: 'impro',
    title: "Match d'impro",
    date: '2027-01-29',
    start: '20:30',
    end: '22:45',
    price: 10,
    description:
      'Deux équipes, un arbitre (très) sévère et vos thèmes : le public vote et décide du vainqueur. Imprévisible et hilarant.',
    image: null,
  },
  {
    id: 'comedy-club-fevrier',
    type: 'standup',
    title: 'Comedy Club — Plateau d’humoristes',
    date: '2027-02-05',
    start: '20:30',
    end: '23:00',
    price: 12,
    description:
      'Quatre humoristes de la région lémanique pour un plateau 100 % rire. Dîner servi avant le spectacle sur réservation.',
    image: null,
  },
  {
    id: 'saint-valentin-concert',
    type: 'concert',
    title: 'Saint-Valentin en musique',
    date: '2027-02-13',
    start: '19:30',
    end: '23:00',
    price: 0,
    description:
      'Menu spécial en amoureux et chanteuse jazz-soul en live. Places limitées : pensez à réserver tôt !',
    image: null,
  },
];

/* ---------------------------------------------------------------------------
 * 3. LA CARTE
 * ---------------------------------------------------------------------------
 *  tags possibles : 'veggie' (Option végétarienne), 'maison' (Fait maison),
 *                   'hh' (Happy Hour), 'signature' (Coup de cœur)
 *  price : nombre (en €) ou texte libre ('Prix du marché')
 *  — Plats et prix de démonstration — À VÉRIFIER
 * ------------------------------------------------------------------------- */
export const menuTags = {
  veggie: { label: 'Option végétarienne', short: 'Végé' },
  maison: { label: 'Fait maison', short: 'Maison' },
  hh: { label: 'Happy Hour', short: 'Happy Hour' },
  signature: { label: 'Coup de cœur', short: 'Coup de cœur' },
};

export const menu = [
  {
    id: 'plats',
    label: 'Menu & Plats',
    intro:
      'Une cuisine de bistrot généreuse, préparée sur place avec des produits de la région. Comptez 20 à 30 € par personne.',
    sections: [
      {
        title: 'Formules',
        items: [
          { name: 'Formule du midi', desc: 'Entrée + plat ou plat + dessert, selon l’ardoise du jour (mardi au vendredi).', price: 19.5, tags: ['maison'] },
          { name: 'Menu O’Déli’sa', desc: 'Entrée, plat et dessert au choix dans la carte.', price: 29, tags: ['maison', 'signature'] },
          { name: 'Menu enfant', desc: 'Petit plat du jour ou burger, boisson et glace.', price: 11, tags: [] },
        ],
      },
      {
        title: 'Entrées',
        items: [
          { name: 'Velouté de saison', desc: 'Selon le marché, crème crue et croûtons maison.', price: 8, tags: ['veggie', 'maison'] },
          { name: 'Salade de chèvre chaud', desc: 'Toasts de chèvre, miel, noix, jeunes pousses.', price: 10, tags: ['veggie'] },
          { name: 'Terrine de campagne', desc: 'Terrine maison, pickles et pain grillé.', price: 9, tags: ['maison'] },
        ],
      },
      {
        title: 'Plats',
        items: [
          { name: 'Burger O’Déli’sa', desc: 'Bœuf français, reblochon, oignons confits, frites maison.', price: 18.5, tags: ['maison', 'signature'] },
          { name: 'Burger végétarien', desc: 'Galette de légumes et pois chiches, cheddar, sauce yaourt-herbes, frites maison.', price: 17, tags: ['veggie', 'maison'] },
          { name: 'Tartiflette au reblochon fermier', desc: 'Servie avec salade verte et charcuterie de Savoie.', price: 19, tags: ['maison'] },
          { name: 'Pièce du boucher', desc: 'Sauce au poivre ou beurre maître d’hôtel, frites ou légumes.', price: 24, tags: [] },
          { name: 'Filet de féra du Léman', desc: 'Beurre blanc, riz pilaf et légumes de saison.', price: 23, tags: [] },
          { name: 'Risotto crémeux aux champignons', desc: 'Parmesan, huile de truffe, roquette.', price: 18, tags: ['veggie', 'maison'] },
        ],
      },
      {
        title: 'Desserts',
        items: [
          { name: 'Tarte aux myrtilles', desc: 'Pâte sablée maison, chantilly.', price: 7.5, tags: ['veggie', 'maison'] },
          { name: 'Moelleux au chocolat', desc: 'Cœur coulant, glace vanille.', price: 7.5, tags: ['veggie', 'maison'] },
          { name: 'Café gourmand', desc: 'Café ou thé et trois mignardises du moment.', price: 8.5, tags: ['veggie', 'maison'] },
        ],
      },
    ],
  },
  {
    id: 'planches',
    label: 'Planches & Happy Hour',
    intro:
      'Du mardi au samedi de 17h à 19h, les planches à partager et une sélection de boissons passent à prix doux.',
    sections: [
      {
        title: 'Planches à partager',
        items: [
          { name: 'Planche mixte savoyarde', desc: 'Charcuteries et fromages de Savoie, pickles, pain de campagne. 2–3 pers.', price: 19, tags: ['hh', 'signature'] },
          { name: 'Planche 100 % fromages', desc: 'Tomme, beaufort, reblochon, chèvre, confiture de figues.', price: 17, tags: ['veggie', 'hh'] },
          { name: 'Planche végétarienne', desc: 'Houmous, tapenade, légumes croquants, falafels maison.', price: 16, tags: ['veggie', 'maison', 'hh'] },
        ],
      },
      {
        title: 'À grignoter',
        items: [
          { name: 'Frites maison & sauce du chef', desc: '', price: 5, tags: ['veggie', 'maison', 'hh'] },
          { name: 'Croquettes de reblochon', desc: 'Six pièces, sauce aux herbes.', price: 8, tags: ['veggie', 'hh'] },
          { name: 'Ailes de poulet marinées', desc: 'Sauce barbecue maison.', price: 9, tags: ['maison', 'hh'] },
        ],
      },
      {
        title: 'Offres Happy Hour (17h – 19h)',
        items: [
          { name: 'Planche achetée = 2ᵉ boisson offerte', desc: 'Sur les bières pression et verres de vin.', price: 'Offre', tags: ['hh'] },
          { name: 'Pinte pression', desc: 'Au lieu de 7 €.', price: 5, tags: ['hh'] },
          { name: 'Cocktail du moment', desc: 'Au lieu de 10 €.', price: 7, tags: ['hh'] },
        ],
      },
    ],
  },
  {
    id: 'gouter',
    label: 'Goûter',
    intro: 'Une pause sucrée l’après-midi, de 15h à 17h30 : pâtisseries maison, chocolat chaud et crêpes.',
    sections: [
      {
        title: 'Douceurs maison',
        items: [
          { name: 'Crêpe sucre / beurre', desc: '', price: 3.5, tags: ['veggie', 'maison'] },
          { name: 'Crêpe chocolat ou caramel beurre salé', desc: '', price: 5, tags: ['veggie', 'maison'] },
          { name: 'Gaufre chantilly', desc: '', price: 6, tags: ['veggie', 'maison'] },
          { name: 'Part de gâteau du jour', desc: 'Selon l’humeur du pâtissier.', price: 4.5, tags: ['veggie', 'maison'] },
        ],
      },
      {
        title: 'Formule goûter',
        items: [
          { name: 'Formule enfant', desc: 'Crêpe + chocolat chaud ou jus de fruits.', price: 6.5, tags: ['veggie'] },
          { name: 'Formule gourmande', desc: 'Pâtisserie maison + boisson chaude au choix.', price: 8, tags: ['veggie', 'maison'] },
        ],
      },
    ],
  },
  {
    id: 'boissons',
    label: 'Boissons & Cocktails',
    intro: 'Bières locales, vins de Savoie, cocktails signatures et softs maison.',
    sections: [
      {
        title: 'Cocktails',
        items: [
          { name: 'Le Rideau Rouge', desc: 'Gin, sirop de framboise maison, citron, tonic.', price: 10, tags: ['signature'] },
          { name: 'Spritz', desc: 'Apérol, prosecco, eau gazeuse.', price: 9, tags: ['hh'] },
          { name: 'Mojito', desc: 'Rhum, menthe fraîche, citron vert.', price: 10, tags: ['hh'] },
          { name: 'Virgin Stand-up (sans alcool)', desc: 'Fruits rouges, citron vert, ginger beer.', price: 7, tags: [] },
        ],
      },
      {
        title: 'Bières',
        items: [
          { name: 'Pression blonde (25 cl / 50 cl)', desc: '', price: '4 / 7', tags: ['hh'] },
          { name: 'Bière artisanale de Haute-Savoie (33 cl)', desc: 'Sélection du moment.', price: 6.5, tags: [] },
        ],
      },
      {
        title: 'Vins',
        items: [
          { name: 'Verre de vin de Savoie (12 cl)', desc: 'Apremont, Mondeuse…', price: 5, tags: ['hh'] },
          { name: 'Bouteille de vin de Savoie', desc: '', price: 'dès 24', tags: [] },
        ],
      },
      {
        title: 'Softs & boissons chaudes',
        items: [
          { name: 'Limonade ou thé glacé maison', desc: '', price: 4.5, tags: ['maison'] },
          { name: 'Jus de fruits', desc: '', price: 4, tags: [] },
          { name: 'Café / Thé / Chocolat chaud', desc: '', price: '2 / 3 / 3.5', tags: [] },
        ],
      },
    ],
  },
];

/* ---------------------------------------------------------------------------
 * 4. AVIS CLIENTS (bandeau de l'accueil)
 * ---------------------------------------------------------------------------
 *  ⚠️ Avis d'EXEMPLE : remplacez-les par de vrais avis copiés depuis Google
 *  (avec l'accord des clients) puis passez `demo` à false.
 * ------------------------------------------------------------------------- */
export const reviews = {
  demo: true,
  items: [
    { author: 'Sophie M.', from: 'Valserhône', rating: 5, text: "Une soirée stand-up incroyable ! On a ri du début à la fin et le burger au reblochon était délicieux. L'équipe est aux petits soins." },
    { author: 'Julien R.', from: 'Frangy', rating: 5, text: "Notre adresse préférée pour l'happy hour entre collègues. Les planches sont copieuses et l'ambiance super conviviale." },
    { author: 'Claire & Thomas', from: 'Valleiry', rating: 5, text: "Nous avons privatisé la salle pour les 40 ans de Thomas : tout était parfait, de l'accueil au dessert. Merci !" },
    { author: 'Nadia B.', from: 'Saint-Julien-en-Genevois', rating: 5, text: 'Enfin un resto avec de vraies options végétariennes ! Le risotto aux champignons est une tuerie.' },
    { author: 'Marc D.', from: 'Vulbens', rating: 4, text: 'Karaoké très sympa un vendredi soir, on reviendra pour le match d’impro. Pensez à réserver, c’était complet.' },
  ],
};

/* ---------------------------------------------------------------------------
 * 5. VILLES VOISINES — temps de trajet en voiture (bloc SEO local)
 * ------------------------------------------------------------------------- */
export const nearbyTowns = [
  { name: 'Valserhône', minutes: 10, note: 'Bellegarde-sur-Valserine, Châtillon-en-Michaille, Lancrans' },
  { name: 'Frangy', minutes: 10, note: 'Par la route de Grange Bulod' },
  { name: 'Éloise', minutes: 8, note: 'Juste de l’autre côté du Rhône' },
  { name: 'Vulbens', minutes: 10, note: 'Pays du Vuache' },
  { name: 'Valleiry', minutes: 12, note: 'Genevois haut-savoyard' },
  { name: 'Saint-Julien-en-Genevois', minutes: 20, note: 'Par l’A40 ou la D1206' },
  { name: 'Sortie A40 (Valserhône / Éloise)', minutes: 7, note: 'Autoroute Blanche Genève – Mâcon' },
  { name: 'Genève', minutes: 30, note: 'Hors heures de pointe' },
];

/* ---------------------------------------------------------------------------
 * Navigation principale (rarement modifiée)
 * ------------------------------------------------------------------------- */
export const nav = [
  { href: '/', label: 'Accueil' },
  { href: '/la-carte/', label: 'La Carte' },
  { href: '/soirees-comedy-club/', label: 'Soirées & Comedy Club' },
  { href: '/privatisation-salle-privee/', label: 'Privatisation' },
  { href: '/acces-infos-pratiques/', label: 'Accès & Infos' },
];
