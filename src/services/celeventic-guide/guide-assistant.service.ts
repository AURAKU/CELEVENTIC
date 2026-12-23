import {
  buildGuideAssistantKnowledge,
  GUIDE_ASSISTANT_SYSTEM_PROMPT,
  looksOffTopic,
  retrieveGuideTopics,
  type RetrievalHit,
} from "@/lib/celeventic-guide/guide-assistant-knowledge";
import { GUIDE_SUPPORT_CONTACT } from "@/lib/celeventic-guide/support-contact";
import {
  guideAssistantTranslate,
  localizeGuideAssistantHandoff,
  localizeGuideAssistantHit,
  resolveGuideAssistantLocale,
} from "@/lib/celeventic-guide/guide-assistant-i18n";
import type { AppLocale } from "@/lib/i18n/constants";

export type GuideChatTurn = { role: "user" | "assistant"; content: string };

export type GuideAssistantAnswer = {
  reply: string;
  relatedGuides: Array<{ slug: string; title: string }>;
  escalate: boolean;
  source: "openai" | "retrieval" | "policy";
};

const HUMAN_ESCALATION =
  /\b(speak to (a |an )?(agent|human|person|someone)|customer (care|service|support)|talk to (support|someone)|call (me|support)|real person|live agent)\b/i;

const URGENT_ISSUE =
  /\b(refund|charged|payment failed|can't (log|sign) ?in|cannot (log|sign) ?in|locked out|hacked|bug|broken|not working|urgent|dispute)\b/i;

function formatDetailedRetrievalReply(top: RetrievalHit, related: RetrievalHit[], locale: AppLocale): string {
  const t = guideAssistantTranslate(locale);
  const localizedTop = localizeGuideAssistantHit(top, locale);
  const localizedRelated = related.map((hit) => localizeGuideAssistantHit(hit, locale));
  const lines: string[] = [];
  lines.push(t("guide.asst_retrieval_lead", { title: localizedTop.title }));
  lines.push("");
  lines.push(localizedTop.summary);
  if (localizedTop.body?.trim()) {
    lines.push("");
    lines.push(localizedTop.body.trim());
  }
  if (localizedTop.steps.length > 0) {
    lines.push("");
    lines.push(t("guide.asst_follow_steps"));
    localizedTop.steps.forEach((step, i) => {
      lines.push(`${i + 1}. ${step.title}: ${step.body}`);
    });
  }
  lines.push("");
  lines.push(t("guide.asst_when_works"));
  lines.push("");
  lines.push(t("guide.asst_walkthrough", { slug: localizedTop.slug }));
  if (localizedRelated.length > 0) {
    lines.push("");
    lines.push(
      t("guide.asst_also", {
        list: localizedRelated.map((h) => `${h.title} (/guide/${h.slug})`).join("; "),
      })
    );
  }
  return lines.join("\n");
}

function offTopicReply(locale: AppLocale): GuideAssistantAnswer {
  const t = guideAssistantTranslate(locale);
  return {
    reply: t("guide.asst_offtopic", { phone: GUIDE_SUPPORT_CONTACT.displayPhone }),
    relatedGuides: [{ slug: "how-celeventic-works", title: t("guide.asst_how_works") }],
    escalate: false,
    source: "policy",
  };
}

function greetingReply(locale: AppLocale): GuideAssistantAnswer {
  const t = guideAssistantTranslate(locale);
  return {
    reply: t("guide.asst_greet", { phone: GUIDE_SUPPORT_CONTACT.displayPhone }),
    relatedGuides: [{ slug: "how-celeventic-works", title: t("guide.asst_how_works") }],
    escalate: false,
    source: "policy",
  };
}

function retrievalReply(message: string, escalate: boolean, locale: AppLocale): GuideAssistantAnswer {
  const t = guideAssistantTranslate(locale);
  const hits = retrieveGuideTopics(message, 4, locale).map((hit) => localizeGuideAssistantHit(hit, locale));
  if (hits.length === 0) {
    return {
      reply:
        t("guide.asst_no_match") +
        "\n\n" +
        localizeGuideAssistantHandoff(locale, t("guide.asst_if_rather")),
      relatedGuides: [{ slug: "how-celeventic-works", title: t("guide.asst_how_works") }],
      escalate: true,
      source: "retrieval",
    };
  }

  const top = hits[0]!;
  const related = hits.slice(1);
  let reply = formatDetailedRetrievalReply(top, related, locale);
  if (escalate) {
    reply += `\n\n${localizeGuideAssistantHandoff(locale, t("guide.asst_if_not_resolve"))}`;
  } else {
    reply += `\n\n${t("guide.asst_still_stuck", { phone: GUIDE_SUPPORT_CONTACT.displayPhone })}`;
  }

  return {
    reply,
    relatedGuides: hits.map((h) => ({ slug: h.slug, title: h.title })),
    escalate,
    source: "retrieval",
  };
}

async function answerWithOpenAI(
  message: string,
  history: GuideChatTurn[],
  apiKey: string,
  locale: AppLocale
): Promise<string> {
  const knowledge = buildGuideAssistantKnowledge();
  const language =
    locale === "fr" ? "French" : locale === "zh" ? "Simplified Chinese" : "English";
  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    {
      role: "system",
      content: `${GUIDE_ASSISTANT_SYSTEM_PROMPT}\n\nReply in ${language}. Keep product names such as Celeventic, CeleYou, CelePass, CelePay, CeleMe, and Memory Vault unchanged.\n\n--- KNOWLEDGE PACK ---\n${knowledge}`,
    },
    ...history.slice(-8).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content.slice(0, 2000),
    })),
    { role: "user", content: message.slice(0, 2000) },
  ];

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      temperature: 0.35,
      max_tokens: 1100,
      messages,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenAI ${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Empty OpenAI reply");
  return content;
}

export async function answerGuideQuestion(input: {
  message: string;
  history?: GuideChatTurn[];
  locale?: string | null;
}): Promise<GuideAssistantAnswer> {
  const message = input.message.trim().slice(0, 2000);
  const history = input.history ?? [];
  const locale = resolveGuideAssistantLocale(input.locale);
  const t = guideAssistantTranslate(locale);

  if (!message) {
    return {
      reply: t("guide.asst_empty"),
      relatedGuides: [],
      escalate: false,
      source: "policy",
    };
  }

  if (/^(hi|hello|hey|bonjour|salut|你好|您好|good (morning|afternoon|evening))[\s!.?]*$/i.test(message)) {
    return greetingReply(locale);
  }

  if (looksOffTopic(message)) {
    return offTopicReply(locale);
  }

  const wantsHuman = HUMAN_ESCALATION.test(message);
  const urgent = URGENT_ISSUE.test(message);

  if (wantsHuman) {
    return {
      reply: localizeGuideAssistantHandoff(locale, t("guide.asst_human")),
      relatedGuides: [],
      escalate: true,
      source: "policy",
    };
  }

  const { getProviderSecret } = await import("@/lib/integrations/integration-runtime");
  const apiKey = await getProviderSecret("OPENAI");
  if (apiKey) {
    try {
      const reply = await answerWithOpenAI(message, history, apiKey, locale);
      const hits = retrieveGuideTopics(message, 3, locale).map((hit) => localizeGuideAssistantHit(hit, locale));
      return {
        reply,
        relatedGuides: hits.map((h) => ({ slug: h.slug, title: h.title })),
        escalate: urgent || /0595968686|customer care|whatsapp/i.test(reply),
        source: "openai",
      };
    } catch {
      // fall through to retrieval
    }
  }

  return retrievalReply(message, urgent, locale);
}
