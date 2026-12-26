import type { PublicPageMetaInput } from "@/lib/seo/metadata";

export type ProductPageDef = PublicPageMetaInput & {
  slug: string;
  h1: string;
  h1Fr: string;
  lead: string;
  leadFr: string;
  capabilities: string[];
  capabilitiesFr: string[];
  honestNote?: string;
  ctaHref: string;
  ctaLabel: string;
  faq: { q: string; a: string }[];
};

export const PRODUCT_PAGES: Record<string, ProductPageDef> = {
  celeyou: {
    slug: "celeyou",
    title: "CeleYou — Digital Business Cards, QR & NFC | Celeventic",
    description:
      "CeleYou digital identity: QR and NFC cards, public profiles, Wallet passes, and hardware from the CeleYou shop. Not a replacement for government ID.",
    canonicalPath: "/products/celeyou",
    h1: "CeleYou digital identity",
    h1Fr: "Identité numérique CeleYou",
    lead: "One living profile for every celebration — share with QR, NFC tap, or link. Pair with digital invitations and event admission.",
    leadFr:
      "Un profil vivant pour chaque célébration — partagez par QR, NFC ou lien. Associez invitations numériques et admission événementielle.",
    capabilities: [
      "Public profile pages with honest contact fields you control",
      "QR and NFC tap destinations that preserve permanent links",
      "Wallet-ready passes where supported",
      "CeleYou shop for NFC cards and accessories (inventory varies)",
    ],
    capabilitiesFr: [
      "Pages de profil public avec les coordonnées que vous contrôlez",
      "Destinations QR et NFC avec liens permanents préservés",
      "Passes Wallet là où elles sont prises en charge",
      "Boutique CeleYou pour cartes NFC et accessoires (stock variable)",
    ],
    honestNote: "CeleYou is digital business identity — not government-issued CeleID on its own.",
    ctaHref: "/digital-cards",
    ctaLabel: "Browse CeleYou templates",
    faq: [
      {
        q: "Is CeleYou a government ID?",
        a: "No. CeleYou is your event and business identity on Celeventic. CeleID features in the dashboard follow separate verification flows.",
      },
      {
        q: "Will my old QR links break?",
        a: "Permanent customer links are preserved across releases; new shares use https://www.celeventic.com.",
      },
    ],
  },
  celemarket: {
    slug: "celemarket",
    title: "CeleMarket — Event Commerce & Vendor Services | Celeventic",
    description:
      "Shop, book, hire, wholesale, and group buy on CeleMarket. Vendors and venues connect with hosts; escrow policies apply where enabled.",
    canonicalPath: "/products/celemarket",
    h1: "CeleMarket unified commerce",
    h1Fr: "Commerce unifié CeleMarket",
    lead: "Discover services, products, and vendor quotes for events — connected to organizer workspaces and honest checkout states.",
    leadFr:
      "Découvrez services, produits et devis prestataires pour vos événements — reliés aux espaces organisateur et aux états de paiement transparents.",
    capabilities: [
      "Vendor marketplace and preserved vendor profile URLs",
      "CeleMarket discovery modes: shop, hire, reserve, wholesale",
      "Business workspace tools for merchants",
      "Merchant Center feed preparation (not claimed live without credentials)",
    ],
    capabilitiesFr: [
      "Place de marché prestataires et URLs de profil préservées",
      "Modes CeleMarket : boutique, location, réservation, gros",
      "Espace professionnel pour les marchands",
      "Préparation flux Merchant Center (non déclaré live sans identifiants)",
    ],
    ctaHref: "/celemarket",
    ctaLabel: "Open CeleMarket",
    faq: [
      {
        q: "Is every listing in stock?",
        a: "Stock and pricing come from seller records. Out-of-stock items should not checkout as available.",
      },
    ],
  },
  celepay: {
    slug: "celepay",
    title: "CelePay & CeleWallet — Event Payments | Celeventic",
    description:
      "Collect invitation and ticket payments with audited wallet flows. Sandbox and test modes are labeled honestly — not presented as live settlement unless configured.",
    canonicalPath: "/products/celepay",
    h1: "CelePay & CeleWallet",
    h1Fr: "CelePay et CeleWallet",
    lead: "Payments for invitations and tickets route through configured providers. Wallet balances use double-entry ledger semantics in production paths.",
    leadFr:
      "Les paiements d'invitations et billets passent par les prestataires configurés. Les soldes Wallet suivent une comptabilité en partie double sur les parcours production.",
    capabilities: [
      "Paystack and card flows where merchant keys are set",
      "Ticket sandbox checkout clearly separated from live charges",
      "CeleWallet dashboards for authorized accounts",
      "Admin financial command center — not direct balance editing",
    ],
    capabilitiesFr: [
      "Paystack et cartes lorsque les clés marchand sont configurées",
      "Bac à sable billetterie séparé des encaissements live",
      "Tableaux de bord CeleWallet pour comptes autorisés",
      "Centre financier admin — pas de modification directe des soldes",
    ],
    honestNote: "Do not present sandbox or test checkout as live money movement.",
    ctaHref: "/pricing",
    ctaLabel: "See invitation pricing",
    faq: [
      {
        q: "Are all payment methods live globally?",
        a: "Availability depends on merchant configuration and region. The app shows unavailable methods instead of mock success.",
      },
    ],
  },
  celeme: {
    slug: "celeme",
    title: "CeleMe — Event Messaging | Celeventic",
    description:
      "CeleMe connects hosts, guests, and vendors with messaging policies, abuse reporting, and privacy controls.",
    canonicalPath: "/products/celeme",
    h1: "CeleMe messaging",
    h1Fr: "Messagerie CeleMe",
    lead: "Keep celebration conversations in one place — with safety tooling and admin moderation, not unrestricted DMs.",
    leadFr:
      "Centralisez les conversations de fête — avec outils de sécurité et modération admin, pas de messages privés sans contrôle.",
    capabilities: [
      "Host and guest threads tied to events",
      "Configurable public profile contact actions",
      "Admin safety reports without exposing message bodies in exports",
    ],
    capabilitiesFr: [
      "Fils hôte/invité liés aux événements",
      "Actions de contact sur profil public configurables",
      "Signalements admin sans corps de message dans les exports",
    ],
    ctaHref: "/auth/register",
    ctaLabel: "Create host account",
    faq: [],
  },
  celepocket: {
    slug: "celepocket",
    title: "CelePocket — AI Planner & Guest Help | Celeventic",
    description:
      "CelePocket surfaces planning assistance and contextual help from real product data — not fabricated analytics or rankings.",
    canonicalPath: "/products/celepocket",
    h1: "CelePocket intelligence",
    h1Fr: "Intelligence CelePocket",
    lead: "AI-assisted planning and in-app guidance that respects privacy and shows honest capability boundaries.",
    leadFr:
      "Planification assistée et aide contextuelle respectant la vie privée, avec limites de capacité affichées honnêtement.",
    capabilities: [
      "Dashboard AI planner for organizers",
      "Guide assistant tied to live feature documentation",
      "Growth metadata audit insights from repository scans",
    ],
    capabilitiesFr: [
      "Planificateur IA dans le tableau de bord organisateur",
      "Assistant Guide lié à la documentation produit",
      "Insights d'audit métadonnées depuis le dépôt",
    ],
    ctaHref: "/guide",
    ctaLabel: "Open Celeventic Guide",
    faq: [],
  },
  celefind: {
    slug: "celefind",
    title: "CeleFind — Device & Mark Registry | Celeventic",
    description:
      "Register CeleFind marks and accessories. This is not Apple Find My or live GPS tracking.",
    canonicalPath: "/products/celefind",
    h1: "CeleFind recovery marks",
    h1Fr: "Marques de récupération CeleFind",
    lead: "Record devices and marks you own — without claiming real-time location tracking.",
    leadFr: "Enregistrez appareils et marques — sans prétendre au suivi GPS en temps réel.",
    capabilities: ["Accessory registration in dashboard", "Admin device ledger", "Lost mark workflows where implemented"],
    capabilitiesFr: [
      "Enregistrement accessoires dans le tableau de bord",
      "Registre admin des appareils",
      "Parcours marque perdue là où implémenté",
    ],
    honestNote: "CeleFind is not Find My / live map tracking.",
    ctaHref: "/dashboard/celefind",
    ctaLabel: "Open CeleFind dashboard",
    faq: [],
  },
  celepalm: {
    slug: "celepalm",
    title: "CelePalm — Biometric Consent (Beta) | Celeventic",
    description:
      "CelePalm records consent for palm-based flows. Not payment-grade biometrics; templates are not exposed in admin exports.",
    canonicalPath: "/products/celepalm",
    h1: "CelePalm consent",
    h1Fr: "Consentement CelePalm",
    lead: "Experimental palm admission helpers with strict consent logging — not a replacement for tickets or payments.",
    leadFr:
      "Aides expérimentales d'admission paume avec journal de consentement — pas un remplacement des billets ou paiements.",
    capabilities: ["Consent ledger in admin", "No raw biometric templates in APIs", "Gated routes with noindex"],
    capabilitiesFr: [
      "Journal de consentement dans l'admin",
      "Pas de modèles biométriques bruts dans les API",
      "Routes protégées en noindex",
    ],
    honestNote: "CelePalm is not payment-grade biometric verification.",
    ctaHref: "/legal/privacy",
    ctaLabel: "Read privacy policy",
    faq: [],
  },
  eventos: {
    slug: "eventos",
    title: "EventOS — Event Management on Celeventic",
    description:
      "Run guests, RSVPs, seating, programmes, vendors, and admission from one organizer workspace.",
    canonicalPath: "/products/eventos",
    h1: "EventOS management",
    h1Fr: "Gestion EventOS",
    lead: "From guest list to QR admission — operational tools backed by server authorization.",
    leadFr: "De la liste d'invités à l'admission QR — outils opérationnels avec autorisation serveur.",
    capabilities: [
      "Events, guests, RSVP, and seating studio",
      "QR admission and scanner flows",
      "Public discover and ticket sales pages when published",
    ],
    capabilitiesFr: [
      "Événements, invités, RSVP et studio placement",
      "Admission QR et scans",
      "Pages découverte et vente lorsque publiées",
    ],
    ctaHref: "/auth/register?intent=host",
    ctaLabel: "Start as host",
    faq: [],
  },
  studio: {
    slug: "studio",
    title: "Design Studio — Invitations & Tickets | Celeventic",
    description:
      "Invitation Studio, ticket design templates, flyers, and Experience Engine previews for organizers.",
    canonicalPath: "/products/studio",
    h1: "Invitation & ticket Studio",
    h1Fr: "Studio invitations et billets",
    lead: "Design cinematic invitations and premium tickets with live preview — publish only when you are ready.",
    leadFr:
      "Créez invitations cinématiques et billets premium avec aperçu live — publiez quand vous êtes prêt.",
    capabilities: [
      "Invitation create studio and template catalogue",
      "Ticketing studio and public ticket catalogue",
      "Experience Engine showcase",
    ],
    capabilitiesFr: [
      "Studio de création et catalogue de modèles",
      "Studio billetterie et catalogue public",
      "Vitrine Experience Engine",
    ],
    ctaHref: "/invitations/catalogue",
    ctaLabel: "Browse invitation templates",
    faq: [],
  },
  "memory-vault": {
    slug: "memory-vault",
    title: "Memory Vault — Event Photo Sharing | Celeventic",
    description:
      "Collect and share event memories with guest uploads and albums. Private vault URLs stay noindex.",
    canonicalPath: "/products/memory-vault",
    h1: "Memory Vault",
    h1Fr: "Memory Vault",
    lead: "Guest photo contributions and albums tied to events — private links are not search-indexed.",
    leadFr:
      "Contributions photo invités et albums liés aux événements — les liens privés ne sont pas indexés.",
    capabilities: ["Guest upload flows where enabled", "Organizer memory tools", "Public marketing page only for product overview"],
    capabilitiesFr: [
      "Envoi photo invité lorsque activé",
      "Outils mémoire organisateur",
      "Page produit publique pour la présentation uniquement",
    ],
    ctaHref: "/guide",
    ctaLabel: "Learn in Guide",
    faq: [],
  },
};

export function getProductPage(slug: string): ProductPageDef | null {
  return PRODUCT_PAGES[slug] ?? null;
}

export function allProductSlugs(): string[] {
  return Object.keys(PRODUCT_PAGES);
}