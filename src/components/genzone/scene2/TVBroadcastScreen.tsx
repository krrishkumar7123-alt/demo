import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

export interface TVStepSignal {
  seq: number;
  dir: 1 | -1;
}

interface BroadcastChannel {
  code: string;
  label: string;
  filter: string;
  tint: string;
}

const CHANNELS: readonly BroadcastChannel[] = [
  {
    code: "CH 01",
    label: "RGB FLOW",
    filter: "saturate(1.08) contrast(1.04)",
    tint: "radial-gradient(circle at 50% 50%, rgba(255,34,154,0.12), rgba(0,217,255,0.12) 55%, transparent 82%)",
  },
  {
    code: "CH 02",
    label: "NEON PULSE",
    filter: "hue-rotate(32deg) saturate(1.22) contrast(1.08)",
    tint: "radial-gradient(circle at 38% 58%, rgba(255,208,0,0.18), rgba(255,42,148,0.18) 55%, transparent 85%)",
  },
  {
    code: "CH 03",
    label: "CYBER STATIC",
    filter: "hue-rotate(-40deg) saturate(1.16) contrast(1.12)",
    tint: "radial-gradient(circle at 60% 42%, rgba(0,224,255,0.22), rgba(168,85,247,0.18) 55%, transparent 85%)",
  },
  {
    code: "CH 04",
    label: "COLOR BARS",
    filter: "saturate(0.92) contrast(1.18)",
    tint:
      "repeating-linear-gradient(90deg, rgba(255,42,148,0.16) 0 16.66%, rgba(255,212,0,0.12) 16.66% 33.33%, rgba(0,224,255,0.16) 33.33% 50%, rgba(168,85,247,0.14) 50% 66.66%, rgba(255,255,255,0.06) 66.66% 83.33%, rgba(0,0,0,0.18) 83.33% 100%)",
  },
];

export interface TVBroadcastScreenProps {
  isPoweredOff?: boolean;
  isUserPaused?: boolean;
  loopActive?: boolean;
  reduceMotion?: boolean;
  stepSignal?: TVStepSignal | null;
}

/**
 * Pure interactive RGB fluid CRT visual screen (no message cards inside the TV;
 * panel member quotes now live directly as graffiti on the concrete walls).
 */
export function TVBroadcastScreen({
  isPoweredOff = false,
  isUserPaused = false,
  loopActive = true,
  reduceMotion = false,
  stepSignal = null,
}: TVBroadcastScreenProps) {
  const [channelIdx, setChannelIdx] = useState(0);
  const [osdVisible, setOsdVisible] = useState(false);
  const lastSeqRef = useRef<number>(stepSignal?.seq ?? 0);

  useEffect(() => {
    if (!stepSignal || stepSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = stepSignal.seq;
    setChannelIdx((prev) => (prev + stepSignal.dir + CHANNELS.length) % CHANNELS.length);
    setOsdVisible(true);
    const timer = window.setTimeout(() => setOsdVisible(false), 1600);
    return () => window.clearTimeout(timer);
  }, [stepSignal]);

  const active = CHANNELS[channelIdx] ?? CHANNELS[0]!;
  const animateFluid = loopActive && !isUserPaused && !isPoweredOff && !reduceMotion;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#06060b] select-none"
      data-tv-channel={active.code}
      data-tv-paused={isUserPaused ? "true" : "false"}
      data-tv-off={isPoweredOff ? "true" : "false"}
    >
      {/* Flowing RGB liquid artwork layer */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0"
        animate={
          animateFluid
            ? {
                scale: [1.05, 1.11, 1.07, 1.05],
                x: ["0%", "-1.6%", "1.4%", "0%"],
                y: ["0%", "1.2%", "-1.4%", "0%"],
              }
            : { scale: 1.05, x: "0%", y: "0%" }
        }
        transition={
          animateFluid
            ? { duration: 11, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.35 }
        }
        style={{
          opacity: isPoweredOff ? 0 : 1,
          transition: "opacity 0.28s ease",
        }}
      >
        <img
          src="/scene2/tv-fluid-bg.jpg"
          alt="Neon RGB fluid broadcast display"
          width={1408}
          height={768}
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover"
          style={
            channelIdx === 0
              ? undefined
              : {
                  filter: active.filter,
                  transition: "filter 0.35s ease",
                }
          }
        />
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{ background: active.tint }}
        />
      </motion.div>

      <div className="s2tv-fluid-scrim pointer-events-none" aria-hidden="true" />
      <div className="s2tv-crt-scanlines" aria-hidden="true" />
      <div className="s2tv-crt-reflection" aria-hidden="true" />
      <div className="s2tv-crt-vignette" aria-hidden="true" />

      {/* Subtle transient CRT channel / pause OSD in top-left corner */}
      {!isPoweredOff && (osdVisible || isUserPaused) && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 z-20 rounded bg-black/70 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7dff9e] shadow-[0_0_12px_rgba(0,0,0,0.65)]"
        >
          {isUserPaused ? `PAUSED · ${active.code}` : `${active.code} · ${active.label}`}
        </div>
      )}
    </div>
  );
}
