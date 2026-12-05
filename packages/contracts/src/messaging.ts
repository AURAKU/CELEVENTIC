/**
 * Shared CeleMe domain contracts for web + React Native (no WebView).
 * Transport remains the existing authenticated APIs + SSE outbox.
 */

export const CELEME_API = {
  inbox: "/api/messages",
  react: "/api/messages/react",
  typing: "/api/messages/typing",
  threadPrefs: "/api/messages/thread-prefs",
  groups: "/api/messages/groups",
  message: "/api/messages/message",
  presence: "/api/messages/presence",
  calls: "/api/messages/calls",
  discover: "/api/messages/discover",
  block: "/api/messages/block",
  report: "/api/messages/report",
  contacts: "/api/messages/contacts",
  mediaUpload: "/api/v2/media/upload",
  realtimeStream: "/api/v2/realtime/stream",
} as const;

export const CELEPOCKET_API = {
  profile: "/api/v2/celepocket/profile",
  memory: "/api/v2/celepocket/memory",
  memoryExport: "/api/v2/celepocket/memory/export",
  memoryDisable: "/api/v2/celepocket/memory/disable",
  tasks: "/api/v2/celepocket/tasks",
} as const;

export interface CelePocketProfileDto {
  assistantName: string;
  voicePreference: "warm" | "calm" | "bright" | "neutral";
  voiceGender: "female" | "male" | "neutral";
  language: string;
  personality: "helpful" | "concise" | "friendly" | "professional";
  workingHoursStart: string;
  workingHoursEnd: string;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  timezone: string;
  onboardingCompletedAt: string | null;
}

export type CeleMeRealtimeEventType =
  | "celeme.message.created"
  | "celeme.message.reaction"
  | "celeme.typing";

export interface CeleMeThreadSummary {
  threadId: string;
  subject: string | null;
  lastMessage: string;
  lastAt: string;
  unread: number;
}

export interface CeleMeMessageDto {
  id: string;
  body: string;
  createdAt: string;
  attachmentId?: string | null;
  replyToMessageId?: string | null;
  deliveredAt?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  isRead?: boolean;
  reactions?: Array<{ userId: string; emoji: string }>;
  sender: { id: string; name: string; role: string };
}

/** CM-4 remains infrastructure-gated on both platforms. */
export const CELEME_CALLING_STATUS = {
  available: false,
  code: "CM4_INFRASTRUCTURE_REQUIRED",
} as const;
