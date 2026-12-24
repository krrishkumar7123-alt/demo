import { motion, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { useSiteConfig, useText } from "@/lib/config-context";
import { useGestureShape } from "@/hooks/useGestureShape";
import { DEFAULT_EASTER_EGG_MESSAGES, EasterEggModal } from "@/components/genzone/EasterEggModal";
import { useScroll3D } from "@/components/genzone/Scroll3D";
import { DEFAULT_SCENE1_CONFIG, SCENE1_HEADLINE_ENABLED, type Scene1Tier } from "./config";
import { buildTransparentLogoDataUrl, loadCorsImage } from "./logoSampler";
import type { Scene1EngineHandle } from "./Scene1Canvas";
import "./scene1.css";

const DEFAULT_LINES = ["NOT ANOTHER", "CLUB. THIS IS", "GENZONE."];
const DEFAULT_SUBTITLE =
  "Where creativity gets louder, ideas get bolder, and possibilities have no limits.";
const CELEBRATION_COOLDOWN_MS = 2000;
const KEY_SEQUENCE_WINDOW_MS = 1200;
const EGG_VISIT_STORAGE_KEY = "gz_easter_egg_visit_counts";
const CACHED_LOGO_KEY = "gz_cached_logo_url";
const SKIP_GRACE_MS = 600;
const SCROLL_LOCK_MAX_MS = 3500;

type IntroOverride = "always" | "slow" | "skip" | null;

function readIntroOverride(): IntroOverride {
  if (typeof window === "undefined") return null;
  try {
    const val = new URLSearchParams(window.location.search).get("intro")?.trim().toLowerCase();
    if (val === "always" || val === "slow" || val === "skip") return val;
  } catch {
    // ignore
  }
  return null;
}

function readCachedLogoUrl(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(CACHED_LOGO_KEY);
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

// Kick off hero WebGL chunk + logo preload immediately at module evaluation (before hydration/settings)
let preloadedEnginePromise: Promise<typeof import("./Scene1Canvas")> | null = null;
function getEngineModule() {
  if (!preloadedEnginePromise) {
    preloadedEnginePromise = import("./Scene1Canvas");
  }
  return preloadedEnginePromise;
}

if (typeof window !== "undefined") {
  const override = readIntroOverride();
  const reducePref =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (override !== "skip" && !reducePref) {
    void getEngineModule();
    const hint = readCachedLogoUrl() || DEFAULT_SCENE1_CONFIG.fallbackRasterLogo;
    const preImg = new Image();
    preImg.crossOrigin = "anonymous";
    preImg.decoding = "async";
    preImg.src = hint;
  }
}

type EggFrequencyMode = "many" | "once";

interface EggVisitState {
  lastTier: number;
  counts: [number, number, number];
}

function normalizeEggMode(val: unknown): EggFrequencyMode {
  return typeof val === "string" && val.trim().toLowerCase() === "once" ? "once" : "many";
}

function pickNextEggTier(
  lastTier: number,
  counts: readonly [number, number, number],
  modes: readonly [EggFrequencyMode, EggFrequencyMode, EggFrequencyMode],
): 1 | 2 | 3 | null {
  for (let offset = 1; offset <= 3; offset += 1) {
    const tier = (((lastTier + offset - 1) % 3) + 1) as 1 | 2 | 3;
    const idx = tier - 1;
    const mode = modes[idx] ?? "many";
    const shown = counts[idx] ?? 0;
    if (mode === "many" || shown < 1) return tier;
  }
  return null;
}

function pickHeroText(
  typedVal: string,
  confVal: unknown,
  flatVal: unknown,
  fallback: string,
): string {
  if (typedVal.trim().length > 0) return typedVal.trim();
  if (typeof confVal === "string" && confVal.trim().length > 0) return confVal.trim();
  if (typeof flatVal === "string" && flatVal.trim().length > 0) return flatVal.trim();
  return fallback;
}

function computeLogoPx(vw: number): number {
  if (vw < 640) return Math.min(vw * 0.42, 176);
  if (vw < 1024) return Math.min(vw * 0.24, 216);
  return Math.min(vw * 0.2, 260);
}

function hasWebGL2(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(window.WebGL2RenderingContext && c.getContext("webgl2"));
  } catch {
    return false;
  }
}

export function Scene1Hero({
  overlayOpen = false,
}: {
  ready?: boolean;
  overlayOpen?: boolean | undefined;
}) {
  const reduce = Boolean(useReducedMotion());
  const { active, inViewRef, subscribeInView, progress, sharedCanvasHostRef } = useScroll3D();

  const canvasHostRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const engineRef = useRef<Scene1EngineHandle | null>(null);
  const logoZoneRef = useRef<HTMLSpanElement>(null);
  const logoTrailPathRef = useRef<SVGPathElement>(null);
  const logoTrailGradientId = useId();
  const pointerInGZoneRef = useRef(false);
  const skipRequestedRef = useRef(false);
  const t0Ref = useRef<number>(0);
  const mountedSessionRef = useRef(0);
  const unlockScrollRef = useRef<(() => void) | null>(null);

  const [assembled, setAssembled] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [cutoutLogoSrc, setCutoutLogoSrc] = useState<string | null>(null);
  const [atRest, setAtRest] = useState(true);
  const [logoPx, setLogoPx] = useState(240);
  const [tier, setTier] = useState<Scene1Tier>("desktop");
  const posterCaptureMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("corridorPoster") === "1";

  // Easter egg state
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [activeTier, setActiveTier] = useState<1 | 2 | 3>(1);
  const [visitCounts, setVisitCounts] = useState<[number, number, number]>([0, 0, 0]);
  const celebrationOpenRef = useRef(false);
  celebrationOpenRef.current = celebrationOpen;
  const lastTriggeredRef = useRef(0);
  const visitStateRef = useRef<EggVisitState>({ lastTier: 0, counts: [0, 0, 0] });

  const siteConf = useSiteConfig();
  const heroConf = (siteConf["hero_config"] as Record<string, unknown> | undefined) ?? {};
  const introConf = (siteConf["intro_config"] as Record<string, unknown> | undefined) ?? {};
  const siteId = (siteConf["site_identity"] as Record<string, unknown> | undefined) ?? {};

  const showMode =
    typeof introConf["show_mode"] === "string" ? introConf["show_mode"] : "every_visit";

  const textLine1 = useText("hero.line1", "");
  const textLine2 = useText("hero.line2", "");
  const textLine3 = useText("hero.line3", "");
  const textSubtitle = useText("hero.subtitle", "");

  const line1 = pickHeroText(textLine1, heroConf["line1"], siteConf["hero_line_1"], DEFAULT_LINES[0]!);
  const line2 = pickHeroText(textLine2, heroConf["line2"], siteConf["hero_line_2"], DEFAULT_LINES[1]!);
  const line3 = pickHeroText(textLine3, heroConf["line3"], siteConf["hero_line_3"], DEFAULT_LINES[2]!);
  const lines = useMemo(() => [line1, line2, line3], [line1, line2, line3]);
  const subtitle = pickHeroText(
    textSubtitle,
    heroConf["subtitle"],
    siteConf["hero_subtitle"],
    DEFAULT_SUBTITLE,
  );

  const rawSiteLogo = siteId["logo_url"];
  const logoUrl =
    (typeof rawSiteLogo === "string" && rawSiteLogo) ||
    (typeof siteConf["logo_url"] === "string" && (siteConf["logo_url"] as string)) ||
    null;
  const effectiveFallbackImg = !logoError && logoUrl ? logoUrl : DEFAULT_SCENE1_CONFIG.fallbackRasterLogo;
  const showLogoBadge = !!effectiveFallbackImg;

  // Generate alpha-transparent logo cutout for static/reduced-motion fallback so no dark disc shows over the corridor
  useEffect(() => {
    if (!fallbackMode || !effectiveFallbackImg) return;
    let alive = true;
    void loadCorsImage(effectiveFallbackImg)
      .then((img) => buildTransparentLogoDataUrl(img))
      .then((url) => {
        if (alive && url) setCutoutLogoSrc(url);
      })
      .catch(() => {
        // mix-blend-screen fallback keeps dark disc invisible until resolved
      });
    return () => {
      alive = false;
    };
  }, [fallbackMode, effectiveFallbackImg]);
  useEffect(() => {
    const sync = () => setLogoPx(computeLogoPx(window.innerWidth || 1440));
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  // Helper to mark DOM/Nav ready cleanly and unlock page scroll
  const markScene1Ready = useCallback(() => {
    unlockScrollRef.current?.();
    unlockScrollRef.current = null;
    setAssembled(true);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-scene1", "ready");
      try {
        performance.mark("scene1:dom-ready");
      } catch {
        // ignore
      }
    }
  }, []);

  // Remember latest Supabase logo URL so future visits preload it at module evaluation
  useEffect(() => {
    if (!logoUrl) return;
    try {
      window.localStorage.setItem(CACHED_LOGO_KEY, logoUrl);
    } catch {
      // ignore
    }
    engineRef.current?.setLogoUrl(logoUrl);
  }, [logoUrl]);

  // Mount WebGL2 OGL engine IMMEDIATELY (no waiting for siteConfig) with StrictMode & scroll-lock safety
  useEffect(() => {
    if (reduce || !active || !hasWebGL2()) {
      setFallbackMode(true);
      setTier("fallback");
      markScene1Ready();
      return;
    }

    const host = sharedCanvasHostRef.current ?? canvasHostRef.current;
    if (!host) return;

    const override = readIntroOverride();
    const today = new Date().toISOString().slice(0, 10);
    let seenBefore = false;
    if (override === null) {
      try {
        if (sessionStorage.getItem("gz_intro_seen")) {
          seenBefore = true;
        } else if (showMode === "once_per_day" && localStorage.getItem("gz_intro_date") === today) {
          seenBefore = true;
        }
      } catch {
        // Ignore storage access errors
      }
    }

    const skipInitialAssembly =
      override === "skip" || (override === null && showMode === "never");
    const assemblyDurationMs =
      override === "slow"
        ? DEFAULT_SCENE1_CONFIG.assembly.durationMs * 3
        : override === "always"
          ? DEFAULT_SCENE1_CONFIG.assembly.durationMs
          : seenBefore
            ? DEFAULT_SCENE1_CONFIG.assembly.repeatDurationMs
            : DEFAULT_SCENE1_CONFIG.assembly.durationMs;

    if (skipInitialAssembly) {
      markScene1Ready();
    } else {
      // Reset scroll to 0 and lock scroll during assembly (unlocked on complete or hard max safety cap)
      const prevRestoration = window.history.scrollRestoration;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      const prevBodyOverflow = document.body.style.overflow;
      try {
        window.history.scrollRestoration = "manual";
      } catch {
        // ignore
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
      document.documentElement.setAttribute("data-scene1", "assembling");

      const maxLockMs = override === "slow" ? assemblyDurationMs + 1000 : SCROLL_LOCK_MAX_MS;
      const unlock = () => {
        clearTimeout(lockTimer);
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        try {
          window.history.scrollRestoration = prevRestoration;
        } catch {
          // ignore
        }
      };
      const lockTimer = window.setTimeout(unlock, maxLockMs);
      unlockScrollRef.current = unlock;
    }

    const mySession = (mountedSessionRef.current += 1);
    skipRequestedRef.current = false;
    t0Ref.current = 0;
    let cancelled = false;
    let completed = false;
    let instance: Scene1EngineHandle | null = null;
    const initialLogo = logoUrl || readCachedLogoUrl() || DEFAULT_SCENE1_CONFIG.fallbackRasterLogo;

    getEngineModule()
      .then(({ mountScene1Engine }) => {
        if (cancelled || mountedSessionRef.current !== mySession) return;
        try {
          performance.mark("scene1:chunk-loaded");
        } catch {
          // ignore
        }
        return mountScene1Engine(host, {
          logoUrl: initialLogo,
          initialWords: [],
          assemblyDurationMs,
          skipInitialAssembly,
          config: DEFAULT_SCENE1_CONFIG,
          callbacks: {
            onTierChange: (t) => {
              if (!cancelled && mountedSessionRef.current === mySession) setTier(t);
            },
            onLogoMetric: (px) => {
              if (!cancelled && mountedSessionRef.current === mySession) setLogoPx(px);
            },
            onFirstFrame: () => {
              if (cancelled || mountedSessionRef.current !== mySession) return;
              t0Ref.current = performance.now();
            },
            onAssemblyComplete: () => {
              if (cancelled || completed || mountedSessionRef.current !== mySession) return;
              completed = true;
              // Write repeat-visit flag ONLY once the assembly genuinely completes (never on mount/abort)
              if (!skipInitialAssembly && override !== "always" && override !== "slow") {
                try {
                  sessionStorage.setItem("gz_intro_seen", "1");
                  if (showMode === "once_per_day") localStorage.setItem("gz_intro_date", today);
                } catch {
                  // Ignore storage write errors
                }
              }
              markScene1Ready();
            },
            onFallback: () => {
              if (cancelled || mountedSessionRef.current !== mySession) return;
              setFallbackMode(true);
              setTier("fallback");
              markScene1Ready();
            },
          },
        });
      })
      .then((handle) => {
        if (!handle) return;
        if (cancelled || mountedSessionRef.current !== mySession) {
          handle.dispose();
          return;
        }
        instance = handle;
        engineRef.current = handle;
        handle.setInView(inViewRef.current);
        handle.setProgress(progress.get());
        if (skipRequestedRef.current) {
          handle.skipAssembly();
        }
      })
      .catch(() => {
        if (cancelled || mountedSessionRef.current !== mySession) return;
        setFallbackMode(true);
        setTier("fallback");
        markScene1Ready();
      });

    return () => {
      cancelled = true;
      engineRef.current = null;
      unlockScrollRef.current?.();
      unlockScrollRef.current = null;
      if (instance) instance.dispose();
    };
    // Mount once per active/reduce mode; subsequent Supabase logoUrl updates go through setLogoUrl()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce, active]);

  // Pause rendering when hero leaves viewport (subscription avoids React re-render on scroll boundary)
  useEffect(() => {
    engineRef.current?.setInView(inViewRef.current);
    return subscribeInView((nextInView) => {
      engineRef.current?.setInView(nextInView);
    });
  }, [inViewRef, subscribeInView]);

  // Forward smoothed scroll progress to WebGL without React re-renders; track rest gate (< 0.06)
  // NOTE: programmatic scroll events do NOT trigger skipAssembly()!
  const atRestRef = useRef(true);
  useMotionValueEvent(progress, "change", (latest) => {
    engineRef.current?.setProgress(latest);
    const nextAtRest = latest < DEFAULT_SCENE1_CONFIG.timeline.restEnd;
    if (nextAtRest !== atRestRef.current) {
      atRestRef.current = nextAtRest;
      queueMicrotask(() => setAtRest(nextAtRest));
    }
  });

  // Only trusted user input events, strictly after the 600ms grace period from t0, trigger fast-forward
  useEffect(() => {
    if (assembled || fallbackMode) return;
    const fastForward = (e: Event) => {
      if (!e.isTrusted) return;
      if (t0Ref.current === 0 || performance.now() - t0Ref.current < SKIP_GRACE_MS) return;
      skipRequestedRef.current = true;
      engineRef.current?.skipAssembly();
    };
    window.addEventListener("pointerdown", fastForward, { passive: true });
    window.addEventListener("keydown", fastForward, { passive: true });
    window.addEventListener("wheel", fastForward, { passive: true });
    window.addEventListener("touchmove", fastForward, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", fastForward);
      window.removeEventListener("keydown", fastForward);
      window.removeEventListener("wheel", fastForward);
      window.removeEventListener("touchmove", fastForward);
    };
  }, [assembled, fallbackMode]);

  // Desktop pointer repel (disabled while dragging inside the "G" gesture zone or scrolled past 0.06)
  useEffect(() => {
    if (fallbackMode) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || pointerInGZoneRef.current || !atRestRef.current) {
        engineRef.current?.setPointer(e.clientX, e.clientY, false);
        return;
      }
      engineRef.current?.setPointer(e.clientX, e.clientY, true);
    };
    const onLeave = (e: PointerEvent) => {
      engineRef.current?.setPointer(e.clientX, e.clientY, false);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [fallbackMode]);

  // Easter egg setup (messages + modes + session visit persistence)
  const pickEggMsg = (key: string, fallback: string, legacyKey?: string): string => {
    const val = siteConf[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (legacyKey) {
      const legacyVal = siteConf[legacyKey];
      if (typeof legacyVal === "string" && legacyVal.trim()) return legacyVal.trim();
    }
    return fallback;
  };

  const easterEggMessages: readonly [string, string, string] = [
    pickEggMsg("easter_egg_message_1", DEFAULT_EASTER_EGG_MESSAGES[0], "easter_egg_message"),
    pickEggMsg("easter_egg_message_2", DEFAULT_EASTER_EGG_MESSAGES[1]),
    pickEggMsg("easter_egg_message_3", DEFAULT_EASTER_EGG_MESSAGES[2]),
  ];

  const easterEggModes: readonly [EggFrequencyMode, EggFrequencyMode, EggFrequencyMode] = [
    normalizeEggMode(siteConf["easter_egg_mode_1"]),
    normalizeEggMode(siteConf["easter_egg_mode_2"]),
    normalizeEggMode(siteConf["easter_egg_mode_3"]),
  ];
  const modesRef = useRef(easterEggModes);
  modesRef.current = easterEggModes;

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(EGG_VISIT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<EggVisitState>;
      if (
        typeof parsed.lastTier === "number" &&
        Array.isArray(parsed.counts) &&
        parsed.counts.length === 3
      ) {
        const counts: [number, number, number] = [
          Number(parsed.counts[0]) || 0,
          Number(parsed.counts[1]) || 0,
          Number(parsed.counts[2]) || 0,
        ];
        visitStateRef.current = { lastTier: parsed.lastTier, counts };
        setVisitCounts(counts);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const allExhausted = easterEggModes.every(
    (mode, idx) => mode === "once" && (visitCounts[idx] ?? 0) >= 1,
  );
  const activeMessage = easterEggMessages[activeTier - 1] ?? DEFAULT_EASTER_EGG_MESSAGES[0];
  const eggEnabled = !overlayOpen && !celebrationOpen && !allExhausted && assembled && atRest;

  const triggerCelebration = useCallback(() => {
    if (overlayOpen || celebrationOpenRef.current || !atRestRef.current) return;
    const now = performance.now();
    if (lastTriggeredRef.current > 0 && now - lastTriggeredRef.current < CELEBRATION_COOLDOWN_MS) {
      return;
    }
    const nextTier = pickNextEggTier(
      visitStateRef.current.lastTier,
      visitStateRef.current.counts,
      modesRef.current,
    );
    if (!nextTier) return;

    lastTriggeredRef.current = now;
    const nextCounts: [number, number, number] = [...visitStateRef.current.counts] as [
      number,
      number,
      number,
    ];
    nextCounts[nextTier - 1] = (nextCounts[nextTier - 1] ?? 0) + 1;
    const nextState: EggVisitState = { lastTier: nextTier, counts: nextCounts };
    visitStateRef.current = nextState;
    setVisitCounts(nextCounts);
    try {
      window.sessionStorage.setItem(EGG_VISIT_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage write errors
    }
    setActiveTier(nextTier);
    setCelebrationOpen(true);
  }, [overlayOpen]);

  const handleCloseCelebration = useCallback(() => {
    setCelebrationOpen(false);
  }, []);

  useGestureShape({
    targetRef: logoZoneRef,
    onMatch: triggerCelebration,
    enabled: eggEnabled,
    trailPathRef: logoTrailPathRef,
    boundsShape: "rect",
    rebindKey: `${showLogoBadge}-${eggEnabled}-${Math.round(logoPx)}`,
  });

  // Keyboard accessibility fallback: type "g" three times quickly while assembled and at rest
  useEffect(() => {
    if (!eggEnabled) return;
    let count = 0;
    let firstPressAt = 0;
    const reset = () => {
      count = 0;
      firstPressAt = 0;
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (celebrationOpenRef.current || !atRestRef.current) {
        reset();
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        reset();
        return;
      }
      if (document.querySelector('[role="dialog"]:not([data-easter-egg-modal])')) {
        reset();
        return;
      }
      if (e.key.toLowerCase() === "g") {
        const now = performance.now();
        if (count === 0 || now - firstPressAt > KEY_SEQUENCE_WINDOW_MS) {
          count = 1;
          firstPressAt = now;
        } else {
          count += 1;
        }
        if (count >= 3) {
          reset();
          triggerCelebration();
        }
      } else if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter") {
        reset();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [eggEnabled, triggerCelebration]);

  // Capture live DOM h1 + subtitle metrics so WebGL text particles match pixel-for-pixel at explosion
  const sendTextSnapshot = useCallback(() => {
    if (!SCENE1_HEADLINE_ENABLED) return;
    const engine = engineRef.current;
    const root = rootRef.current;
    const h1 = h1Ref.current;
    const sub = subRef.current;
    if (!engine || !root || !h1) return;
    const rootRect = root.getBoundingClientRect();
    if (rootRect.width <= 0 || rootRect.height <= 0) return;
    const h1r = h1.getBoundingClientRect();
    const subr = sub?.getBoundingClientRect();
    const h1FontPx = parseFloat(getComputedStyle(h1).fontSize || "32") || 32;
    const subFontPx = sub ? parseFloat(getComputedStyle(sub).fontSize || "14") || 14 : 14;
    engine.setTextSnapshot({
      lines,
      subtitle,
      viewportW: rootRect.width,
      viewportH: rootRect.height,
      logoPx,
      h1Rect: {
        left: h1r.left - rootRect.left,
        top: h1r.top - rootRect.top,
        width: h1r.width,
        height: h1r.height,
      },
      subRect: subr
        ? {
            left: subr.left - rootRect.left,
            top: subr.top - rootRect.top,
            width: subr.width,
            height: subr.height,
          }
        : null,
      h1FontPx,
      subFontPx,
    });
  }, [lines, subtitle, logoPx]);

  useEffect(() => {
    if (!assembled || fallbackMode) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let idleId: number | null = null;
    const runSnapshot = () => {
      if (!cancelled) sendTextSnapshot();
    };
    const schedule = () => {
      if (timer) clearTimeout(timer);
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (idleId !== null && win.cancelIdleCallback) {
        win.cancelIdleCallback(idleId);
        idleId = null;
      }
      if (win.requestIdleCallback) {
        idleId = win.requestIdleCallback(runSnapshot, { timeout: 250 });
      } else {
        timer = setTimeout(runSnapshot, 80);
      }
    };
    const fontsReady =
      typeof document !== "undefined" && document.fonts
        ? Promise.race([document.fonts.ready, new Promise<void>((r) => setTimeout(r, 1500))])
        : Promise.resolve();
    void fontsReady.then(() => {
      if (!cancelled) schedule();
    });
    window.addEventListener("resize", schedule);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      const win = window as Window & { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null && win.cancelIdleCallback) win.cancelIdleCallback(idleId);
      window.removeEventListener("resize", schedule);
    };
  }, [assembled, fallbackMode, sendTextSnapshot]);

  const tl = DEFAULT_SCENE1_CONFIG.timeline;
  const scrollCueOpacity = useTransform(progress, [0, Math.max(0.03, tl.restEnd + 0.01)], [1, 0]);
  // Crossfade DOM h1 + subtitle seamlessly into WebGL text snapshot particles right at explodeStart (0.36)
  const domCopyOpacity = useTransform(
    progress,
    [tl.explodeStart - 0.005, tl.explodeStart + 0.015],
    [1, 0],
  );
  const fallbackLogoScale = useTransform(progress, [0, tl.explodeStart + 0.02], [1, 1.18]);

  const rootVars = {
    "--scene1-logo-px": `${logoPx}px`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      data-scene1-root="true"
      data-scene1-tier={tier}
      data-scene1-assembled={assembled ? "true" : "false"}
      data-scene1-fallback={fallbackMode ? "true" : "false"}
      className="relative h-full min-h-[100dvh] w-full overflow-hidden"
      style={rootVars}
    >
      {/* Fallback mode (reduced motion or WebGL2 unavailable) renders corridor poster instead of solid black */}
      {fallbackMode && (
        <div
          aria-hidden="true"
          data-scene1-backdrop="true"
          className="scene1-poster-layer pointer-events-none absolute inset-0 z-0"
        >
          <img
            src={DEFAULT_SCENE1_CONFIG.corridorPosterUrl}
            alt=""
            width={1280}
            height={720}
            draggable={false}
            className="h-full w-full object-cover object-center"
            onError={(e) => {
              e.currentTarget.style.opacity = "0";
            }}
          />
        </div>
      )}

      {/* Fallback local host only if rendered without Scroll3D's shared fixed host */}
      {!fallbackMode && !sharedCanvasHostRef && (
        <div
          ref={canvasHostRef}
          className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
        />
      )}

      {/* Fallback mode (reduced motion or WebGL2 unavailable): cutout logo (no dark disc) + soft palette glow */}
      {fallbackMode && (
        <motion.div
          className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center"
          {...(reduce ? {} : { style: { scale: fallbackLogoScale } })}
        >
          <div
            aria-hidden="true"
            className="absolute h-[min(80vw,40rem)] w-[min(80vw,40rem)] rounded-full"
            style={{
              background:
                "radial-gradient(closest-side, rgba(255,22,138,0.18) 0%, rgba(0,217,255,0.12) 48%, transparent 100%)",
            }}
          />
          <div
            data-scene1-fallback-logo-wrap="true"
            className="relative aspect-square overflow-hidden rounded-full select-none"
            style={{
              width: "var(--scene1-logo-px)",
              height: "var(--scene1-logo-px)",
              borderRadius: "50%",
              overflow: "hidden",
            }}
          >
            <img
              data-scene1-fallback-logo="true"
              src={cutoutLogoSrc ?? effectiveFallbackImg}
              alt="GenZone logo"
              draggable={false}
              className={`h-full w-full rounded-full object-cover select-none ${cutoutLogoSrc ? "" : "mix-blend-screen"}`}
              onError={() => setLogoError(true)}
            />
          </div>
        </motion.div>
      )}

      {/* Accessible DOM hero copy — kept invisible via html[data-scene1="assembling"] before first paint */}
      <div
        data-scene1-dom="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{ opacity: posterCaptureMode ? 0 : assembled ? 1 : 0 }}
      >
        {SCENE1_HEADLINE_ENABLED ? (
          <motion.div
            data-scene1-copy-wrap="true"
            className="scene1-copy-scrim pointer-events-none absolute left-1/2 flex w-[min(92vw,46rem)] -translate-x-1/2 flex-col items-center gap-2.5 rounded-3xl px-5 py-3 sm:gap-3"
            style={{
              top: "calc(50% + var(--scene1-logo-px) * 0.5 + clamp(14px, 2.2vh, 24px))",
              ...(reduce || fallbackMode ? {} : { opacity: domCopyOpacity }),
            }}
          >
            <h1
              ref={h1Ref}
              className="text-center font-display font-black leading-[0.98] tracking-tight text-[clamp(1.25rem,min(4.8vw,3.4vh),2.35rem)] sm:text-[clamp(1.45rem,min(2.9vw,3.6vh),2.4rem)]"
              style={{
                overflowWrap: "normal",
                wordBreak: "keep-all",
                hyphens: "none",
              }}
            >
              {lines.map((lineText, lineIdx) => {
                const words = lineText.trim().split(/\s+/).filter(Boolean);
                const lineColorClass =
                  lineIdx === 1 ? "text-outline" : lineIdx === 2 ? "text-neon pr-[0.06em]" : "";
                return (
                  <span key={lineIdx} className="block">
                    {words.map((word, wIdx) => (
                      <span key={`${lineIdx}-${wIdx}`} className="inline">
                        <span className={`inline-block whitespace-nowrap ${lineColorClass}`}>
                          {word}
                        </span>
                        {wIdx < words.length - 1 ? " " : ""}
                      </span>
                    ))}
                  </span>
                );
              })}
            </h1>

            <p
              ref={subRef}
              className="max-w-[34rem] text-center text-xs text-foreground/85 sm:text-sm md:text-base"
            >
              {subtitle}
            </p>
          </motion.div>
        ) : (
          <>
            <h1 ref={h1Ref} className="sr-only">
              {lines.join(" ")}
            </h1>
            <p ref={subRef} className="sr-only">
              {subtitle}
            </p>
          </>
        )}

        {/* Scroll cue fades right as the visitor begins scrolling */}
        <motion.a
          style={{ opacity: reduce ? 1 : scrollCueOpacity }}
          href="#about"
          className="pointer-events-auto absolute bottom-[clamp(18px,3vh,32px)] left-1/2 flex -translate-x-1/2 items-center gap-2.5"
          aria-label="Scroll to explore"
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-muted-foreground">
            Scroll
          </span>
          <span className="flex h-7 w-4.5 justify-center rounded-full border border-foreground/60 pt-1">
            <motion.span
              className="h-1.5 w-0.5 rounded-full bg-pink"
              animate={reduce || !atRest ? { y: 0 } : { y: [0, 9, 0] }}
              transition={{ repeat: reduce || !atRest ? 0 : Infinity, duration: 1.6 }}
            />
          </span>
        </motion.a>
      </div>

      {/* Preserved "G" gesture trigger zone mapped precisely to the centered logo's "G" glyph */}
      {eggEnabled && (
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
          style={{
            width: "var(--scene1-logo-px)",
            height: "var(--scene1-logo-px)",
          }}
        >
          <span
            ref={logoZoneRef}
            data-easter-egg-logo-zone="true"
            data-easter-egg-symbol="G"
            role="presentation"
            onPointerEnter={() => {
              pointerInGZoneRef.current = true;
              engineRef.current?.setPointer(0, 0, false);
            }}
            onPointerLeave={() => {
              pointerInGZoneRef.current = false;
            }}
            onPointerDown={() => {
              pointerInGZoneRef.current = true;
            }}
            onPointerUp={() => {
              pointerInGZoneRef.current = false;
            }}
            onPointerCancel={() => {
              pointerInGZoneRef.current = false;
            }}
            className="pointer-events-auto absolute left-[11%] top-[14%] block h-[40%] w-[35%] rounded-2xl"
            style={{
              touchAction: "none",
              userSelect: "none",
              WebkitUserSelect: "none",
              WebkitTouchCallout: "none",
            }}
          >
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={logoTrailGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FF168A" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.8" />
                </linearGradient>
              </defs>
              <path
                ref={logoTrailPathRef}
                fill="none"
                stroke={`url(#${logoTrailGradientId})`}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ opacity: 0 }}
              />
            </svg>
          </span>
        </div>
      )}

      <EasterEggModal
        open={celebrationOpen}
        message={activeMessage}
        onClose={handleCloseCelebration}
      />
    </div>
  );
}
