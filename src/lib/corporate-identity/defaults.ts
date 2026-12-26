import { BRAND_MOTTO } from "@/lib/constants";
import type { CorporateIdentityDocument } from "@/lib/corporate-identity/types";

const founderId = "founder-owuraku-afari";

export function defaultCorporateIdentityDocument(now = new Date()): CorporateIdentityDocument {
  const missionEn =
    "Help organizers and guests celebrate every moment with trustworthy digital invitations, ticketing, guest management, and on-site experiences — without pretending capabilities we have not shipped.";
  const visionEn =
    "One intelligent event platform where celebrations, professional conferences, and memorial gatherings share the same respectful tooling for hosts, guests, and vendors.";
  const servicesEn = [
    "- Digital invitations and cinematic guest experiences",
    "- Event ticketing and registration",
    "- RSVP, seating, and guest communications",
    "- QR admission and companion guides",
    "- Vendor marketplace and event commerce (CeleMarket)",
    "- CeleYou digital identity cards and NFC-ready passes",
    "- Memory Vault and media sharing (private albums stay non-indexed)",
  ].join("\n");
  const backgroundEn = [
    `Celeventic is the customer-facing brand for event software operated from https://www.celeventic.com. ${BRAND_MOTTO}.`,
    "Corporate structure and group relationships are maintained in admin configuration and are only described publicly after formal confirmation — we do not assert parent-company ownership or executive appointments without evidence on file.",
  ].join("\n\n");

  const proposedDesignationEn =
    "Founder of Celeventic (proposed designation — subject to confirmation of formal appointments)";

  const bioEn = [
    "Owuraku Afari is associated with the creation and leadership of Celeventic as the intelligent event platform described on this site.",
    "Public biographies, titles, and professional links on this page are limited to administrator-approved copy and verified URLs. We do not publish private contact details, residential addresses, or unverified awards.",
  ].join("\n\n");

  return {
    version: 1,
    updatedAt: now.toISOString(),
    confirmation: {
      legalRelationshipConfirmed: false,
      founderAppointmentsConfirmed: false,
      legalRelationshipConfirmedAt: null,
      founderAppointmentsConfirmedAt: null,
      legalRelationshipConfirmedByUserId: null,
      founderAppointmentsConfirmedByUserId: null,
    },
    parentCompany: {
      proposedLegalName: "Aura Group Innovative",
      proposedShortName: "AGI",
      proposedPublicWebsiteUrl: null,
    },
    celeventic: {
      mission: {
        en: missionEn,
        fr: "Aider organisateurs et invités à célébrer chaque moment avec des invitations numériques, billetterie et outils invités fiables — sans présenter comme live ce qui ne l'est pas.",
        zh: "帮助主办方与宾客用可信的数字请柬、票务和宾客工具庆祝每一个时刻——不将未交付的能力宣传为已上线。",
      },
      vision: {
        en: visionEn,
        fr: "Une plateforme événementielle intelligente partagée entre célébrations, conférences et hommages — avec le même respect pour hôtes, invités et prestataires.",
        zh: "一个智能活动平台，让庆典、会议和追思活动共享同样尊重主办方、宾客与供应商的工具。",
      },
      servicesOverview: {
        en: servicesEn,
        fr: servicesEn,
        zh: servicesEn,
      },
      corporateBackground: {
        en: backgroundEn,
        fr: backgroundEn,
        zh: backgroundEn,
      },
    },
    pressKit: {
      shortDescription: {
        en: "Celeventic — digital invitations, event ticketing, RSVPs, seating, QR entry, and CeleYou identity for modern celebrations.",
        fr: "Celeventic — invitations numériques, billetterie, RSVP, placement, entrée QR et identité CeleYou pour vos événements.",
        zh: "Celeventic——现代庆典的数字请柬、票务、RSVP、座位、二维码入场与 CeleYou 数字身份。",
      },
      longDescription: {
        en: `${missionEn} Learn more at https://www.celeventic.com/guide and https://www.celeventic.com/legal/about.`,
        fr: `${missionEn}`,
        zh: missionEn,
      },
      primaryLogoPath: "/brand/logo-full.png",
      iconLogoPath: "/brand/icon.png",
      mediaContactEmail: null,
      brandGuidelinesNote: {
        en: "Use Celeventic wordmark and icon from this media kit. Do not replace Celeventic customer branding with parent-group marks unless legal relationship is confirmed in admin.",
        fr: "Utilisez la marque Celeventic de ce kit média. Ne remplacez pas la marque client par celle du groupe parent sans confirmation juridique.",
        zh: "请使用本媒体包中的 Celeventic 标识。未经管理员确认的母集团关系，请勿用集团标志替换 Celeventic 客户品牌。",
      },
    },
    founderProfileId: founderId,
    leadership: [
      {
        id: founderId,
        slug: "owuraku-afari",
        fullName: "Owuraku Afari",
        roleTitle: {
          en: proposedDesignationEn,
          fr: "Fondateur de Celeventic (désignation proposée — sous réserve de confirmation formelle)",
          zh: "Celeventic 创始人（拟称——正式任命待确认）",
        },
        biography: {
          en: bioEn,
          fr: bioEn,
          zh: bioEn,
        },
        portraitMediaUrl: null,
        professionalLinks: [],
        published: true,
        sortOrder: 0,
      },
    ],
    officialSocialLinks: [],
    auditTrail: [],
  };
}