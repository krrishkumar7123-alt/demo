import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { MotionValue } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  normalizeVoiceAccent,
  VOICE_ACCENT_THEMES,
  type AboutVoiceMessage,
} from "@/content/aboutVoices";
import { VoiceAvatar } from "../AboutVoicesModal";

const DRAG_THRESHOLD_PX = 6;
const IDLE_DRIFT_PX_PER_SEC = 14;
const CARD_GAP_PX = 18;

export interface TVStepSignal {
  dir: -1 | 1;
  seq: number;
}

export interface TVCarouselProps {
  messages: readonly AboutVoiceMessage[];
  scrollProgress: MotionValue<number>;
  reduceMotion: boolean;
  isPoweredOff?: boolean;
  isUserPaused?: boolean;
  /** External gate (tunnel p >= 0.96) keeping the testimonial loop paused until camera lands */
  loopActive?: boolean;
  stepSignal?: TVStepSignal | null;
  onReaderOpenChange?: (open: boolean) => void;
}

interface LoopTile {
  key: string;
  item: AboutVoiceMessage;
  sourceIndex: number;
  isDuplicate: boolean;
}

function InsideTVReader({
  messages,
  activeIndex,
  onSelectIndex,
  onClose,
}: {
  messages: readonly AboutVoiceMessage[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  onClose: () => void;
}) {
  const readerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const item = messages[activeIndex];
  const total = messages.length;

  useEffect(() => {
    closeBtnRef.current?.focus();
  }, [activeIndex]);

  useEffect(() => {
    const el = readerRef.current;
    if (!el) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === "ArrowLeft" && total > 1) {
        e.preventDefault();
        onSelectIndex((activeIndex - 1 + total) % total);
        return;
      }
      if (e.key === "ArrowRight" && total > 1) {
        e.preventDefault();
        onSelectIndex((activeIndex + 1) % total);
        return;
      }
      if (e.key === "Tab") {
        const focusables = Array.from(
          el.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    el.addEventListener("keydown", onKeyDown);
    return () => el.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, onClose, onSelectIndex, total]);

  if (!item) return null;
  const theme = VOICE_ACCENT_THEMES[normalizeVoiceAccent(item.accent)];

  return (
    <div
      ref={readerRef}
      role="dialog"
      aria-modal="false"
      aria-label={`${item.heading} by ${item.person_name}`}
      data-s2tv-reader="true"
      className="s2tv-reader-panel absolute inset-0 z-40 flex flex-col justify-between p-3.5 sm:p-5"
      style={{
        borderColor: theme.borderColor,
      }}
    >
      {/* Top reader bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/12 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: theme.dotColor, boxShadow: `0 0 10px ${theme.dotColor}` }}
            aria-hidden="true"
          />
          <span className="truncate font-mono text-[11px] uppercase tracking-[0.14em] text-white/75">
            {activeIndex + 1} / {total}
          </span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close message"
          data-s2tv-reader-close="true"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Full message scroll region */}
      <div
        className="s2-tv-reader-scroll min-h-0 flex-1 overflow-y-auto py-3 pr-1 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan/60"
        tabIndex={0}
      >
        <h3 className="font-display text-[15px] font-black uppercase leading-tight tracking-tight text-white sm:text-[18px]">
          {item.heading}
        </h3>
        <p className="mt-2.5 whitespace-pre-line font-sans text-[14px] leading-relaxed text-white/92 sm:text-[14.5px]">
          {item.message}
        </p>
      </div>

      {/* Bottom author & Prev/Next controls */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/12 pt-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <VoiceAvatar
            photoUrl={item.photo_url}
            name={item.person_name}
            borderColor={theme.borderColor}
            sizeClass="h-8 w-8 sm:h-9 sm:w-9"
          />
          <div className="min-w-0">
            <p className="truncate font-sans text-[13.5px] font-bold leading-tight text-white">
              {item.person_name}
            </p>
            {item.person_role && (
              <p className="mt-0.5 truncate font-mono text-[11px] uppercase tracking-[0.08em] text-white/65">
                {item.person_role}
              </p>
            )}
          </div>
        </div>

        {total > 1 && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectIndex((activeIndex - 1 + total) % total)}
              aria-label="Previous message"
              data-s2tv-reader-prev="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onSelectIndex((activeIndex + 1) % total)}
              aria-label="Next message"
              data-s2tv-reader-next="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/8 text-white transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function TVVoiceCard({
  item,
  onRead,
  isDuplicate = false,
  cardRef,
  className = "",
}: {
  item: AboutVoiceMessage;
  onRead: (opener: HTMLButtonElement | null) => void;
  isDuplicate?: boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
  className?: string;
}) {
  const accent = normalizeVoiceAccent(item.accent);
  const theme = VOICE_ACCENT_THEMES[accent];

  return (
    <div
      ref={cardRef}
      data-s2tv-card="true"
      data-s2tv-accent={accent}
      aria-hidden={isDuplicate ? "true" : undefined}
      className={`s2tv-voice-card ${className}`}
      style={{
        borderColor: theme.borderColor,
        backgroundImage: theme.glassBg,
        boxShadow: `0 0 16px ${theme.borderColor.replace("0.72", "0.22")}, inset 0 1px 0 rgba(255, 255, 255, 0.22)`,
      }}
    >
      <div className="s2tv-voice-sheen pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <span
            className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
            style={{ background: theme.dotColor, boxShadow: `0 0 8px ${theme.dotColor}` }}
            aria-hidden="true"
          />
          <h3 className="font-display text-[14.5px] font-black uppercase leading-[1.12] tracking-tight text-white sm:text-[16.5px]">
            {item.heading}
          </h3>
        </div>

        <p className="mt-2 line-clamp-4 whitespace-pre-line font-sans text-[14px] leading-[1.45] text-white/90 sm:text-[13.5px] sm:leading-relaxed">
          {item.message}
        </p>
      </div>

      <div className="relative z-10 mt-2.5 flex shrink-0 items-center justify-between gap-2 border-t border-white/12 pt-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <VoiceAvatar
            photoUrl={item.photo_url}
            name={item.person_name}
            borderColor={theme.borderColor}
            sizeClass="h-8 w-8"
          />
          <div className="min-w-0">
            <p className="truncate font-sans text-[13px] font-bold leading-tight text-white">
              {item.person_name}
            </p>
            {item.person_role && (
              <p className="mt-0.5 truncate font-mono text-[11px] uppercase tracking-[0.06em] text-white/65">
                {item.person_role}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          tabIndex={isDuplicate ? -1 : 0}
          aria-label={`Read message: ${item.heading} by ${item.person_name}`}
          onClick={(e) => onRead(e.currentTarget)}
          data-s2tv-read="true"
          className="shrink-0 rounded-full border border-white/22 bg-white/8 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
        >
          READ →
        </button>
      </div>
    </div>
  );
}

export function TVCarousel({
  messages,
  scrollProgress,
  reduceMotion,
  isPoweredOff = false,
  isUserPaused = false,
  loopActive = true,
  stepSignal = null,
  onReaderOpenChange,
}: TVCarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const reducedRowRef = useRef<HTMLDivElement>(null);
  const cardElsRef = useRef<Array<HTMLDivElement | null>>([]);
  const primaryReadBtnRef = useRef<Array<HTMLButtonElement | null>>([]);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const [readerIndex, setReaderIndex] = useState<number | null>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const readerOpenRef = useRef(false);
  const poweredOffRef = useRef(false);
  const userPausedRef = useRef(false);
  const loopActiveRef = useRef(true);
  readerOpenRef.current = readerIndex !== null;
  poweredOffRef.current = isPoweredOff;
  userPausedRef.current = isUserPaused;
  loopActiveRef.current = loopActive;

  const idleOffsetPxRef = useRef(0);
  const stepTargetPxRef = useRef<number | null>(null);
  const lastStepSeqRef = useRef(0);
  const dragStartRef = useRef({ pointerId: -1, x: 0, y: 0, lastX: 0 });

  // Always repeat at least 3x so seamless modulo wrapping covers wide viewports cleanly
  const tiles = useMemo<LoopTile[]>(() => {
    if (messages.length === 0) return [];
    const repeatCount = Math.max(3, Math.ceil(9 / messages.length));
    const list: LoopTile[] = [];
    for (let copy = 0; copy < repeatCount; copy++) {
      messages.forEach((item, sourceIndex) => {
        list.push({
          key: `c${copy}-${item.id}`,
          item,
          sourceIndex,
          isDuplicate: copy > 0,
        });
      });
    }
    return list;
  }, [messages]);

  useEffect(() => {
    onReaderOpenChange?.(readerIndex !== null);
  }, [onReaderOpenChange, readerIndex]);

  // Close inside-TV reader if user powers off the TV
  useEffect(() => {
    if (isPoweredOff && readerIndex !== null) {
      setReaderIndex(null);
    }
  }, [isPoweredOff, readerIndex]);

  // Handle imperative Backward / Forward hardware button clicks
  useEffect(() => {
    if (!stepSignal || stepSignal.seq === lastStepSeqRef.current || messages.length === 0) return;
    lastStepSeqRef.current = stepSignal.seq;
    if (isPoweredOff) return;

    if (readerIndex !== null) {
      setReaderIndex((prev) =>
        prev === null ? 0 : (prev + stepSignal.dir + messages.length) % messages.length,
      );
      return;
    }

    if (reduceMotion) {
      const scroller = reducedRowRef.current;
      if (scroller) {
        const cardW = cardElsRef.current[0]?.offsetWidth || 280;
        scroller.scrollBy({ left: stepSignal.dir * (cardW + 16), behavior: "auto" });
      }
      return;
    }

    const viewport = viewportRef.current;
    const vpW = viewport?.clientWidth || 340;
    const cardW = cardElsRef.current[0]?.offsetWidth || Math.min(vpW * 0.62, 300);
    const stepW = cardW + CARD_GAP_PX;
    const p = Math.max(0, Math.min(1, scrollProgress.get()));
    const scrollShiftPx = p * stepW * Math.max(1, messages.length);
    const currentBase = (stepTargetPxRef.current ?? idleOffsetPxRef.current) - scrollShiftPx;
    // Snap cleanly to the next/previous whole card slot centered in the TV screen
    const nextSlot =
      stepSignal.dir === 1
        ? Math.floor(currentBase / stepW) - 1
        : Math.ceil(currentBase / stepW) + 1;
    stepTargetPxRef.current = nextSlot * stepW + scrollShiftPx;
  }, [isPoweredOff, messages.length, readerIndex, reduceMotion, scrollProgress, stepSignal]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // rAF loop applying pure GPU transform/opacity depth transforms relative to screen center
  useEffect(() => {
    if (reduceMotion || tiles.length === 0) return;

    let rafId = 0;
    let lastTime = 0;

    const tick = (now: number) => {
      const dt = lastTime > 0 ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      const viewport = viewportRef.current;
      if (viewport && inView && tabVisible) {
        const vpW = viewport.clientWidth || 340;
        const firstCard = cardElsRef.current[0];
        const cardW = firstCard?.offsetWidth || Math.min(vpW * 0.62, 300);
        const stepW = cardW + CARD_GAP_PX;
        const totalW = stepW * tiles.length;

        const paused =
          hoveredRef.current ||
          focusedRef.current ||
          draggingRef.current ||
          readerOpenRef.current ||
          poweredOffRef.current ||
          userPausedRef.current ||
          !loopActiveRef.current;

        if (stepTargetPxRef.current !== null && !draggingRef.current && !poweredOffRef.current) {
          const diff = stepTargetPxRef.current - idleOffsetPxRef.current;
          if (Math.abs(diff) < 0.75) {
            idleOffsetPxRef.current = stepTargetPxRef.current;
            stepTargetPxRef.current = null;
          } else {
            idleOffsetPxRef.current += diff * (1 - Math.exp(-dt * 11));
          }
        } else if (!paused) {
          idleOffsetPxRef.current -= IDLE_DRIFT_PX_PER_SEC * dt;
        }

        const p = Math.max(0, Math.min(1, scrollProgress.get()));
        const scrollShiftPx = p * stepW * Math.max(1, messages.length);
        const rawBase = idleOffsetPxRef.current - scrollShiftPx;

        for (let i = 0; i < tiles.length; i++) {
          const cardEl = cardElsRef.current[i];
          if (!cardEl) continue;

          // Modulo distance from TV center in [-totalW/2, +totalW/2)
          let dx = (i * stepW + rawBase) % totalW;
          if (dx > totalW / 2) dx -= totalW;
          if (dx < -totalW / 2) dx += totalW;

          const norm = Math.max(-1.4, Math.min(1.4, dx / Math.max(1, vpW * 0.46)));
          const absD = Math.abs(norm);
          const scale = Math.max(0.7, 1 - 0.12 * absD);
          const opacity = Math.max(0.24, 1 - 0.45 * absD);
          const rotateY = -14 * norm;
          const translateZ = -60 * absD;

          const nextTransform = `translate3d(${(dx - cardW / 2).toFixed(2)}px, -50%, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          const nextOpacity = opacity.toFixed(3);
          const nextZ = String(Math.round(30 - absD * 10));

          if (cardEl.style.transform !== nextTransform) {
            cardEl.style.transform = nextTransform;
          }
          if (cardEl.style.opacity !== nextOpacity) {
            cardEl.style.opacity = nextOpacity;
          }
          if (cardEl.style.zIndex !== nextZ) {
            cardEl.style.zIndex = nextZ;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, messages.length, reduceMotion, scrollProgress, tabVisible, tiles.length]);

  const handleOpenReader = useCallback((sourceIndex: number, opener: HTMLButtonElement | null) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    returnFocusRef.current = opener ?? primaryReadBtnRef.current[sourceIndex] ?? null;
    setReaderIndex(sourceIndex);
  }, []);

  const handleCloseReader = useCallback(() => {
    setReaderIndex(null);
    requestAnimationFrame(() => {
      returnFocusRef.current?.focus();
    });
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || readerIndex !== null || isPoweredOff) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stepTargetPxRef.current = null;
    draggingRef.current = true;
    dragMovedRef.current = false;
    dragStartRef.current = {
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || dragStartRef.current.pointerId !== e.pointerId) return;
    const dist = Math.hypot(e.clientX - dragStartRef.current.x, e.clientY - dragStartRef.current.y);
    if (dist > DRAG_THRESHOLD_PX) {
      dragMovedRef.current = true;
    }
    const dx = e.clientX - dragStartRef.current.lastX;
    idleOffsetPxRef.current += dx;
    dragStartRef.current.lastX = e.clientX;
  };

  const endPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!draggingRef.current || dragStartRef.current.pointerId !== e.pointerId) return;
    const wasDrag = dragMovedRef.current;
    draggingRef.current = false;
    dragMovedRef.current = false;
    dragStartRef.current.pointerId = -1;
    if (!cancelled && wasDrag) {
      suppressClickUntilRef.current = performance.now() + 140;
    }
  };

  if (messages.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4 font-mono text-[11px] uppercase tracking-[0.2em] text-white/60">
        NO SIGNAL
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      data-s2tv-carousel="true"
      data-s2tv-mode={reduceMotion ? "reduced" : "loop"}
      aria-roledescription="carousel"
      aria-label="Testimonials from the people behind GenZone"
      className="relative h-full w-full overflow-hidden"
      style={{
        clipPath: "inset(0)",
        perspective: reduceMotion ? undefined : "820px",
      }}
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
      }}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          focusedRef.current = false;
        }
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endPointer(e, false)}
      onPointerCancel={(e) => endPointer(e, true)}
    >
      {/* Swirling RGB fluid marble CRT screen glow matched to user reference */}
      <img
        src="/scene2/tv-fluid-bg.jpg"
        alt=""
        draggable={false}
        loading="eager"
        decoding="async"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      />
      <div className="s2tv-fluid-scrim pointer-events-none absolute inset-0 z-[1]" aria-hidden="true" />

      {reduceMotion ? (
        <div
          ref={reducedRowRef}
          className="s2-tv-reduced-row relative z-10 flex h-full w-full snap-x snap-mandatory items-center gap-4 overflow-x-auto px-4 py-3"
          data-s2tv-reduced-row="true"
        >
          {messages.map((item, idx) => (
            <TVVoiceCard
              key={item.id}
              item={item}
              className="s2tv-voice-card--reduced shrink-0 snap-center"
              cardRef={(el) => {
                cardElsRef.current[idx] = el;
              }}
              onRead={(opener) => {
                primaryReadBtnRef.current[idx] = opener;
                handleOpenReader(idx, opener);
              }}
            />
          ))}
        </div>
      ) : (
        <div
          className="relative z-10 h-full w-full cursor-grab select-none active:cursor-grabbing"
          style={{ transformStyle: "preserve-3d", touchAction: "pan-y" }}
        >
          {tiles.map((tile, idx) => (
            <TVVoiceCard
              key={tile.key}
              item={tile.item}
              isDuplicate={tile.isDuplicate}
              className="s2tv-voice-card--loop"
              cardRef={(el) => {
                cardElsRef.current[idx] = el;
              }}
              onRead={(opener) => {
                if (!tile.isDuplicate) {
                  primaryReadBtnRef.current[tile.sourceIndex] = opener;
                }
                handleOpenReader(tile.sourceIndex, opener);
              }}
            />
          ))}
        </div>
      )}

      {/* Subtle CRT overlays locked inside TV screen aperture */}
      <div className="s2tv-crt-scanlines" aria-hidden="true" />
      <div className="s2tv-crt-reflection" aria-hidden="true" />
      <div className="s2tv-crt-vignette" aria-hidden="true" />

      {/* Inside-TV expanded reader overlay */}
      {readerIndex !== null && (
        <InsideTVReader
          messages={messages}
          activeIndex={readerIndex}
          onSelectIndex={setReaderIndex}
          onClose={handleCloseReader}
        />
      )}
    </div>
  );
}
