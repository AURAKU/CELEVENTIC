"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useCeleMeRealtime } from "@/hooks/use-celeme-realtime";

type IceServer = { urls: string | string[]; username?: string; credential?: string };

type CallState = {
  callId: string;
  role: "caller" | "callee";
  media: "audio" | "video";
  status: string;
};

type SignalPayload = {
  callId?: string;
  kind?: string;
  payload?: Record<string, unknown>;
};

export function CeleMeCallPanel({
  threadId,
  recipientId,
  labels,
}: {
  threadId: string | null;
  recipientId: string | null;
  labels: {
    audio: string;
    video: string;
    accept: string;
    reject: string;
    hangup: string;
    mute: string;
    camera: string;
    unavailable: string;
    history: string;
  };
}) {
  const [capability, setCapability] = useState<{ available: boolean; iceServers: IceServer[] } | null>(null);
  const [call, setCall] = useState<CallState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const callRef = useRef<CallState | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const recoverCursorRef = useRef(0);
  callRef.current = call;

  useEffect(() => {
    void fetch("/api/messages/calls")
      .then((res) => res.json())
      .then((d) => {
        if (d.success) setCapability({ available: Boolean(d.data.available), iceServers: d.data.iceServers ?? [] });
      })
      .catch(() => setCapability({ available: false, iceServers: [] }));
    void fetch("/api/messages/calls?history=1&page=1")
      .then((res) => res.json())
      .then((d) => {
        if (d.success) setHistoryCount(Number(d.data.total ?? 0));
      })
      .catch(() => undefined);
  }, []);

  function stopMedia() {
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    pcRef.current?.close();
    pcRef.current = null;
  }

  async function sendSignal(callId: string, kind: "offer" | "answer" | "ice", payload: Record<string, unknown>) {
    await fetch("/api/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "signal", callId, kind, payload }),
    });
  }

  async function ensurePeer(media: "audio" | "video") {
    if (pcRef.current) return pcRef.current;
    const iceServers = capability?.iceServers ?? [];
    const pc = new RTCPeerConnection({ iceServers });
    pcRef.current = pc;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: media === "video",
    });
    localRef.current = stream;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.ontrack = (event) => {
      const remote = event.streams[0];
      if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remote;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remote;
    };
    pc.onicecandidate = (event) => {
      const callId = callRef.current?.callId;
      if (!event.candidate || !callId) return;
      void sendSignal(callId, "ice", event.candidate.toJSON() as unknown as Record<string, unknown>);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        setNotice(labels.unavailable);
      }
    };
    return pc;
  }

  async function applyRemoteSignal(signal: SignalPayload) {
    const current = callRef.current;
    if (!current || signal.callId !== current.callId || !signal.kind) return;
    const pc = await ensurePeer(current.media);
    if (signal.kind === "offer" && signal.payload) {
      await pc.setRemoteDescription(signal.payload as unknown as RTCSessionDescriptionInit);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await sendSignal(current.callId, "answer", answer as unknown as Record<string, unknown>);
    } else if (signal.kind === "answer" && signal.payload) {
      await pc.setRemoteDescription(signal.payload as unknown as RTCSessionDescriptionInit);
    } else if (signal.kind === "ice" && signal.payload) {
      await pc.addIceCandidate(signal.payload as RTCIceCandidateInit).catch(() => undefined);
    }
  }

  async function startOfferIfCaller(next: CallState) {
    if (next.role !== "caller") return;
    const pc = await ensurePeer(next.media);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await sendSignal(next.callId, "offer", offer as unknown as Record<string, unknown>);
  }

  async function recoverMissed() {
    const res = await fetch(`/api/messages/calls?recover=1&cursor=${recoverCursorRef.current}`);
    const d = await res.json().catch(() => ({}));
    const items = Array.isArray(d?.data?.items) ? d.data.items : [];
    for (const item of items) {
      recoverCursorRef.current = Math.max(recoverCursorRef.current, Number(item.streamSeq) || 0);
      await handleCallEvent(String(item.eventType ?? ""), (item.payload ?? {}) as Record<string, unknown>);
    }
    const pending = await fetch("/api/messages/calls?pending=1").then((r) => r.json()).catch(() => ({}));
    const ringing = Array.isArray(pending?.data?.items) ? pending.data.items[0] : null;
    if (ringing && !callRef.current) {
      setCall({
        callId: String(ringing.id),
        role: "callee",
        media: ringing.media === "video" ? "video" : "audio",
        status: "RINGING",
      });
    }
  }

  async function handleCallEvent(eventType: string, payload: Record<string, unknown>) {
    if (eventType === "celeme.call.invite") {
      setCall({
        callId: String(payload.callId ?? ""),
        role: "callee",
        media: payload.media === "video" ? "video" : "audio",
        status: "RINGING",
      });
      return;
    }
    if (eventType === "celeme.call.accept" && callRef.current) {
      const next = { ...callRef.current, status: "ACCEPTED" };
      setCall(next);
      await startOfferIfCaller(next);
      return;
    }
    if (eventType === "celeme.call.signal") {
      await applyRemoteSignal(payload as SignalPayload);
      return;
    }
    if (eventType === "celeme.call.reject" || eventType === "celeme.call.hangup") {
      stopMedia();
      setCall(null);
    }
  }

  useCeleMeRealtime(Boolean(capability?.available), (evt) => {
    if (!evt.eventType.startsWith("celeme.call.")) return;
    recoverCursorRef.current = Math.max(recoverCursorRef.current, evt.streamSeq || 0);
    void handleCallEvent(evt.eventType, evt.payload);
  });

  useEffect(() => {
    if (!capability?.available) return;
    void recoverMissed();
  }, [capability?.available]);

  async function startCall(media: "audio" | "video") {
    if (!threadId || !recipientId || !capability?.available) {
      setNotice(labels.unavailable);
      return;
    }
    const res = await fetch("/api/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "invite", threadId, recipientId, media }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(d.error || labels.unavailable);
      return;
    }
    setCall({ callId: d.data.call.id, role: "caller", media, status: "RINGING" });
    setNotice(null);
  }

  async function acceptIncoming() {
    if (!call) return;
    const res = await fetch("/api/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept", callId: call.callId }),
    });
    if (!res.ok) return;
    const next = { ...call, status: "ACCEPTED" };
    setCall(next);
    await ensurePeer(next.media);
  }

  async function hangup() {
    if (call) {
      await fetch("/api/messages/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "hangup", callId: call.callId }),
      });
    }
    stopMedia();
    setCall(null);
  }

  function toggleMute() {
    const next = !muted;
    localRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMuted(next);
  }

  function toggleCamera() {
    const next = !cameraOff;
    localRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !next;
    });
    setCameraOff(next);
  }

  if (!capability?.available) {
    return (
      <Button type="button" size="sm" variant="ghost" disabled title={labels.unavailable}>
        {labels.unavailable}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="ghost" onClick={() => void startCall("audio")}>
        {labels.audio}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => void startCall("video")}>
        {labels.video}
      </Button>
      {historyCount != null ? (
        <span className="text-xs text-slate-500">
          {labels.history}: {historyCount}
        </span>
      ) : null}
      {call ? (
        <>
          {call.role === "callee" && call.status === "RINGING" ? (
            <>
              <Button type="button" size="sm" onClick={() => void acceptIncoming()}>
                {labels.accept}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  void fetch("/api/messages/calls", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "reject", callId: call.callId }),
                  }).then(() => setCall(null))
                }
              >
                {labels.reject}
              </Button>
            </>
          ) : null}
          <Button type="button" size="sm" variant="outline" onClick={() => void hangup()}>
            {labels.hangup}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={toggleMute}>
            {labels.mute}
          </Button>
          {call.media === "video" ? (
            <Button type="button" size="sm" variant="ghost" onClick={toggleCamera}>
              {labels.camera}
            </Button>
          ) : null}
        </>
      ) : null}
      {notice ? <span className="text-xs text-slate-500">{notice}</span> : null}
      <audio ref={remoteAudioRef} autoPlay />
      <video ref={remoteVideoRef} autoPlay playsInline className="h-16 w-24 rounded-lg bg-black" />
    </div>
  );
}
