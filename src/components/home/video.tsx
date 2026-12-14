"use client";

import { createContext, use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Pause, Play } from "lucide-react";

// Phones and people who prefer reduced motion get a still photo and never download the video.
const QUERY = "(min-width: 901px) and (prefers-reduced-motion: no-preference)";

function subscribe(cb: () => void) {
  const m = matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const useVideoAllowed = () => useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches, () => false);

const Ctx = createContext({ allowed: false, paused: false });

export function VideoProvider({ children }: { children: React.ReactNode }) {
  const allowed = useVideoAllowed();
  const [paused, setPaused] = useState(false);
  return (
    <Ctx value={{ allowed, paused }}>
      {children}
      {allowed && (
        <button
          type="button"
          className="tog"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? "Play background video" : "Pause background video"}
          title={paused ? "Play video" : "Pause video"}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
      )}
    </Ctx>
  );
}

const CLIPS = ["/media/hero-1.mp4", "/media/hero-2.mp4"];

/** Two clips that take turns, fading from one to the other. */
export function HeroVideo() {
  const { allowed, paused } = use(Ctx);
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    const v = refs.current[active];
    if (!v) return;
    if (paused) v.pause();
    else v.play().catch(() => {});
  }, [active, paused, allowed]);

  return (
    <div className="vid">
      <Image src="/media/hero.jpg" alt="" fill preload sizes="100vw" />
      {allowed &&
        CLIPS.map((src, i) => (
          <video
            key={src}
            ref={(el) => {
              refs.current[i] = el;
            }}
            src={src}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            className={i === active ? "on" : undefined}
            onEnded={() => {
              const n = refs.current[1 - i];
              if (n) n.currentTime = 0;
              setActive(1 - i);
            }}
          />
        ))}
    </div>
  );
}

/** Loops only while it's on screen. */
export function TileVideo({ src, poster }: { src: string; poster: string }) {
  const { allowed, paused } = use(Ctx);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (paused) {
      v.pause();
      return;
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void v.play().catch(() => {}) : v.pause()));
    io.observe(v);
    return () => io.disconnect();
  }, [paused, allowed]);

  return allowed ? (
    <video ref={ref} src={src} poster={poster} muted loop playsInline preload="metadata" aria-hidden="true" />
  ) : (
    <Image src={poster} alt="" fill sizes="100vw" />
  );
}
