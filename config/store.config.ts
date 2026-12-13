/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  CONFIGURATION DE DÉPART DE LA BOUTIQUE                       ║
 * ║  Valeurs initiales d'un nouveau client. Ensuite, le commerçant ║
 * ║  modifie tout depuis le back-office (/admin/parametres).       ║
 * ╚══════════════════════════════════════════════════════════════╝
 * Les secrets (mots de passe, clés) ne vont JAMAIS ici : voir .env
 */

export type ShippingZone = {
  id: string;
  name: string;
  fee: number; // en DH
  freeAbove: number | null; // livraison offerte à partir de ce montant, sinon null
  delay: string; // ex. « 24 à 48 h » — laisser vide si non garanti
};

export type HeroSlide = {
  productSlug: string; // produit réel du catalogue : prix et photo lus automatiquement
  kicker: string;
  title: string;
  text: string;
  tint: string; // couleur de fond de la bannière
};

import overridesJson from "./store.overrides.json";

export type StoreSettings = {
  identity: { name: string; shortName: string; tagline: string; logoLight: string | null; logoDark: string | null; logoCompact?: string | null };
  theme: { accent: string; dark: string; highlight: string };
  contact: {
    phone: string;
    whatsapp: string; // format international sans « + » (ex. 212612345678). Vide = pas de numéro.
    email: string;
    address: string;
    mapsUrl: string;
    mapsQuery: string; // position de la carte : « latitude,longitude » ou adresse complète. Vide = pas de carte.
    mapsPlace?: string; // nom exact de la fiche Google + adresse : la carte (et « Ouvrir dans Maps ») mène à cette fiche
    hours: { days: string; time: string }[];
    /** Réseaux sociaux (lien complet). Vide = icône masquée. */
    social?: { instagram?: string; facebook?: string; tiktok?: string; youtube?: string };
    /** Informations légales imprimées sur les bons de commande. */
    business?: { company?: string; ice?: string; rc?: string; taxId?: string };
  };
  commerce: {
    cashOnDelivery: boolean;
    storePickup: boolean;
    shippingZones: ShippingZone[];
    /** false = commandes en ligne fermées (vacances, inventaire…). */
    ordersOpen?: boolean;
    closedMessage?: string;
    /** Adresse qui reçoit un e-mail à chaque nouvelle commande (vide = aucun e-mail au magasin). */
    notifyEmail?: string;
  };
  home: {
    messages: string[]; // bandeau défilant en haut du site
    heroSlides: HeroSlide[];
    promoTiles: { category: string; title: string; text: string; tint: string }[];
    budgetMax: number; // rayon « Petits prix » : produits sous ce montant
    /** Photos de fond de l'accueil, envoyées depuis le back-office. Absentes : photos fournies avec le site. */
    scenes?: { hero?: string | null; nouveautes?: string | null; contact?: string | null; store?: string | null };
    /** Avis Google : à recopier depuis la fiche du magasin (aucun avis inventé). Vide ou count = 0 : section masquée. */
    reviews?: { rating: number; count: number; url: string; items: { author: string; rating: number; text: string; date: string }[] };
    /** Questions fréquentes (page /faq). Vide = page masquée. */
    faq?: { q: string; a: string }[];
    /** Rayons montrés sur l'accueil, dans l'ordre (6 sur téléphone, 8 sur ordinateur). Vide : les premiers rayons. */
    categories?: { mobile: string[]; desktop: string[] };
  };
  reassurance: { icon: "truck" | "wallet" | "badge" | "chat"; title: string; text: string }[];
  /** areaServed : villes servies, annoncées à Google dans la fiche magasin (référencement local). */
  seo: { title: string; description: string; areaServed?: string[] };
  legal: {
    livraison: string;
    retours: string;
    cgv: string;
    mentions: string;
    confidentialite: string;
    /** Traductions (vides = texte français affiché). */
    ar?: Partial<Record<"livraison" | "retours" | "cgv" | "mentions" | "confidentialite", string>>;
    en?: Partial<Record<"livraison" | "retours" | "cgv" | "mentions" | "confidentialite", string>>;
  };
};

/**
 * store.overrides.json : écrit par « npm run store:create » pour une nouvelle boutique
 * (nom, couleurs, domaine…). Vide dans le modèle maître.
 */
/** Devis : durée de validité et remises pour les grosses commandes (paliers sur le sous-total, en %). */
export type QuoteSettings = { validityDays: number; discounts: { min: number; pct: number }[] };

type Overrides = { domain?: string; quotes?: Partial<QuoteSettings>; defaults?: { [K in keyof StoreSettings]?: Partial<StoreSettings[K]> } };
const overrides = overridesJson as Overrides;

const base = {
  currency: "DH",
  domain: "modele-boutique.vercel.app",
  /** Devis téléchargeables depuis le panier (/devis). Aucune remise dans le modèle. */
  quotes: { validityDays: 15, discounts: [] } as QuoteSettings,

  /* Modèle neutre : aucune information d'un vrai magasin. Les infos de chaque boutique se saisissent
     dans config/store.overrides.json (voir docs/NOUVEAU-MAGASIN.md) ou dans le back-office (Paramètres). */
  defaults: {
    identity: {
      name: "Votre boutique",
      shortName: "Boutique",
      tagline: "Téléphonie, high-tech et accessoires",
      logoLight: "/brand/logo-placeholder.svg",
      logoDark: "/brand/logo-placeholder-white.svg",
    },
    theme: { accent: "#1F5FD6", dark: "#0F1A2E", highlight: "#F4B32E" },
    contact: {
      phone: "",
      whatsapp: "",
      email: "",
      address: "",
      mapsUrl: "",
      mapsQuery: "",
      hours: [],
    },
    commerce: {
      cashOnDelivery: true,
      storePickup: false,
      shippingZones: [
        { id: "local", name: "Zone locale", fee: 30, freeAbove: null, delay: "" },
        { id: "maroc", name: "Autres villes du Maroc", fee: 50, freeAbove: null, delay: "" },
      ],
    },
    home: {
      messages: ["Paiement à la livraison partout au Maroc", "Produits neufs, références d'origine", "Conseil par téléphone et WhatsApp"],
      heroSlides: [
        {
          productSlug: "apple-watch-series-11-gps-46-mm-aluminium-noir-de-jais-bracelet-sport-noir-m-l",
          kicker: "Montres connectées",
          title: "Apple Watch Series 11",
          text: "GPS · 46 mm · Aluminium noir de jais, bracelet Sport.",
          tint: "#E8EDF7",
        },
        {
          productSlug: "jbl-tune-520bt",
          kicker: "Casques audio",
          title: "JBL Tune 520BT",
          text: "Le son JBL Pure Bass, sans fil, avec connexion multipoint.",
          tint: "#F3EEE4",
        },
        {
          productSlug: "soundpeats-air5-pro",
          kicker: "Écouteurs sans fil",
          title: "SOUNDPEATS Air5 Pro",
          text: "Réduction de bruit active et son haute résolution.",
          tint: "#E7F0EC",
        },
      ],
      promoTiles: [
        { category: "chargeurs", title: "Charge rapide", text: "Chargeurs GaN compacts, USB-C.", tint: "#FFF3D6" },
        { category: "batteries-externes", title: "Batteries externes", text: "De l'énergie partout, toute la journée.", tint: "#E8EDF7" },
      ],
      budgetMax: 200,
      // Avis Google du magasin (note, nombre, lien vers la fiche) : vides = section masquée, aucun avis inventé
      reviews: { rating: 0, count: 0, url: "", items: [] },
    },
    reassurance: [
      { icon: "truck", title: "Livraison partout au Maroc", text: "Frais affichés avant validation" },
      { icon: "wallet", title: "Paiement à la livraison", text: "En espèces, à la réception" },
      { icon: "badge", title: "Produits neufs", text: "Références d'origine" },
      { icon: "chat", title: "Conseil personnalisé", text: "Par téléphone ou WhatsApp" },
    ],
    seo: {
      title: "Votre boutique — Téléphonie, high-tech et accessoires",
      description:
        "Montres connectées, écouteurs, casques, chargeurs et câbles. Prix en dirhams, paiement à la livraison partout au Maroc.",
    },
    /**
     * Textes par défaut, rédigés pour le droit marocain. À faire relire par le commerçant.
     * {nom}, {adresse} et {telephone} sont remplacés automatiquement par les coordonnées de la boutique.
     */
    legal: {
      livraison: "Zones desservies\n{nom} livre partout au Maroc. Les frais dépendent de votre zone de livraison : ils figurent dans le tableau ci-dessus et sont rappelés dans le panier, avant la validation de la commande. Aucun frais n'est ajouté ensuite.\n\nConfirmation de la commande\nAprès l'enregistrement de votre commande, notre équipe vous appelle au numéro indiqué pour la confirmer et convenir du jour de livraison. Une commande que nous ne parvenons pas à confirmer par téléphone n'est pas expédiée.\n\nDélais\nLe délai vous est annoncé lors de l'appel de confirmation. Il dépend de votre ville et du transporteur. En cas de retard, nous vous prévenons par téléphone ou par WhatsApp.\n\nPaiement à la livraison\nVous réglez en espèces, au livreur, à la réception du colis. Aucun paiement en ligne et aucune avance ne vous sont demandés. Préparez si possible le montant exact.\n\nRéception du colis\nVérifiez l'état du colis en présence du livreur. S'il est ouvert ou abîmé, refusez-le ou notez vos réserves, puis prévenez-nous le jour même au {telephone}.\n\nAbsence ou refus\nSi vous êtes absent, le livreur vous rappelle pour fixer un nouveau passage. Merci de nous prévenir au plus tôt si vous souhaitez annuler une commande déjà confirmée.",
      retours: "Droit de rétractation\nPour un achat effectué à distance, vous disposez de sept (7) jours à compter de la réception du produit pour changer d'avis, sans avoir à vous justifier, conformément à la loi n° 31-08 édictant des mesures de protection du consommateur.\n\nComment retourner un produit\nContactez-nous par téléphone ou par WhatsApp au {telephone} en indiquant votre numéro de commande. Nous vous indiquons comment nous renvoyer le produit ou le déposer au magasin ({adresse}).\n\nÉtat du produit retourné\nLe produit doit être complet, non utilisé, dans son emballage d'origine, avec ses accessoires, ses notices et ses films de protection. Un produit incomplet, abîmé ou sali ne peut pas être repris.\n\nRemboursement\nAprès réception et vérification du produit, nous vous remboursons le prix payé dans un délai maximal de quinze (15) jours. Les frais de retour restent à votre charge, sauf si le produit livré est défectueux ou ne correspond pas à votre commande.\n\nProduits exclus\nPour des raisons d'hygiène, les écouteurs et produits intra-auriculaires dont l'emballage a été ouvert ne sont pas repris, sauf défaut. Il en va de même pour les produits personnalisés à votre demande.\n\nProduit défectueux ou non conforme\nSi le produit reçu est défectueux, endommagé ou différent de celui commandé, prévenez-nous dès que possible, de préférence avec une photo. Nous procédons, selon le cas, à l'échange, à la réparation ou au remboursement, sans frais pour vous.\n\nGaranties\nTous nos produits bénéficient de la garantie légale contre les défauts et vices cachés prévue par la loi n° 31-08 et par le Dahir des obligations et des contrats. Certains produits bénéficient en plus d'une garantie du fabricant : sa durée et ses conditions vous sont précisées avant l'achat, sur simple demande. Conservez votre preuve d'achat. La garantie ne couvre ni l'usure normale, ni la casse, ni l'oxydation, ni une utilisation contraire aux indications du fabricant.",
      cgv: "Objet\nLes présentes conditions régissent les ventes conclues sur ce site entre {nom}, {adresse} (ci-après « le vendeur »), et toute personne passant commande (ci-après « le client »). Toute commande vaut acceptation de ces conditions.\n\nProduits\nLes produits proposés sont neufs. Leurs caractéristiques sont celles communiquées par les fabricants. Les photographies sont aussi fidèles que possible, mais de légères différences de teinte peuvent exister selon les écrans.\n\nPrix\nLes prix sont indiqués en dirhams marocains (DH), toutes taxes comprises, hors frais de livraison. Les frais de livraison sont affichés avant la validation de la commande. Le prix applicable est celui affiché au moment de la commande. En cas d'erreur manifeste de prix, le vendeur en informe le client, qui reste libre d'annuler sa commande.\n\nCommande\nLe client choisit ses produits, renseigne ses coordonnées et valide sa commande, sans création de compte. La vente est conclue lorsque le vendeur confirme la commande par téléphone. Le vendeur peut refuser une commande en cas de coordonnées erronées, d'impossibilité de joindre le client ou de demande anormale.\n\nDisponibilité\nLes offres sont valables dans la limite des stocks disponibles. Si un produit devient indisponible après la commande, le client en est informé et peut choisir un autre produit ou annuler sans frais.\n\nPaiement\nLe paiement s'effectue en espèces à la livraison, entre les mains du livreur. Les produits restent la propriété du vendeur jusqu'au paiement complet du prix.\n\nLivraison\nLes modalités, zones et frais de livraison sont détaillés sur la page « Livraison et paiement ».\n\nRétractation, retours et garanties\nLe client bénéficie d'un délai de rétractation de sept jours à compter de la réception, ainsi que des garanties légales. Les modalités figurent sur la page « Retours et garanties ».\n\nResponsabilité\nLe vendeur ne saurait être tenu responsable d'un retard ou d'une inexécution dus à un cas de force majeure ou au fait du client, notamment une adresse ou un numéro de téléphone inexacts.\n\nDonnées personnelles\nLes informations collectées lors de la commande sont traitées conformément à la page « Confidentialité » et à la loi n° 09-08.\n\nRéclamations et droit applicable\nPour toute réclamation, contactez le vendeur au {telephone}. Les présentes conditions sont soumises au droit marocain, notamment à la loi n° 31-08 relative à la protection du consommateur et à la loi n° 53-05 relative à l'échange électronique de données juridiques. À défaut de solution amiable, le litige relève des tribunaux marocains compétents.",
      mentions: "Éditeur du site\n{nom}\n{adresse}, Maroc\nTéléphone : {telephone}\n\nDirecteur de la publication\nLe responsable du magasin {nom}.\n\nPropriété intellectuelle\nLa structure du site, ses textes et son logo sont la propriété de {nom}. Les marques, noms et visuels des produits appartiennent à leurs fabricants respectifs et sont utilisés uniquement pour présenter les produits vendus. Toute reproduction du site, même partielle, sans autorisation est interdite.\n\nInformations sur les produits\nLes caractéristiques et les prix sont donnés avec le plus grand soin. En cas d'erreur ou d'évolution d'un produit par son fabricant, les informations confirmées lors de l'appel de validation de la commande prévalent.\n\nLiens externes\nLe site peut renvoyer vers des services tiers (Google Maps, WhatsApp). {nom} n'est pas responsable de leur contenu ni de leur fonctionnement.\n\nContact\nPour toute question relative au site ou à une commande : {telephone}, par téléphone ou par WhatsApp.",
      confidentialite: "Responsable du traitement\n{nom}, {adresse}, est responsable du traitement des données collectées sur ce site, dans le respect de la loi n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel.\n\nDonnées collectées\nLors d'une commande, nous vous demandons votre nom, votre numéro de téléphone, votre ville, votre adresse de livraison et, si vous le souhaitez, une remarque pour le livreur. Aucune donnée bancaire n'est collectée : le paiement se fait à la livraison.\n\nUtilisation\nCes données servent uniquement à confirmer votre commande, à la préparer, à vous la livrer et à assurer le service après-vente. Elles ne sont pas utilisées pour de la prospection sans votre accord.\n\nDestinataires\nVos coordonnées sont accessibles à l'équipe du magasin et transmises au transporteur chargé de la livraison. Elles ne sont ni vendues ni louées. Le site et sa base de données sont hébergés par des prestataires techniques tenus à la confidentialité.\n\nDurée de conservation\nLes données d'une commande sont conservées le temps nécessaire à son traitement, au service après-vente et au respect de nos obligations comptables et légales.\n\nCookies et stockage local\nLe site n'utilise ni cookie publicitaire ni outil de suivi. Le contenu de votre panier est enregistré uniquement dans votre navigateur. La carte affichée sur le site est fournie par Google Maps, qui peut déposer ses propres cookies lorsqu'elle est chargée.\n\nVos droits\nVous disposez d'un droit d'accès, de rectification et d'opposition sur les données qui vous concernent. Pour l'exercer, contactez-nous au {telephone} ou au magasin. Vous pouvez également saisir la Commission nationale de contrôle de la protection des données à caractère personnel (CNDP).\n\nSécurité\nL'accès aux commandes est réservé au personnel autorisé, par un espace protégé par mot de passe. Les échanges avec le site sont chiffrés (HTTPS).",
    },
  } satisfies StoreSettings as StoreSettings,
};

function withOverrides(d: StoreSettings): StoreSettings {
  const o = overrides.defaults ?? {};
  const out = { ...d } as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) out[k] = Array.isArray(v) ? v : { ...(d[k as keyof StoreSettings] as object), ...(v as object) };
  return out as StoreSettings;
}

export const storeConfig = {
  ...base,
  domain: overrides.domain ?? base.domain,
  quotes: { ...base.quotes, ...overrides.quotes } as QuoteSettings,
  defaults: withOverrides(base.defaults),
};
