/**
 * Single source of truth for the Scene 2 3D tunnel timeline, camera stations,
 * and shared CSS-3D / WebGL projection math.
 *
 * `p = 0` corresponds to the exact start of the hero particle burst (`heroProgress = 0.36`).
 * `p = 1` settles at rest inside the real Retro TV testimonial loop.
 */

export const KEYS = [0, 0.12, 0.22, 0.34, 0.46, 0.57, 0.65, 0.7, 0.78, 0.92, 1] as const;

// Fraction of total tunnel length L travelled along -Z (keeps graffiti near entrance & all 4 niches cleanly spaced)
export const TRAVEL = [0, 0.24, 0.26, 0.42, 0.44, 0.59, 0.61, 0.72, 0.74, 1, 1] as const;

// Camera look angles in CSS degrees (turns straight toward each carved surface niche, then recenters onto TV)
export const YAW = [0, -44, -44, 0, 0, 44, 44, 0, 0, 0, 0] as const;
export const PITCH = [0, 0, 0, 36, 36, 0, 0, -36, -36, 0, 0] as const;

export const STATION = {
  about: 0.17,
  mission: 0.4,
  vision: 0.61,
  experience: 0.74,
  tv: 1.0,
} as const;

export type TunnelStationKey = keyof typeof STATION;

export const TUNNEL_VH = {
  desktop: 700,
  mobile: 560,
} as const;

export const TUNNEL_LENGTH_PX = {
  desktop: 4200,
  mobile: 3200,
} as const;

export const TUNNEL_FOV_DEG = {
  desktop: 55,
  mobile: 62,
} as const;

// Cross-section half-dimensions in CSS px (computed relative to viewport, clamped so walls always hug edges cleanly)
export function getTunnelMetrics(vw: number, vh: number) {
  const portrait = vh > vw * 1.05 || vw < 768;
  const fovDeg = portrait ? TUNNEL_FOV_DEG.mobile : TUNNEL_FOV_DEG.desktop;
  const halfH = Math.max(1, vh * 0.5);
  const P = halfH / Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
  const L = portrait ? TUNNEL_LENGTH_PX.mobile : TUNNEL_LENGTH_PX.desktop;

  // Tunnel interior corridor box (in CSS px, centered on screen axis)
  const roomHalfW = portrait ? Math.max(vw * 0.62, 260) : Math.max(vw * 0.46, 560);
  const roomHalfH = portrait ? Math.max(vh * 0.44, 340) : Math.max(vh * 0.42, 360);

  return {
    portrait,
    fovDeg,
    P,
    L,
    roomHalfW,
    roomHalfH,
    panelTiltDeg: 90,
    // Turn camera firmly toward each carved wall/ceiling/floor niche on both desktop and portrait
    yawScale: portrait ? 34 / 44 : 1,
    pitchScale: portrait ? 34 / 36 : 1,
  };
}

export type TunnelMetrics = ReturnType<typeof getTunnelMetrics>;

export interface FlushNicheGeometry {
  key: PillarPlacement["key"];
  wall: PillarPlacement["wall"];
  zNiche: number;
  depthFrac: number;
  widthPx: number;
  heightPx: number;
  scaleAtDwell: number;
}

/**
 * Computes exact flush wall/ceiling/floor coordinates for every pillar niche
 * by intersecting the dwell-midpoint camera ray with its architectural surface.
 * Shared by BOTH CSS-3D niches (TunnelStage.tsx) and WebGL recess/beam cutouts (tunnelScene.ts).
 */
export function getFlushNicheGeometries(metrics: TunnelMetrics): FlushNicheGeometry[] {
  const { portrait, P, L, roomHalfW, roomHalfH, yawScale, pitchScale } = metrics;
  return PILLAR_PLACEMENTS.map((pl) => {
    const dwellMid = (pl.dwellStart + pl.dwellEnd) * 0.5;
    const travelPx = interpolateKeyframes(dwellMid, KEYS, TRAVEL) * L;
    const eyeZ = P - travelPx;

    const isLR = pl.wall === "left" || pl.wall === "right";
    const angleDeg = isLR
      ? Math.abs(interpolateKeyframes(dwellMid, KEYS, YAW) * yawScale)
      : Math.abs(interpolateKeyframes(dwellMid, KEYS, PITCH) * pitchScale);
    const turnRad = (Math.max(12, angleDeg) * Math.PI) / 180;
    const wallDist = isLR ? roomHalfW : roomHalfH;
    const dz = wallDist / Math.tan(turnRad);
    const zNiche = eyeZ - dz;
    const depthFrac = Math.max(0.05, Math.min(0.92, -zNiche / L));
    const eyeDist = Math.hypot(wallDist, dz);
    const scaleAtDwell = P / Math.max(120, eyeDist);

    const widthPx = isLR
      ? portrait
        ? 300
        : 760
      : portrait
        ? 262
        : 580;
    const heightPx = isLR
      ? portrait
        ? 390
        : 430
      : portrait
        ? 520
        : 400;

    return {
      key: pl.key,
      wall: pl.wall,
      zNiche,
      depthFrac,
      widthPx,
      heightPx,
      scaleAtDwell,
    };
  });
}

export function interpolateKeyframes(
  p: number,
  keys: readonly number[],
  values: readonly number[],
): number {
  const clamped = Math.max(0, Math.min(1, p));
  for (let i = 0; i < keys.length - 1; i += 1) {
    const k0 = keys[i]!;
    const k1 = keys[i + 1]!;
    if (clamped <= k1) {
      const span = Math.max(1e-6, k1 - k0);
      const t = (clamped - k0) / span;
      // Smooth cubic ease inside transitions while preserving monotonic creep during dwells
      const eased = t * t * (3 - 2 * t);
      const v0 = values[i]!;
      const v1 = values[i + 1]!;
      return v0 + (v1 - v0) * eased;
    }
  }
  return values[values.length - 1] ?? 0;
}

export interface PillarPlacement {
  key: "about" | "mission" | "vision" | "experience";
  wall: "left" | "ceiling" | "right" | "floor";
  travelFrac: number;
  dwellStart: number;
  dwellEnd: number;
  approachStart: number;
  exitEnd: number;
  accent: "cyan" | "magenta" | "amber" | "retro";
}

export const PILLAR_PLACEMENTS: readonly PillarPlacement[] = [
  {
    key: "about",
    wall: "left",
    travelFrac: 0.25,
    approachStart: 0.08,
    dwellStart: 0.12,
    dwellEnd: 0.22,
    exitEnd: 0.31,
    accent: "cyan",
  },
  {
    key: "mission",
    wall: "ceiling",
    travelFrac: 0.43,
    approachStart: 0.26,
    dwellStart: 0.34,
    dwellEnd: 0.46,
    exitEnd: 0.54,
    accent: "magenta",
  },
  {
    key: "vision",
    wall: "right",
    travelFrac: 0.6,
    approachStart: 0.48,
    dwellStart: 0.57,
    dwellEnd: 0.65,
    exitEnd: 0.71,
    accent: "amber",
  },
  {
    key: "experience",
    wall: "floor",
    travelFrac: 0.73,
    approachStart: 0.63,
    dwellStart: 0.7,
    dwellEnd: 0.78,
    exitEnd: 0.84,
    accent: "retro",
  },
];

// Spray-painted tea graffiti scroll reveal windows (left/right entrance brick walls)
export const GRAFFITI_WINDOWS = [
  { start: 0.005, end: 0.075 },
  { start: 0.03, end: 0.105 },
  { start: 0.002, end: 0.055 },
  { start: 0.018, end: 0.085 },
] as const;

// Entrance signage stations (reusing admin-editable scene2_chat_turns lines!)
export const SIGNAGE_FRACS = [0.032, 0.068, 0.105, 0.132] as const;

// CRT power-on beats (scroll-linked & fully reversible)
export const CRT_BEATS = {
  lineStart: 0.9,
  lineEnd: 0.92,
  shutterStart: 0.92,
  shutterEnd: 0.945,
  flashPeak: 0.915,
  noiseStart: 0.935,
  noisePeak: 0.95,
  noiseEnd: 0.965,
  loopPlayAt: 0.96,
} as const;
