import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DEFAULT_SCENE1_CONFIG } from "@/components/genzone/scene1/config";

export type Scroll3DPreset = "fly-through" | "zoom-in" | "tunnel" | "subtle";
export type Scroll3DMobileMode = "full" | "light" | "off";

export interface Scroll3DLayerConfig {
  zStart: number;
  zEnd: number;
  speed: number;
  fadeStart: number;
  fadeEnd: number;
  scaleEnd?: number;
  blurMax?: number;
}

export interface Scroll3DNextSectionConfig {
  zStart: number;
  zEnd: number;
  scaleStart: number;
  scaleEnd: number;
  fadeStart: number;
  fadeEnd: number;
}

export interface Scroll3DConfig {
  enabled: boolean;
  preset: Scroll3DPreset;
  intensity: number;
  depth: number;
  perspective: number;
  scrollLengthVh: number;
  wordStagger: number;
  rotationAmount: number;
  fadeAmount: number;
  blurAmount: number;
  mouseTiltEnabled: boolean;
  mouseTiltStrength: number;
  mobileMode: Scroll3DMobileMode;
  spring: {
    stiffness: number;
    damping: number;
    mass: number;
  };
  layers: {
    glow: Scroll3DLayerConfig;
    logo: Scroll3DLayerConfig;
    words: Scroll3DLayerConfig;
    sparkles: Scroll3DLayerConfig;
    nextSection: Scroll3DNextSectionConfig;
  };
}

export const DEFAULT_HERO_SCROLL3D_CONFIG: Scroll3DConfig = {
  enabled: true,
  preset: "fly-through",
  intensity: 100,
  depth: 820,
  perspective: 1200,
  scrollLengthVh: DEFAULT_SCENE1_CONFIG.wrapperHeightVh.desktop,
  wordStagger: 0.04,
  rotationAmount: 270,
  fadeAmount: 1,
  blurAmount: 0,
  mouseTiltEnabled: false,
  mouseTiltStrength: 0,
  mobileMode: "light",
  spring: {
    stiffness: 420,
    damping: 42,
    mass: 0.18,
  },
  layers: {
    glow: { zStart: -140, zEnd: 80, speed: 0.45, fadeStart: 0.38, fadeEnd: 0.72, scaleEnd: 1.2 },
    logo: { zStart: 0, zEnd: 90, speed: 0.9, fadeStart: 0.38, fadeEnd: 0.7, scaleEnd: 1.5 },
    words: { zStart: 40, zEnd: 200, speed: 1.15, fadeStart: 0.38, fadeEnd: 0.7, scaleEnd: 1.2 },
    sparkles: { zStart: 100, zEnd: 280, speed: 1.35, fadeStart: 0.38, fadeEnd: 0.7, scaleEnd: 1.2 },
    nextSection: {
      zStart: -800,
      zEnd: 0,
      scaleStart: 0.94,
      scaleEnd: 1,
      fadeStart: DEFAULT_SCENE1_CONFIG.timeline.revealStart,
      fadeEnd: DEFAULT_SCENE1_CONFIG.timeline.revealEnd,
    },
  },
};

export function mergeHeroScroll3DConfig(raw: unknown): Scroll3DConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_HERO_SCROLL3D_CONFIG;
  }
  const obj = raw as Partial<Scroll3DConfig>;
  const rawLayers = (obj.layers ?? {}) as Partial<Scroll3DConfig["layers"]>;

  return {
    ...DEFAULT_HERO_SCROLL3D_CONFIG,
    ...obj,
    // Keep Scene 1 scroll runway intact even if legacy hero.scroll3d config exists on TEST DB
    scrollLengthVh: DEFAULT_SCENE1_CONFIG.wrapperHeightVh.desktop,
    spring: {
      ...DEFAULT_HERO_SCROLL3D_CONFIG.spring,
      ...(obj.spring ?? {}),
    },
    layers: {
      glow: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.glow, ...(rawLayers.glow ?? {}) },
      logo: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.logo, ...(rawLayers.logo ?? {}) },
      words: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.words, ...(rawLayers.words ?? {}) },
      sparkles: {
        ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.sparkles,
        ...(rawLayers.sparkles ?? {}),
      },
      nextSection: {
        ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.nextSection,
        ...(rawLayers.nextSection ?? {}),
        fadeStart: DEFAULT_SCENE1_CONFIG.timeline.revealStart,
        fadeEnd: DEFAULT_SCENE1_CONFIG.timeline.revealEnd,
      },
    },
  };
}

interface Scroll3DContextValue {
  config: Scroll3DConfig;
  ready: boolean;
  active: boolean;
  isMobile: boolean;
  reduceMotion: boolean;
  inViewRef: React.RefObject<boolean>;
  subscribeInView: (cb: (inView: boolean) => void) => () => void;
  progress: MotionValue<number>;
  heroProgress: MotionValue<number>;
  rawScrollProgress: MotionValue<number>;
  stageFade: MotionValue<number>;
  maxScrollPx: MotionValue<number>;
  trackEl: HTMLElement | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  emergeRef: React.RefObject<HTMLDivElement | null>;
  sharedCanvasHostRef: React.RefObject<HTMLDivElement | null>;
  registerTrack: (el: HTMLElement | null) => void;
}

const Scroll3DContext = createContext<Scroll3DContextValue | null>(null);

export function useOptionalScroll3D(): Scroll3DContextValue | null {
  return useContext(Scroll3DContext);
}

export function useScroll3D(): Scroll3DContextValue {
  const ctx = useContext(Scroll3DContext);
  if (!ctx) {
    throw new Error("useScroll3D must be used inside a <Scroll3D> provider.");
  }
  return ctx;
}

interface Scroll3DProps {
  config?: Scroll3DConfig;
  ready?: boolean;
  progressOverride?: MotionValue<number>;
  children: ReactNode;
}

const EXPLODE_START = DEFAULT_SCENE1_CONFIG.timeline.explodeStart; // 0.12
const REVEAL_START = DEFAULT_SCENE1_CONFIG.timeline.revealStart; // 0.55
const STAGE_FADE_START = EXPLODE_START + 0.01; // 0.13
const STAGE_FADE_END = EXPLODE_START + 0.06; // 0.18

/**
 * Shared Hero + Tunnel WebGL Scroll provider: hosts ONE persistent fixed WebGL2 canvas
 * slot (`sharedCanvasHostRef`) at z-[1] so Scene 1 particles and Scene 2's 3D tunnel
 * share the exact same WebGL context without ever mounting a second renderer.
 */
export function Scroll3D({
  config = DEFAULT_HERO_SCROLL3D_CONFIG,
  ready = true,
  progressOverride,
  children,
}: Scroll3DProps) {
  const rawReduceMotion = Boolean(useReducedMotion());
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const reduceMotion = hydrated && rawReduceMotion;
  const [isMobile, setIsMobile] = useState(false);
  const inViewRef = useRef(true);
  const inViewSubsRef = useRef(new Set<(v: boolean) => void>());
  const posterBackdropRef = useRef<HTMLDivElement | null>(null);
  const [posterRemoved, setPosterRemoved] = useState(false);
  const [trackEl, setTrackEl] = useState<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const emergeRef = useRef<HTMLDivElement | null>(null);
  const sharedCanvasHostRef = useRef<HTMLDivElement | null>(null);
  const trackTargetRef = useRef<HTMLElement | null>(null);

  const subscribeInView = useCallback((cb: (v: boolean) => void) => {
    inViewSubsRef.current.add(cb);
    return () => {
      inViewSubsRef.current.delete(cb);
    };
  }, []);

  // Unmount poster completely once live WebGL canvas renders frame 1 and finishes its 400ms crossfade
  useEffect(() => {
    if (reduceMotion) return;
    if (document.documentElement.dataset["scene1Poster"] === "done") {
      setPosterRemoved(true);
      return;
    }
    const onPosterDone = () => setPosterRemoved(true);
    window.addEventListener("gz:scene1-poster-done", onPosterDone);
    const safety = window.setTimeout(() => setPosterRemoved(true), 2200);
    return () => {
      window.removeEventListener("gz:scene1-poster-done", onPosterDone);
      clearTimeout(safety);
    };
  }, [reduceMotion]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const registerTrack = useCallback((el: HTMLElement | null) => {
    trackTargetRef.current = el;
    setTrackEl((prev) => (prev === el ? prev : el));
  }, []);

  useEffect(() => {
    if (!trackEl || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const next = entries[0]?.isIntersecting ?? true;
        if (inViewRef.current === next) return;
        inViewRef.current = next;
        if (posterBackdropRef.current) {
          posterBackdropRef.current.style.visibility = next ? "visible" : "hidden";
        }
        for (const cb of inViewSubsRef.current) cb(next);
      },
      { threshold: 0 },
    );
    obs.observe(trackEl);
    return () => obs.disconnect();
  }, [trackEl]);

  const scrollYProgress = useMotionValue(0);
  const trackMetricsRef = useRef({ top: 0, maxScroll: 1800, lastW: 0, lastH: 0 });

  const active = config.enabled && !reduceMotion;

  const smoothedScroll = useSpring(scrollYProgress, {
    stiffness: config.spring.stiffness,
    damping: config.spring.damping,
    mass: config.spring.mass,
  });

  const readyFactor = useMotionValue(ready ? 1 : 0);
  useEffect(() => {
    readyFactor.set(ready && active ? 1 : 0);
  }, [ready, active, readyFactor]);

  const gatedScroll = useTransform([smoothedScroll, readyFactor], ([s, f]) => {
    const scrollVal = typeof s === "number" ? s : 0;
    const factorVal = typeof f === "number" ? f : 0;
    return scrollVal * factorVal;
  });

  const heroProgress = progressOverride ?? gatedScroll;
  // Hero DOM copy fades out quickly right after burst begins (0.37..0.43); WebGL stays alive inside shared fixed host
  const stageFade = useTransform(
    heroProgress,
    [STAGE_FADE_START, STAGE_FADE_END],
    [1, reduceMotion ? 1 : 0],
  );
  // Hero corridor poster backdrop behind z-[1] shared WebGL canvas fades out across revealStart..revealEnd
  const heroBackdropFade = useTransform(
    heroProgress,
    [REVEAL_START, Math.min(1, REVEAL_START + 0.24)],
    [1, 0],
  );
  const maxScrollPx = useMotionValue(1800);

  // Replace Motion.useScroll (`updateAxisInfo` layout reads per scroll tick) with ONE cached passive scroll reader
  useEffect(() => {
    if (!trackEl) return;
    const measure = (force = false) => {
      const w = document.documentElement.clientWidth || window.innerWidth || 1440;
      const vh = window.innerHeight || 900;
      const m = trackMetricsRef.current;
      if (!force && m.lastW > 0 && w < 768 && Math.abs(w - m.lastW) < 4 && Math.abs(vh - m.lastH) < m.lastH * 0.16) {
        return;
      }
      const r = trackEl.getBoundingClientRect();
      m.top = r.top + window.scrollY;
      m.maxScroll = Math.max(1, r.height - vh);
      m.lastW = w;
      m.lastH = vh;
      maxScrollPx.set(m.maxScroll);
    };
    let prevRawP = -1;
    const syncScroll = () => {
      const m = trackMetricsRef.current;
      const p = Math.max(0, Math.min(1, (window.scrollY - m.top) / m.maxScroll));
      const jump = prevRawP >= 0 && Math.abs(p - prevRawP) > 0.4;
      prevRawP = p;
      scrollYProgress.set(p);
      if (jump) {
        smoothedScroll.jump(p);
        maxScrollPx.set(m.maxScroll);
      }
    };
    measure(true);
    syncScroll();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        measure(false);
        syncScroll();
      }, 140);
    };
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(trackEl);
    return () => {
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", onResize);
      if (timer) clearTimeout(timer);
      ro?.disconnect();
    };
  }, [trackEl, isMobile, active, maxScrollPx, scrollYProgress, smoothedScroll]);

  const domStateRef = useRef({ stagePe: "", vis: "", pe: "", act: "", beforeRev: "", revealOp: "" });
  const scene2ElRef = useRef<HTMLElement | null>(null);
  const getScene2Target = () => {
    if (emergeRef.current) return emergeRef.current;
    if (!scene2ElRef.current || !scene2ElRef.current.isConnected) {
      scene2ElRef.current = document.querySelector<HTMLElement>("[data-scene2-section='true']");
    }
    return scene2ElRef.current;
  };

  // Synchronize pointer gating, early Scene 2 DOM hide before revealStart, and Nav.tsx scroll-spy
  useMotionValueEvent(heroProgress, "change", (latest) => {
    const effectiveLatest = Math.max(latest, scrollYProgress.get());
    const sPe = effectiveLatest >= EXPLODE_START + 0.02 ? "none" : "auto";
    if (stageRef.current && domStateRef.current.stagePe !== sPe) {
      domStateRef.current.stagePe = sPe;
      stageRef.current.style.pointerEvents = sPe;
    }
    const s2Target = getScene2Target();
    if (s2Target && active) {
      const beforeRev = effectiveLatest < REVEAL_START ? "true" : "false";
      if (domStateRef.current.beforeRev !== beforeRev) {
        domStateRef.current.beforeRev = beforeRev;
        s2Target.dataset["heroBeforeReveal"] = beforeRev;
      }
      const revealOp = effectiveLatest < REVEAL_START ? "0.000" : Math.min(1, (effectiveLatest - REVEAL_START) / 0.16).toFixed(3);
      if (domStateRef.current.revealOp !== revealOp) {
        domStateRef.current.revealOp = revealOp;
        s2Target.style.setProperty("--scene2-dom-opacity", revealOp);
      }
    }
    if (emergeRef.current && active) {
      const vis = effectiveLatest < REVEAL_START - 0.03 ? "hidden" : "visible";
      const pe = effectiveLatest >= 0.98 ? "auto" : "none";
      const act = effectiveLatest >= REVEAL_START ? "true" : "false";
      if (domStateRef.current.vis !== vis) {
        domStateRef.current.vis = vis;
        emergeRef.current.style.visibility = vis;
      }
      if (domStateRef.current.pe !== pe) {
        domStateRef.current.pe = pe;
        emergeRef.current.style.pointerEvents = pe;
      }
      if (domStateRef.current.act !== act) {
        domStateRef.current.act = act;
        emergeRef.current.dataset["emergeActive"] = act;
      }
    }
  });

  useEffect(() => {
    const cur = Math.max(heroProgress.get(), scrollYProgress.get());
    if (stageRef.current) {
      stageRef.current.style.pointerEvents = active && cur >= EXPLODE_START + 0.02 ? "none" : "auto";
    }
    const s2Target = getScene2Target();
    if (s2Target) {
      if (!active) {
        domStateRef.current.beforeRev = "false";
        domStateRef.current.revealOp = "1.000";
        s2Target.dataset["heroBeforeReveal"] = "false";
        s2Target.style.setProperty("--scene2-dom-opacity", "1.000");
      } else {
        const beforeRev = cur < REVEAL_START ? "true" : "false";
        const revealOp = cur < REVEAL_START ? "0.000" : Math.min(1, (cur - REVEAL_START) / 0.16).toFixed(3);
        domStateRef.current.beforeRev = beforeRev;
        domStateRef.current.revealOp = revealOp;
        s2Target.dataset["heroBeforeReveal"] = beforeRev;
        s2Target.style.setProperty("--scene2-dom-opacity", revealOp);
      }
    }
    if (emergeRef.current) {
      if (!active) {
        emergeRef.current.style.visibility = "visible";
        emergeRef.current.style.pointerEvents = "auto";
        emergeRef.current.dataset["emergeActive"] = "true";
      } else {
        emergeRef.current.style.visibility = cur < REVEAL_START - 0.03 ? "hidden" : "visible";
        emergeRef.current.style.pointerEvents = cur >= 0.98 ? "auto" : "none";
        emergeRef.current.dataset["emergeActive"] = cur >= REVEAL_START ? "true" : "false";
      }
    }
  }, [active, heroProgress, scrollYProgress]);

  const value = useMemo<Scroll3DContextValue>(
    () => ({
      config,
      ready,
      active,
      isMobile,
      reduceMotion,
      inViewRef,
      subscribeInView,
      progress: heroProgress,
      heroProgress,
      rawScrollProgress: progressOverride ?? scrollYProgress,
      stageFade,
      maxScrollPx,
      trackEl,
      stageRef,
      emergeRef,
      sharedCanvasHostRef,
      registerTrack,
    }),
    [
      config,
      ready,
      active,
      isMobile,
      reduceMotion,
      subscribeInView,
      heroProgress,
      progressOverride,
      scrollYProgress,
      stageFade,
      maxScrollPx,
      trackEl,
      registerTrack,
    ],
  );

  return (
    <Scroll3DContext.Provider value={value}>
      {/* Corridor poster backdrop removed completely from DOM after live WebGL 400ms crossfade */}
      {!reduceMotion && !posterRemoved && (
        <motion.div
          ref={posterBackdropRef}
          aria-hidden="true"
          data-scene1-backdrop="true"
          className="scene1-poster-layer pointer-events-none fixed inset-0 z-0"
          style={{
            opacity: heroBackdropFade,
            visibility: inViewRef.current ? "visible" : "hidden",
          }}
        >
          <img
            src={DEFAULT_SCENE1_CONFIG.corridorPosterUrl}
            alt=""
            width={1280}
            height={720}
            decoding="async"
            fetchPriority="high"
            draggable={false}
            className="h-full w-full object-cover object-center opacity-100 transition-opacity duration-300"
            onError={(e) => {
              e.currentTarget.style.opacity = "0";
            }}
          />
        </motion.div>
      )}
      {/* Single shared fixed WebGL2 canvas host using 100lvh so mobile URL bar toggles never resize/stretch canvas */}
      <div
        ref={sharedCanvasHostRef}
        id="gz-shared-webgl-host"
        data-scene1-canvas-host="true"
        aria-hidden="true"
        className="scene1-canvas-host pointer-events-none fixed inset-x-0 top-0 z-[1] h-[100lvh] w-full"
      />
      {children}
    </Scroll3DContext.Provider>
  );
}

export function Scroll3DTrack({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const { active, registerTrack } = useScroll3D();

  return (
    <div
      ref={registerTrack}
      className={`${active ? "gz-hero-track " : ""}${className ?? ""}`.trim()}
    >
      {/* Span the full scrollable runway so unmodified Nav.tsx keeps #home active up to 0.75 */}
      {id && (
        <span
          id={id}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-px"
          style={{ height: active ? "calc(100% - 100dvh)" : "100%" }}
        />
      )}
      {children}
    </div>
  );
}

export function Scroll3DStage({
  className,
  children,
  overlay,
  ariaLabel,
  preview = false,
}: {
  className?: string;
  children: ReactNode;
  overlay?: ReactNode | undefined;
  ariaLabel?: string | undefined;
  preview?: boolean;
}) {
  const { active, reduceMotion, progress, stageFade, stageRef } = useScroll3D();
  const simpleFadeOpacity = useTransform(progress, [0, 0.75], [1, 0]);

  const clipPosClass = preview
    ? "pointer-events-none relative z-20 h-full w-full overflow-clip"
    : active
      ? "pointer-events-none sticky top-0 z-20 h-[100dvh] w-full overflow-clip"
      : "pointer-events-none relative z-20 h-[100dvh] min-h-[100dvh] w-full overflow-clip";

  return (
    <div data-scroll3d-clip="true" className={clipPosClass}>
      <section
        ref={stageRef}
        aria-label={ariaLabel}
        className={`pointer-events-auto relative h-full w-full ${className ?? ""}`}
      >
        <motion.div
          data-scene1-stage-inner="true"
          className="relative h-full w-full"
          {...(active
            ? { style: { opacity: stageFade } }
            : reduceMotion
              ? { style: { opacity: simpleFadeOpacity } }
              : {})}
        >
          {children}
          {overlay}
        </motion.div>
      </section>
    </div>
  );
}

export function Scroll3DEmerge({
  children,
  className,
  preview = false,
}: {
  children: ReactNode;
  className?: string;
  preview?: boolean;
}) {
  const { active, reduceMotion, progress, rawScrollProgress, maxScrollPx, emergeRef } =
    useScroll3D();
  const alignRef = useRef<HTMLDivElement | null>(null);
  const revealRef = useRef<HTMLDivElement | null>(null);

  const scale = useTransform(progress, [REVEAL_START, 0.99], [0.95, 1]);
  const opacity = useTransform(progress, [0, REVEAL_START - 0.02, REVEAL_START, 0.88], [0, 0, 0.04, 1]);
  // Faint radial glow (pink/cyan/purple) strictly in the hand-off layer behind About's first screen
  const glowOpacity = useTransform(progress, [REVEAL_START - 0.03, REVEAL_START + 0.16, 1.0], [0, 0.9, 0.65]);

  // Keep About's first 100dvh aligned behind the sticky hero stage from revealStart..0.999,
  // resetting to transform: none cleanly at 1.0 so unpinning has 0px jump.
  useEffect(() => {
    if (!active || preview) return;
    const syncAlign = () => {
      const el = alignRef.current;
      if (!el) return;
      const rawP = rawScrollProgress.get();
      if (rawP > REVEAL_START - 0.03 && rawP < 0.999) {
        const offset = -(1 - rawP) * maxScrollPx.get();
        el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      } else {
        el.style.transform = "none";
      }
    };
    syncAlign();
    const u1 = rawScrollProgress.on("change", syncAlign);
    const u2 = maxScrollPx.on("change", syncAlign);
    return () => {
      u1();
      u2();
    };
  }, [active, preview, rawScrollProgress, maxScrollPx]);

  const wasResetRef = useRef(false);
  const lastRevWcRef = useRef("");
  useMotionValueEvent(progress, "change", (latest) => {
    const rev = revealRef.current;
    if (!rev || !active) return;
    const shouldReset = latest >= 0.985;
    if (shouldReset && !wasResetRef.current) {
      wasResetRef.current = true;
      rev.style.transform = "none";
    } else if (!shouldReset && wasResetRef.current) {
      wasResetRef.current = false;
    }
    const nextWc = latest >= REVEAL_START - 0.03 && latest < 0.985 ? "transform, opacity" : "auto";
    if (lastRevWcRef.current !== nextWc) {
      lastRevWcRef.current = nextWc;
      rev.style.willChange = nextWc;
    }
  });

  if (reduceMotion) {
    return (
      <motion.div
        className={`relative bg-background ${className ?? ""}`}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45 }}
      >
        <div
          aria-hidden="true"
          className="scene1-handoff-glow pointer-events-none absolute inset-x-0 top-0 z-0 h-[100dvh] opacity-60"
        />
        <div className="relative z-10">{children}</div>
      </motion.div>
    );
  }

  if (!active) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={emergeRef}
      data-scroll3d-emerge="true"
      className={
        preview
          ? `pointer-events-none absolute inset-0 z-10 flex items-center justify-center ${className ?? ""}`
          : `relative z-10 -mt-[100dvh] ${className ?? ""}`
      }
      style={{
        visibility: progress.get() < REVEAL_START - 0.03 ? "hidden" : "visible",
        pointerEvents: progress.get() >= 0.98 ? "auto" : "none",
      }}
    >
      <div ref={alignRef}>
        <motion.div
          ref={revealRef}
          className="relative bg-background"
          style={{
            scale,
            opacity,
            transformOrigin: "50% 50dvh",
          }}
        >
          <motion.div
            aria-hidden="true"
            data-scene1-handoff-glow="true"
            className="scene1-handoff-glow pointer-events-none absolute inset-x-0 top-0 z-0 h-[100dvh]"
            style={{ opacity: glowOpacity }}
          />
          <div className="relative z-10">{children}</div>
        </motion.div>
      </div>
    </div>
  );
}
