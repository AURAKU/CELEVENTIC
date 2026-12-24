"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getRecognizer(): SpeechRec | null {
  if (typeof window === "undefined") return null;
  const Ctor = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec })
    .SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/**
 * Tap-to-speak. No wake word, no background listening, no audio upload.
 * The transcript is editable before it is sent as a local command.
 */
export function CelePocketVoiceCapture({
  language,
  onTranscript,
}: {
  language: string;
  onTranscript: (text: string) => void;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [denied, setDenied] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);

  useEffect(() => {
    setSupported(Boolean(getRecognizer()));
  }, []);

  function stop() {
    recRef.current?.stop();
    recRef.current = null;
    setListening(false);
  }

  function start() {
    const rec = getRecognizer();
    if (!rec) return;
    rec.lang = language === "fr" ? "fr-FR" : language === "zh" ? "zh-CN" : "en-GB";
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const text = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (text) onTranscript(text);
    };
    rec.onerror = () => setDenied(true);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setDenied(false);
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setDenied(true);
    }
  }

  if (!supported) {
    return (
      <p className="text-xs text-slate-600">
        This browser does not support tap-to-speak. Type the command instead. There is no wake word
        and no background listening.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => (listening ? stop() : start())}
          aria-pressed={listening}
        >
          {listening ? "Stop listening" : "Tap to speak"}
        </Button>
      </div>
      {listening ? (
        <p role="status" className="text-xs text-slate-700">
          Listening… Speak a short command. Audio is not uploaded or stored.
        </p>
      ) : null}
      {denied ? (
        <p role="alert" className="text-xs text-red-700">
          Microphone permission was not granted. You can still type.
        </p>
      ) : null}
    </div>
  );
}

export function speakCelePocketReply(text: string, language: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === "fr" ? "fr-FR" : language === "zh" ? "zh-CN" : "en-GB";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}
