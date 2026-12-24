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
import { createBrickMortarMaskDataUrl } from "./corridorArt";
import { RetroTVFrame } from "./RetroTVFrame";
import { RetroTVStage } from "./RetroTVStage";
import { TVBroadcastScreen, type TVStepSignal } from "./TVBroadcastScreen";
import {
  CAM_X_DESKTOP,
  CAM_Y_DESKTOP,
  CRT_BEATS,
  GRAFFITI_WINDOWS,
  KEYS,
  PITCH,
  STATION,
  TRAVEL,
  WALL_PLACEMENTS,
  YAW,
  getTunnelMetrics,
  getWallBayGeometries,
  interpolateKeyframes,
  type TunnelStationKey,
  type WallBayGeometry,
  type WallGraffitiPlacement,
} from "./timeline";
import { resetTunnelBridge, tunnelBridge } from "./tunnelBridge";
import { useTunnelCamera } from "./useTunnelCamera";
import "./scene2.css";
import "./tunnel.css";

const DEFAULT_TV_STAGE_HEADING = "GenZone Broadcast";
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
 * Renders gallery wall signage lines with subtle accent emphasis on keywords like "tea".
 */
function renderGraffitiText(text: string, colorHex: string, bigLine: boolean) {
  const cleaned = text.replace(/\uFE0F/g, "").replace(/☕/g, "").trim();
  const parts = cleaned.split(/(\btea\b)/gi);
  return parts.map((part, idx) => {
    if (part.toLowerCase() === "tea") {
      return (
        <span
          key={`tea-${idx}`}
          className="inline-block px-1 align-baseline font-black"
          style={{
            fontSize: bigLine ? "1.35em" : "1.15em",
            lineHeight: 0.92,
            color: colorHex,
            textShadow: `0 0 22px ${colorHex}66, 0 4px 16px rgba(0,0,0,0.85)`,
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
 * Scroll-linked architectural entrance wall typography matching the gallery corridor aesthetic.
 */
function TunnelGraffitiTag({
  text,
  p,
  windowRange,
  L,
  side,
  depthFrac,
  yOffset,
  tiltDeg: _tiltDeg,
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
  const revealOpacity = useTransform(t, [0, 0.25, 1], [0.15, 0.9, 1]);
  const revealX = useTransform(t, [0, 1], [side === "left" ? -18 : 18, 0]);

  const colorHex = accent === "pink" ? "#e48e44" : accent === "lime" ? "#24ccda" : "#d43888";
  const zPos = -depthFrac * L;
  const xPos = side === "left" ? -roomHalfW + (portrait ? 24 : 1.5) : roomHalfW - (portrait ? 24 : 1.5);
  const rotY = side === "left" ? (portrait ? 66 : 90) : portrait ? -66 : -90;
  const widthPx = portrait ? (isPrimary ? 275 : 240) : isPrimary ? 460 : 380;

  return (
    <div
      aria-hidden="true"
      data-tunnel-graffiti={side}
      className="s2-graffiti pointer-events-none absolute left-1/2 top-1/2"
      style={{
        width: `${widthPx}px`,
        transform: `translate3d(-50%, -50%, ${zPos}px) translate3d(${xPos}px, ${yOffset}px, 0) rotateY(${rotY}deg)`,
      }}
    >
      <motion.div style={{ opacity: revealOpacity, x: revealX }}>
        {isPrimary && (
          <div className="mb-2 flex items-center gap-2.5" aria-hidden="true">
            <span className="h-[1px] w-7 bg-white/45" />
            <span
              className="h-[2px] w-12"
              style={{ background: `linear-gradient(90deg, ${colorHex}, transparent)` }}
            />
          </div>
        )}
        <p
          className={`${isPrimary ? "s2-graffiti-paint" : "s2-graffiti-marker"} s2-graffiti--${accent} break-words`}
          style={{
            fontSize: isPrimary
              ? portrait
                ? "22px"
                : "34px"
              : portrait
                ? "13px"
                : "16px",
          }}
        >
          {renderGraffitiText(text, colorHex, isPrimary)}
        </p>
      </motion.div>
    </div>
  );
}

const BAY_ACCENTS: Record<
  WallGraffitiPlacement["accent"],
  {
    hex: string;
    headingClass: string;
    slashBg: string;
  }
> = {
  pink: {
    hex: "#f4b168",
    headingClass: "s2-graffiti-wall-heading--amber",
    slashBg: "linear-gradient(90deg, #f4b168 0%, #24ccda 55%, transparent 100%)",
  },
  amber: {
    hex: "#24ccda",
    headingClass: "s2-graffiti-wall-heading--cyan",
    slashBg: "linear-gradient(90deg, #24ccda 0%, #d43888 60%, transparent 100%)",
  },
  cyan: {
    hex: "#e25aa2",
    headingClass: "s2-graffiti-wall-heading--pink",
    slashBg: "linear-gradient(90deg, #e25aa2 0%, #24ccda 60%, transparent 100%)",
  },
  lime: {
    hex: "#f4b168",
    headingClass: "s2-graffiti-wall-heading--violet",
    slashBg: "linear-gradient(90deg, #f4b168 0%, #9b42d6 60%, transparent 100%)",
  },
};

const MSG_ACCENT_HEX = {
  pink: "#e25aa2",
  cyan: "#24ccda",
  yellow: "#f4b168",
} as const;

/**
 * Paired architectural wall bay flush onto Left/Right matte gallery walls:
 * upper half = Pillar heading/copy (`01 About`, `02 Mission`, ...),
 * lower half directly below it = paired Panel Message quote (`From the Faculty`, etc.).
 * Frameless editorial typography over fluid-swirl walls — camera pans & dollies smoothly between tiers.
 */
function TunnelWallBay({
  card,
  extraCards,
  messages,
  placement,
  geom,
  index,
  p,
  portrait,
  roomHalfW,
}: {
  card: Scene2InfoCard;
  extraCards: readonly Scene2InfoCard[];
  messages: readonly AboutVoiceMessage[];
  placement: WallGraffitiPlacement;
  geom: WallBayGeometry;
  index: number;
  p: MotionValue<number>;
  portrait: boolean;
  roomHalfW: number;
}) {
  const opacity = useTransform(
    p,
    index === 0
      ? [0.02, 0.09, placement.dwellEnd + 0.03, placement.exitEnd + 0.03]
      : [placement.approachStart - 0.09, placement.approachStart + 0.01, placement.dwellEnd + 0.03, placement.exitEnd + 0.03],
    index === 0 ? [0.55, 1, 1, 0] : [0, 1, 1, 0],
  );
  const [interactive, setInteractive] = useState(false);

  useMotionValueEvent(p, "change", (latest) => {
    const inside = latest >= placement.dwellStart - 0.03 && latest <= placement.dwellEnd + 0.03;
    setInteractive((prev) => (prev === inside ? prev : inside));
  });

  const theme = BAY_ACCENTS[placement.accent];
  const xWall =
    placement.wall === "left"
      ? -roomHalfW + (portrait ? roomHalfW * 0.22 : 1.5)
      : roomHalfW - (portrait ? roomHalfW * 0.22 : 1.5);
  const rotY = placement.wall === "left" ? (portrait ? 64 : 90) : portrait ? -64 : -90;
  const bayWidth = Math.max(geom.upperWidthPx, geom.lowerWidthPx);
  const centerOnlyUpper = index === 3 && messages.length === 0;

  return (
    <motion.div
      data-tunnel-bay={placement.key}
      className="s2-wall-bay absolute left-1/2 top-1/2 h-0 select-text"
      style={{
        width: `${bayWidth}px`,
        opacity,
        pointerEvents: interactive ? "auto" : "none",
        transform: `translate3d(-50%, 0, ${geom.zWall.toFixed(1)}px) translate3d(${xWall.toFixed(1)}px, 0, 0) rotateY(${rotY}deg)`,
      }}
    >
      {/* UPPER HALF: Clean Architectural Wall Pillar Typography */}
      <article
        data-tunnel-pillar={placement.key}
        className={`s2-wall-graffiti absolute left-1/2 -translate-x-1/2 ${
          centerOnlyUpper ? "-translate-y-1/2 top-0" : "bottom-[14px]"
        }`}
        style={{
          width: `${geom.upperWidthPx}px`,
        }}
      >
        <div className="s2-graffiti-mist-backdrop relative px-2 py-1.5">
          {/* Sleek horizontal rule eyebrow flanking like "——— TURNING TRENDS INTO ———" */}
          <div className="flex items-center gap-3">
            <span className="h-[1px] w-7 bg-white/45 sm:w-10" aria-hidden="true" />
            <p
              className="s2-graffiti-eyebrow text-[11px] sm:text-[12px]"
              style={{ color: theme.hex }}
            >
              {formatPillarLabel(card, index)}
            </p>
            <span className="h-[1px] flex-1 max-w-[90px] bg-white/30" aria-hidden="true" />
          </div>

          <h2
            className={`s2-graffiti-wall-heading ${theme.headingClass} mt-2`}
            style={{ fontSize: `${geom.headingPx}px` }}
          >
            {card.title}
          </h2>

          <div
            aria-hidden="true"
            className="s2-graffiti-slash mt-2.5 w-[58%] max-w-[300px]"
            style={{ background: theme.slashBg }}
          />

          {card.teaser && (
            <p
              className="s2-graffiti-teaser mt-3 leading-snug"
              style={{
                fontSize: `${Math.max(13, geom.upperBodyPx - 1)}px`,
                color: theme.hex,
              }}
            >
              {card.teaser}
            </p>
          )}

          <p
            className="s2-graffiti-body mt-2 leading-relaxed"
            style={{ fontSize: `${geom.upperBodyPx}px` }}
          >
            {card.body}
          </p>

          {extraCards.length > 0 && (
            <div className="mt-3 space-y-2.5 border-t border-white/15 pt-2.5">
              {extraCards.map((extra, eIdx) => (
                <div key={extra.id}>
                  <h3
                    className="s2-graffiti-eyebrow text-[12px]"
                    style={{ color: theme.hex }}
                  >
                    {formatPillarLabel(extra, 4 + eIdx)}
                  </h3>
                  <p
                    className="s2-graffiti-body mt-1 leading-relaxed"
                    style={{ fontSize: `${Math.max(13, geom.upperBodyPx - 1)}px` }}
                  >
                    {extra.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </article>

      {/* LOWER HALF (DIRECTLY BELOW PILLAR): Paired Panel Member Message */}
      {messages.length > 0 && (
        <div
          data-tunnel-message-group={placement.key}
          className="s2-wall-graffiti absolute left-1/2 top-[24px] -translate-x-1/2"
          style={{
            width: `${geom.lowerWidthPx}px`,
          }}
        >
          <div className="s2-graffiti-mist-backdrop space-y-3 px-2 py-2">
            {messages.map((msg, mIdx) => {
              const msgHex = MSG_ACCENT_HEX[msg.accent] ?? theme.hex;
              return (
                <article
                  key={msg.id}
                  data-tunnel-msg={msg.id}
                  className={mIdx > 0 ? "border-t border-white/15 pt-2.5" : undefined}
                >
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2.5">
                        <span className="h-[1px] w-6 bg-white/40" aria-hidden="true" />
                        <p
                          className="s2-msg-graffiti-heading"
                          style={{
                            fontSize: `${geom.msgHeadingPx}px`,
                            color: msgHex,
                          }}
                        >
                          {msg.heading}
                        </p>
                      </div>
                      <div
                        aria-hidden="true"
                        className="s2-graffiti-slash mt-2 w-[48%] max-w-[190px]"
                        style={{
                          background: `linear-gradient(90deg, ${msgHex}, transparent)`,
                        }}
                      />
                      <blockquote
                        className="s2-msg-graffiti-quote mt-2.5 leading-relaxed"
                        style={{ fontSize: `${geom.lowerBodyPx}px` }}
                      >
                        “{msg.message}”
                      </blockquote>
                      <p
                        className="s2-msg-graffiti-author mt-2 text-xs uppercase tracking-[0.16em] sm:text-sm"
                        style={{ color: msgHex }}
                      >
                        — {msg.person_name}
                        {msg.person_role ? ` · ${msg.person_role}` : ""}
                      </p>
                    </div>

                    {msg.photo_url && (
                      <div className="s2-wheatpaste-photo shrink-0">
                        <img
                          src={msg.photo_url}
                          alt={msg.person_name}
                          loading="lazy"
                          decoding="async"
                          className={`${portrait ? "h-12 w-12" : "h-16 w-16"} object-cover contrast-110`}
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </motion.div>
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
 * Reduced-motion / no-WebGL fallback: dark concrete graffiti wall bays with paired
 * panel member quotes directly underneath each pillar, then the interactive Retro TV.
 */
function TunnelFallback({
  cards,
  messages,
  signage,
  profileName,
  profileStatus,
  timestampLabel,
  mortarMaskUrl,
}: {
  cards: readonly Scene2InfoCard[];
  messages: readonly AboutVoiceMessage[];
  signage: readonly Scene2ChatTurn[];
  profileName: string;
  profileStatus: string;
  timestampLabel: string;
  mortarMaskUrl: string;
}) {
  const accentKeys = ["pink", "amber", "cyan", "lime"] as const;
  return (
    <section
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="fallback"
      data-scroll3d-emerge="true"
      data-emerge-active="true"
      className="relative z-20 w-full bg-[#0b0a0e]"
      style={
        {
          "--s2-mortar-mask": mortarMaskUrl ? `url("${mortarMaskUrl}")` : "none",
          backgroundImage:
            "radial-gradient(ellipse at 14% 10%, rgba(228,142,68,0.13), transparent 44%), radial-gradient(ellipse at 86% 32%, rgba(36,204,218,0.12), transparent 48%), radial-gradient(ellipse at 50% 80%, rgba(212,56,136,0.11), transparent 52%), linear-gradient(180deg, #111115 0%, #15151b 100%)",
        } as CSSProperties
      }
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-9 px-5 pb-14 pt-24 sm:px-8">
        <div className="space-y-4 text-center">
          <p className="s2-graffiti-marker s2-graffiti--cyan text-sm uppercase tracking-[0.22em]">
            {profileName} · {profileStatus} · {timestampLabel}
          </p>
          {signage.slice(0, 4).map((turn, idx) => {
            const lower = (turn.text ?? "").toLowerCase();
            const isTea = lower.includes("tea") || lower.includes("spill");
            const color = idx % 2 === 0 ? "pink" : "lime";
            const hex = color === "pink" ? "#f4b168" : "#24ccda";
            return (
              <p
                key={turn.id}
                className={`${isTea ? "s2-graffiti-paint text-2xl sm:text-4xl" : "s2-graffiti-marker text-base sm:text-lg"} s2-graffiti--${color}`}
              >
                {renderGraffitiText(turn.text ?? "", hex, isTea)}
              </p>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          {cards.slice(0, 4).map((card, idx) => {
            const themeKey = accentKeys[idx % accentKeys.length]!;
            const theme = BAY_ACCENTS[themeKey];
            const bayMsgs = idx < 3 ? (messages[idx] ? [messages[idx]!] : []) : messages.slice(3);
            return (
              <div key={card.id} className="s2-graffiti-mist-backdrop flex flex-col gap-5 border-l border-white/15 pl-4 py-2">
                <article>
                  <div className="flex items-center gap-2.5">
                    <span className="h-[1px] w-6 bg-white/40" aria-hidden="true" />
                    <p className="s2-graffiti-eyebrow text-xs font-semibold" style={{ color: theme.hex }}>
                      {formatPillarLabel(card, idx)}
                    </p>
                  </div>
                  <h2 className={`s2-graffiti-wall-heading ${theme.headingClass} mt-2 text-3xl`}>
                    {card.title}
                  </h2>
                  <div
                    aria-hidden="true"
                    className="s2-graffiti-slash mt-2 w-48"
                    style={{ background: theme.slashBg }}
                  />
                  {card.teaser && (
                    <p className="s2-graffiti-teaser mt-3 text-base" style={{ color: theme.hex }}>
                      {card.teaser}
                    </p>
                  )}
                  <p className="s2-graffiti-body mt-2 text-base leading-relaxed">{card.body}</p>
                </article>

                {bayMsgs.length > 0 && (
                  <div className="border-t border-white/15 pt-4 space-y-4">
                    {bayMsgs.map((msg) => {
                      const msgHex = MSG_ACCENT_HEX[msg.accent] ?? theme.hex;
                      return (
                        <article key={msg.id} className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="s2-msg-graffiti-heading text-lg" style={{ color: msgHex }}>
                              {msg.heading}
                            </p>
                            <blockquote className="s2-msg-graffiti-quote mt-1.5 text-base leading-relaxed">
                              “{msg.message}”
                            </blockquote>
                            <p className="s2-msg-graffiti-author mt-1.5 text-xs uppercase tracking-[0.14em]" style={{ color: msgHex }}>
                              — {msg.person_name}
                              {msg.person_role ? ` · ${msg.person_role}` : ""}
                            </p>
                          </div>
                          {msg.photo_url && (
                            <div className="s2-wheatpaste-photo shrink-0">
                              <img
                                src={msg.photo_url}
                                alt={msg.person_name}
                                loading="lazy"
                                className="h-14 w-14 object-cover contrast-110"
                              />
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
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

  // Pre-render concrete crack/mortar speckle mask ONCE on client (never animated)
  const [mortarMaskUrl, setMortarMaskUrl] = useState("");
  useEffect(() => {
    try {
      setMortarMaskUrl(createBrickMortarMaskDataUrl());
    } catch {
      // ignore if canvas blocked in headless test
    }
  }, []);

  const metrics = useMemo(() => getTunnelMetrics(viewport.vw, viewport.vh), [viewport.vw, viewport.vh]);
  const bayGeoms = useMemo(() => getWallBayGeometries(metrics), [metrics]);
  const isFallback = clientReady && (reduce || !webglOk);

  const { p, travel, yaw, pitch, camX, camY } = useTunnelCamera(sectionRef, metrics.L);

  const worldTransform = useTransform(p, (latest) => {
    const z = interpolateKeyframes(latest, KEYS, TRAVEL) * metrics.L;
    const y = interpolateKeyframes(latest, KEYS, YAW) * metrics.yawScale;
    const x = interpolateKeyframes(latest, KEYS, PITCH) * metrics.pitchScale;
    const cx = interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP) * metrics.camXScale;
    const cy = interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP) * metrics.camYScale;
    return `translateZ(${metrics.P.toFixed(1)}px) rotateX(${x.toFixed(3)}deg) rotateY(${y.toFixed(3)}deg) translate3d(${(-cx).toFixed(1)}px, ${cy.toFixed(1)}px, ${(-metrics.P + z).toFixed(1)}px)`;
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
    tb.camX = camX.get() * metrics.camXScale;
    tb.camY = camY.get() * metrics.camYScale;
  }, [isFallback, metrics, viewport.vw, viewport.vh, yaw, pitch, camX, camY]);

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
    tb.camX = interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP) * metrics.camXScale;
    tb.camY = interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP) * metrics.camYScale;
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
        messages={messages}
        signage={signageTurns}
        profileName={profileName}
        profileStatus={profileStatus}
        timestampLabel={timestampLabel}
        mortarMaskUrl={mortarMaskUrl}
      />
    );
  }

  // Primary 4 wall bays painted flush onto the concrete corridor walls (plus paired Panel Messages below each)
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
          "--s2-mortar-mask": mortarMaskUrl ? `url("${mortarMaskUrl}")` : "none",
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
        {messages.map((m) => (
          <div key={`sr-msg-${m.id}`}>
            <h3>{m.heading}</h3>
            <p>{m.message}</p>
            <p>{m.person_name}{m.person_role ? ` — ${m.person_role}` : ""}</p>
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

          {/* Primary spray-painted tea lines flat on opposite entrance concrete walls */}
          {graffitiPlan.leftPrimary && (
            <TunnelGraffitiTag
              key={graffitiPlan.leftPrimary.id}
              text={graffitiPlan.leftPrimary.text!}
              p={p}
              windowRange={GRAFFITI_WINDOWS[0]}
              L={metrics.L}
              side="left"
              depthFrac={metrics.portrait ? 0.036 : 0.042}
              yOffset={metrics.portrait ? 20 : 16}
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
              depthFrac={metrics.portrait ? 0.06 : 0.072}
              yOffset={metrics.portrait ? 95 : 58}
              tiltDeg={4}
              accent="lime"
              isPrimary
              portrait={metrics.portrait}
              roomHalfW={metrics.roomHalfW}
            />
          )}

          {/* Four concrete wall bays: Pillar graffiti upper half + paired Panel Message graffiti below */}
          {primaryCards.map((card, idx) => {
            const placement = WALL_PLACEMENTS[idx];
            const geom = bayGeoms[idx];
            if (!placement || !geom) return null;
            const bayMessages = idx < 3 ? (messages[idx] ? [messages[idx]!] : []) : messages.slice(3);
            return (
              <TunnelWallBay
                key={card.id}
                card={card}
                extraCards={idx === 3 ? extraCards : []}
                messages={bayMessages}
                placement={placement}
                geom={geom}
                index={idx}
                p={p}
                portrait={metrics.portrait}
                roomHalfW={metrics.roomHalfW}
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
                <TVBroadcastScreen
                  isPoweredOff={isOff}
                  isUserPaused={isPaused}
                  loopActive={loopActive}
                  reduceMotion={reduce}
                  stepSignal={stepSignal}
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
                : isPaused
                  ? "Paused · Press dial to resume or switch channel"
                  : "Power dial · Pause visual · Switch channel"}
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
