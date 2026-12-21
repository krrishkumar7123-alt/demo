import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { sortVisibleVoices, type AboutVoiceMessage } from "@/content/aboutVoices";
import { DEFAULT_SCENE2_TESTIMONIALS } from "./constants";
import { RetroTVFrame } from "./RetroTVFrame";
import { TVCarousel, type TVStepSignal } from "./TVCarousel";
import "./scene2.css";

const DEFAULT_TV_STAGE_HEADING = "Broadcasting panel messages";

export interface RetroTVStageProps {
  className?: string;
}

export function RetroTVStage({ className }: RetroTVStageProps) {
  const reduce = Boolean(useReducedMotion());
  const trackRef = useRef<HTMLDivElement>(null);
  const siteConfig = useSiteConfig();

  const rawHeading = siteConfig["scene2_tv_heading"];
  const tvHeading =
    typeof rawHeading === "string" && rawHeading.trim().length > 0
      ? rawHeading.trim()
      : DEFAULT_TV_STAGE_HEADING;
  const rawAutoplay = siteConfig["scene2_tv_autoplay"];
  const autoplayDefaultOn = rawAutoplay !== "false" && rawAutoplay !== false;

  const [messages, setMessages] = useState<AboutVoiceMessage[]>(() =>
    sortVisibleVoices(DEFAULT_SCENE2_TESTIMONIALS),
  );
  const [poweredOn, setPoweredOn] = useState(reduce);
  const [isOff, setIsOff] = useState(false);
  const [isPaused, setIsPaused] = useState(() => !autoplayDefaultOn);
  const [stepSignal, setStepSignal] = useState<TVStepSignal | null>(null);
  const [readerOpen, setReaderOpen] = useState(false);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    setIsPaused(!autoplayDefaultOn);
  }, [autoplayDefaultOn]);

  const handleTogglePower = useCallback(() => {
    setIsOff((prev) => !prev);
  }, []);

  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  const handlePrevMessage = useCallback(() => {
    setStepSignal((prev) => ({ dir: -1, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleNextMessage = useCallback(() => {
    setStepSignal((prev) => ({ dir: 1, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  // Load visible voices from Supabase (`about_messages`); quietly keep defaults on error/404
  useEffect(() => {
    let mounted = true;
    async function loadMessages() {
      try {
        const { data, error } = await supabase
          .from("about_messages")
          .select(
            "id, sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible, created_at",
          )
          .eq("is_visible", true)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
          .limit(50);

        if (!mounted) return;
        if (!error && Array.isArray(data) && data.length > 0) {
          setMessages(sortVisibleVoices(data as AboutVoiceMessage[]));
        }
      } catch {
        // Keep built-in defaults quietly when DB table is missing or unreachable
      }
    }
    loadMessages();
    return () => {
      mounted = false;
    };
  }, []);

  // Smooth early entrance ramp (starts already visible so there's zero black void after the phone)
  const { scrollYProgress: entranceProgress } = useScroll({
    target: trackRef,
    offset: ["start 100%", "start 20%"],
  });

  // Pinned horizontal travel progress across the testimonial carousel
  const { scrollYProgress: carouselProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  // Avoid scaling the CRT container on mobile scroll to prevent clipping/container-query re-rasterization jank
  const tvScale = useTransform(entranceProgress, [0, 1], isMobile ? [1, 1] : [0.94, 1]);
  const tvY = useTransform(entranceProgress, [0, 1], isMobile ? [20, 0] : [26, 0]);
  const tvOpacity = useTransform(entranceProgress, [0, 0.55, 1], [0.72, 0.96, 1]);
  const headingY = useTransform(entranceProgress, [0, 1], [14, 0]);
  const headingOpacity = useTransform(entranceProgress, [0, 0.55, 1], [0.78, 0.98, 1]);
  const glowOpacity = useTransform(entranceProgress, [0, 1], [0.55, 1]);

  useMotionValueEvent(entranceProgress, "change", (latest) => {
    if (reduce) return;
    if (latest >= 0.08 && !poweredOn) {
      setPoweredOn(true);
    }
  });

  const content = (
    <>
      {/* Photorealistic smoky RGB studio stage backdrop matched to user reference */}
      <motion.div
        aria-hidden="true"
        className="s2-tv-ambient pointer-events-none absolute inset-0"
        style={reduce ? {} : { opacity: glowOpacity }}
      >
        <img
          src="/scene2/tv-studio-bg.jpg"
          alt=""
          draggable={false}
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover object-bottom"
        />
        {/* Seamless obsidian fade at very top so phone hand-off melts into the studio */}
        <div className="s2-tv-top-fade" />
        {/* Gentle ambient smoke shimmer layers (max 2 on mobile, opacity-only) */}
        <div className="s2-tv-smoke s2-tv-smoke-1" />
        <div className="s2-tv-smoke s2-tv-smoke-2" />
      </motion.div>

      <div className="relative z-10 flex w-full max-w-5xl flex-col items-center">
        {/* Heading directly above the retro TV (Voices label removed per request) */}
        <motion.div
          className="mb-4 flex flex-col items-center text-center sm:mb-5"
          style={reduce ? {} : { y: headingY, opacity: headingOpacity, willChange: "transform, opacity" }}
        >
          <h2 className="s2-tv-heading max-w-3xl font-display text-[clamp(1.25rem,3vw,2.35rem)] font-black uppercase leading-[1.02] tracking-tight text-white">
            {tvHeading}
          </h2>
        </motion.div>

        {/* RGB LED Tube Retro TV chassis with interactive hardware controls + testimonial carousel */}
        <motion.div
          className="flex w-full flex-col items-center"
          style={
            reduce
              ? {}
              : { scale: tvScale, y: tvY, opacity: tvOpacity, willChange: "transform, opacity" }
          }
          data-s2tv-stage-tv="true"
        >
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
            <TVCarousel
              messages={messages}
              scrollProgress={carouselProgress}
              reduceMotion={reduce}
              isPoweredOff={isOff}
              isUserPaused={isPaused}
              stepSignal={stepSignal}
              onReaderOpenChange={setReaderOpen}
            />
          </RetroTVFrame>

          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)] sm:mt-2">
            {isOff
              ? "TV off · Press power dial to turn on"
              : readerOpen
                ? "Esc to close · Arrows to browse"
                : isPaused
                  ? "Paused · Use arrows or play dial"
                  : reduce
                    ? "Swipe or click Read"
                    : "Scroll or drag · Click Read"}
          </p>
        </motion.div>
      </div>
    </>
  );

  if (reduce) {
    return (
      <div
        data-scene2-tv-stage="reduced"
        className={`relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-clip bg-[#050508] px-3 pb-12 pt-[88px] sm:px-6 ${className ?? ""}`}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      data-scene2-tv-track="true"
      className={`relative -mt-[2dvh] h-[200dvh] w-full overflow-x-clip bg-[#050508] md:-mt-[4dvh] md:h-[220dvh] ${className ?? ""}`}
    >
      <div className="sticky top-0 flex h-[100dvh] w-full flex-col items-center justify-center overflow-clip px-1 pb-4 pt-[72px] sm:px-6 sm:pt-[76px]">
        {content}
      </div>
    </div>
  );
}
