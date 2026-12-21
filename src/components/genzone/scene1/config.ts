export type Scene1Tier = "desktop" | "tablet" | "mobile" | "fallback";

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
  wrapperHeightVh: {
    desktop: number;
    mobile: number;
  };
  palette: {
    cyan: string;
    pink: string;
    purple: string;
    white: string;
    yellow: string;
    background: string;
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
}

export const DEFAULT_SCENE1_CONFIG: Scene1Config = {
  enabled: true,
  wrapperHeightVh: {
    desktop: 420,
    mobile: 340,
  },
  palette: {
    cyan: "#00D9FF",
    pink: "#FF168A",
    purple: "#9B51E0",
    white: "#FFFFFF",
    yellow: "#FFD500",
    background: "#050505",
  },
  tiers: {
    desktop: {
      logoParticles: 14000,
      dustParticles: 2100,
      textParticles: 3200,
      orbitBurstParticles: 2400,
      strands: 3,
      maxDpr: 1.5,
    },
    tablet: {
      logoParticles: 8000,
      dustParticles: 1200,
      textParticles: 2000,
      orbitBurstParticles: 1400,
      strands: 2,
      maxDpr: 1.5,
    },
    mobile: {
      logoParticles: 4000,
      dustParticles: 600,
      textParticles: 1100,
      orbitBurstParticles: 700,
      strands: 1,
      maxDpr: 1.5,
    },
    fallback: {
      logoParticles: 0,
      dustParticles: 0,
      textParticles: 0,
      orbitBurstParticles: 0,
      strands: 0,
      maxDpr: 1,
    },
  },
  assembly: {
    durationMs: 2800,
    repeatDurationMs: 2800,
    skipDurationMs: 300,
    logoCrossfadeMs: 400,
    edgeDustRatio: 0.2,
  },
  spiral: {
    defaultWords: ["REPEAT", "CREATE", "BUILD", "DESIGN", "CODE", "PERFORM"],
    totalScrollDeg: 360,
    idleDriftDegPerSec: 4.5,
    enterStart: 0.03,
    enterEnd: 0.28,
    floating: {
      enabled: true,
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
    restEnd: 0.03,
    spiralStart: 0.03,
    spiralEnd: 0.28,
    settleStart: 0.28,
    settleEnd: 0.36,
    explodeStart: 0.36,
    explodeEnd: 0.7,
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
