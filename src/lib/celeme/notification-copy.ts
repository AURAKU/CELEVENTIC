type Translate = (key: string, params?: Record<string, string>) => string;

export function notificationDateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

export function localizeCeleMeNotificationTitle(title: string, t: Translate) {
  const from = /^Message from (.+)$/.exec(title);
  if (from) return t("ecosystem.messages_notify_from", { name: from[1] });
  const group = /^Group · (.+)$/.exec(title);
  if (group) return t("ecosystem.messages_notify_group", { name: group[1] });
  return title;
}

export function localizeCeleMeNotificationMessage(message: string, t: Translate) {
  const voice = /^Voice message · (\d+)s$/.exec(message);
  if (voice) return t("ecosystem.messages_voice_body", { seconds: voice[1] });
  if (message === "(attachment)") return t("ecosystem.messages_attachment_body");
  return message;
}

export function isDeferredCallingNotification(title: string, message: string, type?: string | null) {
  if (type === "call" || type === "celeme.call" || type?.startsWith("celeme.call.")) return true;
  return /^(Incoming call|Missed call|Outgoing call|Call from)\b/i.test(title) || /celeme\.call\./i.test(message);
}

export function deferredCallingNotificationWhere() {
  return {
    NOT: {
      OR: [
        { type: { in: ["call", "celeme.call"] } },
        { type: { startsWith: "celeme.call." } },
        { title: { startsWith: "Incoming call" } },
        { title: { startsWith: "Missed call" } },
        { title: { startsWith: "Outgoing call" } },
        { title: { startsWith: "Call from" } },
        { message: { contains: "celeme.call." } },
      ],
    },
  };
}
