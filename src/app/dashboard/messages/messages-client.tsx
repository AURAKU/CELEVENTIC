"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  ChevronLeft,
  Flag,
  MessageSquarePlus,
  Paperclip,
  Search,
  Send,
  ShieldBan,
  ShieldCheck,
} from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";
import {
  EcosystemBottomSheet,
  EcosystemEmptyState,
} from "@/components/ecosystem/ecosystem-primitives";

interface ThreadRow {
  threadId: string;
  leadId: string | null;
  subject: string | null;
  lastMessage: string;
  lastAt: string;
  unread: number;
  otherParty: { id: string; name: string; role: string };
  vendorName?: string;
}

interface MessageRow {
  id: string;
  body: string;
  createdAt: string;
  attachmentId?: string | null;
  sender: { id: string; name: string; role: string };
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
  const [actionNotice, setActionNotice] = useState<string | null>(null);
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
  }, []);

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

  async function uploadAttachment(file: File) {
    setUploading(true);
    setActionNotice(null);
    try {
      const form = new FormData();
      form.set("file", file);
      if (activeThread) form.set("threadId", activeThread);
      const res = await fetch("/api/v2/media/upload", { method: "POST", body: form });
      const d = await res.json();
      if (!res.ok || !d.success) {
        setActionNotice(d.error || "Attachment upload failed");
        setPendingAttachmentId(null);
        return;
      }
      setPendingAttachmentId(d.data.id);
      if (d.data.scanStatus === "PENDING_SCAN") {
        setActionNotice("Attachment uploaded and awaiting security screening before delivery.");
      }
    } catch {
      setActionNotice("Network error uploading attachment");
    } finally {
      setUploading(false);
    }
  }

  async function sendReply() {
    if (!activeThread || (!reply.trim() && !pendingAttachmentId)) return;
    setSending(true);
    const active = threads.find((t) => t.threadId === activeThread);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        active?.leadId
          ? { body: reply.trim() || "(attachment)", leadId: active.leadId, attachmentId: pendingAttachmentId ?? undefined }
          : {
              body: reply.trim() || "(attachment)",
              threadId: activeThread,
              recipientId: active?.otherParty.id,
              attachmentId: pendingAttachmentId ?? undefined,
            }
      ),
    });
    setSending(false);
    if (res.ok) {
      setReply("");
      setPendingAttachmentId(null);
      await loadThread(activeThread, 1, false);
      await loadThreads();
    } else {
      const d = await res.json().catch(() => ({}));
      setActionNotice(d.error || "Unable to send message.");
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
    return <p className="text-slate-500 py-12 text-center">Loading CeleMe…</p>;
  }

  const activeMeta = threads.find((t) => t.threadId === activeThread);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-slate-900 dark:text-white">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200/70">
              <EcosystemProductIcon iconId="celeme-bubble" size={20} />
            </span>
            <span>CeleMe</span>
            <Badge variant="secondary" className="text-[11px] font-medium">
              Messages
            </Badge>
          </h1>
          <p className="page-subtitle">
            Personal, event and vendor conversations — start new chats with discoverable Celeventic people
          </p>
        </div>
        <Button
          type="button"
          className="min-h-[44px]"
          onClick={() => {
            setComposeOpen(true);
            setActionNotice(null);
          }}
        >
          <MessageSquarePlus className="h-4 w-4" />
          New conversation
        </Button>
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

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 min-h-0 lg:min-h-[28rem]">
        <Card
          className={`lg:col-span-2 flex flex-col min-h-0 ${
            activeThread ? "hidden lg:flex" : "flex"
          }`}
        >
          <CardHeader className="pb-2 space-y-3">
            <CardTitle className="text-base">Inbox</CardTitle>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={inboxQuery}
                onChange={(e) => {
                  setInboxQuery(e.target.value);
                  setThreadPage(1);
                }}
                placeholder="Search conversations"
                className="min-h-[44px] pl-9"
                aria-label="Search conversations"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 flex flex-col min-h-0">
            <div className="divide-y max-h-[70vh] lg:max-h-[32rem] overflow-y-auto flex-1">
              {threads.length === 0 ? (
                <div className="p-4">
                  <EcosystemEmptyState
                    title={debouncedQuery ? "No matching conversations" : "No conversations yet"}
                    description={
                      debouncedQuery
                        ? "Try another name or message snippet."
                        : "Start a conversation with someone on Celeventic, or reply when they message you."
                    }
                    action={
                      <Button type="button" onClick={() => setComposeOpen(true)} className="min-h-[44px]">
                        <MessageSquarePlus className="h-4 w-4" />
                        New conversation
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
                    <div className="flex justify-between gap-2">
                      <p className="font-medium text-sm text-slate-900 truncate dark:text-slate-100">
                        {t.vendorName ?? t.otherParty.name}
                      </p>
                      {t.unread > 0 && <Badge variant="secondary">{t.unread}</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{t.lastMessage}</p>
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
          className={`lg:col-span-3 flex flex-col min-h-[70vh] lg:min-h-0 ${
            activeThread ? "flex" : "hidden lg:flex"
          }`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              {activeThread ? (
                <button
                  type="button"
                  className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 touch-manipulation"
                  aria-label="Back to inbox"
                  onClick={() => setActiveThread(null)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : null}
              <span className="truncate flex-1">
                {activeThread
                  ? activeMeta?.subject ?? activeMeta?.otherParty.name ?? "Conversation"
                  : "Select a conversation"}
              </span>
              {activeThread && activeMeta ? (
                <span className="hidden sm:flex items-center gap-1">
                  <Button type="button" size="sm" variant="outline" onClick={() => void reportActivePeer()}>
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void blockActivePeer()}>
                    <ShieldBan className="h-3.5 w-3.5" />
                    Block
                  </Button>
                </span>
              ) : null}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-3 min-h-[24rem]">
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {activeThread ? (
                <>
                  {msgHasMore && (
                    <div className="flex justify-center pb-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={loadingOlder}
                        onClick={() => void loadThread(activeThread, msgPage + 1, true)}
                      >
                        {loadingOlder ? "Loading…" : "Load older messages"}
                      </Button>
                    </div>
                  )}
                  {messages.map((m) => (
                    <div key={m.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{m.sender.name}</p>
                      <p className="text-sm text-slate-800 mt-1 whitespace-pre-wrap dark:text-slate-100">{m.body}</p>
                      {m.attachmentId ? (
                        <a
                          href={`/api/v2/media/${encodeURIComponent(m.attachmentId)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#0B8A83] hover:underline"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          Open secure attachment
                        </a>
                      ) : null}
                      <p className="text-[10px] text-slate-400 mt-1">
                        {new Date(m.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </>
              ) : (
                <EcosystemEmptyState
                  title="Choose a conversation"
                  description="Select a thread from your inbox, or start a new CeleMe conversation."
                  action={
                    <Button type="button" onClick={() => setComposeOpen(true)} className="min-h-[44px]">
                      <MessageSquarePlus className="h-4 w-4" />
                      New conversation
                    </Button>
                  }
                />
              )}
            </div>
            {activeThread && (
              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                {pendingAttachmentId ? (
                  <p className="text-xs text-teal-700">Attachment ready · {pendingAttachmentId.slice(0, 8)}…</p>
                ) : null}
                <div className="flex flex-col sm:flex-row gap-2">
                  <Textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Type your reply…"
                    rows={2}
                    className="resize-none flex-1 min-h-[44px]"
                  />
                  <div className="flex gap-2 sm:flex-col">
                    <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200">
                      <Paperclip className="h-4 w-4" />
                      {uploading ? "Uploading…" : "Attach"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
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
