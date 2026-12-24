import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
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
  MOBILE_CARD_WINDOWS,
  PITCH,
  STATION,
  TRAVEL,
  WALL_PLACEMENTS,
  YAW,
  getTunnelMetrics,
  getWallBayGeometries,
  interpolateKeyframes,
  sampleMobileCamera,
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

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function getStageViewportSize(): { vw: number; vh: number; coarsePointer: boolean } {
  if (typeof window === "undefined") {
    return { vw: 1440, vh: 900, coarsePointer: false };
  }
  const hostEl = document.getElementById("gz-shared-webgl-host");
  const vw = hostEl?.clientWidth || document.documentElement.clientWidth || window.innerWidth || 1440;
  const vh = window.innerHeight || document.documentElement.clientHeight || 900;
  const coarsePointer =
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  return { vw, vh, coarsePointer };
}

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
function renderGraffitiText(text: string, colorHex: string, bigLine: boolean, engraved = false) {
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
            color: engraved ? "#cf823e" : colorHex,
            textShadow: engraved
              ? "-1px -1.5px 1px rgba(0,0,0,0.98), 0 -2px 2px rgba(0,0,0,0.94), 0 1px 0 rgba(255,212,164,0.34)"
              : `0 0 22px ${colorHex}66, 0 4px 16px rgba(0,0,0,0.85)`,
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
    mobileHex: string;
    headingClass: string;
    slashBg: string;
  }
> = {
  pink: {
    hex: "#f4b168",
    mobileHex: "#f4b168",
    headingClass: "s2-graffiti-wall-heading--amber",
    slashBg: "linear-gradient(90deg, #f4b168 0%, #24ccda 55%, transparent 100%)",
  },
  amber: {
    hex: "#24ccda",
    mobileHex: "#24ccda",
    headingClass: "s2-graffiti-wall-heading--cyan",
    slashBg: "linear-gradient(90deg, #24ccda 0%, #d43888 60%, transparent 100%)",
  },
  cyan: {
    hex: "#e25aa2",
    mobileHex: "#ee72b2",
    headingClass: "s2-graffiti-wall-heading--pink",
    slashBg: "linear-gradient(90deg, #e25aa2 0%, #24ccda 60%, transparent 100%)",
  },
  lime: {
    hex: "#f4b168",
    mobileHex: "#f4b168",
    headingClass: "s2-graffiti-wall-heading--violet",
    slashBg: "linear-gradient(90deg, #f4b168 0%, #9b42d6 60%, transparent 100%)",
  },
};

const MSG_ACCENT_HEX = {
  pink: "#e25aa2",
  cyan: "#24ccda",
  yellow: "#f4b168",
} as const;

const MSG_ACCENT_HEX_MOBILE = {
  pink: "#ee72b2",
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
  const xWall = placement.wall === "left" ? -roomHalfW + 1.5 : roomHalfW - 1.5;
  const rotY = placement.wall === "left" ? 90 : -90;
  const bayWidth = Math.max(geom.upperWidthPx, geom.lowerWidthPx);
  const centerOnlyUpper = index === 3 && messages.length === 0;

  return (
    <motion.div
      data-tunnel-bay={placement.key}
      className="s2-wall-bay absolute left-1/2 top-1/2 h-0 select-text"
      style={{
        width: `${bayWidth}px`,
        marginTop: portrait ? "-84px" : undefined,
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
        <div className="wall-slab s2-graffiti-mist-backdrop relative px-2 py-1.5">
          {/* Sleek horizontal rule eyebrow flanking like "——— TURNING TRENDS INTO ———" */}
          <div className="flex items-center gap-3">
            <span className="h-[1px] w-7 bg-white/45 sm:w-10" aria-hidden="true" />
            <p
              className="engraved s2-graffiti-eyebrow text-[11px] sm:text-[12px]"
              style={{ color: theme.hex }}
            >
              {formatPillarLabel(card, index)}
            </p>
            <span className="h-[1px] flex-1 max-w-[90px] bg-white/30" aria-hidden="true" />
          </div>

          <h2
            className={`engraved s2-graffiti-wall-heading ${theme.headingClass} mt-2`}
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
              className="engraved s2-graffiti-teaser mt-3 leading-snug"
              style={{
                fontSize: `${Math.max(13, geom.upperBodyPx - 1)}px`,
                color: theme.hex,
              }}
            >
              {card.teaser}
            </p>
          )}

          <p
            className="engraved-body s2-graffiti-body mt-2 leading-relaxed"
            style={{ fontSize: `${geom.upperBodyPx}px` }}
          >
            {card.body}
          </p>

          {extraCards.length > 0 && (
            <div className="mt-3 space-y-2.5 border-t border-white/15 pt-2.5">
              {extraCards.map((extra, eIdx) => (
                <div key={extra.id}>
                  <h3
                    className="engraved s2-graffiti-eyebrow text-[12px]"
                    style={{ color: theme.hex }}
                  >
                    {formatPillarLabel(extra, 4 + eIdx)}
                  </h3>
                  <p
                    className="engraved-body s2-graffiti-body mt-1 leading-relaxed"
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
          <div className="wall-slab s2-graffiti-mist-backdrop space-y-3 px-2 py-2">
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
                          className="engraved s2-msg-graffiti-heading"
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
                        className="engraved-body s2-msg-graffiti-quote mt-2.5 leading-relaxed"
                        style={{ fontSize: `${geom.lowerBodyPx}px` }}
                      >
                        “{msg.message}”
                      </blockquote>
                      <p
                        className="engraved s2-msg-graffiti-author mt-2 text-xs uppercase tracking-[0.16em] sm:text-sm"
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
        <div className="hidden space-y-4 text-left md:block md:text-center">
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
                className={`${isTea ? "s2-graffiti-paint text-[clamp(24px,8vw,40px)]" : "s2-graffiti-marker text-[clamp(14px,4vw,18px)]"} s2-graffiti--${color}`}
                style={{ overflowWrap: "anywhere" }}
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
              <div key={card.id} className="wall-slab s2-graffiti-mist-backdrop flex flex-col gap-5 py-2 md:border-l md:border-white/15 md:pl-4">
                <article>
                  <div className="flex items-center gap-2.5">
                    <span className="h-[1px] w-6 bg-white/40" aria-hidden="true" />
                    <p
                      className="engraved s2-graffiti-eyebrow text-xs font-semibold"
                      style={{ color: theme.hex, "--engraved-ink": theme.mobileHex } as CSSProperties}
                    >
                      {formatPillarLabel(card, idx)}
                    </p>
                  </div>
                  <h2 className={`engraved s2-graffiti-wall-heading ${theme.headingClass} mt-2 text-3xl`}>
                    {card.title}
                  </h2>
                  <div
                    aria-hidden="true"
                    className="s2-graffiti-slash mt-2 w-48"
                    style={{ background: theme.slashBg }}
                  />
                  {card.teaser && (
                    <p
                      className="engraved s2-graffiti-teaser mt-3 text-base"
                      style={{ color: theme.hex, "--engraved-ink": theme.mobileHex } as CSSProperties}
                    >
                      {card.teaser}
                    </p>
                  )}
                  <p className="engraved-body s2-graffiti-body mt-2 text-base leading-relaxed">{card.body}</p>
                </article>

                {bayMsgs.length > 0 && (
                  <div className="border-t border-white/15 pt-4 space-y-4">
                    {bayMsgs.map((msg) => {
                      const msgHex = MSG_ACCENT_HEX[msg.accent] ?? theme.hex;
                      const msgMobileHex = MSG_ACCENT_HEX_MOBILE[msg.accent] ?? theme.mobileHex;
                      return (
                        <article key={msg.id} className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <p
                              className="engraved s2-msg-graffiti-heading text-lg"
                              style={{ color: msgHex, "--engraved-ink": msgMobileHex } as CSSProperties}
                            >
                              {msg.heading}
                            </p>
                            <div
                              aria-hidden="true"
                              className="s2-graffiti-slash mt-1.5 w-[48%] max-w-[170px]"
                              style={{ background: `linear-gradient(90deg, ${msgMobileHex}, transparent)` }}
                            />
                            <blockquote className="engraved-body s2-msg-graffiti-quote mt-2 text-base leading-relaxed">
                              “{msg.message}”
                            </blockquote>
                            <p
                              className="engraved s2-msg-graffiti-author mt-1.5 text-xs uppercase tracking-[0.14em]"
                              style={{ color: msgHex, "--engraved-ink": msgMobileHex } as CSSProperties}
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

export interface GraffitiPlan {
  leftPrimary: Scene2ChatTurn | undefined;
  rightPrimary: Scene2ChatTurn | undefined;
  others: Scene2ChatTurn[];
}

interface TunnelStageContentProps {
  sectionRef: React.RefObject<HTMLElement | null>;
  cards: readonly Scene2InfoCard[];
  messages: readonly AboutVoiceMessage[];
  graffitiPlan: GraffitiPlan;
  profileName: string;
  profileStatus: string;
  timestampLabel: string;
  mortarMaskUrl: string;
  tvHeading: string;
  isOff: boolean;
  isPaused: boolean;
  stepSignal: TVStepSignal | null;
  reduce: boolean;
  viewport: { vw: number; vh: number; coarsePointer: boolean };
  onTogglePower: () => void;
  onTogglePause: () => void;
  onPrevMessage: () => void;
  onNextMessage: () => void;
}

const MobileTVInner = memo(function MobileTVInner({
  tvHeadingRef,
  tvHeading,
  setLoopActiveRef,
  isOff,
  isPaused,
  reduce,
  stepSignal,
  crtShutterTopRef,
  crtShutterBotRef,
  crtStaticRef,
  crtLineRef,
  crtFlashRef,
  crtNoiseRef,
  tvHintRef,
  onTogglePower,
  onTogglePause,
  onPrevMessage,
  onNextMessage,
}: {
  tvHeadingRef: React.RefObject<HTMLDivElement | null>;
  tvHeading: string;
  setLoopActiveRef: React.MutableRefObject<((active: boolean) => void) | null>;
  isOff: boolean;
  isPaused: boolean;
  reduce: boolean;
  stepSignal: TVStepSignal | null;
  crtShutterTopRef: React.RefObject<HTMLDivElement | null>;
  crtShutterBotRef: React.RefObject<HTMLDivElement | null>;
  crtStaticRef: React.RefObject<HTMLDivElement | null>;
  crtLineRef: React.RefObject<HTMLDivElement | null>;
  crtFlashRef: React.RefObject<HTMLDivElement | null>;
  crtNoiseRef: React.RefObject<HTMLDivElement | null>;
  tvHintRef: React.RefObject<HTMLParagraphElement | null>;
  onTogglePower: () => void;
  onTogglePause: () => void;
  onPrevMessage: () => void;
  onNextMessage: () => void;
}) {
  const [loopActive, setLoopActive] = useState(false);

  useEffect(() => {
    setLoopActiveRef.current = setLoopActive;
    return () => {
      if (setLoopActiveRef.current === setLoopActive) {
        setLoopActiveRef.current = null;
      }
    };
  }, [setLoopActiveRef]);

  return (
    <>
      <div ref={tvHeadingRef} className="mb-3 flex flex-col items-center text-center">
        <h2 className="s2-tv-heading font-display text-[clamp(1.05rem,5vw,1.65rem)] font-black uppercase leading-[1.06] tracking-tight text-white">
          {tvHeading}
        </h2>
      </div>

      <RetroTVFrame
        variant="neon"
        poweredOn={loopActive}
        isOff={isOff}
        isPaused={isPaused}
        onTogglePower={onTogglePower}
        onTogglePause={onTogglePause}
        onPrevMessage={onPrevMessage}
        onNextMessage={onNextMessage}
      >
        <div className="relative h-full w-full">
          <TVBroadcastScreen
            isPoweredOff={isOff}
            isUserPaused={isPaused}
            loopActive={loopActive}
            reduceMotion={reduce}
            stepSignal={stepSignal}
          />
          <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
            <div
              ref={crtShutterTopRef}
              className="absolute inset-x-0 top-0 h-1/2 origin-top bg-[#040407]"
            />
            <div
              ref={crtShutterBotRef}
              className="absolute inset-x-0 bottom-0 h-1/2 origin-bottom bg-[#040407]"
            />
            <div ref={crtStaticRef} className="s2-crt-distant-static absolute inset-0" />
            <div
              ref={crtLineRef}
              className="absolute left-0 right-0 top-1/2 h-[3px] origin-center"
              style={{
                background:
                  "linear-gradient(90deg, transparent 0%, #48e5ff 20%, #f4fcff 50%, #ff68b4 80%, transparent 100%)",
                opacity: 0,
              }}
            />
            <div
              ref={crtFlashRef}
              className="absolute inset-0 bg-[#dff6ff]"
              style={{ opacity: 0 }}
            />
            <div ref={crtNoiseRef} className="s2-crt-noise absolute inset-0" style={{ opacity: 0 }} />
          </div>
        </div>
      </RetroTVFrame>

      <p
        ref={tvHintRef}
        className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/70"
      >
        {isOff
          ? "TV off · Press power dial to turn on"
          : isPaused
            ? "Paused · Press dial to resume or switch channel"
            : "Power dial · Pause visual · Switch channel"}
      </p>
    </>
  );
});

/**
 * Mobile (<768px or coarse pointer) flat card overlay driven by ONE passive scroll handler
 * and single-rAF GPU transform/opacity updates with ZERO setState, ZERO layout reads, and ZERO Layerize churn.
 */
function MobileTunnelStage({
  sectionRef,
  cards,
  messages,
  graffitiPlan,
  profileName,
  profileStatus,
  timestampLabel,
  mortarMaskUrl: _mortarMaskUrl,
  tvHeading,
  isOff,
  isPaused,
  stepSignal,
  reduce,
  viewport,
  onTogglePower,
  onTogglePause,
  onPrevMessage,
  onNextMessage,
}: TunnelStageContentProps) {
  const setLoopActiveRef = useRef<((active: boolean) => void) | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const tvAnchorRef = useRef<HTMLDivElement>(null);
  const tvHeadingRef = useRef<HTMLDivElement>(null);
  const tvHintRef = useRef<HTMLParagraphElement>(null);
  const crtStaticRef = useRef<HTMLDivElement>(null);
  const crtShutterTopRef = useRef<HTMLDivElement>(null);
  const crtShutterBotRef = useRef<HTMLDivElement>(null);
  const crtLineRef = useRef<HTMLDivElement>(null);
  const crtFlashRef = useRef<HTMLDivElement>(null);
  const crtNoiseRef = useRef<HTMLDivElement>(null);
  const cardSlotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const dotBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const metrics = useMemo(() => getTunnelMetrics(viewport.vw, viewport.vh, true), [viewport.vw, viewport.vh]);
  const primaryCards = cards.slice(0, 4);
  const extraCards = cards.slice(4);
  const accentKeys: ReadonlyArray<WallGraffitiPlacement["accent"]> = ["pink", "amber", "cyan", "lime"];

  // Pre-decode heavy TV & studio bitmaps during idle so approach (p >= 0.78) never stalls mid-scroll
  useEffect(() => {
    if (typeof window === "undefined") return;
    const decodeImg = (src: string) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      img.decode?.().catch(() => {});
    };
    const id = window.setTimeout(() => {
      decodeImg("/scene2/tv-studio-bg.jpg");
      decodeImg("/scene2/tv-fluid-bg.jpg");
    }, 180);
    return () => window.clearTimeout(id);
  }, []);

  // Cached scroll geometry (updated ONLY on mount & debounced resize, NEVER inside scroll)
  const layoutCacheRef = useRef({ top: 0, maxScroll: 1, lastW: 0, lastH: 0 });
  const runtimeStateRef = useRef({
    emergeActive: false,
    stationIdx: 0,
    loopActive: false,
    lastHudOp: "",
    lastStudioOp: "",
    lastTvDisp: "",
    lastTvOp: "",
    lastTvTrans: "",
    lastTvPe: "",
    lastTvHeadOp: "",
    lastTvHintOp: "",
    lastCrtActive: false,
    slots: MOBILE_CARD_WINDOWS.map(() => ({
      vis: "",
      op: "",
      y: "",
      pe: "",
      fading: "",
    })),
  });

  // Update shared WebGL station corridor metrics (straight-on walls during active station hold)
  useEffect(() => {
    const tb = tunnelBridge.state;
    const pose = sampleMobileCamera(tb.p, metrics, reduce);
    tb.mounted = true;
    tb.mobileFlat = true;
    tb.vw = viewport.vw;
    tb.vh = viewport.vh;
    tb.fovDeg = metrics.fovDeg;
    tb.P = metrics.P;
    tb.L = metrics.L;
    tb.roomHalfW = metrics.roomHalfW;
    tb.roomHalfH = metrics.roomHalfH;
    tb.travel = pose.travel;
    tb.yaw = pose.yaw;
    tb.pitch = pose.pitch;
    tb.camX = pose.camX;
    tb.camY = pose.camY;
    tb.mobileStationSide = pose.stationSide;
    tb.mobileStationDepth = pose.stationDepth;
    tb.mobileCalmHold = pose.calmHold;
    tb.mobilePanelHalfZ = pose.panelHalfZ;
    tb.mobilePanelHalfY = pose.panelHalfY;
  }, [metrics, reduce, viewport.vw, viewport.vh]);

  useEffect(() => {
    return () => {
      resetTunnelBridge();
    };
  }, []);

  // Pause single rAF whenever section scrolls completely off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const nextInView = entries[0]?.isIntersecting ?? false;
        tunnelBridge.state.inView = nextInView;
        if (nextInView) {
          tunnelBridge.state.lastActivityMs = performance.now();
          tunnelBridge.state.onWake?.();
        }
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [sectionRef]);

  // Apply smoothed progress & camera station pose via direct refs (0 React re-renders!)
  const applyMobileFrame = useCallback(
    (pSmooth: number) => {
      const el = sectionRef.current;
      if (!el) return;
      const tb = tunnelBridge.state;
      const pose = sampleMobileCamera(pSmooth, metrics, reduce);
      tb.p = pSmooth;
      tb.travel = pose.travel;
      tb.yaw = pose.yaw;
      tb.pitch = pose.pitch;
      tb.camX = pose.camX;
      tb.camY = pose.camY;
      tb.mobileStationSide = pose.stationSide;
      tb.mobileStationDepth = pose.stationDepth;
      tb.mobileCalmHold = pose.calmHold;
      tb.mobilePanelHalfZ = pose.panelHalfZ;
      tb.mobilePanelHalfY = pose.panelHalfY;
      tb.active = pSmooth > 0.002;

      const rt = runtimeStateRef.current;

      // Keep Nav.tsx scroll-spy (#home -> #about) in sync cleanly (dispatches only once on 0.08 crossing)
      const nextAct = pSmooth >= 0.08;
      if (rt.emergeActive !== nextAct) {
        rt.emergeActive = nextAct;
        el.dataset["emergeActive"] = nextAct ? "true" : "false";
        window.dispatchEvent(new Event("scroll"));
      }

      let nextStationIdx = 0;
      if (pSmooth >= 0.84) nextStationIdx = 4;
      else if (pSmooth >= 0.67) nextStationIdx = 3;
      else if (pSmooth >= 0.46) nextStationIdx = 2;
      else if (pSmooth >= 0.25) nextStationIdx = 1;
      if (rt.stationIdx !== nextStationIdx) {
        rt.stationIdx = nextStationIdx;
        dotRefs.current.forEach((dot, idx) => {
          if (dot) dot.dataset["active"] = idx === nextStationIdx ? "true" : "false";
        });
        dotBtnRefs.current.forEach((btn, idx) => {
          if (!btn) return;
          if (idx === nextStationIdx) btn.setAttribute("aria-current", "step");
          else btn.removeAttribute("aria-current");
        });
      }

      const nextLoop = pSmooth >= CRT_BEATS.loopPlayAt;
      if (rt.loopActive !== nextLoop) {
        rt.loopActive = nextLoop;
        setLoopActiveRef.current?.(nextLoop);
      }

      // HUD fade cleanly via cache-guarded opacity
      const hudOp =
        pSmooth < 0.06
          ? 0
          : pSmooth < 0.14
            ? ((pSmooth - 0.06) / 0.08) * 0.92
            : pSmooth < 0.92
              ? 0.92
              : 0.92 - ((pSmooth - 0.92) / 0.06) * 0.37;
      const hudStr = Math.max(0, Math.min(1, hudOp)).toFixed(3);
      if (hudRef.current && rt.lastHudOp !== hudStr) {
        rt.lastHudOp = hudStr;
        hudRef.current.style.opacity = hudStr;
      }

      // Update ONLY transform & opacity on pre-promoted compositor slots (ZERO visibility/Layerize churn)
      for (let i = 0; i < MOBILE_CARD_WINDOWS.length; i += 1) {
        const slot = cardSlotRefs.current[i];
        const prev = rt.slots[i];
        if (!slot || !prev) continue;
        const [inS, fullS, fullE, outE] = MOBILE_CARD_WINDOWS[i]!;

        let op = 0;
        let yPx = 0;
        if (i === 0 && pSmooth <= fullS) {
          op = 1;
          yPx = 0;
        } else if (pSmooth >= inS && pSmooth <= outE) {
          if (pSmooth < fullS) {
            const t = smoothstepRange(inS, fullS, pSmooth);
            op = t;
            yPx = reduce ? 0 : (1 - t) * 12;
          } else if (pSmooth <= fullE) {
            op = 1;
            yPx = 0;
          } else {
            const t = smoothstepRange(fullE, outE, pSmooth);
            op = 1 - t;
            yPx = 0;
          }
        }

        const visible = op > 0.008;
        const nextVis = visible ? "visible" : "hidden";
        if (prev.vis !== nextVis) {
          prev.vis = nextVis;
          slot.style.visibility = nextVis;
        }

        const nextPe = op > 0.55 ? "auto" : "none";
        if (prev.pe !== nextPe) {
          prev.pe = nextPe;
          slot.style.pointerEvents = nextPe;
        }

        const nextFading = op > 0.008 && op < 0.992 ? "true" : "false";
        if (prev.fading !== nextFading) {
          prev.fading = nextFading;
          slot.dataset["fading"] = nextFading;
        }

        if (visible || prev.op !== "0.000") {
          const opStr = visible ? op.toFixed(3) : "0.000";
          if (prev.op !== opStr) {
            prev.op = opStr;
            slot.style.opacity = opStr;
          }
        }

        if (visible) {
          const yStr = `translate3d(0, ${yPx.toFixed(1)}px, 0)`;
          if (prev.y !== yStr) {
            prev.y = yStr;
            slot.style.transform = yStr;
          }
        }
      }

      // Skip all Studio / TV / CRT DOM writes & composite work completely until pSmooth approaches TV (< 0.72)
      if (pSmooth < 0.72) {
        if (rt.lastStudioOp !== "0.000") {
          rt.lastStudioOp = "0.000";
          if (studioRef.current) studioRef.current.style.opacity = "0";
        }
        if (rt.lastTvDisp !== "none") {
          rt.lastTvDisp = "none";
          if (tvAnchorRef.current) tvAnchorRef.current.style.display = "none";
        }
        if (rt.lastTvOp !== "0.000") {
          rt.lastTvOp = "0.000";
          if (tvAnchorRef.current) tvAnchorRef.current.style.opacity = "0";
        }
        if (rt.lastTvPe !== "none") {
          rt.lastTvPe = "none";
          if (tvAnchorRef.current) tvAnchorRef.current.style.pointerEvents = "none";
        }
        return;
      }

      if (rt.lastTvDisp !== "flex") {
        rt.lastTvDisp = "flex";
        if (tvAnchorRef.current) tvAnchorRef.current.style.display = "flex";
      }

      // Studio backdrop behind Retro TV (0.78 -> 0.93)
      if (studioRef.current) {
        const stOp = smoothstepRange(0.78, 0.93, pSmooth);
        const stStr = stOp > 0.008 ? stOp.toFixed(3) : "0.000";
        if (rt.lastStudioOp !== stStr) {
          rt.lastStudioOp = stStr;
          studioRef.current.style.opacity = stStr;
        }
      }

      // Flat centered Retro TV landing (0.835 -> 0.92)
      if (tvAnchorRef.current) {
        const tvIn = smoothstepRange(0.835, 0.91, pSmooth);
        const tvOpStr = tvIn > 0.008 ? tvIn.toFixed(3) : "0.000";
        const tvTransStr = `scale(${(0.9 + 0.1 * tvIn).toFixed(4)})`;
        const tvPeStr = pSmooth >= 0.88 ? "auto" : "none";
        if (rt.lastTvOp !== tvOpStr) {
          rt.lastTvOp = tvOpStr;
          tvAnchorRef.current.style.opacity = tvOpStr;
        }
        if (rt.lastTvTrans !== tvTransStr) {
          rt.lastTvTrans = tvTransStr;
          tvAnchorRef.current.style.transform = tvTransStr;
        }
        if (rt.lastTvPe !== tvPeStr) {
          rt.lastTvPe = tvPeStr;
          tvAnchorRef.current.style.pointerEvents = tvPeStr;
        }
      }
      if (tvHeadingRef.current) {
        const thOp = smoothstepRange(0.85, 0.94, pSmooth).toFixed(3);
        if (rt.lastTvHeadOp !== thOp) {
          rt.lastTvHeadOp = thOp;
          tvHeadingRef.current.style.opacity = thOp;
        }
      }
      if (tvHintRef.current) {
        const htOp = smoothstepRange(0.92, 0.97, pSmooth).toFixed(3);
        if (rt.lastTvHintOp !== htOp) {
          rt.lastTvHintOp = htOp;
          tvHintRef.current.style.opacity = htOp;
        }
      }

      // CRT turn-on overlays (skipped cleanly below 0.83)
      if (pSmooth >= 0.83 || rt.lastCrtActive) {
        rt.lastCrtActive = pSmooth >= 0.83;
        if (crtStaticRef.current) {
          const distOp =
            pSmooth < 0.85 ? 0.85 : Math.max(0, 0.85 * (1 - smoothstepRange(0.85, 0.91, pSmooth)));
          crtStaticRef.current.style.opacity = distOp.toFixed(3);
        }
        if (crtShutterTopRef.current && crtShutterBotRef.current) {
          const sy = 1 - smoothstepRange(CRT_BEATS.shutterStart, CRT_BEATS.shutterEnd, pSmooth);
          const t = `scaleY(${sy.toFixed(4)})`;
          crtShutterTopRef.current.style.transform = t;
          crtShutterBotRef.current.style.transform = t;
        }
        if (crtLineRef.current) {
          const sx = smoothstepRange(CRT_BEATS.lineStart, CRT_BEATS.lineEnd, pSmooth);
          const lo =
            pSmooth < CRT_BEATS.lineStart - 0.005
              ? 0
              : pSmooth < CRT_BEATS.lineStart + 0.005
                ? smoothstepRange(CRT_BEATS.lineStart - 0.005, CRT_BEATS.lineStart + 0.005, pSmooth)
                : 1 - smoothstepRange(CRT_BEATS.lineStart + 0.005, CRT_BEATS.shutterStart + 0.015, pSmooth);
          crtLineRef.current.style.opacity = Math.max(0, lo).toFixed(3);
          crtLineRef.current.style.transform = `translateY(-50%) scaleX(${sx.toFixed(4)})`;
        }
        if (crtFlashRef.current) {
          const fo =
            pSmooth <= CRT_BEATS.flashPeak
              ? smoothstepRange(CRT_BEATS.lineStart, CRT_BEATS.flashPeak, pSmooth) * 0.82
              : (1 - smoothstepRange(CRT_BEATS.flashPeak, CRT_BEATS.shutterEnd, pSmooth)) * 0.82;
          crtFlashRef.current.style.opacity = Math.max(0, fo).toFixed(3);
        }
        if (crtNoiseRef.current) {
          const no =
            pSmooth <= CRT_BEATS.noisePeak
              ? smoothstepRange(CRT_BEATS.noiseStart, CRT_BEATS.noisePeak, pSmooth) * 0.52
              : (1 - smoothstepRange(CRT_BEATS.noisePeak, CRT_BEATS.noiseEnd, pSmooth)) * 0.52;
          crtNoiseRef.current.style.opacity = Math.max(0, no).toFixed(3);
        }
      }
    },
    [metrics, reduce, sectionRef],
  );

  // Register mobile frame updater in shared WebGL single rAF loop
  useEffect(() => {
    tunnelBridge.state.onMobileFrame = applyMobileFrame;
    return () => {
      if (tunnelBridge.state.onMobileFrame === applyMobileFrame) {
        tunnelBridge.state.onMobileFrame = null;
      }
    };
  }, [applyMobileFrame]);

  // Passive scroll handler ONLY reads scrollY -> updates ref + --p (zero layout reads / setState!)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const measureSection = (force = false) => {
      const nextW = document.documentElement.clientWidth || window.innerWidth || 390;
      const nextH = window.innerHeight || 844;
      const c = layoutCacheRef.current;
      if (!force && c.lastW > 0 && Math.abs(nextW - c.lastW) < 4 && Math.abs(nextH - c.lastH) < c.lastH * 0.16) {
        return;
      }
      const rect = el.getBoundingClientRect();
      c.top = rect.top + window.scrollY;
      c.maxScroll = Math.max(1, el.offsetHeight - nextH);
      c.lastW = nextW;
      c.lastH = nextH;
    };

    const syncFromScroll = () => {
      const c = layoutCacheRef.current;
      const p = Math.max(0, Math.min(1, (window.scrollY - c.top) / Math.max(1, c.maxScroll)));
      tunnelBridge.state.targetP = p;
      tunnelBridge.state.lastActivityMs = performance.now();

      // Wake single shared WebGL loop (or apply immediately when WebGL loop not awake)
      tunnelBridge.state.onWake?.();
      if (!tunnelBridge.state.onWake || !tunnelBridge.state.inView) {
        applyMobileFrame(p);
      }
    };

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        measureSection(false);
        syncFromScroll();
      }, 140);
    };

    measureSection(true);
    syncFromScroll();
    applyMobileFrame(tunnelBridge.state.targetP);

    window.addEventListener("scroll", syncFromScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", syncFromScroll);
      window.removeEventListener("resize", onResize);
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [applyMobileFrame, sectionRef]);

  const scrollToStation = useCallback((station: TunnelStationKey) => {
    const c = layoutCacheRef.current;
    if (c.maxScroll <= 1 && sectionRef.current) {
      const rect = sectionRef.current.getBoundingClientRect();
      c.top = rect.top + window.scrollY;
      c.maxScroll = Math.max(1, sectionRef.current.offsetHeight - window.innerHeight);
    }
    window.scrollTo({
      top: Math.round(c.top + STATION[station] * c.maxScroll),
      behavior: "smooth",
    });
  }, [sectionRef]);

  useEffect(() => {
    const onJump = (e: Event) => {
      const key = (e as CustomEvent<TunnelStationKey>).detail;
      if (key && key in STATION) scrollToStation(key);
    };
    window.addEventListener("gz:tunnel-jump", onJump);
    return () => window.removeEventListener("gz:tunnel-jump", onJump);
  }, [scrollToStation]);

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="mobile-flat"
      data-scroll3d-emerge="true"
      data-emerge-active="false"
      className="s2-tunnel-track relative z-10 w-full scroll-mt-0"
    >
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

      {/* Pinned mobile 2D overlay stage: ZERO CSS 3D tilt/perspective, corridor dollies cleanly behind */}
      <div
        ref={stageRef}
        className="s2-mobile-stage sticky top-0 h-[100svh] w-full overflow-hidden"
        style={{ contain: "strict" } as CSSProperties}
      >
        {/* TV Studio Backdrop (fades in at 0.78 -> 0.93) */}
        <div
          ref={studioRef}
          aria-hidden="true"
          className="s2-mobile-studio-bg pointer-events-none absolute inset-0 z-0"
          style={{ opacity: 0 }}
        >
          <img
            src="/scene2/tv-studio-bg.jpg"
            alt=""
            width={1280}
            height={720}
            draggable={false}
            loading="eager"
            decoding="async"
            className="h-full w-full object-cover object-bottom"
          />
          <div className="s2-tv-top-fade" />
        </div>

        {/* Safe inset area clearing top Nav (+12px) and right station dots (>=42px) */}
        <div className="s2-mobile-hud-safe pointer-events-none">
          {/* SLOTS 0..3: Engraved Wall Pillars + Paired Panel Messages (tea intro removed on mobile) */}
          {primaryCards.map((card, idx) => {
            const themeKey = accentKeys[idx % accentKeys.length]!;
            const theme = BAY_ACCENTS[themeKey];
            const bayMessages = idx < 3 ? (messages[idx] ? [messages[idx]!] : []) : messages.slice(3);
            const bayExtras = idx === 3 ? extraCards : [];
            const placementKey = WALL_PLACEMENTS[idx]?.key ?? card.id;
            return (
              <div
                key={card.id}
                ref={(el) => {
                  cardSlotRefs.current[idx] = el;
                }}
                data-mobile-tunnel-card={placementKey}
                className="s2-mobile-card-slot"
                style={{ opacity: idx === 0 ? 1 : 0, visibility: idx === 0 ? "visible" : "hidden", pointerEvents: idx === 0 ? "auto" : "none" }}
              >
                <article className="wall-slab s2-mobile-card">
                  <div className="flex items-center gap-2.5">
                    <span className="h-[1px] w-5 shrink-0 bg-white/40" aria-hidden="true" />
                    <p
                      className="engraved s2-mobile-eyebrow"
                      style={{ "--engraved-ink": theme.mobileHex } as CSSProperties}
                    >
                      {formatPillarLabel(card, idx)}
                    </p>
                    <span className="h-[1px] max-w-[72px] flex-1 bg-white/25" aria-hidden="true" />
                  </div>

                  <h2 className="engraved s2-mobile-bay-heading mt-1.5">{card.title}</h2>

                  <div
                    aria-hidden="true"
                    className="s2-graffiti-slash mt-2.5 w-[58%] max-w-[240px]"
                    style={{ background: theme.slashBg }}
                  />

                  {card.teaser && (
                    <p
                      className="engraved s2-mobile-teaser mt-2.5"
                      style={{ "--engraved-ink": theme.mobileHex } as CSSProperties}
                    >
                      {card.teaser}
                    </p>
                  )}

                  <p className="engraved-body s2-mobile-body mt-1.5">{card.body}</p>

                  {bayExtras.length > 0 && (
                    <div className="s2-engrave-rule mt-3 space-y-2 pt-2.5">
                      {bayExtras.map((extra, eIdx) => (
                        <div key={extra.id}>
                          <h3
                            className="engraved s2-mobile-eyebrow"
                            style={{ "--engraved-ink": theme.mobileHex } as CSSProperties}
                          >
                            {formatPillarLabel(extra, 4 + eIdx)}
                          </h3>
                          <p className="engraved-body s2-mobile-body mt-1">{extra.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {bayMessages.length > 0 && (
                    <div className="s2-engrave-rule mt-3.5 space-y-3 pt-3">
                      {bayMessages.map((msg, mIdx) => {
                        const msgHex = MSG_ACCENT_HEX_MOBILE[msg.accent] ?? theme.mobileHex;
                        return (
                          <div
                            key={msg.id}
                            data-tunnel-msg={msg.id}
                            className={mIdx > 0 ? "s2-engrave-rule pt-2.5" : undefined}
                          >
                            <div className="flex items-start gap-2.5">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="h-[1px] w-4 shrink-0 bg-white/35" aria-hidden="true" />
                                  <p
                                    className="engraved s2-mobile-msg-heading"
                                    style={{ "--engraved-ink": msgHex } as CSSProperties}
                                  >
                                    {msg.heading}
                                  </p>
                                </div>
                                <div
                                  aria-hidden="true"
                                  className="s2-graffiti-slash mt-1.5 w-[48%] max-w-[170px]"
                                  style={{ background: `linear-gradient(90deg, ${msgHex}, transparent)` }}
                                />
                                <blockquote className="engraved-body s2-mobile-body mt-2">
                                  “{msg.message}”
                                </blockquote>
                                <p
                                  className="engraved s2-mobile-eyebrow mt-1.5"
                                  style={{ "--engraved-ink": msgHex } as CSSProperties}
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
                                    width={44}
                                    height={44}
                                    loading="eager"
                                    decoding="async"
                                    className="h-11 w-11 object-cover"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              </div>
            );
          })}

          {/* REAL Retro TV centered inside safe zone clearing navbar & right dots */}
          <div
            ref={tvAnchorRef}
            data-tunnel-tv-anchor="true"
            className="s2-mobile-tv-slot"
            style={{
              display: "none",
              opacity: 0,
              pointerEvents: "none",
            }}
          >
            <MobileTVInner
              tvHeadingRef={tvHeadingRef}
              tvHeading={tvHeading}
              setLoopActiveRef={setLoopActiveRef}
              isOff={isOff}
              isPaused={isPaused}
              reduce={reduce}
              stepSignal={stepSignal}
              crtShutterTopRef={crtShutterTopRef}
              crtShutterBotRef={crtShutterBotRef}
              crtStaticRef={crtStaticRef}
              crtLineRef={crtLineRef}
              crtFlashRef={crtFlashRef}
              crtNoiseRef={crtNoiseRef}
              tvHintRef={tvHintRef}
              onTogglePower={onTogglePower}
              onTogglePause={onTogglePause}
              onPrevMessage={onPrevMessage}
              onNextMessage={onNextMessage}
            />
          </div>
        </div>

        {/* Right station indicator dots cleared by 42px safe padding */}
        <nav
          ref={hudRef}
          data-tunnel-hud="true"
          aria-label="About tunnel stations"
          className="pointer-events-auto absolute right-2 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2.5"
          style={{ opacity: 0 }}
        >
          {STATION_ORDER.map((st, idx) => (
            <button
              key={st.key}
              ref={(el) => {
                dotBtnRefs.current[idx] = el;
              }}
              type="button"
              aria-label={st.label}
              onClick={() => scrollToStation(st.key)}
              className="group flex items-center gap-1 rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              data-tunnel-dot={st.key}
            >
              <span
                ref={(el) => {
                  dotRefs.current[idx] = el;
                }}
                data-active={idx === 0 ? "true" : "false"}
                className="s2-station-dot block h-2.5 w-2.5 rounded-full border border-white/40 bg-white/15 transition-transform"
              />
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}

/**
 * Desktop 3D concrete street-art tunnel stage preserving exact wall-tilted panels and camera framing.
 */
function DesktopTunnelStage({
  sectionRef,
  cards,
  messages,
  graffitiPlan,
  profileName,
  profileStatus,
  timestampLabel,
  mortarMaskUrl,
  tvHeading,
  isOff,
  isPaused,
  stepSignal,
  reduce,
  viewport,
  onTogglePower,
  onTogglePause,
  onPrevMessage,
  onNextMessage,
}: TunnelStageContentProps) {
  const [activeStation, setActiveStation] = useState<TunnelStationKey>("about");
  const [loopActive, setLoopActive] = useState(false);
  const [tvInteractive, setTvInteractive] = useState(false);

  const metrics = useMemo(() => getTunnelMetrics(viewport.vw, viewport.vh, false), [viewport.vw, viewport.vh]);
  const bayGeoms = useMemo(() => getWallBayGeometries(metrics), [metrics]);

  const { p, yaw, pitch, camX, camY } = useTunnelCamera(sectionRef, metrics.L);

  const worldTransform = useTransform(p, (latest) => {
    const z = interpolateKeyframes(latest, KEYS, TRAVEL) * metrics.L;
    const y = interpolateKeyframes(latest, KEYS, YAW) * metrics.yawScale;
    const x = interpolateKeyframes(latest, KEYS, PITCH) * metrics.pitchScale;
    const cx = interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP) * metrics.camXScale;
    const cy = interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP) * metrics.camYScale;
    return `translateZ(${metrics.P.toFixed(1)}px) rotateX(${x.toFixed(3)}deg) rotateY(${y.toFixed(3)}deg) translate3d(${(-cx).toFixed(1)}px, ${cy.toFixed(1)}px, ${(-metrics.P + z).toFixed(1)}px)`;
  });

  const studioBackdropOpacity = useTransform(p, [0.78, 0.93], [0, 1]);
  const stampOpacity = useTransform(p, [0.005, 0.03, 0.11], [0, 0.85, 0]);
  const tvAnchorOpacity = useTransform(p, [0, 0.04, 0.14], [0, 0.72, 1]);
  const tvHeadingOpacity = useTransform(p, [0.84, 0.94], [0, 1]);
  const tvHintOpacity = useTransform(p, [0.92, 0.97], [0, 1]);
  const hudOpacity = useTransform(p, [0.06, 0.14, 0.92, 0.98], [0, 0.92, 0.92, 0.55]);

  // Synchronize live tunnel camera state to shared WebGL2 renderer (matching CSS perspective & client dimensions)
  useEffect(() => {
    const tb = tunnelBridge.state;
    tb.mounted = true;
    tb.mobileFlat = false;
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
  }, [metrics, viewport.vw, viewport.vh, yaw, pitch, camX, camY]);

  useEffect(() => {
    return () => {
      resetTunnelBridge();
    };
  }, []);

  // Pause WebGL tunnel pass cleanly whenever section scrolls off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const nextInView = entries[0]?.isIntersecting ?? false;
        tunnelBridge.state.inView = nextInView;
        if (nextInView) {
          tunnelBridge.state.lastActivityMs = performance.now();
          tunnelBridge.state.onWake?.();
        }
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [sectionRef]);

  // Update shared bridge values synchronously from exact same `interpolateKeyframes` + Nav.tsx active flag
  useMotionValueEvent(p, "change", (latest) => {
    const tb = tunnelBridge.state;
    tb.p = latest;
    tb.targetP = latest;
    tb.lastActivityMs = performance.now();
    tb.travel = interpolateKeyframes(latest, KEYS, TRAVEL) * metrics.L;
    tb.yaw = interpolateKeyframes(latest, KEYS, YAW) * metrics.yawScale;
    tb.pitch = interpolateKeyframes(latest, KEYS, PITCH) * metrics.pitchScale;
    tb.camX = interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP) * metrics.camXScale;
    tb.camY = interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP) * metrics.camYScale;
    tb.active = latest > 0.002;
    tb.onWake?.();

    if (sectionRef.current) {
      const nextAct = latest >= 0.08 ? "true" : "false";
      if (sectionRef.current.dataset["emergeActive"] !== nextAct) {
        sectionRef.current.dataset["emergeActive"] = nextAct;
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

  const scrollToStation = useCallback(
    (station: TunnelStationKey) => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const sectionTop = rect.top + window.scrollY;
      const maxScroll = Math.max(1, el.offsetHeight - window.innerHeight);
      window.scrollTo({
        top: Math.round(sectionTop + STATION[station] * maxScroll),
        behavior: "smooth",
      });
    },
    [sectionRef],
  );

  useEffect(() => {
    const onJump = (e: Event) => {
      const key = (e as CustomEvent<TunnelStationKey>).detail;
      if (key && key in STATION) scrollToStation(key);
    };
    window.addEventListener("gz:tunnel-jump", onJump);
    return () => window.removeEventListener("gz:tunnel-jump", onJump);
  }, [scrollToStation]);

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

        <motion.div
          className="s2-tunnel-world pointer-events-none absolute inset-0 z-10"
          style={{ transform: worldTransform }}
        >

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
              onTogglePower={onTogglePower}
              onTogglePause={onTogglePause}
              onPrevMessage={onPrevMessage}
              onNextMessage={onNextMessage}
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

        <motion.nav
          data-tunnel-hud="true"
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

export function TunnelStage() {
  const reduce = Boolean(useReducedMotion());
  const sectionRef = useRef<HTMLElement>(null);
  const siteConfig = useSiteConfig();

  // Client-only metrics & WebGL2 detection (safe for TanStack Start SSR — zero hydration mismatch)
  const [clientReady, setClientReady] = useState(false);
  const [webglOk, setWebglOk] = useState(true);
  const [viewport, setViewport] = useState({ vw: 1440, vh: 900, coarsePointer: false });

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
      const next = getStageViewportSize();
      setViewport((prev) =>
        prev.vw === next.vw && prev.vh === next.vh && prev.coarsePointer === next.coarsePointer
          ? prev
          : next,
      );
    };
    syncViewport();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(syncViewport, 100);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      if (timer) clearTimeout(timer);
    };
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
  const graffitiPlan = useMemo<GraffitiPlan>(() => {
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

  // Pre-render concrete crack/mortar speckle mask ONCE on desktop client (never needed on mobile flat cards)
  const [mortarMaskUrl, setMortarMaskUrl] = useState("");
  const useMobileFlat = clientReady && (viewport.vw < 768 || viewport.coarsePointer);

  useEffect(() => {
    if (useMobileFlat) return;
    try {
      setMortarMaskUrl(createBrickMortarMaskDataUrl());
    } catch {
      // ignore if canvas blocked in headless test
    }
  }, [useMobileFlat]);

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

  const isFallback = clientReady && (reduce || !webglOk);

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

  const stageProps: TunnelStageContentProps = {
    sectionRef,
    cards,
    messages,
    graffitiPlan,
    profileName,
    profileStatus,
    timestampLabel,
    mortarMaskUrl,
    tvHeading,
    isOff,
    isPaused,
    stepSignal,
    reduce,
    viewport,
    onTogglePower: handleTogglePower,
    onTogglePause: handleTogglePause,
    onPrevMessage: handlePrevMessage,
    onNextMessage: handleNextMessage,
  };

  return <DesktopTunnelStage {...stageProps} />;
}
