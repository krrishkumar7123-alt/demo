import { useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSiteConfig } from "@/lib/config-context";
import { RetroTVFrame } from "./RetroTVFrame";
import { TVBroadcastScreen, type TVStepSignal } from "./TVBroadcastScreen";
import "./scene2.css";

const DEFAULT_TV_HEADING = "GenZone Broadcast";

/**
 * Fallback static TV stage rendered at the end of `TunnelFallback` (reduced-motion / no-WebGL2).
 * Renders `/scene2/tv-studio-bg.jpg` + interactive `RetroTVFrame` with `TVBroadcastScreen`
 * (no message cards inside the TV — all panel quotes live as wall graffiti above).
 */
export function RetroTVStage() {
  const reduce = Boolean(useReducedMotion());
  const siteConfig = useSiteConfig();
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { once: false, amount: 0.25 });

  const rawHeading = siteConfig["scene2_tv_heading"];
  const heading =
    typeof rawHeading === "string" && rawHeading.trim().length > 0
      ? rawHeading.trim()
      : DEFAULT_TV_HEADING;

  const rawAutoplay = siteConfig["scene2_tv_autoplay"];
  const autoplayDefaultOn = rawAutoplay !== "false" && rawAutoplay !== false;

  const [isOff, setIsOff] = useState(false);
  const [isPaused, setIsPaused] = useState(() => !autoplayDefaultOn);
  const [stepSignal, setStepSignal] = useState<TVStepSignal | null>(null);

  useEffect(() => {
    setIsPaused(!autoplayDefaultOn);
  }, [autoplayDefaultOn]);

  const handleTogglePower = useCallback(() => setIsOff((prev) => !prev), []);
  const handleTogglePause = useCallback(() => setIsPaused((prev) => !prev), []);
  const handlePrevMessage = useCallback(
    () => setStepSignal((prev) => ({ dir: -1, seq: (prev?.seq ?? 0) + 1 })),
    [],
  );
  const handleNextMessage = useCallback(
    () => setStepSignal((prev) => ({ dir: 1, seq: (prev?.seq ?? 0) + 1 })),
    [],
  );

  const poweredOn = reduce ? true : inView;

  return (
    <div
      ref={rootRef}
      data-scene2-tv-fallback="true"
      className="relative w-full overflow-hidden bg-[#06060b] py-14 sm:py-20"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
        <img
          src="/scene2/tv-studio-bg.jpg"
          alt=""
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-bottom opacity-90"
        />
        <div className="s2-tv-top-fade" />
        <div className="s2-tv-smoke" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-3 sm:px-6">
        <div className="mb-4 flex flex-col items-center text-center sm:mb-6">
          <h2 className="s2-tv-heading max-w-3xl font-display text-[clamp(1.25rem,3vw,2.35rem)] font-black uppercase leading-[1.02] tracking-tight text-white">
            {heading}
          </h2>
        </div>

        <RetroTVFrame
          variant="neon"
          poweredOn={poweredOn}
          isOff={isOff}
          isPaused={isPaused}
          onTogglePower={handleTogglePower}
          onTogglePause={handleTogglePause}
          onPrevMessage={handlePrevMessage}
          onNextMessage={handleNextMessage}
        >
          <TVBroadcastScreen
            isPoweredOff={isOff}
            isUserPaused={isPaused}
            loopActive={poweredOn}
            reduceMotion={reduce}
            stepSignal={stepSignal}
          />
        </RetroTVFrame>

        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
          {isOff
            ? "TV off · Press power dial to turn on"
            : isPaused
              ? "Paused · Press dial to resume or switch channel"
              : "Power dial · Pause visual · Switch channel"}
        </p>
      </div>
    </div>
  );
}
