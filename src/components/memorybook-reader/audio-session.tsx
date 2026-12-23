"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { memoryMediaSrc } from "@/lib/memorybook-templates/media";
import type { MemoryBookDocument, MemoryMedia } from "@/lib/memorybook-templates/types";

interface AudioApi {
  volume: number;
  setVolume: (value: number) => void;
  music?: MemoryMedia;
  musicPlaying: boolean;
  toggleMusic: () => void;
  playNarration: (media: MemoryMedia) => void;
  narrationId: string | null;
  claimVideo: (id: string) => void;
  releaseVideo: (id: string) => void;
  videoId: string | null;
  registerVideo: (id: string, element: HTMLVideoElement | null) => void;
}

const AudioContext = createContext<AudioApi | null>(null);

export function useAudioOptional(): AudioApi | null {
  return useContext(AudioContext);
}

/**
 * One foreground owner (narration or video) and an optional music bed.
 * Music never starts by itself. A playing voice or film ducks the bed.
 */
export function AudioProvider({
  doc,
  previewUrls,
  children,
}: {
  doc: MemoryBookDocument;
  previewUrls?: Record<string, string>;
  children: ReactNode;
}) {
  const musicRef = useRef<HTMLAudioElement>(null);
  const voiceRef = useRef<HTMLAudioElement>(null);
  const videos = useRef(new Map<string, HTMLVideoElement>());
  const [volume, setVolume] = useState(0.7);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [narrationId, setNarrationId] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);

  const music = useMemo(() => {
    const assignment = doc.designTokensJson.audioAssignments.find(
      (item) => item.scope === "book" && item.role === "ambience"
    );
    if (!assignment) return undefined;
    return doc.media.find((item) => item.id === assignment.mediaId && item.kind === "AUDIO");
  }, [doc]);

  useEffect(() => {
    const element = musicRef.current;
    if (!element) return;
    const ducked = Boolean(narrationId || videoId);
    element.volume = Math.max(0, Math.min(1, volume * (ducked ? 0.22 : 1)));
  }, [narrationId, videoId, volume]);

  const pauseVideos = () => {
    for (const element of videos.current.values()) element.pause();
    setVideoId(null);
  };

  const value = useMemo<AudioApi>(() => {
    const sourceFor = (media: MemoryMedia) => previewUrls?.[media.id] || memoryMediaSrc(media.storageKey, "full");
    return {
      volume,
      setVolume,
      music,
      musicPlaying,
      narrationId,
      videoId,
      toggleMusic: () => {
        const element = musicRef.current;
        if (!element || !music) return;
        if (musicPlaying) {
          element.pause();
          setMusicPlaying(false);
          return;
        }
        const src = sourceFor(music);
        if (!src) return;
        if (element.getAttribute("src") !== src) element.src = src;
        void element.play().then(() => setMusicPlaying(true)).catch(() => setMusicPlaying(false));
      },
      playNarration: (media) => {
        const element = voiceRef.current;
        if (!element) return;
        pauseVideos();
        if (narrationId === media.id && !element.paused) {
          element.pause();
          setNarrationId(null);
          return;
        }
        const src = sourceFor(media);
        if (!src) return;
        if (element.getAttribute("src") !== src) element.src = src;
        void element.play().then(() => setNarrationId(media.id)).catch(() => setNarrationId(null));
      },
      claimVideo: (id) => {
        voiceRef.current?.pause();
        setNarrationId(null);
        for (const [other, element] of videos.current) {
          if (other !== id) element.pause();
        }
        setVideoId(id);
      },
      releaseVideo: (id) => setVideoId((current) => (current === id ? null : current)),
      registerVideo: (id, element) => {
        if (element) videos.current.set(id, element);
        else videos.current.delete(id);
      },
    };
    // pauseVideos closes over videos ref only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music, musicPlaying, narrationId, previewUrls, videoId, volume]);

  return (
    <AudioContext.Provider value={value}>
      <audio ref={musicRef} preload="none" onEnded={() => setMusicPlaying(false)} />
      <audio ref={voiceRef} preload="none" onEnded={() => setNarrationId(null)} />
      {children}
    </AudioContext.Provider>
  );
}
