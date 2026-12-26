"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  Archive,
  BellOff,
  ChevronLeft,
  Flag,
  MessageSquarePlus,
  Paperclip,
  Pin,
  Search,
  Send,
  ShieldBan,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";

const MESSAGE_STAR_EMOJI = "⭐";
const MESSAGE_PIN_EMOJI = "📌";
const RESERVED_MESSAGE_MARKS = new Set([MESSAGE_STAR_EMOJI, MESSAGE_PIN_EMOJI]);
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import {
  EcosystemBottomSheet,
  EcosystemEmptyState,
} from "@/components/ecosystem/ecosystem-primitives";
import { useCeleMeRealtime } from "@/hooks/use-celeme-realtime";
import { VoiceAttachmentPlayer } from "@/components/messages/voice-attachment-player";
import { CeleMeVoiceRecorder } from "@/components/messages/celeme-voice-recorder";
import { UserAvatar } from "@/components/ui/user-avatar";
import { isCelePayDraftShareBody } from "@/lib/celeme/celepay-draft-share";
import { isCeleYouCardShareBody } from "@/lib/celeme/celeyou-card-share";
import { CeleMePrivacyBanner } from "@/components/celeme/celeme-privacy-banner";
import { CelePocketContextDock } from "@/components/celepocket/celepocket-context-dock";

function localizeVoiceMessageBody(
  body: string,
  t: (key: string, params?: Record<string, string>) => string
) {
  const match = /^Voice message · (\d+)s$/.exec(body);
  if (match) return t("ecosystem.messages_voice_body", { seconds: match[1] });
  if (body === "(attachment)") return t("ecosystem.messages_attachment_body");
  return body;
}

interface ThreadRow {
  threadId: string;
  leadId: string | null;
  subject: string | null;
  lastMessage: string;
  lastAt: string;
  unread: number;
  otherParty: { id: string; name: string; role: string; avatarUrl?: string | null };
  vendorName?: string;
}

interface MessageRow {
  id: string;
  body: string;
  createdAt: string;
  attachmentId?: string | null;
  attachmentMimeType?: string | null;
  replyToMessageId?: string | null;
  forwardedFromMessageId?: string | null;
  deliveredAt?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  isRead?: boolean;
  reactions?: Array<{ userId: string; emoji: string }>;
  sender: { id: string; name: string; role: string; avatarUrl?: string | null };
  /** Client-only optimistic state — never shown as delivered until server confirms */
  clientStatus?: "pending" | "failed" | "sent";
  clientMessageId?: string;
}

interface ContactRow {
  userId: string;
  displayName: string;
  handle: string | null;
  title: string | null;
  company: string | null;
  connectionId: string;
}

interface DiscoverPerson {
  userId: string;
  displayName: string;
  handle: string;
  title: string | null;
  company: string | null;
  profileUrl: string;
  messagingPolicy: string;
}

function messageDateLocale(locale: string) {
  if (locale === "fr") return "fr-FR";
  if (locale === "zh") return "zh-CN";
  return "en-GB";
}

function measureClientAudioDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const finish = (value: number | null) => {
      audio.removeAttribute("src");
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const duration = audio.duration;
      finish(Number.isFinite(duration) && duration > 0 ? duration : null);
    };
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

export function MessagesClient() {
  const { t, locale } = useLocale();
  const searchParams = useSearchParams();
  const initialThread = searchParams.get("thread");
  const celeMeReturnToken = searchParams.get("celemeReturn");

  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [activeThread, setActiveThread] = useState<string | null>(initialThread);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [msgHasMore, setMsgHasMore] = useState(false);
  const [msgPage, setMsgPage] = useState(1);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inboxQuery, setInboxQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverHits, setDiscoverHits] = useState<DiscoverPerson[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [composeRecipient, setComposeRecipient] = useState<DiscoverPerson | null>(null);
  const [composeBody, setComposeBody] = useState("");
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [pendingAttachmentId, setPendingAttachmentId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [forwardMessageId, setForwardMessageId] = useState<string | null>(null);
  const [shareDraftOpen, setShareDraftOpen] = useState(false);
  const [shareDrafts, setShareDrafts] = useState<Array<{ id: string; namespace: string; amountMinor: number | null; currency: string; recipientUserId: string }>>([]);
  const [typingLabel, setTypingLabel] = useState<string | null>(null);
  const [realtimeLabel, setRealtimeLabel] = useState("");
  const [groups, setGroups] = useState<Array<{ id: string; name: string; threadId: string; role: string; eventId?: string | null }>>([]);
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [groupAdminOpen, setGroupAdminOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupEventId, setNewGroupEventId] = useState("");
  const [shareCardOpen, setShareCardOpen] = useState(false);
  const [shareCards, setShareCards] = useState<Array<{ id: string; displayName: string; isPublished?: boolean }>>([]);
  const [disappearSeconds, setDisappearSeconds] = useState(0);
  const [addMemberUserId, setAddMemberUserId] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [failedUpload, setFailedUpload] = useState<{
    file: File;
    options?: { purpose?: "voice"; durationSeconds?: number };
  } | null>(null);
  const [voiceMaxDuration, setVoiceMaxDuration] = useState(120);
  const [voiceMaxBytes, setVoiceMaxBytes] = useState<number | undefined>(undefined);
  const [voiceAllowedMimeTypes, setVoiceAllowedMimeTypes] = useState<string[]>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [pendingVoiceFile, setPendingVoiceFile] = useState<File | null>(null);
  const [pendingVoiceDuration, setPendingVoiceDuration] = useState<number | null>(null);
  const [composerEpoch, setComposerEpoch] = useState(0);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [threadSearch, setThreadSearch] = useState("");
  const [searchHits, setSearchHits] = useState<Array<{ id: string; body: string; createdAt: string; sender: { name: string } }>>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryItems, setGalleryItems] = useState<Array<{ messageId: string; attachmentId: string; createdAt: string }>>([]);
  const [galleryPage, setGalleryPage] = useState(1);
  const [galleryPages, setGalleryPages] = useState(1);
  const [galleryTotal, setGalleryTotal] = useState(0);
  const [peerPresence, setPeerPresence] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uploadXhrRef = useRef<XMLHttpRequest | null>(null);
  const discardUploadRef = useRef(false);
  const [returnTarget, setReturnTarget] = useState<{
    recipientHandle: string;
    recipientDisplayName: string;
    mode: "direct" | "message_request";
    messagingPolicy: string;
  } | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);
  const { page: threadPage, setPage: setThreadPage, appendToParams } = usePagination(12);
  const [threadTotal, setThreadTotal] = useState(0);
  const [threadPages, setThreadPages] = useState(1);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(inboxQuery.trim()), 250);
    return () => window.clearTimeout(t);
  }, [inboxQuery]);

  const loadThreads = useCallback(async () => {
    const params = appendToParams(new URLSearchParams());
    if (debouncedQuery) params.set("q", debouncedQuery);
    const res = await fetch(`/api/messages?${params}`);
    const d = await res.json();
    if (d.success) {
      const payload = d.data;
      if (Array.isArray(payload)) {
        setThreads(payload);
        setThreadTotal(payload.length);
        setThreadPages(1);
      } else {
        setThreads(payload.items ?? []);
        setThreadTotal(payload.total ?? 0);
        setThreadPages(payload.pages ?? 1);
      }
    }
    setLoading(false);
  }, [appendToParams, debouncedQuery]);

  const loadThread = useCallback(async (threadId: string, pageNum = 1, append = false) => {
    if (append) setLoadingOlder(true);
    const res = await fetch(
      `/api/messages?thread=${encodeURIComponent(threadId)}&page=${pageNum}&limit=50`
    );
    const d = await res.json();
    if (d.success) {
      const items = (d.data.items ?? d.data) as MessageRow[];
      setMessages((prev) => (append ? [...items, ...prev] : items));
      setMsgHasMore(Boolean(d.data.hasMore));
      setMsgPage(pageNum);
    }
    setLoadingOlder(false);
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    void fetch("/api/messages/contacts")
      .then((res) => res.json())
      .then((d) => {
        if (d.success) setContacts(d.data.items ?? []);
      })
      .catch(() => undefined);
    void fetch("/api/messages/groups")
      .then((res) => res.json())
      .then((d) => {
        if (d.success) setGroups(d.data.items ?? []);
      })
      .catch(() => undefined);
  }, []);

  const realtimeStatus = useCeleMeRealtime(true, (evt) => {
    if (evt.eventType.startsWith("celeme.call.")) return;
    if (evt.eventType === "celeme.message.created") {
      const threadId = String(evt.payload.threadId ?? "");
      void loadThreads();
      if (threadId && threadId === activeThread) void loadThread(threadId, 1, false);
    }
    if (evt.eventType === "celeme.typing") {
      const threadId = String(evt.payload.threadId ?? "");
      if (threadId === activeThread) {
        setTypingLabel(t("ecosystem.messages_typing"));
        window.setTimeout(() => setTypingLabel(null), 2500);
      }
    }
    if (evt.eventType === "celeme.message.reaction" && activeThread) {
      void loadThread(activeThread, 1, false);
    }
  });

  useEffect(() => {
    setRealtimeLabel(
      realtimeStatus === "live"
        ? t("ecosystem.messages_realtime_live")
        : realtimeStatus === "connecting"
          ? t("ecosystem.messages_realtime_connecting")
          : realtimeStatus === "error"
            ? t("ecosystem.messages_realtime_reconnecting")
            : t("ecosystem.messages_realtime_off")
    );
    if (realtimeStatus === "live") {
      void loadThreads();
      if (activeThread) void loadThread(activeThread, 1, false);
    }
  }, [realtimeStatus, t, activeThread, loadThread, loadThreads]);

  useEffect(() => {
    if (!celeMeReturnToken) return;
    let cancelled = false;
    void fetch(`/api/v2/celeme/profile-action?verify=${encodeURIComponent(celeMeReturnToken)}`)
      .then((res) => res.json())
      .then((data: {
        valid?: boolean;
        recipientHandle?: string;
        recipientDisplayName?: string;
        mode?: "direct" | "message_request";
        messagingPolicy?: string;
        reason?: string;
      }) => {
        if (cancelled) return;
        if (data.valid && data.recipientHandle && data.recipientDisplayName) {
          setReturnTarget({
            recipientHandle: data.recipientHandle,
            recipientDisplayName: data.recipientDisplayName,
            mode: data.mode ?? "message_request",
            messagingPolicy: data.messagingPolicy ?? "MESSAGE_REQUESTS",
          });
          setReturnError(null);
          setComposeOpen(true);
        } else {
          setReturnTarget(null);
          setReturnError(localizeReturnError(data.reason));
        }
      })
      .catch(() => {
        if (!cancelled) setReturnError(t("ecosystem.messages_return_verify_failed"));
      });
    return () => {
      cancelled = true;
    };
  }, [celeMeReturnToken, t]);

  useEffect(() => {
    if (activeThread) void loadThread(activeThread, 1, false);
  }, [activeThread, loadThread]);

  useEffect(() => {
    if (!activeThread) {
      setDisappearSeconds(0);
      return;
    }
    let cancelled = false;
    void fetch(`/api/messages/disappear?threadId=${encodeURIComponent(activeThread)}`)
      .then((res) => res.json())
      .then((d) => {
        if (!cancelled) setDisappearSeconds(Number(d?.data?.seconds) || 0);
      })
      .catch(() => {
        if (!cancelled) setDisappearSeconds(0);
      });
    return () => {
      cancelled = true;
    };
  }, [activeThread]);

  useEffect(() => {
    if (uploadXhrRef.current) {
      discardUploadRef.current = true;
      uploadXhrRef.current.abort();
    }
    setReply("");
    setPendingAttachmentId(null);
    setPendingVoiceFile(null);
    setPendingVoiceDuration(null);
    setReplyToId(null);
    setFailedUpload(null);
    setActionNotice(null);
  }, [activeThread]);

  useEffect(() => {
    return () => {
      if (uploadXhrRef.current) {
        discardUploadRef.current = true;
        uploadXhrRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    if (!activeThread || typeof window === "undefined") {
      setViewportHeight(null);
      return;
    }
    const viewport = window.visualViewport;
    const update = () => setViewportHeight(Math.round(viewport?.height ?? window.innerHeight));
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [activeThread]);

  useEffect(() => {
    if (!composeOpen) return;
    const q = discoverQuery.trim();
    if (q.length < 2) {
      setDiscoverHits([]);
      return;
    }
    const handle = window.setTimeout(() => {
      setDiscovering(true);
      void fetch(`/api/messages/discover?q=${encodeURIComponent(q)}&limit=12`)
        .then((res) => res.json())
        .then((d) => {
          if (d.success) setDiscoverHits(d.data.items ?? []);
        })
        .finally(() => setDiscovering(false));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [composeOpen, discoverQuery]);

  useEffect(() => {
    void fetch("/api/messages/voice-config")
      .then((res) => res.json())
      .then((d) => {
        if (d.success && typeof d.data?.maxDurationSeconds === "number") {
          setVoiceMaxDuration(d.data.maxDurationSeconds);
        }
        if (d.success && typeof d.data?.maxBytes === "number") {
          setVoiceMaxBytes(d.data.maxBytes);
        }
        if (d.success && Array.isArray(d.data?.allowedMimeTypes)) {
          setVoiceAllowedMimeTypes(
            d.data.allowedMimeTypes.filter((value: unknown): value is string => typeof value === "string")
          );
        }
        if (d.success && typeof d.data?.enabled === "boolean") {
          setVoiceEnabled(d.data.enabled);
          return;
        }
        setVoiceEnabled(false);
      })
      .catch(() => setVoiceEnabled(false));
    void fetch("/api/auth/session")
      .then((res) => res.json())
      .then((d) => {
        if (typeof d?.user?.id === "string") setCurrentUserId(d.user.id);
      })
      .catch(() => undefined);
  }, []);

  function localizeUploadError(status: number, error?: string) {
    if (status === 401) return t("ecosystem.messages_auth_required");
    if (status === 429) return t("ecosystem.messages_upload_rate_limited");
    if (error === "Voice messages are not available.") return t("ecosystem.messages_voice_unavailable");
    if (error === "This audio format is not allowed for voice messages.") return t("ecosystem.messages_voice_format");
    if (error === "Voice message exceeds the maximum upload size.") return t("ecosystem.messages_voice_too_large");
    if (error === "Voice message duration is required.") return t("ecosystem.messages_voice_duration_required");
    if (error === "Voice message duration could not be verified.") return t("ecosystem.messages_voice_duration_unverified");
    if (error === "Voice message duration is outside the allowed limit.") return t("ecosystem.messages_voice_duration_limit");
    if (error === "Private media is not enabled") return t("ecosystem.messages_upload_private_disabled");
    if (
      error === "Empty file rejected." ||
      error === "Unrecognized or unsafe binary file signature." ||
      error?.startsWith("Unsupported private media type:") ||
      error?.startsWith("File exceeds maximum allowed size") ||
      error?.startsWith("File signature")
    ) {
      return t("ecosystem.messages_upload_unsafe");
    }
    return t("ecosystem.messages_upload_failed");
  }

  function localizeSendError(status: number, error?: string, fallbackKey = "ecosystem.messages_send_failed") {
    if (status === 401 || error === "Unauthorized") return t("ecosystem.messages_auth_required");
    if (status === 429 || error === "Too many messages. Wait a moment and try again.") {
      return t("ecosystem.messages_send_rate_limited");
    }
    if (error === "Too many forwards. Wait a moment and try again.") return t("ecosystem.messages_forward_rate_limited");
    if (error === "Too many draft shares. Wait a moment and try again.") return t("ecosystem.messages_draft_rate_limited");
    if (error === "You cannot message this person.") return t("ecosystem.messages_cannot_message");
    if (error === "This person is not accepting messages.") return t("ecosystem.messages_not_accepting");
    if (error === "Invalid or unauthorized attachment") return t("ecosystem.messages_attachment_unauthorized");
    if (error === "You cannot open this conversation.") return t("ecosystem.messages_conversation_denied");
    if (error === "This message cannot be forwarded.") return t("ecosystem.messages_forward_unavailable");
    if (error === "Edit window expired (15 minutes)") return t("ecosystem.messages_edit_expired");
    if (error === "Conversation not found") return t("ecosystem.messages_conversation_missing");
    if (error === "Message not found") return t("ecosystem.messages_message_missing");
    if (error === "You are not a member of this group") return t("ecosystem.messages_not_group_member");
    if (
      error === "Only group owners or admins can add members" ||
      error === "Only group owners or admins can remove members" ||
      error === "Only group owners or admins can update the group"
    ) {
      return t("ecosystem.messages_group_admin_only");
    }
    if (error === "Choose a conversation you belong to.") return t("ecosystem.messages_choose_conversation");
    if (error === "Payment draft not found") return t("ecosystem.messages_draft_missing");
    if (error === "This payment draft has expired") return t("ecosystem.messages_draft_expired");
    if (error === "Share this draft in the conversation with its recipient.") {
      return t("ecosystem.messages_draft_recipient_only");
    }
    if (error === "Reply target not found in this conversation") return t("ecosystem.messages_reply_missing");
    if (error === "Only the sender can edit this message") return t("ecosystem.messages_edit_own_only");
    if (error === "Only the sender can delete this message") return t("ecosystem.messages_delete_own_only");
    if (error === "Group name required") return t("ecosystem.messages_group_name_required");
    if (error === "Transfer ownership or remove members before the owner leaves") {
      return t("ecosystem.messages_owner_leave_blocked");
    }
    if (error === "Lead not found") return t("ecosystem.messages_lead_missing");
    if (error === "Not authorized for this conversation") return t("ecosystem.messages_lead_denied");
    return t(fallbackKey);
  }

  function localizeReturnError(reason?: string) {
    if (reason === "Return token has expired") return t("ecosystem.messages_return_expired");
    if (
      reason === "Malformed return token" ||
      reason === "Invalid return token signature" ||
      reason === "Corrupted return token payload"
    ) {
      return t("ecosystem.messages_return_invalid");
    }
    if (reason === "Invalid profile handle.") return t("ecosystem.messages_return_handle_invalid");
    if (reason === "Profile not found.") return t("ecosystem.messages_return_profile_missing");
    if (reason === "Profile is not publicly active.") return t("ecosystem.messages_return_profile_inactive");
    if (reason === "This CeleYou profile does not accept public CeleMe messages.") {
      return t("ecosystem.messages_return_profile_closed");
    }
    return t("ecosystem.messages_return_verify_failed");
  }

  function uploadAttachment(file: File, options?: { purpose?: "voice"; durationSeconds?: number }) {
    return new Promise<string | null>((resolve) => {
      setUploading(true);
      setUploadProgress(0);
      setActionNotice(null);
      setFailedUpload(null);
      const form = new FormData();
      form.set("file", file);
      if (activeThread) form.set("threadId", activeThread);
      if (options?.purpose) form.set("purpose", options.purpose);
      if (options?.durationSeconds) form.set("durationSeconds", String(options.durationSeconds));

      const xhr = new XMLHttpRequest();
      uploadXhrRef.current = xhr;
      xhr.open("POST", "/api/v2/media/upload");
      xhr.upload.onprogress = (evt) => {
        if (!evt.lengthComputable) return;
        setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
      };
      xhr.onload = () => {
        uploadXhrRef.current = null;
        setUploading(false);
        setUploadProgress(null);
        try {
          const d = JSON.parse(xhr.responseText) as {
            success?: boolean;
            error?: string;
            data?: { id: string; scanStatus?: string };
          };
          if (xhr.status >= 400 || !d.success || !d.data?.id) {
            setActionNotice(localizeUploadError(xhr.status, d.error));
            setPendingAttachmentId(null);
            setFailedUpload({ file, options });
            resolve(null);
            return;
          }
          setPendingAttachmentId(d.data.id);
          setFailedUpload(null);
          if (d.data.scanStatus === "PENDING_SCAN") {
            setActionNotice(t("ecosystem.messages_upload_pending_scan"));
          }
          resolve(d.data.id);
        } catch {
          setActionNotice(t("ecosystem.messages_upload_invalid"));
          resolve(null);
        }
      };
      xhr.onerror = () => {
        uploadXhrRef.current = null;
        setUploading(false);
        setUploadProgress(null);
        setActionNotice(t("ecosystem.messages_upload_network"));
        setFailedUpload({ file, options });
        resolve(null);
      };
      xhr.onabort = () => {
        uploadXhrRef.current = null;
        setUploading(false);
        setUploadProgress(null);
        if (discardUploadRef.current) {
          discardUploadRef.current = false;
          resolve(null);
          return;
        }
        setActionNotice(t("ecosystem.messages_upload_cancelled"));
        setFailedUpload({ file, options });
        resolve(null);
      };
      xhr.send(form);
    });
  }

  function cancelUpload() {
    uploadXhrRef.current?.abort();
  }

  async function sendReply() {
    if (sending) return;
    if (!activeThread || (!reply.trim() && !pendingAttachmentId && !pendingVoiceFile)) return;
    setSending(true);
    let attachmentSnapshot = pendingAttachmentId;
    const voiceFileSnapshot = pendingVoiceFile;
    const voiceDurationSnapshot = pendingVoiceDuration;
    if (voiceFileSnapshot && !attachmentSnapshot) {
      const uploadedId = await uploadAttachment(voiceFileSnapshot, {
        purpose: "voice",
        durationSeconds: voiceDurationSnapshot ?? undefined,
      });
      if (!uploadedId) {
        setSending(false);
        return;
      }
      attachmentSnapshot = uploadedId;
    }
    if (voiceFileSnapshot) {
      setPendingVoiceFile(null);
      setComposerEpoch((value) => value + 1);
    }
    const bodyText =
      reply.trim() ||
      (voiceDurationSnapshot ? `Voice message · ${voiceDurationSnapshot}s` : "(attachment)");
    const optimisticId = `pending:${Date.now()}`;
    const clientMessageId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `client-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const optimistic: MessageRow = {
      id: optimisticId,
      body: bodyText,
      createdAt: new Date().toISOString(),
      attachmentId: attachmentSnapshot,
      replyToMessageId: replyToId,
      clientStatus: "pending",
      clientMessageId,
      sender: { id: currentUserId ?? "me", name: t("ecosystem.messages_you"), role: "USER" },
    };
    setMessages((prev) => [...prev, optimistic]);
    setReply("");
    const replySnapshot = replyToId;
    setPendingAttachmentId(null);
    setPendingVoiceDuration(null);
    setReplyToId(null);

    const active = threads.find((t) => t.threadId === activeThread);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          active?.leadId
            ? {
                body: bodyText,
                leadId: active.leadId,
                attachmentId: attachmentSnapshot ?? undefined,
                replyToMessageId: replySnapshot ?? undefined,
                clientMessageId,
              }
            : {
                body: bodyText,
                threadId: activeThread,
                recipientId: active?.otherParty.id,
                attachmentId: attachmentSnapshot ?? undefined,
                replyToMessageId: replySnapshot ?? undefined,
                clientMessageId,
              }
        ),
      });
      setSending(false);
      if (res.ok) {
        await loadThread(activeThread, 1, false);
        await loadThreads();
      } else {
        const d = await res.json().catch(() => ({}));
        setMessages((prev) =>
          prev.map((m) => (m.id === optimisticId ? { ...m, clientStatus: "failed" as const } : m))
        );
        setActionNotice(localizeSendError(res.status, d.error));
      }
    } catch {
      setSending(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, clientStatus: "failed" as const } : m))
      );
      setActionNotice(t("ecosystem.messages_send_network"));
    }
  }

  async function retryFailedMessage(message: MessageRow) {
    if (sending || !activeThread || message.clientStatus !== "failed") return;
    setSending(true);
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, clientStatus: "pending" as const } : m))
    );
    const active = threads.find((t) => t.threadId === activeThread);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          active?.leadId
            ? {
                body: message.body,
                leadId: active.leadId,
                attachmentId: message.attachmentId ?? undefined,
                replyToMessageId: message.replyToMessageId ?? undefined,
                clientMessageId: message.clientMessageId,
              }
            : {
                body: message.body,
                threadId: activeThread,
                recipientId: active?.otherParty.id,
                attachmentId: message.attachmentId ?? undefined,
                replyToMessageId: message.replyToMessageId ?? undefined,
                clientMessageId: message.clientMessageId,
              }
        ),
      });
      setSending(false);
      if (res.ok) {
        await loadThread(activeThread, 1, false);
        await loadThreads();
      } else {
        const d = await res.json().catch(() => ({}));
        setMessages((prev) =>
          prev.map((m) => (m.id === message.id ? { ...m, clientStatus: "failed" as const } : m))
        );
        setActionNotice(localizeSendError(res.status, d.error));
      }
    } catch {
      setSending(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === message.id ? { ...m, clientStatus: "failed" as const } : m))
      );
      setActionNotice(t("ecosystem.messages_send_network"));
    }
  }

  function emitTyping() {
    if (!activeThread) return;
    const peerId = threads.find((t) => t.threadId === activeThread)?.otherParty.id;
    if (!peerId || activeThread.startsWith("group:")) return;
    if (typingTimerRef.current) return;
    typingTimerRef.current = setTimeout(() => {
      typingTimerRef.current = null;
    }, 2000);
    void fetch("/api/messages/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread, recipientId: peerId }),
    }).catch(() => undefined);
  }

  useEffect(() => {
    if (!activeThread) {
      setPeerPresence(null);
      return;
    }
    const peerId = threads.find((t) => t.threadId === activeThread)?.otherParty.id;
    if (!peerId || activeThread.startsWith("group:")) {
      setPeerPresence(null);
      return;
    }
    void fetch(`/api/messages/presence?userId=${encodeURIComponent(peerId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.data.visible && d.data.lastSeenAt) {
          const ageMs = Date.now() - new Date(d.data.lastSeenAt).getTime();
          setPeerPresence(
            ageMs < 90_000
              ? t("ecosystem.messages_online")
              : t("ecosystem.messages_last_seen", {
                  time: new Date(d.data.lastSeenAt).toLocaleString(messageDateLocale(locale)),
                })
          );
        } else {
          setPeerPresence(null);
        }
      })
      .catch(() => setPeerPresence(null));
    void fetch("/api/messages/presence", { method: "POST" }).catch(() => undefined);
  }, [activeThread, threads, t]);

  async function reactTo(messageId: string, emoji: string) {
    const res = await fetch("/api/messages/react", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
    else setActionNotice(t("ecosystem.messages_react_failed"));
  }

  async function setThreadPref(patch: { pinned?: boolean; muted?: boolean; archived?: boolean }) {
    if (!activeThread) return;
    const res = await fetch("/api/messages/thread-prefs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread, ...patch }),
    });
    setActionNotice(
      res.ok
        ? t(
            patch.pinned
              ? "ecosystem.messages_pref_pinned"
              : patch.muted
                ? "ecosystem.messages_pref_muted"
                : patch.archived
                  ? "ecosystem.messages_pref_archived"
                  : "ecosystem.messages_pref_updated"
          )
        : t("ecosystem.messages_pref_failed")
    );
  }

  async function softDelete(messageId: string) {
    if (!window.confirm(t("ecosystem.messages_delete_confirm"))) return;
    const res = await fetch("/api/messages/message", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
    else setActionNotice(t("ecosystem.messages_delete_denied"));
  }

  async function openShareDrafts() {
    if (!activeThread) return;
    setShareDraftOpen(true);
    const res = await fetch("/api/v2/celepay/intents?status=DRAFT&page=1");
    const d = await res.json().catch(() => ({}));
    const intents = Array.isArray(d?.data?.intents) ? d.data.intents : [];
    setShareDrafts(intents);
  }

  async function openShareCards() {
    if (!activeThread) return;
    setShareCardOpen(true);
    const res = await fetch("/api/digital-business-cards");
    const d = await res.json().catch(() => ({}));
    const items = Array.isArray(d?.data) ? d.data : [];
    setShareCards(items.filter((card: { isPublished?: boolean }) => card.isPublished));
  }

  async function shareCeleYouCard(cardId: string) {
    if (!activeThread) return;
    const res = await fetch("/api/messages/share-celeyou-card", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread, cardId }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_share_card"));
      return;
    }
    setShareCardOpen(false);
    await loadThread(activeThread, 1, false);
  }

  async function setDisappear(seconds: 0 | 3600 | 86400 | 604800) {
    if (!activeThread) return;
    const res = await fetch("/api/messages/disappear", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread, seconds }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_disappear"));
      return;
    }
    setDisappearSeconds(Number(d?.data?.seconds) || 0);
  }

  async function shareCelePayDraft(intentId: string) {
    if (!activeThread) return;
    const res = await fetch("/api/messages/share-celepay-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: activeThread, intentId }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_share_draft_failed"));
      return;
    }
    setShareDraftOpen(false);
    await loadThread(activeThread, 1, false);
  }

  async function forwardMessage(targetThreadId: string) {
    if (!forwardMessageId) return;
    const res = await fetch("/api/messages/forward", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId: forwardMessageId, targetThreadId }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_forward_failed"));
      return;
    }
    setForwardMessageId(null);
    if (targetThreadId === activeThread) await loadThread(targetThreadId, 1, false);
    await loadThreads();
  }

  async function editMessage(messageId: string, current: string) {
    const next = window.prompt(t("dashboard.msg_edit_prompt"), current);
    if (!next || !next.trim() || next.trim() === current) return;
    const res = await fetch("/api/messages/message", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, body: next.trim() }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
    else {
      const d = await res.json().catch(() => ({}));
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_edit_failed"));
    }
  }

  async function createGroup() {
    if (newGroupName.trim().length < 2) return;
    setSending(true);
    const res = await fetch("/api/messages/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newGroupName.trim(),
        memberIds: [],
        ...(newGroupEventId.trim() ? { eventId: newGroupEventId.trim() } : {}),
      }),
    });
    const d = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_create_group_failed"));
      return;
    }
    setGroupSheetOpen(false);
    setNewGroupName("");
    setNewGroupEventId("");
    setGroups((prev) => [
      {
        id: d.data.id,
        name: d.data.name,
        threadId: d.data.threadId,
        role: "OWNER",
        eventId: d.data.eventId ?? null,
      },
      ...prev,
    ]);
    setActiveThread(d.data.threadId);
    setActionNotice(t("ecosystem.messages_group_created", { name: d.data.name }));
  }

  async function addGroupMember() {
    if (!activeThread?.startsWith("group:") || !addMemberUserId.trim()) return;
    const groupId = activeThread.slice("group:".length);
    const res = await fetch("/api/messages/groups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        groupId,
        action: "add",
        memberIds: [addMemberUserId.trim()],
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setActionNotice(t("ecosystem.messages_member_added"));
      setAddMemberUserId("");
      setGroupAdminOpen(false);
    } else {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_member_add_failed"));
    }
  }

  async function leaveActiveGroup() {
    if (!activeThread?.startsWith("group:")) return;
    if (!window.confirm(t("ecosystem.messages_leave_confirm"))) return;
    const groupId = activeThread.slice("group:".length);
    const res = await fetch("/api/messages/groups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ groupId, action: "leave" }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_leave_failed"));
      return;
    }
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setActiveThread(null);
    await loadThreads();
    setActionNotice(t("ecosystem.messages_left_group"));
  }

  async function runThreadSearch(q: string) {
    setThreadSearch(q);
    if (!activeThread || q.trim().length < 2) {
      setSearchHits([]);
      return;
    }
    const res = await fetch(
      `/api/messages/search?thread=${encodeURIComponent(activeThread)}&q=${encodeURIComponent(q.trim())}`
    );
    const d = await res.json();
    if (d.success) setSearchHits(d.data.items ?? []);
  }

  async function openGallery(page = 1) {
    if (!activeThread) return;
    const res = await fetch(
      `/api/messages/media?thread=${encodeURIComponent(activeThread)}&page=${page}&limit=24`
    );
    const d = await res.json();
    if (d.success) {
      setGalleryItems(d.data.items ?? []);
      setGalleryTotal(Number(d.data.total ?? 0));
      setGalleryPages(Number(d.data.pages ?? 1));
      setGalleryPage(Number(d.data.page ?? page));
      setGalleryOpen(true);
    } else {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_gallery_failed"));
    }
  }

  async function startConversation() {
    if (!composeRecipient || !composeBody.trim()) return;
    setSending(true);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientId: composeRecipient.userId,
        body: composeBody.trim(),
        subject: `CeleMe · ${composeRecipient.displayName}`,
      }),
    });
    setSending(false);
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(localizeSendError(res.status, d.error, "ecosystem.messages_start_failed"));
      return;
    }
    const threadId = (d.data?.threadId ?? d.data?.thread_id) as string | undefined;
    setComposeOpen(false);
    setComposeBody("");
    setComposeRecipient(null);
    setDiscoverQuery("");
    await loadThreads();
    if (threadId) {
      setActiveThread(threadId);
    } else {
      // Fallback: newest inbox thread after successful send
      setActiveThread(null);
    }
  }

  async function blockActivePeer() {
    const peer = threads.find((t) => t.threadId === activeThread)?.otherParty;
    if (!peer || !window.confirm(t("ecosystem.messages_block_confirm", { name: peer.name }))) return;
    const res = await fetch("/api/messages/block", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: peer.id }),
    });
    setActionNotice(res.ok ? t("ecosystem.messages_blocked", { name: peer.name }) : t("ecosystem.messages_block_failed"));
  }

  async function reportActivePeer() {
    const peer = threads.find((t) => t.threadId === activeThread)?.otherParty;
    if (!peer) return;
    const res = await fetch("/api/messages/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetUserId: peer.id,
        threadId: activeThread,
        category: "other",
        details: t("ecosystem.messages_report_details"),
      }),
    });
    setActionNotice(res.ok ? t("ecosystem.messages_report_ok") : t("ecosystem.messages_report_failed"));
  }

  if (loading) {
    return <p className="text-slate-700 dark:text-slate-200 py-12 text-center">{t("ecosystem.messages_loading")}</p>;
  }

  const activeMeta = threads.find((t) => t.threadId === activeThread);

  return (
    <div
      className={`space-y-4 ${activeThread ? "max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:z-40 max-lg:bg-white max-lg:p-3 max-lg:dark:bg-slate-950" : ""}`}
      style={activeThread && viewportHeight ? { height: viewportHeight } : undefined}
    >
      <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${activeThread ? "max-lg:hidden" : ""}`}>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200/70">
              <EcosystemProductIcon iconId="celeme-bubble" size={20} />
            </span>
            <span>CeleMe</span>
            <Badge variant="secondary" className="text-[11px] font-medium">
              {t("ecosystem.messages_badge")}
            </Badge>
          </h1>
          <p className="page-subtitle text-slate-700 dark:text-slate-200">
            {t("ecosystem.messages_intro")}
          </p>
          <div className="mt-2 max-w-2xl">
            <CeleMePrivacyBanner />
          </div>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            {t("ecosystem.messages_realtime", { status: realtimeLabel })}
            {typingLabel ? ` · ${typingLabel}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px]"
            onClick={() => setGroupSheetOpen(true)}
          >
            <Users className="h-4 w-4" />
            {t("ecosystem.messages_new_group")}
          </Button>
          <Button
            type="button"
            className="min-h-[44px]"
            onClick={() => {
              setComposeOpen(true);
              setActionNotice(null);
            }}
          >
            <MessageSquarePlus className="h-4 w-4" />
            {t("ecosystem.messages_new_conversation")}
          </Button>
        </div>
      </div>

      {actionNotice ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
          {actionNotice}
        </div>
      ) : null}

      {returnTarget ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-teal-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div>
              <p className="font-semibold">
                {t("ecosystem.messages_handoff", {
                  name: returnTarget.recipientDisplayName,
                  handle: returnTarget.recipientHandle,
                })}
              </p>
              <p className="text-xs text-teal-800">
                {returnTarget.mode === "direct"
                  ? t("ecosystem.messages_direct")
                  : t("ecosystem.messages_request_mode")}{" "}
                · {t("ecosystem.messages_privacy", { policy: returnTarget.messagingPolicy })}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {returnError ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          {returnError}
        </div>
      ) : null}

      <div className={`grid grid-cols-1 lg:grid-cols-5 gap-4 min-h-0 lg:min-h-[28rem] ${activeThread ? "max-lg:h-full max-lg:grid-rows-1" : ""}`}>
        <Card
          className={`lg:col-span-2 flex flex-col min-h-0 ${
            activeThread ? "hidden lg:flex" : "flex"
          }`}
        >
          <CardHeader className="pb-2 space-y-3">
            <CardTitle className="text-base">{t("ecosystem.messages_inbox")}</CardTitle>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={inboxQuery}
                onChange={(e) => {
                  setInboxQuery(e.target.value);
                  setThreadPage(1);
                }}
                placeholder={t("ecosystem.messages_search")}
                className="min-h-[44px] pl-9"
                aria-label={t("ecosystem.messages_search")}
              />
            </div>
            {groups.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {groups.slice(0, 6).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveThread(g.threadId)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 text-[11px] font-semibold text-teal-800"
                  >
                    <Users className="h-3 w-3" />
                    {g.name}
                  </button>
                ))}
              </div>
            ) : null}
          </CardHeader>
          <CardContent className="p-0 flex-1 flex flex-col min-h-0">
            <div className="divide-y max-h-[70vh] lg:max-h-[32rem] overflow-y-auto flex-1">
              {threads.length === 0 ? (
                <div className="p-4">
                  <EcosystemEmptyState
                    title={debouncedQuery ? t("ecosystem.messages_no_match") : t("ecosystem.messages_empty")}
                    description={
                      debouncedQuery
                        ? t("ecosystem.messages_no_match_hint")
                        : t("ecosystem.messages_empty_hint")
                    }
                    action={
                      <Button type="button" onClick={() => setComposeOpen(true)} className="min-h-[44px]">
                        <MessageSquarePlus className="h-4 w-4" />
                        {t("ecosystem.messages_new_conversation")}
                      </Button>
                    }
                  />
                </div>
              ) : (
                threads.map((thread) => (
                  <button
                    key={thread.threadId}
                    type="button"
                    onClick={() => setActiveThread(thread.threadId)}
                    className={`w-full text-left p-4 hover:bg-slate-50 transition-colors touch-manipulation min-h-[44px] dark:hover:bg-slate-900 ${
                      activeThread === thread.threadId ? "bg-brand-50/50 dark:bg-teal-950/30" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <UserAvatar
                        name={
                          thread.threadId.startsWith("group:")
                            ? groups.find((g) => g.threadId === thread.threadId)?.name ?? thread.subject ?? t("ecosystem.messages_group")
                            : thread.vendorName ?? thread.otherParty.name
                        }
                        src={thread.threadId.startsWith("group:") ? null : thread.otherParty.avatarUrl}
                        size={40}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2">
                          <p className="font-medium text-sm text-slate-900 truncate dark:text-slate-100">
                            {thread.threadId.startsWith("group:")
                              ? groups.find((g) => g.threadId === thread.threadId)?.name ??
                                thread.subject ??
                                t("ecosystem.messages_group")
                              : thread.vendorName ?? thread.otherParty.name}
                          </p>
                          {thread.unread > 0 && <Badge variant="secondary">{thread.unread}</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{localizeVoiceMessageBody(thread.lastMessage, t)}</p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
            {threadPages > 1 && (
              <PaginationBar
                page={threadPage}
                pages={threadPages}
                total={threadTotal}
                limit={12}
                onPageChange={setThreadPage}
                className="px-3 pb-3"
                showSummary={false}
              />
            )}
          </CardContent>
        </Card>

        <Card
          className={`lg:col-span-3 flex flex-col min-h-[70vh] lg:min-h-0 max-lg:min-h-0 max-lg:h-full max-lg:rounded-none max-lg:border-0 max-lg:shadow-none ${
            activeThread ? "flex" : "hidden lg:flex"
          }`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              {activeThread ? (
                <button
                  type="button"
                  className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 touch-manipulation"
                  aria-label={t("ecosystem.messages_back")}
                  onClick={() => setActiveThread(null)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : null}
              <span className="truncate flex-1">
                {activeThread
                  ? activeThread.startsWith("group:")
                    ? groups.find((g) => g.threadId === activeThread)?.name ??
                      activeMeta?.subject ??
                      t("ecosystem.messages_group")
                    : activeMeta?.subject ?? activeMeta?.otherParty.name ?? t("ecosystem.messages_conversation")
                  : t("ecosystem.messages_select")}
              </span>
              {peerPresence ? (
                <span className="hidden text-[10px] font-medium text-teal-700 sm:inline">{peerPresence}</span>
              ) : null}
              {activeThread ? (
                <span className="flex flex-wrap items-center justify-end gap-1">
                  <Button type="button" size="sm" variant="ghost" title={t("ecosystem.messages_pin")} onClick={() => void setThreadPref({ pinned: true })}>
                    <Pin className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" title={t("ecosystem.messages_mute")} onClick={() => void setThreadPref({ muted: true })}>
                    <BellOff className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" title={t("ecosystem.messages_archive")} onClick={() => void setThreadPref({ archived: true })}>
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" title={t("ecosystem.messages_gallery")} onClick={() => void openGallery()}>
                    {t("ecosystem.messages_gallery")}
                  </Button>
                  {activeThread.startsWith("group:") ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setGroupAdminOpen(true)}
                      >
                        <Users className="h-3.5 w-3.5" />
                        {t("ecosystem.messages_members")}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => void leaveActiveGroup()}>
                        {t("ecosystem.messages_leave")}
                      </Button>
                    </>
                  ) : null}
                  {activeMeta && !activeThread.startsWith("group:") ? (
                    <>
                      <Button type="button" size="sm" variant="outline" onClick={() => void reportActivePeer()}>
                        <Flag className="h-3.5 w-3.5" />
                        {t("ecosystem.messages_report")}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => void blockActivePeer()}>
                        <ShieldBan className="h-3.5 w-3.5" />
                        {t("ecosystem.messages_block")}
                      </Button>
                    </>
                  ) : null}
                </span>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-3 min-h-[24rem]">
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {activeThread ? (
                <>
                  <div className="sticky top-0 z-10 bg-white/95 pb-2 dark:bg-slate-950/95">
                    <Input
                      value={threadSearch}
                      onChange={(e) => void runThreadSearch(e.target.value)}
                      placeholder={t("ecosystem.messages_search_thread")}
                      className="min-h-[40px] text-sm"
                      aria-label={t("ecosystem.messages_search_thread")}
                    />
                    {searchHits.length > 0 ? (
                      <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 text-[11px] dark:border-slate-700 dark:bg-slate-900">
                        {searchHits.map((h) => (
                          <li key={h.id} className="line-clamp-2">
                            <span className="font-semibold">{h.sender.name}: </span>
                            {localizeVoiceMessageBody(h.body, t)}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                  {msgHasMore && (
                    <div className="flex justify-center pb-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={loadingOlder}
                        onClick={() => void loadThread(activeThread, msgPage + 1, true)}
                      >
                        {loadingOlder ? t("ecosystem.messages_loading_older") : t("ecosystem.messages_older")}
                      </Button>
                    </div>
                  )}
                  {messages.map((m) => {
                    const outgoing = Boolean(currentUserId && m.sender.id === currentUserId);
                    return (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-3 ${
                        outgoing
                          ? "border-teal-100 bg-teal-50/70 dark:border-teal-900 dark:bg-teal-950/30"
                          : "border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <UserAvatar name={m.sender.name} src={m.sender.avatarUrl} size={28} />
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{m.sender.name}</p>
                      </div>
                      {m.forwardedFromMessageId ? (
                        <p className="mt-1 text-[10px] text-slate-500">{t("ecosystem.messages_forwarded")}</p>
                      ) : null}
                      {isCelePayDraftShareBody(m.body) ? (
                        <p className="mt-1 text-[10px] text-slate-500">{t("ecosystem.messages_share_draft_notice")}</p>
                      ) : null}
                      {isCeleYouCardShareBody(m.body) ? (
                        <p className="mt-1 text-[10px] text-slate-500">{t("ecosystem.messages_share_card_empty")}</p>
                      ) : null}
                      {m.replyToMessageId ? (
                        <p className="mt-1 text-[10px] text-slate-500">{t("ecosystem.messages_replying_to")}</p>
                      ) : null}
                      <p className="text-sm text-slate-800 mt-1 whitespace-pre-wrap dark:text-slate-100">
                        {m.deletedAt
                          ? t("ecosystem.messages_deleted")
                          : localizeVoiceMessageBody(m.body, t)}
                      </p>
                      {m.attachmentId && !m.deletedAt ? (
                        <div className="mt-2 space-y-1">
                          <a
                            href={`/api/v2/media/${encodeURIComponent(m.attachmentId)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#0B8A83] hover:underline"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            {t("ecosystem.messages_open_attachment")}
                          </a>
                          <a
                            href={`/api/v2/media/${encodeURIComponent(m.attachmentId)}?download=1`}
                            className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#0B8A83] hover:underline"
                          >
                            {t("ecosystem.messages_download")}
                          </a>
                          {m.attachmentMimeType?.startsWith("audio/") ? (
                            <VoiceAttachmentPlayer
                              src={`/api/v2/media/${encodeURIComponent(m.attachmentId)}`}
                              outgoing={Boolean(currentUserId && m.sender.id === currentUserId)}
                            />
                          ) : null}
                        </div>
                      ) : null}
                      {m.reactions?.some((r) => r.emoji === MESSAGE_PIN_EMOJI) ? (
                        <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700">
                          <Pin className="h-3 w-3" />
                          {t("ecosystem.messages_pin_message")}
                        </p>
                      ) : null}
                      {m.reactions?.some((r) => !RESERVED_MESSAGE_MARKS.has(r.emoji)) ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {Object.entries(
                            m.reactions
                              .filter((r) => !RESERVED_MESSAGE_MARKS.has(r.emoji))
                              .reduce<Record<string, number>>((acc, r) => {
                              acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
                              return acc;
                            }, {})
                          ).map(([emoji, count]) => (
                            <button
                              key={emoji}
                              type="button"
                              className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px]"
                              onClick={() => void reactTo(m.id, emoji)}
                            >
                              {emoji} {count}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        <span>{new Date(m.createdAt).toLocaleString(messageDateLocale(locale))}</span>
                        {m.clientStatus === "pending" ? (
                          <span className="font-semibold text-amber-600">· {t("ecosystem.messages_sending")}</span>
                        ) : null}
                        {m.clientStatus === "failed" ? (
                          <>
                            <span className="font-semibold text-red-600">· {t("ecosystem.messages_not_delivered")}</span>
                            <button
                              type="button"
                              className="font-semibold text-[#0B8A83]"
                              onClick={() => void retryFailedMessage(m)}
                            >
                              {t("ecosystem.messages_retry")}
                            </button>
                          </>
                        ) : null}
                        {m.editedAt ? <span>· {t("ecosystem.messages_edited")}</span> : null}
                        {!m.clientStatus && (m.deliveredAt || m.isRead) ? (
                          <span>· {m.isRead ? t("ecosystem.messages_read") : t("ecosystem.messages_delivered")}</span>
                        ) : null}
                        {!m.deletedAt ? (
                          <>
                            <button type="button" className="text-[#0B8A83]" onClick={() => setReplyToId(m.id)}>
                              {t("ecosystem.messages_reply_action")}
                            </button>
                            <button type="button" className="text-[#0B8A83]" onClick={() => setForwardMessageId(m.id)}>
                              {t("ecosystem.messages_forward")}
                            </button>
                            <button type="button" onClick={() => void reactTo(m.id, "👍")}>
                              👍
                            </button>
                            <button type="button" onClick={() => void reactTo(m.id, "❤️")}>
                              ❤️
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[#0B8A83]"
                              onClick={() => void reactTo(m.id, MESSAGE_STAR_EMOJI)}
                            >
                              <Star
                                className={`h-3 w-3 ${
                                  m.reactions?.some(
                                    (r) => r.emoji === MESSAGE_STAR_EMOJI && r.userId === currentUserId
                                  )
                                    ? "fill-current"
                                    : ""
                                }`}
                              />
                              {m.reactions?.some(
                                (r) => r.emoji === MESSAGE_STAR_EMOJI && r.userId === currentUserId
                              )
                                ? t("ecosystem.messages_unstar")
                                : t("ecosystem.messages_star")}
                            </button>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[#0B8A83]"
                              onClick={() => void reactTo(m.id, MESSAGE_PIN_EMOJI)}
                            >
                              <Pin className="h-3 w-3" />
                              {m.reactions?.some(
                                (r) => r.emoji === MESSAGE_PIN_EMOJI && r.userId === currentUserId
                              )
                                ? t("ecosystem.messages_unpin_message")
                                : t("ecosystem.messages_pin_message")}
                            </button>
                            <button type="button" onClick={() => void editMessage(m.id, m.body)}>
                              {t("ecosystem.messages_edit")}
                            </button>
                            <button type="button" onClick={() => void softDelete(m.id)}>
                              {t("ecosystem.messages_delete")}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                    );
                  })}
                </>
              ) : (
                <EcosystemEmptyState
                  title={t("ecosystem.messages_select")}
                  description={t("ecosystem.messages_select_hint")}
                  action={
                    <Button type="button" onClick={() => setComposeOpen(true)} className="min-h-[44px]">
                      <MessageSquarePlus className="h-4 w-4" />
                      {t("ecosystem.messages_new_conversation")}
                    </Button>
                  }
                />
              )}
            </div>
            {activeThread && (
              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {typingLabel ? <p className="text-[11px] text-teal-700">{typingLabel}</p> : null}
                {replyToId ? (
                  <div className="flex items-center justify-between rounded-lg bg-slate-100 px-2 py-1 text-[11px] dark:bg-slate-800">
                    <span>{t("ecosystem.messages_replying")}</span>
                    <button type="button" className="font-semibold text-[#0B8A83]" onClick={() => setReplyToId(null)}>
                      {t("ecosystem.messages_cancel")}
                    </button>
                  </div>
                ) : null}
                {uploadProgress !== null ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full bg-[#0B8A83]" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <span>{uploadProgress}%</span>
                    <button type="button" className="font-semibold text-red-600" onClick={cancelUpload}>
                      {t("ecosystem.messages_cancel")}
                    </button>
                  </div>
                ) : null}
                {pendingAttachmentId ? (
                  <p className="text-xs text-teal-700">
                    {t("ecosystem.messages_attachment_ready", { id: pendingAttachmentId.slice(0, 8) })}
                  </p>
                ) : null}
                {failedUpload && !uploading ? (
                  <button
                    type="button"
                    className="self-start text-xs font-semibold text-[#0B8A83]"
                    onClick={() => uploadAttachment(failedUpload.file, failedUpload.options)}
                  >
                    {t("ecosystem.messages_retry_upload")}
                  </button>
                ) : null}
                <div className="flex flex-col sm:flex-row gap-2">
                  <Textarea
                    value={reply}
                    onChange={(e) => {
                      setReply(e.target.value);
                      emitTyping();
                    }}
                    placeholder={t("ecosystem.messages_reply")}
                    rows={2}
                    className="resize-none flex-1 min-h-[44px]"
                  />
                  <div className="flex gap-2 sm:flex-col">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                      <Paperclip className="h-4 w-4" />
                      {uploading ? t("ecosystem.messages_uploading") : t("ecosystem.messages_attach")}
                      <input
                        type="file"
                        accept={[
                          "image/png",
                          "image/jpeg",
                          "image/webp",
                          "application/pdf",
                          ...(voiceEnabled ? voiceAllowedMimeTypes : []),
                          "video/mp4",
                          "video/webm",
                        ].join(",")}
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          if (file.type.startsWith("audio/") || /\.(webm|m4a|ogg|mp3)$/i.test(file.name)) {
                            if (!voiceEnabled) {
                              setActionNotice(t("ecosystem.messages_voice_unavailable"));
                              return;
                            }
                            void measureClientAudioDuration(file).then((duration) => {
                              if (duration == null) {
                                setActionNotice(t("ecosystem.messages_voice_duration_required"));
                                return;
                              }
                              void uploadAttachment(file, {
                                purpose: "voice",
                                durationSeconds: duration,
                              });
                            });
                            return;
                          }
                          void uploadAttachment(file);
                        }}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[44px]"
                      onClick={() => void openShareDrafts()}
                    >
                      {t("ecosystem.messages_share_draft")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-[44px]"
                      onClick={() => void openShareCards()}
                    >
                      {t("ecosystem.messages_share_card")}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void sendReply()}
                      disabled={sending || uploading || (!reply.trim() && !pendingAttachmentId && !pendingVoiceFile)}
                      className="shrink-0 min-h-[44px] w-full sm:w-auto"
                    >
                      <Send className="h-4 w-4" />
                      <span className="sm:hidden ml-2">{t("ecosystem.messages_send")}</span>
                    </Button>
                  </div>
                </div>
                {activeThread ? (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>{t("ecosystem.messages_disappear")}</span>
                    {(
                      [
                        [0, "Off"],
                        [3600, "1h"],
                        [86400, "1d"],
                        [604800, "7d"],
                      ] as const
                    ).map(([seconds, label]) => (
                      <button
                        key={seconds}
                        type="button"
                        className={`min-h-11 rounded-full border px-3 ${
                          disappearSeconds === seconds
                            ? "border-[#0B8A83] bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-100"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                        onClick={() => void setDisappear(seconds)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                ) : null}
                {activeThread ? (
                  <CelePocketContextDock product="celeme" contextLabel="this conversation" />
                ) : null}
                {voiceEnabled ? (
                <CeleMeVoiceRecorder
                  key={`${activeThread}:${composerEpoch}`}
                  disabled={uploading || !activeThread}
                  maxDurationSeconds={voiceMaxDuration}
                  maxBytes={voiceMaxBytes}
                  allowedMimeTypes={voiceAllowedMimeTypes}
                  onPreviewReady={(file, durationSeconds) => {
                    setPendingVoiceFile(file);
                    setPendingVoiceDuration(durationSeconds);
                    setPendingAttachmentId(null);
                    setFailedUpload(null);
                  }}
                  onCleared={() => {
                    setPendingVoiceFile(null);
                    setPendingVoiceDuration(null);
                    setPendingAttachmentId(null);
                    setFailedUpload(null);
                  }}
                />
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <EcosystemBottomSheet
        open={groupSheetOpen}
        onClose={() => setGroupSheetOpen(false)}
        title={t("ecosystem.messages_create_group_title")}
        description={t("ecosystem.messages_create_group_hint")}
      >
        <div className="space-y-3">
          <Input
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder={t("ecosystem.messages_group_name")}
            className="min-h-[44px]"
          />
          <Input
            value={newGroupEventId}
            onChange={(e) => setNewGroupEventId(e.target.value)}
            placeholder={t("ecosystem.messages_event_id")}
            className="min-h-[44px]"
          />
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={sending || newGroupName.trim().length < 2}
            onClick={() => void createGroup()}
          >
            <Users className="h-4 w-4" />
            {t("ecosystem.messages_create_group_action")}
          </Button>
        </div>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title={t("ecosystem.messages_gallery_title")}
        description={t("ecosystem.messages_gallery_hint")}
      >
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {galleryTotal === 0 ? (
            <p className="text-sm text-slate-500">{t("ecosystem.messages_gallery_empty")}</p>
          ) : galleryItems.length === 0 ? (
            <p className="text-sm text-slate-500">{t("ecosystem.messages_gallery_page_empty")}</p>
          ) : (
            galleryItems.map((item) => (
              <a
                key={item.messageId}
                href={`/api/v2/media/${encodeURIComponent(item.attachmentId)}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 px-3 text-sm"
              >
                <span className="font-mono text-xs">{item.attachmentId.slice(0, 10)}…</span>
                <span className="text-[10px] text-slate-500">{new Date(item.createdAt).toLocaleDateString()}</span>
              </a>
            ))
          )}
        </div>
        {galleryPages > 1 ? (
          <p className="mt-3 flex items-center gap-3 text-xs text-slate-500">
            <span>
              {t("ecosystem.messages_page_of", { page: String(galleryPage), pages: String(galleryPages) })}
            </span>
            <button
              type="button"
              className="font-semibold text-[#0B8A83] disabled:opacity-40"
              disabled={galleryPage <= 1}
              onClick={() => void openGallery(galleryPage - 1)}
            >
              {t("ecosystem.messages_previous")}
            </button>
            <button
              type="button"
              className="font-semibold text-[#0B8A83] disabled:opacity-40"
              disabled={galleryPage >= galleryPages}
              onClick={() => void openGallery(galleryPage + 1)}
            >
              {t("ecosystem.messages_next")}
            </button>
          </p>
        ) : null}
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={groupAdminOpen}
        onClose={() => setGroupAdminOpen(false)}
        title={t("ecosystem.messages_group_admin_title")}
        description={t("ecosystem.messages_group_admin_hint")}
      >
        <div className="space-y-3">
          {contacts.length > 0 ? (
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {contacts.map((c) => (
                <li key={c.connectionId}>
                  <button
                    type="button"
                    className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-slate-200 px-3 text-left text-sm"
                    onClick={() => setAddMemberUserId(c.userId)}
                  >
                    <span className="font-medium">{c.displayName}</span>
                    <span className="text-[10px] text-slate-500">{c.userId.slice(0, 10)}…</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">{t("ecosystem.messages_no_contacts")}</p>
          )}
          <Input
            value={addMemberUserId}
            onChange={(e) => setAddMemberUserId(e.target.value)}
            placeholder={t("ecosystem.messages_member_id")}
            className="min-h-[44px]"
          />
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={!addMemberUserId.trim()}
            onClick={() => void addGroupMember()}
          >
            {t("ecosystem.messages_add_member")}
          </Button>
        </div>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={shareDraftOpen}
        onClose={() => setShareDraftOpen(false)}
        title={t("ecosystem.messages_share_draft_title")}
      >
        {shareDrafts.length === 0 ? (
          <p className="text-sm text-slate-500">{t("ecosystem.messages_share_draft_empty")}</p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {shareDrafts.map((draft) => (
              <li key={draft.id}>
                <button
                  type="button"
                  className="flex min-h-[44px] w-full flex-col items-start rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900"
                  onClick={() => void shareCelePayDraft(draft.id)}
                >
                  <span className="font-medium">{draft.namespace}</span>
                  <span className="text-xs text-slate-500">
                    {draft.amountMinor == null ? "—" : `${(draft.amountMinor / 100).toFixed(2)} ${draft.currency}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">{t("ecosystem.messages_share_draft_notice")}</p>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={shareCardOpen}
        onClose={() => setShareCardOpen(false)}
        title={t("ecosystem.messages_share_card")}
      >
        {shareCards.length === 0 ? (
          <p className="text-sm text-slate-500">{t("ecosystem.messages_share_card_empty")}</p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto">
            {shareCards.map((card) => (
              <li key={card.id}>
                <button
                  type="button"
                  className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900"
                  onClick={() => void shareCeleYouCard(card.id)}
                >
                  {card.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={Boolean(forwardMessageId)}
        onClose={() => setForwardMessageId(null)}
        title={t("ecosystem.messages_forward_to")}
      >
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {threads.map((thread) => (
            <li key={thread.threadId}>
              <button
                type="button"
                className="flex min-h-[44px] w-full items-center rounded-xl px-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900"
                onClick={() => void forwardMessage(thread.threadId)}
              >
                {thread.threadId.startsWith("group:")
                  ? groups.find((g) => g.threadId === thread.threadId)?.name ?? thread.subject ?? t("ecosystem.messages_group")
                  : thread.vendorName ?? thread.otherParty.name}
              </button>
            </li>
          ))}
        </ul>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={t("ecosystem.messages_compose_title")}
        description={t("ecosystem.messages_compose_hint")}
      >
        <div className="space-y-3">
          {contacts.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{t("ecosystem.messages_your_contacts")}</p>
              <ul className="max-h-36 space-y-1 overflow-y-auto">
                {contacts.map((c) => (
                  <li key={c.connectionId}>
                    <button
                      type="button"
                      onClick={() =>
                        setComposeRecipient({
                          userId: c.userId,
                          displayName: c.displayName,
                          handle: c.handle || c.userId.slice(0, 8),
                          title: c.title,
                          company: c.company,
                          profileUrl: c.handle ? `/u/${c.handle}` : "/dashboard/messages",
                          messagingPolicy: "CONNECTIONS_ONLY",
                        })
                      }
                      className="flex w-full min-h-[44px] items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <span className="font-medium text-slate-900">{c.displayName}</span>
                      <span className="text-[10px] text-slate-500">{c.handle ? `@${c.handle}` : t("ecosystem.messages_connected")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={discoverQuery}
              onChange={(e) => setDiscoverQuery(e.target.value)}
              placeholder={t("ecosystem.messages_discover_placeholder")}
              className="min-h-[44px] pl-9"
            />
          </div>
          {discovering ? <p className="text-xs text-slate-500">{t("ecosystem.messages_searching")}</p> : null}
          <ul className="max-h-48 space-y-1 overflow-y-auto">
            {discoverHits.map((person) => (
              <li key={person.userId}>
                <button
                  type="button"
                  onClick={() => setComposeRecipient(person)}
                  className={`flex w-full min-h-[48px] items-start justify-between gap-2 rounded-xl border px-3 py-2 text-left ${
                    composeRecipient?.userId === person.userId
                      ? "border-teal-300 bg-teal-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">{person.displayName}</span>
                    <span className="block text-xs text-slate-500">
                      @{person.handle}
                      {person.title ? ` · ${person.title}` : ""}
                    </span>
                  </span>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    {person.messagingPolicy === "EVERYONE"
                      ? t("ecosystem.messages_open_policy")
                      : t("ecosystem.messages_request_policy")}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
          {composeRecipient ? (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-medium text-slate-900">
                {t("ecosystem.messages_compose_to", {
                  name: composeRecipient.displayName,
                  handle: composeRecipient.handle,
                })}
              </p>
              <Textarea
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                placeholder={t("ecosystem.messages_first_message")}
                rows={3}
                className="min-h-[88px]"
              />
              <Button
                type="button"
                disabled={sending || !composeBody.trim()}
                onClick={() => void startConversation()}
                className="min-h-[44px] w-full"
              >
                <Send className="h-4 w-4" />
                {t("ecosystem.messages_send_message")}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {t("ecosystem.messages_compose_select")}
            </p>
          )}
        </div>
      </EcosystemBottomSheet>
    </div>
  );
}
