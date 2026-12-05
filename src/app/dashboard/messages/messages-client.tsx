"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, Send, ShieldCheck } from "lucide-react";
import { PaginationBar } from "@/components/ui/pagination";
import { usePagination } from "@/hooks/use-pagination";
import { EcosystemProductIcon } from "@/components/ecosystem/ecosystem-icons";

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
  sender: { id: string; name: string; role: string };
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

  const loadThreads = useCallback(async () => {
    const params = appendToParams(new URLSearchParams());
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
  }, [appendToParams]);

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
    loadThreads();
  }, [loadThreads]);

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

  async function sendReply() {
    if (!activeThread || !reply.trim()) return;
    setSending(true);
    const active = threads.find((t) => t.threadId === activeThread);
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        active?.leadId
          ? { body: reply.trim(), leadId: active.leadId }
          : {
              body: reply.trim(),
              threadId: activeThread,
              recipientId: active?.otherParty.id,
            }
      ),
    });
    setSending(false);
    if (res.ok) {
      setReply("");
      await loadThread(activeThread, 1, false);
      await loadThreads();
    }
  }

  if (loading) {
    return <p className="text-slate-500 py-12 text-center">Loading messages…</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5 text-slate-900">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200/70">
              <EcosystemProductIcon iconId="celeme-bubble" size={20} />
            </span>
            <span>CeleMe</span>
            <Badge variant="secondary" className="text-[11px] font-medium">
              Messages
            </Badge>
          </h1>
          <p className="page-subtitle">
            Stay connected — vendor enquiries, customisation briefs, CeleYou profile requests &amp; event team chat
          </p>
        </div>
      </div>

      {returnTarget ? (
        <div className="flex flex-col gap-2 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-teal-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div>
              <p className="font-semibold">
                Verified CeleYou Profile Handoff — {returnTarget.recipientDisplayName} (@{returnTarget.recipientHandle})
              </p>
              <p className="text-xs text-teal-800">
                Delivery mode:{" "}
                <strong className="font-medium">
                  {returnTarget.mode === "direct" ? "Direct CeleMe Conversation" : "Screened Message Request"}
                </strong>{" "}
                (enforcing recipient privacy policy: <code>{returnTarget.messagingPolicy}</code>).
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

      {/* Mobile: conversation-list OR full-screen chat (not stacked desktop panes). */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 min-h-0 lg:min-h-[28rem]">
        <Card
          className={`lg:col-span-2 flex flex-col min-h-0 ${
            activeThread ? "hidden lg:flex" : "flex"
          }`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Inbox</CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-1 flex flex-col min-h-0">
            <div className="divide-y max-h-[70vh] lg:max-h-[32rem] overflow-y-auto flex-1">
            {threads.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No conversations yet.</p>
            ) : (
              threads.map((t) => (
                <button
                  key={t.threadId}
                  type="button"
                  onClick={() => setActiveThread(t.threadId)}
                  className={`w-full text-left p-4 hover:bg-slate-50 transition-colors touch-manipulation min-h-[44px] ${
                    activeThread === t.threadId ? "bg-brand-50/50" : ""
                  }`}
                >
                  <div className="flex justify-between gap-2">
                    <p className="font-medium text-sm text-slate-900 truncate">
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
              <span className="truncate">
                {activeThread
                  ? threads.find((t) => t.threadId === activeThread)?.subject ??
                    threads.find((t) => t.threadId === activeThread)?.otherParty.name
                  : "Select a conversation"}
              </span>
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
                  <div key={m.id} className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                    <p className="text-xs font-semibold text-slate-700">{m.sender.name}</p>
                    <p className="text-sm text-slate-800 mt-1 whitespace-pre-wrap">{m.body}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {new Date(m.createdAt).toLocaleString()}
                    </p>
                  </div>
                  ))}
                </>
              ) : (
                <p className="text-sm text-slate-500 text-center py-12">
                  Choose a thread from your inbox
                </p>
              )}
            </div>
            {activeThread && (
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                <Textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Type your reply…"
                  rows={2}
                  className="resize-none flex-1 min-h-[44px]"
                />
                <Button
                  type="button"
                  onClick={() => void sendReply()}
                  disabled={sending || !reply.trim()}
                  className="shrink-0 min-h-[44px] w-full sm:w-auto"
                >
                  <Send className="h-4 w-4" />
                  <span className="sm:hidden ml-2">Send</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
