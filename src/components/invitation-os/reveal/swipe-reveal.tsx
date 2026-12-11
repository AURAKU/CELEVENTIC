"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface SwipeRevealProps {
  guestName?: string;
  eventTitle: string;
  onComplete: () => void;
  /** Kente Heritage Union uses textile colours instead of the shared night sky. */
  heritage?: boolean;
}

export function SwipeReveal({ guestName, eventTitle, onComplete, heritage = false }: SwipeRevealProps) {
  const [swiped, setSwiped] = useState(false);
  const [dragX, setDragX] = useState(0);
  const finished = useRef(false);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    setSwiped(true);
    setTimeout(onComplete, 600);
  }

  function handleDragEnd(_: unknown, info: { offset: { x: number } }) {
    if (info.offset.x > 120) finish();
    else setDragX(0);
  }

  return (
    <div
      className={
        heritage
          ? "fixed inset-0 z-[100] safe-area-pt safe-area-pb flex items-center justify-center overflow-hidden bg-[#3B1020]"
          : "fixed inset-0 z-[100] safe-area-pt safe-area-pb flex items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-black overflow-hidden"
      }
    >
      <div className="absolute inset-0 opacity-30">
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute h-1 w-1 rounded-full bg-white"
            style={{ left: `${(i * 17) % 100}%`, top: `${(i * 23) % 100}%` }}
            animate={{ opacity: [0.2, 0.8, 0.2] }}
            transition={{ duration: 2 + i * 0.2, repeat: Infinity }}
          />
        ))}
      </div>

      <div className="relative z-10 text-center px-8 max-w-md">
        <Sparkles className={heritage ? "h-8 w-8 mx-auto text-[#E0B84A] mb-6 opacity-80" : "h-8 w-8 mx-auto text-cyan-300 mb-6 opacity-80"} />
        <p className={heritage ? "text-xs uppercase tracking-[0.4em] text-[#F4E2A4] mb-4" : "text-xs uppercase tracking-[0.4em] text-cyan-200/70 mb-4"}>
          {heritage ? "Draw the cloth" : "Swipe to reveal"}
        </p>
        <h1 className="font-display text-2xl sm:text-3xl text-white font-bold mb-2">{eventTitle}</h1>
        {guestName && <p className="text-white/60 text-sm mb-10">For {guestName}</p>}

        {!swiped && (
          <motion.div
            role="button"
            tabIndex={0}
            aria-label={heritage ? "Draw the cloth" : "Swipe to reveal"}
            drag="x"
            dragConstraints={{ left: 0, right: 200 }}
            dragElastic={0.1}
            onDrag={(_, info) => setDragX(info.offset.x)}
            onDragEnd={handleDragEnd}
            onTap={finish}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                finish();
              }
            }}
            style={{ x: dragX }}
            className={
              heritage
                ? "mx-auto w-48 h-14 rounded-full bg-gradient-to-r from-[#7A1F2B] via-[#C4A35A] to-[#1F4D3A] flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg touch-manipulation"
                : "mx-auto w-48 h-14 rounded-full bg-gradient-to-r from-cyan-500 to-teal-400 flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg shadow-cyan-500/30 touch-manipulation"
            }
          >
            <span className="text-white font-semibold text-sm tracking-wide">Swipe →</span>
          </motion.div>
        )}

        {swiped && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-cyan-200 text-lg"
          >
            Welcome…
          </motion.p>
        )}
      </div>
    </div>
  );
}
