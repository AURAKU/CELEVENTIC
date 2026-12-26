import {
  CELEYOU_GUEST_HELP_INTRO,
  CELEYOU_GUEST_HELP_TOPICS,
  CELEYOU_STUDIO_HELP_INTRO,
  CELEYOU_STUDIO_HELP_TOPICS,
  type ContextHelpTopic,
} from "@/lib/celeventic-guide/celeyou-help";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const STUDIO_TOPIC_KEYS = [
  "activity",
  "activation",
  "username",
  "identity",
  "contact",
  "access",
  "connections",
  "share",
  "copy",
  "save",
  "wallet",
  "hold",
  "nfc",
  "shop",
  "devices",
] as const;

const GUEST_TOPIC_KEYS = ["open", "hold", "share", "copy", "save", "connect", "code", "pay"] as const;

function localizeTopic(
  topic: ContextHelpTopic,
  prefix: string,
  key: string,
  t: Translate
): ContextHelpTopic {
  const titleKey = `celeyou.${prefix}_${key}_title`;
  const bodyKey = `celeyou.${prefix}_${key}_body`;
  const title = t(titleKey);
  const body = t(bodyKey);
  return {
    title: title === titleKey ? topic.title : title,
    body: body === bodyKey ? topic.body : body,
  };
}

export function localizeCeleyouHelpIntro(intro: string | undefined, t: Translate): string | undefined {
  if (!intro) return intro;
  if (intro === CELEYOU_STUDIO_HELP_INTRO) return t("celeyou.studio_intro");
  if (intro === CELEYOU_GUEST_HELP_INTRO) return t("celeyou.guest_intro");
  return intro;
}

export function localizeCeleyouHelpTopics(
  topics: ContextHelpTopic[] | undefined,
  t: Translate
): ContextHelpTopic[] | undefined {
  if (!topics?.length) return topics;
  const studioMatch =
    topics.length === CELEYOU_STUDIO_HELP_TOPICS.length &&
    topics.every((topic, index) => topic.title === CELEYOU_STUDIO_HELP_TOPICS[index]?.title);
  if (studioMatch) {
    return topics.map((topic, index) => localizeTopic(topic, "studio", STUDIO_TOPIC_KEYS[index]!, t));
  }
  const guestMatch =
    topics.length === CELEYOU_GUEST_HELP_TOPICS.length &&
    topics.every((topic, index) => topic.title === CELEYOU_GUEST_HELP_TOPICS[index]?.title);
  if (guestMatch) {
    return topics.map((topic, index) => localizeTopic(topic, "guest", GUEST_TOPIC_KEYS[index]!, t));
  }
  return topics;
}

export function celeyouHelpI18nKeys(): string[] {
  return [
    "celeyou.studio_intro",
    "celeyou.guest_intro",
    ...STUDIO_TOPIC_KEYS.flatMap((key) => [`celeyou.studio_${key}_title`, `celeyou.studio_${key}_body`]),
    ...GUEST_TOPIC_KEYS.flatMap((key) => [`celeyou.guest_${key}_title`, `celeyou.guest_${key}_body`]),
  ];
}
