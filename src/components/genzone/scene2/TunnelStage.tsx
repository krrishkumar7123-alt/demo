import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { sortVisibleVoices, type AboutVoiceMessage } from "@/content/aboutVoices";
import {
  DEFAULT_SCENE2_CARDS,
  DEFAULT_SCENE2_PROFILE,
  DEFAULT_SCENE2_TESTIMONIALS,
  DEFAULT_SCENE2_TURNS,
  type ChatTurnKind,
  type Scene2ChatTurn,
  type Scene2InfoCard,
} from "./constants";
import { RetroTVFrame } from "./RetroTVFrame";
import { RetroTVStage } from "./RetroTVStage";
import { TVCarousel, type TVStepSignal } from "./TVCarousel";
import {
  CRT_BEATS,
  KEYS,
  PILLAR_PLACEMENTS,
  PITCH,
  SIGNAGE_FRACS,
  STATION,
  TRAVEL,
  YAW,
  getTunnelMetrics,
  interpolateKeyframes,
  type PillarPlacement,
  type TunnelStationKey,
} from "./timeline";
import { resetTunnelBridge, tunnelBridge } from "./tunnelBridge";
import { useTunnelCamera } from "./useTunnelCamera";
import "./scene2.css";
import "./tunnel.css";

const DEFAULT_TV_STAGE_HEADING = "Broadcasting panel messages";
const STATION_ORDER: ReadonlyArray<{ key: TunnelStationKey; label: string; short: string }> = [
  { key: "about", label: "01 About", short: "01" },
  { key: "mission", label: "02 Mission", short: "02" },
  { key: "vision", label: "03 Vision", short: "03" },
  { key: "experience", label: "04 Experience", short: "04" },
  { key: "tv", label: "TV Messages", short: "TV" },
];

function checkWebGL2Support(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}

function formatPillarLabel(card: Scene2InfoCard, idx: number): string {
  const num = card.number?.trim() || String(idx + 1).padStart(2, "0");
  return `${num} // ${card.title}`;
}

/**
 * Single entrance signage line reusing admin-editable `scene2_chat_turns`.
 */
function TunnelSignageLine({
  text,
  p,
  frac,
  L,
  idx,
  portrait,
  roomHalfW,
}: {
  text: string;
  p: MotionValue<number>;
  frac: number;
  L: number;
  idx: number;
  portrait: boolean;
  roomHalfW: number;
}) {
  const start = Math.max(0, frac - 0.045);
  const peak = Math.min(0.95, frac + 0.008);
  const end = Math.min(0.98, frac + 0.055);
  const opacity = useTransform(p, [start, peak, end], [0, 0.94, 0]);
  const zPos = -(frac * L + (portrait ? 340 : 420));
  const yOffset = portrait ? (idx % 2 === 0 ? -155 : 150) : idx % 2 === 0 ? -160 : 145;
  const xOffset = portrait ? 0 : idx % 2 === 0 ? -roomHalfW * 0.14 : roomHalfW * 0.14;

  return (
    <motion.div
      aria-hidden="true"
      className="s2-tunnel-sign pointer-events-none absolute left-1/2 top-1/2 max-w-[min(86vw,540px)] px-5 py-2.5 text-center"
      style={{
        opacity,
        transform: `translate3d(-50%, -50%, ${zPos}px) translate3d(${xOffset}px, ${yOffset}px, 0)`,
      }}
    >
      <p className="font-mono text-[13px] font-semibold tracking-[0.06em] text-white sm:text-[15px]">
        {text}
      </p>
    </motion.div>
  );
}

/**
 * Real HTML pillar panel mounted in CSS 3D space aligned to its WebGL wall.
 * Tilts 55° on landscape desktop and 25° pulled inward on portrait mobile.
 */
function TunnelPillarPanel({
  card,
  extraCards,
  placement,
  index,
  p,
  L,
  portrait,
  roomHalfW,
  roomHalfH,
  panelTiltDeg,
}: {
  card: Scene2InfoCard;
  extraCards: readonly Scene2InfoCard[];
  placement: PillarPlacement;
  index: number;
  p: MotionValue<number>;
  L: number;
  portrait: boolean;
  roomHalfW: number;
  roomHalfH: number;
  panelTiltDeg: number;
}) {
  const opacity = useTransform(
    p,
    [placement.approachStart, placement.dwellStart, placement.dwellEnd, placement.exitEnd],
    [0, 1, 1, 0],
  );
  const [interactive, setInteractive] = useState(false);

  useMotionValueEvent(p, "change", (latest) => {
    const inside = latest >= placement.dwellStart - 0.03 && latest <= placement.dwellEnd + 0.03;
    setInteractive((prev) => (prev === inside ? prev : inside));
  });

  // Panel sits slightly ahead of the camera eye at dwell so perspective scale keeps body copy >= 16px on screen
  const readOffset = portrait ? 210 : 190;
  const zPos = -(placement.travelFrac * L + readOffset);

  let x = 0;
  let y = 0;
  let rot = "";
  if (placement.wall === "left") {
    x = portrait ? 0 : -roomHalfW * 0.34;
    rot = `rotateY(${panelTiltDeg}deg)`;
  } else if (placement.wall === "right") {
    x = portrait ? 0 : roomHalfW * 0.34;
    rot = `rotateY(${-panelTiltDeg}deg)`;
  } else if (placement.wall === "ceiling") {
    y = portrait ? -roomHalfH * 0.06 : -roomHalfH * 0.4;
    rot = `rotateX(${-panelTiltDeg}deg)`;
  } else {
    y = portrait ? roomHalfH * 0.06 : roomHalfH * 0.34;
    rot = `rotateX(${panelTiltDeg}deg)`;
  }

  return (
    <motion.article
      data-tunnel-pillar={placement.key}
      className={`s2-tunnel-panel s2-tunnel-panel--${placement.accent} absolute left-1/2 top-1/2 max-h-[68svh] select-text ${
        portrait ? "w-[min(82vw,440px)]" : "w-[min(54vw,540px)]"
      }`}
      style={{
        opacity,
        pointerEvents: interactive ? "auto" : "none",
        transform: `translate3d(-50%, -50%, ${zPos}px) translate3d(${x}px, ${y}px, 0) ${rot}`,
      }}
    >
      <p className="font-mono text-[12px] font-bold uppercase tracking-[0.22em] text-white/75">
        {formatPillarLabel(card, index)}
      </p>
      <h2 className="mt-2 font-display text-[clamp(1.3rem,2.6vw,2.05rem)] font-black uppercase leading-[1.06] tracking-tight text-white">
        {card.title}
      </h2>
      {card.teaser && (
        <p className="mt-2 font-sans text-[17px] font-semibold leading-snug text-white/85">
          {card.teaser}
        </p>
      )}
      <p className="mt-3 font-sans text-[19px] leading-relaxed text-white/95 sm:text-[19px]">
        {card.body}
      </p>

      {extraCards.length > 0 && (
        <div className="mt-4 space-y-3 border-t border-white/15 pt-3">
          {extraCards.map((extra, eIdx) => (
            <div key={extra.id}>
              <h3 className="font-mono text-[12px] font-bold uppercase tracking-[0.18em] text-white/80">
                {formatPillarLabel(extra, 4 + eIdx)}
              </h3>
              <p className="mt-1 font-sans text-[16px] leading-relaxed text-white/90">
                {extra.body}
              </p>
            </div>
          ))}
        </div>
      )}
    </motion.article>
  );
}

/**
 * Scroll-linked CRT power-on sequence inside the TV aperture (strictly reversible; max 1 flash per pass).
 */
function CRTPowerOnOverlay({ p }: { p: MotionValue<number> }) {
  // Subtle glowing white CRT static + horizontal scanlines while seen at the end of the corridor
  const distantStaticOpacity = useTransform(p, [0.02, 0.12, 0.85, 0.91], [0.55, 0.92, 0.88, 0]);
  const lineX = useTransform(p, [CRT_BEATS.lineStart, CRT_BEATS.lineEnd], [0, 1]);
  const lineOpacity = useTransform(
    p,
    [CRT_BEATS.lineStart - 0.005, CRT_BEATS.lineStart + 0.005, CRT_BEATS.shutterStart + 0.015],
    [0, 1, 0],
  );
  const shutterScaleY = useTransform(p, [CRT_BEATS.shutterStart, CRT_BEATS.shutterEnd], [1, 0]);
  const flashOpacity = useTransform(
    p,
    [CRT_BEATS.lineStart, CRT_BEATS.flashPeak, CRT_BEATS.shutterEnd],
    [0, 0.82, 0],
  );
  const noiseOpacity = useTransform(
    p,
    [CRT_BEATS.noiseStart, CRT_BEATS.noisePeak, CRT_BEATS.noiseEnd],
    [0, 0.52, 0],
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
      {/* Top & bottom CRT black shutters parting from center */}
      <motion.div
        className="absolute inset-x-0 top-0 h-1/2 origin-top bg-[#040407]"
        style={{ scaleY: shutterScaleY }}
      />
      <motion.div
        className="absolute inset-x-0 bottom-0 h-1/2 origin-bottom bg-[#040407]"
        style={{ scaleY: shutterScaleY }}
      />

      {/* Glowing white static & horizontal scanlines visible at the vanishing point down the hallway */}
      <motion.div
        className="s2-crt-distant-static absolute inset-0"
        style={{ opacity: distantStaticOpacity }}
      />

      {/* Glowing horizontal CRT beam line (0.90 -> 0.92) */}
      <motion.div
        className="absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 origin-center"
        style={{
          scaleX: lineX,
          opacity: lineOpacity,
          background:
            "linear-gradient(90deg, transparent 0%, #48e5ff 20%, #f4fcff 50%, #ff68b4 80%, transparent 100%)",
          boxShadow: "0 0 14px rgba(130, 240, 255, 0.72)",
        }}
      />

      {/* Gentle sub-white flash peaking at 0.82 (never pure white, zero jiggle re-triggers) */}
      <motion.div
        className="absolute inset-0 bg-[#dff6ff]"
        style={{ opacity: flashOpacity }}
      />

      {/* Brief analog static noise clearing as loop starts at 0.96 */}
      <motion.div
        className="s2-crt-noise absolute inset-0"
        style={{ opacity: noiseOpacity }}
      />
    </div>
  );
}

/**
 * Reduced-motion / no-WebGL fallback: stacked cards transitioning dark -> retro,
 * simple fades, then the real Retro TV already powered on (no pinned scrolling).
 */
function TunnelFallback({
  cards,
  signage,
  profileName,
  profileStatus,
  timestampLabel,
}: {
  cards: readonly Scene2InfoCard[];
  signage: readonly Scene2ChatTurn[];
  profileName: string;
  profileStatus: string;
  timestampLabel: string;
}) {
  const themes = ["cyan", "magenta", "amber", "retro"] as const;
  return (
    <section
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="fallback"
      data-scroll3d-emerge="true"
      data-emerge-active="true"
      className="relative z-20 w-full bg-[#050508]"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-5 pb-12 pt-24 sm:px-8">
        <div className="space-y-2 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-cyan">
            {profileName} · {profileStatus} · {timestampLabel}
          </p>
          {signage.slice(0, 3).map((turn) => (
            <p key={turn.id} className="font-sans text-base text-white/80">
              {turn.text}
            </p>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {cards.map((card, idx) => {
            const theme = themes[idx % themes.length]!;
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35 }}
                className={`s2-fallback-card--${theme} rounded-2xl border p-6`}
              >
                <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-white/75">
                  {formatPillarLabel(card, idx)}
                </p>
                <h2 className="mt-2 font-display text-xl font-black uppercase text-white">
                  {card.title}
                </h2>
                {card.teaser && (
                  <p className="mt-1.5 font-sans text-base font-semibold text-white/85">
                    {card.teaser}
                  </p>
                )}
                <p className="mt-2.5 font-sans text-base leading-relaxed text-white/92">
                  {card.body}
                </p>
              </motion.article>
            );
          })}
        </div>
      </div>

      <RetroTVStage />
    </section>
  );
}

export function TunnelStage() {
  const reduce = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const siteConfig = useSiteConfig();

  // Client-only metrics & WebGL2 detection (safe for TanStack Start SSR — zero hydration mismatch)
  const [clientReady, setClientReady] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [viewport, setViewport] = useState({ vw: 1440, vh: 900 });
  const [activeStation, setActiveStation] = useState<TunnelStationKey>("about");
  const [loopActive, setLoopActive] = useState(false);
  const [tvInteractive, setTvInteractive] = useState(false);

  // TV hardware control states (real RetroTVFrame)
  const rawHeading = siteConfig["scene2_tv_heading"];
  const tvHeading =
    typeof rawHeading === "string" && rawHeading.trim().length > 0
      ? rawHeading.trim()
      : DEFAULT_TV_STAGE_HEADING;
  const rawAutoplay = siteConfig["scene2_tv_autoplay"];
  const autoplayDefaultOn = rawAutoplay !== "false" && rawAutoplay !== false;
  const profileName =
    typeof siteConfig["scene2_profile_name"] === "string" && siteConfig["scene2_profile_name"].trim()
      ? siteConfig["scene2_profile_name"].trim()
      : DEFAULT_SCENE2_PROFILE.name;
  const profileStatus =
    typeof siteConfig["scene2_profile_status"] === "string" &&
    siteConfig["scene2_profile_status"].trim()
      ? siteConfig["scene2_profile_status"].trim()
      : DEFAULT_SCENE2_PROFILE.status;
  const timestampLabel =
    typeof siteConfig["scene2_timestamp_label"] === "string" &&
    siteConfig["scene2_timestamp_label"].trim()
      ? siteConfig["scene2_timestamp_label"].trim()
      : DEFAULT_SCENE2_PROFILE.timestampLabel;

  const [cards, setCards] = useState<readonly Scene2InfoCard[]>(DEFAULT_SCENE2_CARDS);
  const [turns, setTurns] = useState<readonly Scene2ChatTurn[]>(DEFAULT_SCENE2_TURNS);
  const [messages, setMessages] = useState<AboutVoiceMessage[]>(() =>
    sortVisibleVoices(DEFAULT_SCENE2_TESTIMONIALS),
  );
  const [isOff, setIsOff] = useState(false);
  const [isPaused, setIsPaused] = useState(() => !autoplayDefaultOn);
  const [stepSignal, setStepSignal] = useState<TVStepSignal | null>(null);
  const [readerOpen, setReaderOpen] = useState(false);

  useEffect(() => {
    setIsPaused(!autoplayDefaultOn);
  }, [autoplayDefaultOn]);

  useEffect(() => {
    setClientReady(true);
    setWebglOk(checkWebGL2Support());
    const syncViewport = () => {
      setViewport({
        vw: window.innerWidth || 1440,
        vh: window.innerHeight || 900,
      });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

  // Load real Supabase content from existing tables (zero schema changes!)
  useEffect(() => {
    let mounted = true;
    async function loadContent() {
      try {
        const [cardsRes, turnsRes, msgsRes] = await Promise.all([
          supabase
            .from("scene2_info_cards")
            .select("id, sort_order, card_number, title, teaser, body, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(12),
          supabase
            .from("scene2_chat_turns")
            .select("id, sort_order, kind, text, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(20),
          supabase
            .from("about_messages")
            .select(
              "id, sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible, created_at",
            )
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(50),
        ]);
        if (!mounted) return;
        if (!cardsRes.error && Array.isArray(cardsRes.data) && cardsRes.data.length > 0) {
          setCards(
            cardsRes.data.map((row) => ({
              id: String(row.id),
              number: String(row.card_number || "01"),
              title: String(row.title || ""),
              teaser: String(row.teaser || ""),
              body: String(row.body || ""),
              draft: true,
            })),
          );
        }
        if (!turnsRes.error && Array.isArray(turnsRes.data) && turnsRes.data.length > 0) {
          setTurns(
            turnsRes.data.map((row, idx) => ({
              id: String(row.id),
              step: idx + 1,
              threshold: 0.05 * idx,
              kind: (row.kind as ChatTurnKind) || "out",
              ...(typeof row.text === "string" ? { text: row.text } : {}),
            })),
          );
        }
        if (!msgsRes.error && Array.isArray(msgsRes.data) && msgsRes.data.length > 0) {
          setMessages(sortVisibleVoices(msgsRes.data as AboutVoiceMessage[]));
        }
      } catch {
        // Keep defaults gracefully when offline or tables absent
      }
    }
    loadContent();
    return () => {
      mounted = false;
    };
  }, []);

  const signageTurns = useMemo(
    () =>
      turns
        .filter((t) => t.kind !== "cards" && typeof t.text === "string" && t.text.trim().length > 0)
        .slice(0, SIGNAGE_FRACS.length),
    [turns],
  );

  const metrics = useMemo(() => getTunnelMetrics(viewport.vw, viewport.vh), [viewport.vw, viewport.vh]);
  const isFallback = clientReady && (reduce || !webglOk);

  const { p, travel, yaw, pitch } = useTunnelCamera(sectionRef, metrics.L);

  // Single camera DOM transform derived atomically from `p` (exact match to tunnelScene.ts WebGL camera)
  const worldTransform = useTransform(p, (latest) => {
    const z = interpolateKeyframes(latest, KEYS, TRAVEL) * metrics.L;
    const y = interpolateKeyframes(latest, KEYS, YAW) * metrics.yawScale;
    const x = interpolateKeyframes(latest, KEYS, PITCH) * metrics.pitchScale;
    return `translateZ(${metrics.P.toFixed(1)}px) rotateX(${x.toFixed(3)}deg) rotateY(${y.toFixed(3)}deg) translateZ(${(-metrics.P).toFixed(1)}px) translateZ(${z.toFixed(1)}px)`;
  });

  // Studio backdrop behind the real TV fades in smoothly as corridor walls dim (0.78 -> 0.93)
  const studioBackdropOpacity = useTransform(p, [0.78, 0.93], [0, 1]);
  const stampOpacity = useTransform(p, [0.02, 0.05, 0.1], [0, 0.9, 0]);
  const tvAnchorOpacity = useTransform(p, [0, 0.04, 0.14], [0, 0.72, 1]);
  const tvHeadingOpacity = useTransform(p, [0.84, 0.94], [0, 1]);
  const tvHintOpacity = useTransform(p, [0.92, 0.97], [0, 1]);
  const hudOpacity = useTransform(p, [0.06, 0.14, 0.92, 0.98], [0, 0.92, 0.92, 0.55]);

  // Synchronize live tunnel camera state to the shared WebGL2 renderer without wiping `inView` on resize
  useEffect(() => {
    if (isFallback) {
      resetTunnelBridge();
      return;
    }
    const tb = tunnelBridge.state;
    tb.mounted = true;
    tb.vw = viewport.vw;
    tb.vh = viewport.vh;
    tb.fovDeg = metrics.fovDeg;
    tb.P = metrics.P;
    tb.L = metrics.L;
    tb.roomHalfW = metrics.roomHalfW;
    tb.roomHalfH = metrics.roomHalfH;
    tb.yaw = yaw.get() * metrics.yawScale;
    tb.pitch = pitch.get() * metrics.pitchScale;
  }, [isFallback, metrics, viewport.vw, viewport.vh, yaw, pitch]);

  // Reset shared tunnel bridge ONLY on actual unmount / fallback switch
  useEffect(() => {
    return () => {
      resetTunnelBridge();
    };
  }, [isFallback]);

  // Pause WebGL tunnel pass cleanly whenever section scrolls off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || isFallback || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        tunnelBridge.state.inView = entries[0]?.isIntersecting ?? false;
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [isFallback]);

  // Update shared bridge values + Nav.tsx `data-emerge-active` + active station key (only on station switch)
  useMotionValueEvent(p, "change", (latest) => {
    if (isFallback) return;
    const tb = tunnelBridge.state;
    tb.p = latest;
    tb.travel = travel.get();
    tb.yaw = yaw.get() * metrics.yawScale;
    tb.pitch = pitch.get() * metrics.pitchScale;
    tb.active = latest > 0.002;

    if (sectionRef.current) {
      const nextAct = latest >= 0.08 ? "true" : "false";
      if (sectionRef.current.dataset["emergeActive"] !== nextAct) {
        sectionRef.current.dataset["emergeActive"] = nextAct;
        // Let unmodified Nav.tsx scroll-spy re-evaluate immediately when crossing 0.08
        window.dispatchEvent(new Event("scroll"));
      }
    }

    const nextLoop = latest >= CRT_BEATS.loopPlayAt;
    setLoopActive((prev) => (prev === nextLoop ? prev : nextLoop));
    const nextTvInt = latest >= 0.88;
    setTvInteractive((prev) => (prev === nextTvInt ? prev : nextTvInt));

    let nextStation: TunnelStationKey = "about";
    if (latest >= 0.84) nextStation = "tv";
    else if (latest >= 0.67) nextStation = "experience";
    else if (latest >= 0.5) nextStation = "vision";
    else if (latest >= 0.28) nextStation = "mission";
    setActiveStation((prev) => (prev === nextStation ? prev : nextStation));
  });

  const scrollToStation = useCallback((station: TunnelStationKey) => {
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: Math.round(sectionTop + STATION[station] * maxScroll),
      behavior: "smooth",
    });
  }, []);

  // Expose station jump listener for Nav or keyboard shortcuts
  useEffect(() => {
    const onJump = (e: Event) => {
      const key = (e as CustomEvent<TunnelStationKey>).detail;
      if (key && key in STATION) scrollToStation(key);
    };
    window.addEventListener("gz:tunnel-jump", onJump);
    return () => window.removeEventListener("gz:tunnel-jump", onJump);
  }, [scrollToStation]);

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

  if (isFallback) {
    return (
      <TunnelFallback
        cards={cards}
        signage={signageTurns}
        profileName={profileName}
        profileStatus={profileStatus}
        timestampLabel={timestampLabel}
      />
    );
  }

  // Primary 4 cards on the 4 tunnel walls (any extra admin cards nest inside pillar 04 so nothing disappears)
  const primaryCards = cards.slice(0, 4);
  const extraCards = cards.slice(4);

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="tunnel"
      data-scroll3d-emerge="true"
      data-emerge-active="false"
      className="s2-tunnel-track relative z-10 w-full scroll-mt-0"
    >
      {/* Screen-reader & DOM reading order fallback (always real HTML in exact sequence) */}
      <div className="sr-only">
        {cards.map((c, idx) => (
          <div key={`sr-${c.id}`}>
            <h2>{formatPillarLabel(c, idx)}</h2>
            <p>{c.teaser}</p>
            <p>{c.body}</p>
          </div>
        ))}
      </div>

      {/* Pinned CSS-3D viewport sharing exact perspective P with WebGL tunnel camera */}
      <div
        className="sticky top-0 h-[100svh] w-full overflow-hidden"
        style={{
          perspective: `${metrics.P.toFixed(1)}px`,
          perspectiveOrigin: "50% 50%",
        }}
      >
        {/* TV Studio Backdrop smoothly fading in as walls ahead dim (0.78 -> 0.93) */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{ opacity: studioBackdropOpacity }}
        >
          <img
            src="/scene2/tv-studio-bg.jpg"
            alt=""
            draggable={false}
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover object-bottom"
          />
          <div className="s2-tv-top-fade" />
        </motion.div>

        {/* Tunnel DOM 3D World: entrance signage + 4 pillar panels + REAL Retro TV at -L */}
        <motion.div
          className="s2-tunnel-world pointer-events-none absolute inset-0 z-10"
          style={{ transform: worldTransform }}
        >
          {/* Entrance station stamp reusing admin profile & timestamp labels */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 text-center"
            style={{
              opacity: stampOpacity,
              transform: `translate3d(-50%, -50%, ${-(0.025 * metrics.L + 360)}px) translate3d(0, -240px, 0)`,
            }}
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-cyan/85">
              {profileName} · {profileStatus} · {timestampLabel}
            </p>
          </motion.div>

          {/* Entrance signage reusing admin-editable scene2_chat_turns */}
          {signageTurns.map((turn, idx) => (
            <TunnelSignageLine
              key={turn.id}
              text={turn.text!}
              p={p}
              frac={SIGNAGE_FRACS[idx] ?? 0.04 + idx * 0.03}
              L={metrics.L}
              idx={idx}
              portrait={metrics.portrait}
              roomHalfW={metrics.roomHalfW}
            />
          ))}

          {/* Four pillar wall panels (01 left, 02 ceiling, 03 right, 04 floor) */}
          {primaryCards.map((card, idx) => {
            const placement = PILLAR_PLACEMENTS[idx];
            if (!placement) return null;
            return (
              <TunnelPillarPanel
                key={card.id}
                card={card}
                extraCards={idx === 3 ? extraCards : []}
                placement={placement}
                index={idx}
                p={p}
                L={metrics.L}
                portrait={metrics.portrait}
                roomHalfW={metrics.roomHalfW}
                roomHalfH={metrics.roomHalfH}
                panelTiltDeg={metrics.panelTiltDeg}
              />
            );
          })}

          {/* REAL Retro TV mounted at exact depth -L (renders at scale 1.000 at travel = L!) */}
          <motion.div
            data-tunnel-tv-anchor="true"
            className="s2-tunnel-tv-slot absolute left-1/2 top-1/2 flex w-full max-w-5xl flex-col items-center px-1 pt-[72px] pb-4 sm:px-6 sm:pt-[76px]"
            style={{
              opacity: tvAnchorOpacity,
              pointerEvents: tvInteractive ? "auto" : "none",
              transform: `translate3d(-50%, -50%, ${-metrics.L}px)`,
            }}
          >
            <motion.div
              className="mb-4 flex flex-col items-center text-center sm:mb-5"
              style={{ opacity: tvHeadingOpacity }}
            >
              <h2 className="s2-tv-heading max-w-3xl font-display text-[clamp(1.25rem,3vw,2.35rem)] font-black uppercase leading-[1.02] tracking-tight text-white">
                {tvHeading}
              </h2>
            </motion.div>

            <RetroTVFrame
              variant="neon"
              poweredOn={loopActive}
              isOff={isOff}
              isPaused={isPaused}
              onTogglePower={handleTogglePower}
              onTogglePause={handleTogglePause}
              onPrevMessage={handlePrevMessage}
              onNextMessage={handleNextMessage}
            >
              <div className="relative h-full w-full">
                <TVCarousel
                  messages={messages}
                  scrollProgress={p}
                  reduceMotion={reduce}
                  isPoweredOff={isOff}
                  isUserPaused={isPaused}
                  loopActive={loopActive}
                  stepSignal={stepSignal}
                  onReaderOpenChange={setReaderOpen}
                />
                <CRTPowerOnOverlay p={p} />
              </div>
            </RetroTVFrame>

            <motion.p
              className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-white/60 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)] sm:mt-2"
              style={{ opacity: tvHintOpacity }}
            >
              {isOff
                ? "TV off · Press power dial to turn on"
                : readerOpen
                  ? "Esc to close · Arrows to browse"
                  : isPaused
                    ? "Paused · Use arrows or play dial"
                    : "Drag · Click Read"}
            </motion.p>
          </motion.div>
        </motion.div>

        {/* Subtle side station dots locked inside the sticky tunnel viewport */}
        <motion.nav
          aria-label="About tunnel stations"
          className="pointer-events-auto absolute right-2.5 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2.5 sm:right-5"
          style={{ opacity: hudOpacity }}
        >
          {STATION_ORDER.map((st) => {
            const isActive = activeStation === st.key;
            return (
              <button
                key={st.key}
                type="button"
                aria-label={st.label}
                aria-current={isActive ? "step" : undefined}
                onClick={() => scrollToStation(st.key)}
                className="group flex items-center gap-1.5 rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
                data-tunnel-dot={st.key}
              >
                <span className="hidden font-mono text-[10px] uppercase tracking-wider text-white/75 transition-opacity group-hover:opacity-100 sm:inline sm:opacity-0">
                  {st.short}
                </span>
                <span
                  data-active={isActive ? "true" : "false"}
                  className="s2-station-dot block h-2.5 w-2.5 rounded-full border border-white/40 bg-white/15 transition-all"
                />
              </button>
            );
          })}
        </motion.nav>
      </div>
    </section>
  );
}
