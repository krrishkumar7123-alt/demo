import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
import { createBrickMortarMaskDataUrl, createStoneSlabDataUrl } from "./corridorArt";
import { RetroTVFrame } from "./RetroTVFrame";
import { RetroTVStage } from "./RetroTVStage";
import { TVCarousel, type TVStepSignal } from "./TVCarousel";
import {
  CRT_BEATS,
  GRAFFITI_WINDOWS,
  KEYS,
  PILLAR_PLACEMENTS,
  PITCH,
  STATION,
  TRAVEL,
  YAW,
  getFlushNicheGeometries,
  getTunnelMetrics,
  interpolateKeyframes,
  type FlushNicheGeometry,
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
 * Custom sprayed SVG spilling-teacup tag (replaces the ☕ emoji inside admin tea lines).
 */
function SpillingTeacupTag({ color }: { color: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 92 108"
      className="inline-block h-[1.5em] w-[1.28em] align-middle"
      style={{ marginLeft: "0.14em", marginBottom: "-0.3em", filter: "drop-shadow(3px 4px 0 #070507)" }}
    >
      {/* Tilted sprayed cup */}
      <g transform="rotate(26 42 38)">
        <path
          d="M16 24h44l-5 30c-1 7-7 12-14 12H35c-7 0-13-5-14-12L16 24Z"
          fill="#fff5fa"
          stroke={color}
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M58 30h8c7 0 11 5 9 11-2 6-8 9-16 8"
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      {/* Painted tea splash pouring out toward the floor */}
      <path
        d="M58 46c10 4 19 14 17 24-2 8-6 12-7 22-1 5-6 5-7 0-1-9 2-14-4-20-6 6-5 14-8 19-2 3-6 2-6-2 0-9 5-16 4-23-4 2-9 2-11-3 7-4 14-10 22-17Z"
        fill={color}
      />
      <circle cx="77" cy="92" r="3.5" fill={color} />
      <circle cx="52" cy="100" r="2.6" fill="#fff5fa" />
    </svg>
  );
}

/**
 * Splits admin text dynamically so "TEA" scales ~2x and any coffee/tea emoji renders as the painted SVG teacup tag.
 */
function renderGraffitiText(text: string, colorHex: string, bigLine: boolean) {
  const cleaned = text.replace(/\uFE0F/g, "");
  const parts = cleaned.split(/(\btea\b|☕)/gi);
  return parts.map((part, idx) => {
    if (part === "☕") {
      return <SpillingTeacupTag key={`cup-${idx}`} color={colorHex} />;
    }
    if (part.toLowerCase() === "tea") {
      return (
        <span
          key={`tea-${idx}`}
          className="inline-block px-1 align-baseline text-white"
          style={{
            fontSize: bigLine ? "1.92em" : "1.55em",
            lineHeight: 0.85,
            color: "#fff8fc",
            textShadow: `-2px -2px 0 ${colorHex}, 5px 6px 0 #070507, 0 0 26px ${colorHex}`,
            transform: "rotate(-4deg)",
          }}
        >
          {part}
        </span>
      );
    }
    return <span key={`txt-${idx}`}>{part}</span>;
  });
}

/**
 * Scroll-linked spray-painted graffiti on the raw entrance brick walls.
 * Reveals strictly left-to-right behind a moving mist cloud, followed by paint drips and doodles.
 */
function TunnelGraffitiTag({
  text,
  p,
  windowRange,
  L,
  side,
  depthFrac,
  yOffset,
  tiltDeg,
  accent,
  isPrimary,
  portrait,
  roomHalfW,
}: {
  text: string;
  p: MotionValue<number>;
  windowRange: { start: number; end: number };
  L: number;
  side: "left" | "right";
  depthFrac: number;
  yOffset: number;
  tiltDeg: number;
  accent: "pink" | "lime" | "cyan";
  isPrimary: boolean;
  portrait: boolean;
  roomHalfW: number;
}) {
  const t = useTransform(p, [windowRange.start, windowRange.end], [0, 1]);
  const clipPath = useTransform(t, (v) => `inset(-28% ${(1 - v) * 100}% -48% -6%)`);
  const mistX = useTransform(t, (v) => `${Math.min(100, Math.max(0, v * 100)).toFixed(1)}%`);
  const mistOpacity = useTransform(t, [0, 0.06, 0.92, 1], [0, 0.95, 0.9, 0]);
  const dripScaleY = useTransform(t, [0.7, 1], [0, 1]);
  const doodleScale = useTransform(t, [0.65, 1], [0, 1]);
  const doodleOpacity = useTransform(t, [0.65, 0.92], [0, 0.96]);

  const colorHex = accent === "pink" ? "#ff2a94" : accent === "lime" ? "#c2ff2e" : "#1be8ff";
  const mistColor =
    accent === "pink"
      ? "rgba(255,42,148,0.52)"
      : accent === "lime"
        ? "rgba(194,255,46,0.48)"
        : "rgba(27,232,255,0.5)";

  const zPos = -depthFrac * L;
  const xPos = side === "left" ? -roomHalfW + 1.5 : roomHalfW - 1.5;
  const rotY = side === "left" ? 90 : -90;
  const widthPx = portrait ? (isPrimary ? 270 : 240) : isPrimary ? 440 : 370;

  return (
    <div
      aria-hidden="true"
      data-tunnel-graffiti={side}
      className="s2-graffiti pointer-events-none absolute left-1/2 top-1/2"
      style={{
        width: `${widthPx}px`,
        transform: `translate3d(-50%, -50%, ${zPos}px) translate3d(${xPos}px, ${yOffset}px, 0) rotateY(${rotY}deg) rotateZ(${tiltDeg}deg)`,
      }}
    >
      <div className="relative overflow-visible">
        {/* Painted doodles (crown, arrow, stars, sparkles) popping in last */}
        {isPrimary && (
          <motion.svg
            viewBox="0 0 120 44"
            className={`absolute -top-9 ${side === "left" ? "left-1" : "right-1"} h-8 w-20 sm:h-10 sm:w-24`}
            style={{ opacity: doodleOpacity, scale: doodleScale, transformOrigin: "center bottom" }}
          >
            <path
              d="M12 36L8 12l24 14 28-20 26 20 22-14-4 24Z"
              fill="none"
              stroke={accent === "pink" ? "#c2ff2e" : "#ff2a94"}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
            {!portrait && (
              <>
                <circle cx="10" cy="7" r="4" fill="#1be8ff" />
                <circle cx="60" cy="3" r="4" fill="#fff8fc" />
                <circle cx="108" cy="7" r="4" fill="#c2ff2e" />
              </>
            )}
          </motion.svg>
        )}

        {/* Reveal mask: letters paint directly onto brick left-to-right */}
        <motion.div style={{ clipPath }}>
          <p
            className={`${isPrimary ? "s2-graffiti-paint" : "s2-graffiti-marker"} s2-graffiti--${accent} break-words`}
            style={{
              fontSize: isPrimary
                ? portrait
                  ? "26px"
                  : "40px"
                : portrait
                  ? "18px"
                  : "26px",
            }}
          >
            {renderGraffitiText(text, colorHex, isPrimary)}
          </p>
        </motion.div>

        {/* Travelling spray-can mist cloud */}
        <motion.span
          className="pointer-events-none absolute top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            left: mistX,
            opacity: mistOpacity,
            background: `radial-gradient(circle, rgba(255,255,255,0.68) 0%, ${mistColor} 32%, transparent 70%)`,
          }}
        />

        {/* Paint drips extending downward after the line completes */}
        {isPrimary && (
          <div className="pointer-events-none absolute inset-x-4 top-[96%] flex justify-around">
            <motion.span
              className="s2-graffiti-drip h-9 w-[5px]"
              style={{ backgroundColor: colorHex, scaleY: dripScaleY }}
            />
            <motion.span
              className="s2-graffiti-drip h-14 w-[6px]"
              style={{ backgroundColor: colorHex, scaleY: dripScaleY }}
            />
            {!portrait && (
              <motion.span
                className="s2-graffiti-drip h-10 w-[4px]"
                style={{ backgroundColor: colorHex, scaleY: dripScaleY }}
              />
            )}
            <motion.span
              className="s2-graffiti-drip h-7 w-[5px]"
              style={{ backgroundColor: colorHex, scaleY: dripScaleY }}
            />
          </div>
        )}

        {/* Secondary corner sparkle doodle tucked away from the adjacent stone niche */}
        {isPrimary && !portrait && (
          <motion.svg
            viewBox="0 0 64 64"
            className={`absolute -bottom-6 ${side === "left" ? "-left-8" : "-right-8"} h-10 w-10`}
            style={{ opacity: doodleOpacity, scale: doodleScale }}
          >
            <path
              d="M32 4l6 20 22 6-22 6-6 24-6-24-22-6 22-6Z"
              fill={accent === "lime" ? "#1be8ff" : "#c2ff2e"}
            />
          </motion.svg>
        )}
      </div>
    </div>
  );
}

/**
 * Recessed stone slab niche mounted 100% FLAT onto its architectural wall, ceiling, or floor plane.
 * Never floats, never billboards, never crosses the Retro TV during final approach.
 */
function TunnelStoneNiche({
  card,
  extraCards,
  placement,
  geom,
  index,
  p,
  portrait,
  roomHalfW,
  roomHalfH,
}: {
  card: Scene2InfoCard;
  extraCards: readonly Scene2InfoCard[];
  placement: PillarPlacement;
  geom: FlushNicheGeometry;
  index: number;
  p: MotionValue<number>;
  portrait: boolean;
  roomHalfW: number;
  roomHalfH: number;
}) {
  // Smooth fade strictly so distant/passed carvings settle quietly & zero overlap occurs at TV landing
  const opacity = useTransform(
    p,
    [placement.approachStart - 0.04, placement.approachStart + 0.04, placement.dwellEnd + 0.03, placement.exitEnd + 0.03],
    [0.12, 1, 1, 0],
  );
  const [interactive, setInteractive] = useState(false);

  useMotionValueEvent(p, "change", (latest) => {
    const inside = latest >= placement.dwellStart - 0.03 && latest <= placement.dwellEnd + 0.03;
    setInteractive((prev) => (prev === inside ? prev : inside));
  });

  // Exact flush plane coordinates (1px proud solely to avoid WebGL depth z-fighting)
  let transform = "";
  if (placement.wall === "left") {
    transform = `translate3d(-50%, -50%, ${geom.zNiche.toFixed(1)}px) translate3d(${(-roomHalfW + 1).toFixed(1)}px, 0, 0) rotateY(90deg)`;
  } else if (placement.wall === "right") {
    transform = `translate3d(-50%, -50%, ${geom.zNiche.toFixed(1)}px) translate3d(${(roomHalfW - 1).toFixed(1)}px, 0, 0) rotateY(-90deg)`;
  } else if (placement.wall === "ceiling") {
    transform = `translate3d(-50%, -50%, ${geom.zNiche.toFixed(1)}px) translate3d(0, ${(-roomHalfH + 1).toFixed(1)}px, 0) rotateX(-90deg)`;
  } else {
    transform = `translate3d(-50%, -50%, ${geom.zNiche.toFixed(1)}px) translate3d(0, ${(roomHalfH - 1).toFixed(1)}px, 0) rotateX(90deg)`;
  }

  // Compensate gently for dwell perspective scale so rendered body copy stays >= 16px on screen
  const bodyPx = portrait
    ? Math.max(12, Math.min(16, Math.round(16.5 / Math.max(0.8, geom.scaleAtDwell))))
    : Math.max(15, Math.min(22, Math.round(17 / Math.max(0.75, geom.scaleAtDwell))));
  const headingPx = portrait ? 20 : 32;

  return (
    <motion.article
      data-tunnel-pillar={placement.key}
      className={`s2-niche s2-niche--${placement.accent} absolute left-1/2 top-1/2 select-text`}
      style={{
        width: `${geom.widthPx}px`,
        maxHeight: `${geom.heightPx}px`,
        opacity,
        pointerEvents: interactive ? "auto" : "none",
        transform,
      }}
    >
      <div className="relative z-10">
        <p className="s2-chiselled-eyebrow font-mono text-[12px] font-bold uppercase tracking-[0.22em]">
          {formatPillarLabel(card, index)}
        </p>
        <h2
          className="s2-chiselled mt-1.5 font-display font-black uppercase leading-[1.04] tracking-tight"
          style={{ fontSize: `${headingPx}px` }}
        >
          {card.title}
        </h2>
        <div className="s2-carved-rule mt-2 w-full" aria-hidden="true" />
        {card.teaser && (
          <p
            className="s2-inlay-teaser mt-2.5 font-sans font-semibold leading-snug"
            style={{ fontSize: `${Math.max(12, bodyPx - 1)}px` }}
          >
            {card.teaser}
          </p>
        )}
        <p
          className="s2-inlay-body mt-2 font-sans leading-relaxed"
          style={{ fontSize: `${bodyPx}px` }}
        >
          {card.body}
        </p>

        {extraCards.length > 0 && (
          <div className="mt-4 space-y-3 border-t border-[#1c120d]/40 pt-3">
            {extraCards.map((extra, eIdx) => (
              <div key={extra.id}>
                <h3 className="s2-chiselled-eyebrow font-mono text-[12px] font-bold uppercase tracking-[0.18em]">
                  {formatPillarLabel(extra, 4 + eIdx)}
                </h3>
                <p
                  className="s2-inlay-body mt-1 font-sans leading-relaxed"
                  style={{ fontSize: `${Math.max(15, bodyPx - 1)}px` }}
                >
                  {extra.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Static stone grain running straight over the chiselled letters so nothing reads as pasted UI */}
      <div className="s2-niche-grain" aria-hidden="true" />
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
  stoneTexUrl,
  mortarMaskUrl,
}: {
  cards: readonly Scene2InfoCard[];
  signage: readonly Scene2ChatTurn[];
  profileName: string;
  profileStatus: string;
  timestampLabel: string;
  stoneTexUrl: string;
  mortarMaskUrl: string;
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
      className="relative z-20 w-full bg-[#0d0a0a]"
      style={
        {
          "--s2-stone-tex": stoneTexUrl ? `url("${stoneTexUrl}")` : "none",
          "--s2-mortar-mask": mortarMaskUrl ? `url("${mortarMaskUrl}")` : "none",
        } as CSSProperties
      }
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-7 px-5 pb-12 pt-24 sm:px-8">
        <div className="space-y-4 text-center">
          <p className="s2-graffiti-marker s2-graffiti--cyan text-sm uppercase tracking-[0.22em]">
            {profileName} · {profileStatus} · {timestampLabel}
          </p>
          {signage.slice(0, 4).map((turn, idx) => {
            const lower = (turn.text ?? "").toLowerCase();
            const isTea = lower.includes("tea") || lower.includes("spill");
            const color = idx % 2 === 0 ? "pink" : "lime";
            const hex = color === "pink" ? "#ff2a94" : "#c2ff2e";
            return (
              <p
                key={turn.id}
                className={`${isTea ? "s2-graffiti-paint text-2xl sm:text-4xl" : "s2-graffiti-marker text-lg sm:text-xl"} s2-graffiti--${color}`}
                style={{ transform: `rotate(${idx % 2 === 0 ? -2.5 : 2.5}deg)` }}
              >
                {renderGraffitiText(turn.text ?? "", hex, isTea)}
              </p>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {cards.map((card, idx) => {
            const theme = themes[idx % themes.length]!;
            return (
              <article
                key={card.id}
                className={`s2-niche s2-niche--${theme} relative p-6`}
              >
                <div className="relative z-10">
                  <p className="s2-chiselled-eyebrow font-mono text-xs font-bold uppercase tracking-[0.2em]">
                    {formatPillarLabel(card, idx)}
                  </p>
                  <h2 className="s2-chiselled mt-2 font-display text-xl font-black uppercase">
                    {card.title}
                  </h2>
                  <div className="s2-carved-rule mt-2 w-full" aria-hidden="true" />
                  {card.teaser && (
                    <p className="s2-inlay-teaser mt-2 font-sans text-base font-semibold">
                      {card.teaser}
                    </p>
                  )}
                  <p className="s2-inlay-body mt-2 font-sans text-base leading-relaxed">
                    {card.body}
                  </p>
                </div>
                <div className="s2-niche-grain" aria-hidden="true" />
              </article>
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
        .slice(0, GRAFFITI_WINDOWS.length),
    [turns],
  );

  // Dynamically identify the two primary spray-painted tea lines (never hardcoding text!)
  const graffitiPlan = useMemo(() => {
    const list = signageTurns;
    let primaryA = list.findIndex((t) => /\btea\b|☕/i.test(t.text ?? ""));
    let primaryB = list.findIndex((t, i) => i !== primaryA && /spill/i.test(t.text ?? ""));
    if (primaryA === -1 && list.length > 0) primaryA = list.length >= 2 ? list.length - 2 : 0;
    if (primaryB === -1 && list.length > 1) {
      primaryB = primaryA === list.length - 1 ? list.length - 2 : list.length - 1;
    }
    const others = list.filter((_, i) => i !== primaryA && i !== primaryB);
    return {
      leftPrimary: primaryA >= 0 ? list[primaryA] : undefined,
      rightPrimary: primaryB >= 0 ? list[primaryB] : undefined,
      others,
    };
  }, [signageTurns]);

  // Pre-render rough stone slab texture & brick mortar speckle mask ONCE on client (never animated)
  const [surfaceUrls, setSurfaceUrls] = useState({ stone: "", mortar: "" });
  useEffect(() => {
    try {
      setSurfaceUrls({
        stone: createStoneSlabDataUrl(),
        mortar: createBrickMortarMaskDataUrl(),
      });
    } catch {
      // ignore if canvas blocked in headless test
    }
  }, []);

  const metrics = useMemo(() => getTunnelMetrics(viewport.vw, viewport.vh), [viewport.vw, viewport.vh]);
  const nicheGeoms = useMemo(() => getFlushNicheGeometries(metrics), [metrics]);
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
  const stampOpacity = useTransform(p, [0.005, 0.03, 0.11], [0, 0.85, 0]);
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

  // Update shared bridge values synchronously from exact same `interpolateKeyframes` + Nav.tsx active flag
  useMotionValueEvent(p, "change", (latest) => {
    if (isFallback) return;
    const tb = tunnelBridge.state;
    tb.p = latest;
    tb.travel = interpolateKeyframes(latest, KEYS, TRAVEL) * metrics.L;
    tb.yaw = interpolateKeyframes(latest, KEYS, YAW) * metrics.yawScale;
    tb.pitch = interpolateKeyframes(latest, KEYS, PITCH) * metrics.pitchScale;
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
        stoneTexUrl={surfaceUrls.stone}
        mortarMaskUrl={surfaceUrls.mortar}
      />
    );
  }

  // Primary 4 cards carved flush into the 4 surfaces (extra admin cards nest inside 04 floor stone)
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
      style={
        {
          "--s2-stone-tex": surfaceUrls.stone ? `url("${surfaceUrls.stone}")` : "none",
          "--s2-mortar-mask": surfaceUrls.mortar ? `url("${surfaceUrls.mortar}")` : "none",
        } as CSSProperties
      }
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
          {/* Entrance station stamp stenciled directly on the left entrance brick */}
          <motion.div
            aria-hidden="true"
            className="s2-graffiti pointer-events-none absolute left-1/2 top-1/2"
            style={{
              opacity: stampOpacity,
              transform: `translate3d(-50%, -50%, ${-(0.025 * metrics.L)}px) translate3d(${(-metrics.roomHalfW + 8).toFixed(1)}px, -210px, 0) rotateY(90deg) rotateZ(-3deg)`,
            }}
          >
            <p className="s2-graffiti-marker s2-graffiti--cyan text-[13px] uppercase tracking-[0.22em]">
              {profileName} · {profileStatus} · {timestampLabel}
            </p>
          </motion.div>

          {/* Secondary admin turns rendered as smaller Permanent Marker brick tags (zero pills!) */}
          {graffitiPlan.others.map((turn, idx) => (
            <TunnelGraffitiTag
              key={turn.id}
              text={turn.text!}
              p={p}
              windowRange={GRAFFITI_WINDOWS[2 + (idx % 2)]!}
              L={metrics.L}
              side={idx % 2 === 0 ? "left" : "right"}
              depthFrac={idx % 2 === 0 ? 0.032 : 0.048}
              yOffset={idx % 2 === 0 ? -135 : -130}
              tiltDeg={idx % 2 === 0 ? -3 : 3}
              accent={idx % 2 === 0 ? "cyan" : "lime"}
              isPrimary={false}
              portrait={metrics.portrait}
              roomHalfW={metrics.roomHalfW}
            />
          ))}

          {/* Primary spray-painted tea lines flat on opposite entrance brick walls */}
          {graffitiPlan.leftPrimary && (
            <TunnelGraffitiTag
              key={graffitiPlan.leftPrimary.id}
              text={graffitiPlan.leftPrimary.text!}
              p={p}
              windowRange={GRAFFITI_WINDOWS[0]}
              L={metrics.L}
              side="left"
              depthFrac={metrics.portrait ? 0.044 : 0.056}
              yOffset={metrics.portrait ? 20 : 18}
              tiltDeg={-4}
              accent="pink"
              isPrimary
              portrait={metrics.portrait}
              roomHalfW={metrics.roomHalfW}
            />
          )}
          {graffitiPlan.rightPrimary && (
            <TunnelGraffitiTag
              key={graffitiPlan.rightPrimary.id}
              text={graffitiPlan.rightPrimary.text!}
              p={p}
              windowRange={GRAFFITI_WINDOWS[1]}
              L={metrics.L}
              side="right"
              depthFrac={metrics.portrait ? 0.072 : 0.095}
              yOffset={metrics.portrait ? 110 : 75}
              tiltDeg={4}
              accent="lime"
              isPrimary
              portrait={metrics.portrait}
              roomHalfW={metrics.roomHalfW}
            />
          )}

          {/* Four pillar stone niches carved flush into left wall, ceiling, right wall & floor */}
          {primaryCards.map((card, idx) => {
            const placement = PILLAR_PLACEMENTS[idx];
            const geom = nicheGeoms[idx];
            if (!placement || !geom) return null;
            return (
              <TunnelStoneNiche
                key={card.id}
                card={card}
                extraCards={idx === 3 ? extraCards : []}
                placement={placement}
                geom={geom}
                index={idx}
                p={p}
                portrait={metrics.portrait}
                roomHalfW={metrics.roomHalfW}
                roomHalfH={metrics.roomHalfH}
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
