export type Scene1Tier = "desktop" | "tablet" | "mobile" | "fallback";

// Feature flags replacing legacy Scene 1 decorations without deleting dead code paths
export const SCENE1_WORDS_ENABLED = false;
export const SCENE1_SHAPES_ENABLED = false;
export const SCENE1_AIR_DUST_ENABLED = false;
export const SCENE1_HEADLINE_ENABLED = true;
export const SCENE1_FAR_SCREEN_ENABLED = true;

export interface Scene1StrandConfig {
  radiusMul: number;
  tiltXDeg: number;
  tiltZDeg: number;
  yOffset: number;
  yAmplitude: number;
  speedMul: number;
  phaseOffsetDeg: number;
  wordScale: number;
  preferOutline: boolean;
}

export interface Scene1Config {
  enabled: boolean;
  flags: {
    wordsEnabled: boolean;
    shapesEnabled: boolean;
    airDustEnabled: boolean;
    headlineEnabled: boolean;
    farScreenEnabled: boolean;
  };
  wrapperHeightVh: {
    desktop: number;
    mobile: number;
  };
  /** Single palette source derived directly from .text-neon CSS stops (--neon-cyan, --neon-pink, --neon-yellow) */
  palette: {
    cyan: string;
    violet: string;
    purple: string;
    pink: string;
    orange: string;
    yellow: string;
    white: string;
    charcoalDark: string;
    charcoalMid: string;
    charcoalLight: string;
    background: string;
  };
  corridor: {
    enabled: boolean;
    ribbonOpacityDesktop: number;
    ribbonOpacityMobile: number;
    ribbonScrollSpeed: number;
    grainOpacity: number;
    calmCenterWidthFrac: number;
    fogDensity: number;
    swayDeg: number;
    pointerParallaxDeg: number;
    dollyFraction: number;
    farScreenBrightness: number;
    posterCrossfadeMs: number;
  };
  tiers: Record<
    Scene1Tier,
    {
      logoParticles: number;
      dustParticles: number;
      textParticles: number;
      orbitBurstParticles: number;
      strands: number;
      maxDpr: number;
      ribbonOctaves: number;
      floorReflection: boolean;
    }
  >;
  assembly: {
    durationMs: number;
    repeatDurationMs: number;
    skipDurationMs: number;
    logoCrossfadeMs: number;
    edgeDustRatio: number;
  };
  spiral: {
    defaultWords: string[];
    totalScrollDeg: number;
    idleDriftDegPerSec: number;
    enterStart: number;
    enterEnd: number;
    floating: {
      enabled: boolean;
      opacityMin: number;
      opacityMax: number;
      driftLoopSec: number;
      staggerMs: number;
      fadeInMs: number;
      pointerParallax: number;
      wrapStaggerFrac: number;
      mobileVisibleCount: number;
    };
    strands: Scene1StrandConfig[];
  };
  timeline: {
    restEnd: number;
    spiralStart: number;
    spiralEnd: number;
    settleStart: number;
    settleEnd: number;
    explodeStart: number;
    explodeEnd: number;
    revealStart: number;
    revealEnd: number;
  };
  explosion: {
    radiusDiagMul: number;
    crackFraction: number;
    easePow: number;
    alphaFadeStart: number;
  };
  pointer: {
    repelEnabled: boolean;
    repelRadiusPx: number;
    repelStrength: number;
  };
  fallbackRasterLogo: string;
  fallbackSvgLogo: string;
  corridorPosterUrl: string;
}

export const DEFAULT_SCENE1_CONFIG: Scene1Config = {
  enabled: true,
  flags: {
    wordsEnabled: SCENE1_WORDS_ENABLED,
    shapesEnabled: SCENE1_SHAPES_ENABLED,
    airDustEnabled: SCENE1_AIR_DUST_ENABLED,
    headlineEnabled: SCENE1_HEADLINE_ENABLED,
    farScreenEnabled: SCENE1_FAR_SCREEN_ENABLED,
  },
  wrapperHeightVh: {
    desktop: 300,
    mobile: 260,
  },
  palette: {
    cyan: "#00D9FF",
    violet: "#8A4FFF",
    purple: "#8A4FFF",
    pink: "#FF168A",
    orange: "#FF7A2F",
    yellow: "#FFD500",
    white: "#FFFFFF",
    charcoalDark: "#0B0B0E",
    charcoalMid: "#101014",
    charcoalLight: "#15151A",
    background: "#0B0B0E",
  },
  corridor: {
    enabled: true,
    ribbonOpacityDesktop: 0.32,
    ribbonOpacityMobile: 0.22,
    ribbonScrollSpeed: 0.016,
    grainOpacity: 0.04,
    calmCenterWidthFrac: 0.34,
    fogDensity: 0.00024,
    swayDeg: 0.3,
    pointerParallaxDeg: 1.5,
    dollyFraction: 0.28,
    farScreenBrightness: 0.38,
    posterCrossfadeMs: 400,
  },
  tiers: {
    desktop: {
      logoParticles: 14000,
      dustParticles: SCENE1_AIR_DUST_ENABLED ? 2100 : 0,
      textParticles: 3200,
      orbitBurstParticles: SCENE1_WORDS_ENABLED || SCENE1_SHAPES_ENABLED ? 2400 : 0,
      strands: 3,
      maxDpr: 1.5,
      ribbonOctaves: 4,
      floorReflection: true,
    },
    tablet: {
      logoParticles: 8000,
      dustParticles: SCENE1_AIR_DUST_ENABLED ? 1200 : 0,
      textParticles: 2000,
      orbitBurstParticles: SCENE1_WORDS_ENABLED || SCENE1_SHAPES_ENABLED ? 1400 : 0,
      strands: 2,
      maxDpr: 1.5,
      ribbonOctaves: 3,
      floorReflection: true,
    },
    mobile: {
      logoParticles: 4000,
      dustParticles: SCENE1_AIR_DUST_ENABLED ? 600 : 0,
      textParticles: 1100,
      orbitBurstParticles: SCENE1_WORDS_ENABLED || SCENE1_SHAPES_ENABLED ? 700 : 0,
      strands: 1,
      maxDpr: 1.5,
      ribbonOctaves: 2,
      floorReflection: false,
    },
    fallback: {
      logoParticles: 0,
      dustParticles: 0,
      textParticles: 0,
      orbitBurstParticles: 0,
      strands: 0,
      maxDpr: 1,
      ribbonOctaves: 2,
      floorReflection: false,
    },
  },
  assembly: {
    durationMs: 2800,
    repeatDurationMs: 2800,
    skipDurationMs: 300,
    logoCrossfadeMs: 400,
    edgeDustRatio: 0.16,
  },
  spiral: {
    defaultWords: ["REPEAT", "CREATE", "BUILD", "DESIGN", "CODE", "PERFORM"],
    totalScrollDeg: 360,
    idleDriftDegPerSec: 4.5,
    enterStart: 0.04,
    enterEnd: 0.04,
    floating: {
      enabled: SCENE1_WORDS_ENABLED,
      opacityMin: 0.56,
      opacityMax: 0.74,
      driftLoopSec: 20,
      staggerMs: 80,
      fadeInMs: 500,
      pointerParallax: 0.055,
      wrapStaggerFrac: 0.4,
      mobileVisibleCount: 7,
    },
    strands: [
      {
        radiusMul: 1.0,
        tiltXDeg: 20,
        tiltZDeg: -8,
        yOffset: 0.04,
        yAmplitude: 0.14,
        speedMul: 1.0,
        phaseOffsetDeg: 0,
        wordScale: 1.0,
        preferOutline: false,
      },
      {
        radiusMul: 1.22,
        tiltXDeg: -18,
        tiltZDeg: 10,
        yOffset: 0.08,
        yAmplitude: 0.18,
        speedMul: -0.78,
        phaseOffsetDeg: 60,
        wordScale: 0.9,
        preferOutline: true,
      },
      {
        radiusMul: 1.4,
        tiltXDeg: 24,
        tiltZDeg: 6,
        yOffset: 0.16,
        yAmplitude: 0.2,
        speedMul: 0.62,
        phaseOffsetDeg: 120,
        wordScale: 0.82,
        preferOutline: false,
      },
    ],
  },
  timeline: {
    restEnd: 0.04,
    spiralStart: 0.04,
    spiralEnd: 0.04,
    settleStart: 0.04,
    settleEnd: 0.12,
    explodeStart: 0.12,
    explodeEnd: 0.55,
    revealStart: 0.55,
    revealEnd: 1.0,
  },
  explosion: {
    radiusDiagMul: 1.3,
    crackFraction: 0.1,
    easePow: 1.6,
    alphaFadeStart: 0.6,
  },
  pointer: {
    repelEnabled: true,
    repelRadiusPx: 130,
    repelStrength: 0.34,
  },
  fallbackRasterLogo: "/favicon.png",
  fallbackSvgLogo: "/genzone-fallback.svg",
  corridorPosterUrl: "/scene1/corridor-poster.webp",
};

export function detectInitialTier(viewportWidth: number, cores?: number): Scene1Tier {
  const hw =
    typeof cores === "number"
      ? cores
      : typeof navigator !== "undefined" && typeof navigator.hardwareConcurrency === "number"
        ? navigator.hardwareConcurrency
        : 4;
  if (viewportWidth < 640 || hw <= 2) return "mobile";
  if (viewportWidth < 1024 || hw <= 4) return "tablet";
  return "desktop";
}

export function stepDownTier(tier: Scene1Tier): Scene1Tier {
  if (tier === "desktop") return "tablet";
  if (tier === "tablet") return "mobile";
  return "fallback";
}

export function hexToRgbVec(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
