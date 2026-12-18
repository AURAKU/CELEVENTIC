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
  Mic,
  MessageSquarePlus,
  Paperclip,
  Phone,
  Pin,
  Search,
  Send,
  ShieldBan,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import {
  EcosystemBottomSheet,
  EcosystemEmptyState,
} from "@/components/ecosystem/ecosystem-primitives";
import { useCeleMeRealtime } from "@/hooks/use-celeme-realtime";
import { VoiceAttachmentPlayer } from "@/components/messages/voice-attachment-player";
import { CeleMeCallPanel } from "@/components/messages/celeme-call-panel";
import { UserAvatar } from "@/components/ui/user-avatar";
import { isCelePayDraftShareBody } from "@/lib/celeme/celepay-draft-share";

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

export function MessagesClient() {
  const { t } = useLocale();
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
  const [groups, setGroups] = useState<Array<{ id: string; name: string; threadId: string; role: string }>>([]);
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [groupAdminOpen, setGroupAdminOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [addMemberUserId, setAddMemberUserId] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveform, setWaveform] = useState<number[]>(() => Array.from({ length: 24 }, () => 4));
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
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
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecondsRef = useRef(0);
  const uploadXhrRef = useRef<XMLHttpRequest | null>(null);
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
    if (evt.eventType.startsWith("celeme.call.")) {
      void loadThreads();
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
          setReturnError(data.reason ?? "This CeleYou profile message link has expired.");
        }
      })
      .catch(() => {
        if (!cancelled) setReturnError("Unable to verify CeleYou profile message request.");
      });
    return () => {
      cancelled = true;
    };
  }, [celeMeReturnToken]);

  useEffect(() => {
    if (activeThread) void loadThread(activeThread, 1, false);
  }, [activeThread, loadThread]);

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

  function uploadAttachment(file: File) {
    setUploading(true);
    setUploadProgress(0);
    setActionNotice(null);
    const form = new FormData();
    form.set("file", file);
    if (activeThread) form.set("threadId", activeThread);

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
          setActionNotice(d.error || "Attachment upload failed");
          setPendingAttachmentId(null);
          return;
        }
        setPendingAttachmentId(d.data.id);
        if (d.data.scanStatus === "PENDING_SCAN") {
          setActionNotice("Attachment uploaded and awaiting security screening before delivery.");
        }
      } catch {
        setActionNotice("Upload response invalid");
      }
    };
    xhr.onerror = () => {
      uploadXhrRef.current = null;
      setUploading(false);
      setUploadProgress(null);
      setActionNotice("Network error uploading attachment");
    };
    xhr.onabort = () => {
      uploadXhrRef.current = null;
      setUploading(false);
      setUploadProgress(null);
      setActionNotice("Upload cancelled");
    };
    xhr.send(form);
  }

  function cancelUpload() {
    uploadXhrRef.current?.abort();
  }

  async function sendReply() {
    if (!activeThread || (!reply.trim() && !pendingAttachmentId)) return;
    const bodyText = reply.trim() || "(attachment)";
    const optimisticId = `pending:${Date.now()}`;
    const optimistic: MessageRow = {
      id: optimisticId,
      body: bodyText,
      createdAt: new Date().toISOString(),
      attachmentId: pendingAttachmentId,
      replyToMessageId: replyToId,
      clientStatus: "pending",
      sender: { id: "me", name: "You", role: "USER" },
    };
    setMessages((prev) => [...prev, optimistic]);
    setReply("");
    const attachmentSnapshot = pendingAttachmentId;
    const replySnapshot = replyToId;
    setPendingAttachmentId(null);
    setReplyToId(null);
    setSending(true);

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
              }
            : {
                body: bodyText,
                threadId: activeThread,
                recipientId: active?.otherParty.id,
                attachmentId: attachmentSnapshot ?? undefined,
                replyToMessageId: replySnapshot ?? undefined,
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
        setActionNotice(d.error || "Unable to send message.");
      }
    } catch {
      setSending(false);
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, clientStatus: "failed" as const } : m))
      );
      setActionNotice("Network error — message not delivered.");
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
          setPeerPresence(ageMs < 90_000 ? "Online" : `Last seen ${new Date(d.data.lastSeenAt).toLocaleString()}`);
        } else {
          setPeerPresence(null);
        }
      })
      .catch(() => setPeerPresence(null));
    void fetch("/api/messages/presence", { method: "POST" }).catch(() => undefined);
  }, [activeThread, threads]);

  async function reactTo(messageId: string, emoji: string) {
    const res = await fetch("/api/messages/react", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, emoji }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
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
        ? `Conversation ${patch.pinned ? "pinned" : patch.muted ? "muted" : patch.archived ? "archived" : "updated"}.`
        : "Unable to update conversation preferences."
    );
  }

  async function softDelete(messageId: string) {
    if (!window.confirm("Delete this message for everyone in the thread?")) return;
    const res = await fetch("/api/messages/message", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
    else setActionNotice("Only the sender can delete within policy.");
  }

  async function openShareDrafts() {
    if (!activeThread) return;
    setShareDraftOpen(true);
    const res = await fetch("/api/v2/celepay/intents?status=DRAFT&page=1");
    const d = await res.json().catch(() => ({}));
    const intents = Array.isArray(d?.data?.intents) ? d.data.intents : [];
    setShareDrafts(intents);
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
      setActionNotice(d.error || t("ecosystem.messages_share_draft_failed"));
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
      setActionNotice(d.error || t("ecosystem.messages_forward_failed"));
      return;
    }
    setForwardMessageId(null);
    if (targetThreadId === activeThread) await loadThread(targetThreadId, 1, false);
    await loadThreads();
  }

  async function editMessage(messageId: string, current: string) {
    const next = window.prompt("Edit message (15-minute window)", current);
    if (!next || !next.trim() || next.trim() === current) return;
    const res = await fetch("/api/messages/message", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, body: next.trim() }),
    });
    if (res.ok && activeThread) await loadThread(activeThread, 1, false);
    else {
      const d = await res.json().catch(() => ({}));
      setActionNotice(d.error || "Edit failed");
    }
  }

  async function createGroup() {
    if (newGroupName.trim().length < 2) return;
    setSending(true);
    const res = await fetch("/api/messages/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newGroupName.trim(), memberIds: [] }),
    });
    const d = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) {
      setActionNotice(d.error || "Unable to create group");
      return;
    }
    setGroupSheetOpen(false);
    setNewGroupName("");
    setGroups((prev) => [
      { id: d.data.id, name: d.data.name, threadId: d.data.threadId, role: "OWNER" },
      ...prev,
    ]);
    setActiveThread(d.data.threadId);
    setActionNotice(`Group “${d.data.name}” created. Add members from conversation admin.`);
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
      setActionNotice("Member added to group.");
      setAddMemberUserId("");
      setGroupAdminOpen(false);
    } else {
      setActionNotice(d.error || "Unable to add member (owner/admin only).");
    }
  }

  async function startVoiceNote() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setActionNotice("Voice notes require a browser with microphone support.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks: BlobPart[] = [];
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
        stream.getTracks().forEach((t) => t.stop());
        void audioCtx.close();
        setRecording(false);
        const duration = recordSecondsRef.current;
        recordSecondsRef.current = 0;
        setRecordSeconds(0);
        const blob = new Blob(chunks, { type: mime });
        if (blob.size < 200) {
          setActionNotice("Recording too short — hold a moment longer.");
          return;
        }
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: mime });
        setActionNotice(`Voice note · ${duration}s — uploading…`);
        uploadAttachment(file);
      };
      (window as unknown as { __celemeRecorder?: MediaRecorder }).__celemeRecorder = recorder;
      recorder.start(250);
      setRecording(true);
      recordSecondsRef.current = 0;
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        analyser.getByteFrequencyData(data);
        const bars = Array.from({ length: 24 }, (_, i) => {
          const v = data[i % data.length] ?? 0;
          return Math.max(3, Math.round((v / 255) * 28));
        });
        setWaveform(bars);
      }, 200);
      setActionNotice("Recording voice note… tap Stop when finished.");
    } catch {
      setActionNotice("Microphone permission denied.");
    }
  }

  function stopVoiceNote() {
    const recorder = (window as unknown as { __celemeRecorder?: MediaRecorder }).__celemeRecorder;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setRecording(false);
  }

  async function leaveActiveGroup() {
    if (!activeThread?.startsWith("group:")) return;
    if (!window.confirm("Leave this group? You will stop receiving new messages.")) return;
    const groupId = activeThread.slice("group:".length);
    const res = await fetch("/api/messages/groups", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ groupId, action: "leave" }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setActionNotice(d.error || "Unable to leave group");
      return;
    }
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
    setActiveThread(null);
    await loadThreads();
    setActionNotice("You left the group.");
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
      setActionNotice(d.error || "Unable to load media gallery");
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
      setActionNotice(d.error || "Unable to start conversation.");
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
    if (!peer || !window.confirm(`Block ${peer.name}? They will not be able to message you.`)) return;
    const res = await fetch("/api/messages/block", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: peer.id }),
    });
    setActionNotice(res.ok ? `${peer.name} blocked.` : "Unable to block this user.");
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
        details: "Reported from CeleMe conversation",
      }),
    });
    setActionNotice(res.ok ? "Report submitted for review." : "Unable to submit report.");
  }

  if (loading) {
    return <p className="text-slate-700 dark:text-slate-200 py-12 text-center">{t("ecosystem.messages_loading")}</p>;
  }

  const activeMeta = threads.find((t) => t.threadId === activeThread);

  return (
    <div className={`space-y-4 ${activeThread ? "max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:bg-white max-lg:p-3 max-lg:dark:bg-slate-950" : ""}`}>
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
                CeleYou handoff — {returnTarget.recipientDisplayName} (@{returnTarget.recipientHandle})
              </p>
              <p className="text-xs text-teal-800">
                {returnTarget.mode === "direct" ? "Direct conversation" : "Message request"} · privacy{" "}
                <code>{returnTarget.messagingPolicy}</code>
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

      <div className={`grid grid-cols-1 lg:grid-cols-5 gap-4 min-h-0 lg:min-h-[28rem] ${activeThread ? "max-lg:h-[calc(100dvh-1.5rem)] max-lg:grid-rows-1" : ""}`}>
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
                threads.map((t) => (
                  <button
                    key={t.threadId}
                    type="button"
                    onClick={() => setActiveThread(t.threadId)}
                    className={`w-full text-left p-4 hover:bg-slate-50 transition-colors touch-manipulation min-h-[44px] dark:hover:bg-slate-900 ${
                      activeThread === t.threadId ? "bg-brand-50/50 dark:bg-teal-950/30" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <UserAvatar
                        name={
                          t.threadId.startsWith("group:")
                            ? groups.find((g) => g.threadId === t.threadId)?.name ?? t.subject ?? "Group"
                            : t.vendorName ?? t.otherParty.name
                        }
                        src={t.threadId.startsWith("group:") ? null : t.otherParty.avatarUrl}
                        size={40}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between gap-2">
                          <p className="font-medium text-sm text-slate-900 truncate dark:text-slate-100">
                            {t.threadId.startsWith("group:")
                              ? groups.find((g) => g.threadId === t.threadId)?.name ??
                                t.subject ??
                                "Group"
                              : t.vendorName ?? t.otherParty.name}
                          </p>
                          {t.unread > 0 && <Badge variant="secondary">{t.unread}</Badge>}
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{t.lastMessage}</p>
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
                      "Group"
                    : activeMeta?.subject ?? activeMeta?.otherParty.name ?? "Conversation"
                  : t("ecosystem.messages_select")}
              </span>
              {peerPresence ? (
                <span className="hidden text-[10px] font-medium text-teal-700 sm:inline">{peerPresence}</span>
              ) : null}
              {activeThread ? (
                <span className="flex flex-wrap items-center justify-end gap-1">
                  <Button type="button" size="sm" variant="ghost" title="Pin" onClick={() => void setThreadPref({ pinned: true })}>
                    <Pin className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" title="Mute" onClick={() => void setThreadPref({ muted: true })}>
                    <BellOff className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" size="sm" variant="ghost" title="Archive" onClick={() => void setThreadPref({ archived: true })}>
                    <Archive className="h-3.5 w-3.5" />
                  </Button>
                  <CeleMeCallPanel
                    threadId={activeThread}
                    recipientId={
                      activeThread?.startsWith("group:")
                        ? null
                        : threads.find((thread) => thread.threadId === activeThread)?.otherParty.id ?? null
                    }
                    labels={{
                      audio: t("ecosystem.messages_call_audio"),
                      video: t("ecosystem.messages_call_video"),
                      accept: t("ecosystem.messages_call_accept"),
                      reject: t("ecosystem.messages_call_reject"),
                      hangup: t("ecosystem.messages_call_hangup"),
                      mute: t("ecosystem.messages_call_mute"),
                      camera: t("ecosystem.messages_call_camera"),
                      unavailable: t("ecosystem.messages_calls_unavailable"),
                      history: t("ecosystem.messages_call_history"),
                    }}
                  />
                  <Button type="button" size="sm" variant="ghost" title="Media gallery" onClick={() => void openGallery()}>
                    Gallery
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
                        Members
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => void leaveActiveGroup()}>
                        Leave
                      </Button>
                    </>
                  ) : null}
                  {activeMeta && !activeThread.startsWith("group:") ? (
                    <>
                      <Button type="button" size="sm" variant="outline" onClick={() => void reportActivePeer()}>
                        <Flag className="h-3.5 w-3.5" />
                        Report
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => void blockActivePeer()}>
                        <ShieldBan className="h-3.5 w-3.5" />
                        Block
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
                      placeholder="Search in conversation"
                      className="min-h-[40px] text-sm"
                      aria-label="Search in conversation"
                    />
                    {searchHits.length > 0 ? (
                      <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 text-[11px] dark:border-slate-700 dark:bg-slate-900">
                        {searchHits.map((h) => (
                          <li key={h.id} className="line-clamp-2">
                            <span className="font-semibold">{h.sender.name}: </span>
                            {h.body}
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
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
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
                      {m.replyToMessageId ? (
                        <p className="mt-1 text-[10px] text-slate-500">Replying to a message</p>
                      ) : null}
                      <p className="text-sm text-slate-800 mt-1 whitespace-pre-wrap dark:text-slate-100">
                        {m.deletedAt ? t("ecosystem.messages_deleted") : m.body}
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
                            Open secure attachment
                          </a>
                          <VoiceAttachmentPlayer
                            src={`/api/v2/media/${encodeURIComponent(m.attachmentId)}`}
                          />
                        </div>
                      ) : null}
                      {m.reactions && m.reactions.length > 0 ? (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {Object.entries(
                            m.reactions.reduce<Record<string, number>>((acc, r) => {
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
                        <span>{new Date(m.createdAt).toLocaleString()}</span>
                        {m.clientStatus === "pending" ? (
                          <span className="font-semibold text-amber-600">· Sending…</span>
                        ) : null}
                        {m.clientStatus === "failed" ? (
                          <span className="font-semibold text-red-600">· Not delivered</span>
                        ) : null}
                        {m.editedAt ? <span>· edited</span> : null}
                        {!m.clientStatus && (m.deliveredAt || m.isRead) ? (
                          <span>· {m.isRead ? "Read" : "Delivered"}</span>
                        ) : null}
                        {!m.deletedAt ? (
                          <>
                            <button type="button" className="text-[#0B8A83]" onClick={() => setReplyToId(m.id)}>
                              Reply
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
                            <button type="button" onClick={() => void editMessage(m.id, m.body)}>
                              Edit
                            </button>
                            <button type="button" onClick={() => void softDelete(m.id)}>
                              Delete
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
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
                    <span>Replying to message…</span>
                    <button type="button" className="font-semibold text-[#0B8A83]" onClick={() => setReplyToId(null)}>
                      Cancel
                    </button>
                  </div>
                ) : null}
                {recording ? (
                  <div className="flex items-end gap-1 rounded-xl bg-red-50 px-3 py-2 dark:bg-red-950/30">
                    <span className="mr-2 text-xs font-semibold text-red-700">{recordSeconds}s</span>
                    {waveform.map((h, i) => (
                      <span
                        key={i}
                        className="w-1 rounded-full bg-red-500/80"
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </div>
                ) : null}
                {uploadProgress !== null ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full bg-[#0B8A83]" style={{ width: `${uploadProgress}%` }} />
                    </div>
                    <span>{uploadProgress}%</span>
                    <button type="button" className="font-semibold text-red-600" onClick={cancelUpload}>
                      Cancel
                    </button>
                  </div>
                ) : null}
                {pendingAttachmentId ? (
                  <p className="text-xs text-teal-700">Attachment ready · {pendingAttachmentId.slice(0, 8)}…</p>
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
                      {uploading ? "Uploading…" : "Attach"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf,audio/webm,audio/mpeg,audio/mp4,audio/ogg,video/mp4,video/webm"
                        className="sr-only"
                        disabled={uploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadAttachment(file);
                          e.target.value = "";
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
                      onClick={() => (recording ? stopVoiceNote() : void startVoiceNote())}
                    >
                      <Mic className={`h-4 w-4 ${recording ? "text-red-600" : ""}`} />
                      {recording ? "Stop" : "Voice"}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void sendReply()}
                      disabled={sending || uploading || (!reply.trim() && !pendingAttachmentId)}
                      className="shrink-0 min-h-[44px] w-full sm:w-auto"
                    >
                      <Send className="h-4 w-4" />
                      <span className="sm:hidden ml-2">Send</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <EcosystemBottomSheet
        open={groupSheetOpen}
        onClose={() => setGroupSheetOpen(false)}
        title="Create CeleMe group"
        description="Group chats use the same durable messaging bus. Add members after creation (owner/admin)."
      >
        <div className="space-y-3">
          <Input
            value={newGroupName}
            onChange={(e) => setNewGroupName(e.target.value)}
            placeholder="Group name"
            className="min-h-[44px]"
          />
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={sending || newGroupName.trim().length < 2}
            onClick={() => void createGroup()}
          >
            <Users className="h-4 w-4" />
            Create group
          </Button>
        </div>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        title="Conversation media"
        description="Attachments shared in this thread — participant access only."
      >
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {galleryTotal === 0 ? (
            <p className="text-sm text-slate-500">No media in this conversation yet.</p>
          ) : galleryItems.length === 0 ? (
            <p className="text-sm text-slate-500">No media on this page.</p>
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
              Page {galleryPage} of {galleryPages}
            </span>
            <button
              type="button"
              className="font-semibold text-[#0B8A83] disabled:opacity-40"
              disabled={galleryPage <= 1}
              onClick={() => void openGallery(galleryPage - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="font-semibold text-[#0B8A83] disabled:opacity-40"
              disabled={galleryPage >= galleryPages}
              onClick={() => void openGallery(galleryPage + 1)}
            >
              Next
            </button>
          </p>
        ) : null}
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={groupAdminOpen}
        onClose={() => setGroupAdminOpen(false)}
        title="Group administration"
        description="Owners and admins can add members by Celeventic user id from an existing contact."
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
            <p className="text-xs text-slate-500">No SmartCard contacts yet — paste a user id below.</p>
          )}
          <Input
            value={addMemberUserId}
            onChange={(e) => setAddMemberUserId(e.target.value)}
            placeholder="Member user id"
            className="min-h-[44px]"
          />
          <Button
            type="button"
            className="min-h-[44px] w-full"
            disabled={!addMemberUserId.trim()}
            onClick={() => void addGroupMember()}
          >
            Add member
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
                  ? groups.find((g) => g.threadId === thread.threadId)?.name ?? thread.subject ?? "Group"
                  : thread.vendorName ?? thread.otherParty.name}
              </button>
            </li>
          ))}
        </ul>
      </EcosystemBottomSheet>

      <EcosystemBottomSheet
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title="New CeleMe conversation"
        description="Find people with published, discoverable CeleYou profiles. Email and phone are never searched."
      >
        <div className="space-y-3">
          {contacts.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Your contacts</p>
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
                      <span className="text-[10px] text-slate-500">{c.handle ? `@${c.handle}` : "Connected"}</span>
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
              placeholder="Search by name, @handle or company"
              className="min-h-[44px] pl-9"
            />
          </div>
          {discovering ? <p className="text-xs text-slate-500">Searching…</p> : null}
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
                    {person.messagingPolicy === "EVERYONE" ? "Open" : "Request"}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
          {composeRecipient ? (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <p className="text-sm font-medium text-slate-900">
                To: {composeRecipient.displayName} (@{composeRecipient.handle})
              </p>
              <Textarea
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                placeholder="Write your first message…"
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
                Send message
              </Button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Select a person above to compose. Existing event and vendor threads remain in your inbox.
            </p>
          )}
        </div>
      </EcosystemBottomSheet>
    </div>
  );
}
