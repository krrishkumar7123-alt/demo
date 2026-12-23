/**
 * Single source of truth for the Scene 2 3D concrete street-art tunnel timeline,
 * camera zoom-and-pan stations (Pillar -> Panel Message below it), and shared CSS-3D / WebGL projection math.
 *
 * `p = 0` corresponds to the exact start of the hero particle burst (`heroProgress = 0.36`).
 * `p = 1` settles at rest in front of the real Retro TV (`scale = 1.000`).
 */

// 0.00..0.09 entrance tea graffiti ->
// 0.14..0.28 Bay 1 Left (About + Faculty below) ->
// 0.34..0.47 Bay 2 Left (Mission + President below) ->
// 0.54..0.67 Bay 3 Right (Vision + VP below) ->
// 0.72..0.80 Bay 4 Right (Experience + extra msgs below) ->
// 0.81..1.00 Center push & CRT power-on
export const KEYS = [
  0,
  0.09,
  0.14,
  0.19,
  0.23,
  0.28,
  0.34,
  0.38,
  0.42,
  0.47,
  0.54,
  0.58,
  0.62,
  0.67,
  0.72,
  0.76,
  0.8,
  0.92,
  1,
] as const;

// Forward travel fraction along -Z (stays anchored per bay while camera pans down from Pillar to Panel Message!)
export const TRAVEL = [
  0,
  0.05,
  0.26,
  0.26,
  0.26,
  0.26,
  0.445,
  0.445,
  0.445,
  0.445,
  0.625,
  0.625,
  0.625,
  0.625,
  0.772,
  0.772,
  0.772,
  1,
  1,
] as const;

// Camera yaw in CSS degrees (< 0 turns LEFT toward left wall bays 01/02, > 0 turns RIGHT toward right wall bays 03/04)
export const YAW = [
  0,
  -12,
  -56,
  -56,
  -57,
  -56,
  -56,
  -56,
  -57,
  -56,
  56,
  56,
  57,
  56,
  56,
  56,
  57,
  0,
  0,
] as const;

// Slight vertical tilt per step (kept subtle so walls stay vertical and clean while camY pans up/down!)
export const PITCH = [
  0,
  0,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.2,
  0.2,
  -3.6,
  -3.6,
  0.0,
  0.0,
  -3.4,
  0,
  0,
] as const;

// Camera vertical pan in CSS px (-48 frames upper Pillar clearly below nav bar, -210 pans onto Panel Message below)
export const CAM_Y_DESKTOP = [
  0,
  0,
  -48,
  -48,
  -210,
  -210,
  -48,
  -48,
  -210,
  -210,
  -48,
  -48,
  -210,
  -210,
  -62,
  -62,
  -195,
  0,
  0,
] as const;

// Camera horizontal dolly toward active concrete wall (< 0 Left wall Bay 1/2, > 0 Right wall Bay 3/4)
// Physically brings the camera close to the wall for a sharp close-up without perspective FOV distortion!
export const CAM_X_DESKTOP = [
  0,
  -25,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  -195,
  195,
  195,
  195,
  195,
  195,
  195,
  195,
  0,
  0,
] as const;

// Legacy export kept at 1 so camera perspective stays locked with CSS 3D stage
export const ZOOM_DESKTOP = [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
] as const;

export const STATION = {
  about: 0.165,
  mission: 0.36,
  vision: 0.56,
  experience: 0.74,
  tv: 1.0,
} as const;

export type TunnelStationKey = keyof typeof STATION;

export const TUNNEL_VH = {
  desktop: 780,
  mobile: 640,
} as const;

export const TUNNEL_LENGTH_PX = {
  desktop: 4600,
  mobile: 3500,
} as const;

export const TUNNEL_FOV_DEG = {
  desktop: 55,
  mobile: 62,
} as const;

export function getTunnelMetrics(vw: number, vh: number) {
  const portrait = vh > vw * 1.05 || vw < 768;
  const fovDeg = portrait ? TUNNEL_FOV_DEG.mobile : TUNNEL_FOV_DEG.desktop;
  const halfH = Math.max(1, vh * 0.5);
  const P = halfH / Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
  const L = portrait ? TUNNEL_LENGTH_PX.mobile : TUNNEL_LENGTH_PX.desktop;

  // Generous concrete industrial corridor width & height
  const roomHalfW = portrait ? Math.max(vw * 0.68, 285) : Math.max(vw * 0.46, 560);
  const roomHalfH = portrait ? Math.max(vh * 0.46, 360) : Math.max(vh * 0.43, 370);

  return {
    portrait,
    fovDeg,
    P,
    L,
    roomHalfW,
    roomHalfH,
    // Keep wall turns readable on portrait 360x800 while strongly zoomed in
    yawScale: portrait ? 38 / 56 : 1,
    pitchScale: 1,
    camXScale: portrait ? 0.34 : 1,
    camYScale: portrait ? 0.92 : 1,
    zoomBoost: 1,
  };
}

export type TunnelMetrics = ReturnType<typeof getTunnelMetrics>;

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
      const eased = t * t * (3 - 2 * t);
      const v0 = values[i]!;
      const v1 = values[i + 1]!;
      return v0 + (v1 - v0) * eased;
    }
  }
  return values[values.length - 1] ?? 0;
}

export interface WallGraffitiPlacement {
  key: "about" | "mission" | "vision" | "experience";
  wall: "left" | "right";
  approachStart: number;
  dwellStart: number;
  panMid: number;
  dwellEnd: number;
  exitEnd: number;
  accent: "pink" | "amber" | "cyan" | "lime";
}

export const WALL_PLACEMENTS: readonly WallGraffitiPlacement[] = [
  {
    key: "about",
    wall: "left",
    approachStart: 0.08,
    dwellStart: 0.13,
    panMid: 0.21,
    dwellEnd: 0.29,
    exitEnd: 0.33,
    accent: "pink",
  },
  {
    key: "mission",
    wall: "left",
    approachStart: 0.29,
    dwellStart: 0.33,
    panMid: 0.4,
    dwellEnd: 0.48,
    exitEnd: 0.52,
    accent: "amber",
  },
  {
    key: "vision",
    wall: "right",
    approachStart: 0.49,
    dwellStart: 0.53,
    panMid: 0.6,
    dwellEnd: 0.68,
    exitEnd: 0.72,
    accent: "cyan",
  },
  {
    key: "experience",
    wall: "right",
    approachStart: 0.68,
    dwellStart: 0.72,
    panMid: 0.77,
    dwellEnd: 0.81,
    exitEnd: 0.85,
    accent: "lime",
  },
];

export interface WallBayGeometry {
  key: WallGraffitiPlacement["key"];
  wall: "left" | "right";
  zWall: number;
  depthFrac: number;
  upperWidthPx: number;
  lowerWidthPx: number;
  upperY: number;
  lowerY: number;
  upperBodyPx: number;
  lowerBodyPx: number;
  headingPx: number;
  msgHeadingPx: number;
}

/**
 * Computes exact flush Left/Right concrete wall Z positions & readable scale-compensated dimensions
 * by intersecting the camera ray at the pillar's zoom focal peak (`dwellStart..panMid`) with the wall plane.
 */
export function getWallBayGeometries(metrics: TunnelMetrics): WallBayGeometry[] {
  const { portrait, P, L, roomHalfW, yawScale, camXScale } = metrics;
  return WALL_PLACEMENTS.map((pl) => {
    const mid = (pl.dwellStart + pl.panMid) * 0.5;
    const travelPx = interpolateKeyframes(mid, KEYS, TRAVEL) * L;
    const eyeZ = P - travelPx;

    const angleDeg = Math.abs(interpolateKeyframes(mid, KEYS, YAW) * yawScale);
    const turnRad = (Math.max(12, angleDeg) * Math.PI) / 180;
    const absCamX = Math.abs(interpolateKeyframes(mid, KEYS, CAM_X_DESKTOP) * camXScale);
    const wallDist = Math.max(140, roomHalfW - absCamX);

    const dz = wallDist / Math.tan(turnRad);
    const zWall = eyeZ - dz;
    const depthFrac = Math.max(0.05, Math.min(0.92, -zWall / L));
    const eyeDist = Math.hypot(wallDist, dz);
    const renderScale = P / Math.max(120, eyeDist);

    // Projected horizontal screen scale along wall X' (sin(alpha) * renderScale)
    const projXScale = renderScale * Math.sin(turnRad);
    const targetScreenW = portrait ? 222 : 540;
    const lowerScreenW = portrait ? 216 : 510;
    const upperWidthPx = Math.round(targetScreenW / Math.max(0.45, projXScale));
    const lowerWidthPx = Math.round(lowerScreenW / Math.max(0.45, projXScale));

    const upperBodyPx = Math.max(12, Math.min(18, Math.round((portrait ? 15 : 18) / Math.max(0.85, renderScale))));
    const lowerBodyPx = Math.max(12, Math.min(17, Math.round((portrait ? 14.5 : 17.5) / Math.max(0.85, renderScale))));
    const headingPx = Math.round((portrait ? 26 : 46) / Math.max(0.85, renderScale));
    const msgHeadingPx = Math.round((portrait ? 19 : 32) / Math.max(0.85, renderScale));

    return {
      key: pl.key,
      wall: pl.wall,
      zWall,
      depthFrac,
      upperWidthPx,
      lowerWidthPx,
      upperY: portrait ? 105 : 108,
      lowerY: portrait ? -125 : -136,
      upperBodyPx,
      lowerBodyPx,
      headingPx,
      msgHeadingPx,
    };
  });
}

// Entrance spray-painted tea lines ahead of Bay 1 (p = 0..0.09)
export const GRAFFITI_WINDOWS = [
  { start: 0.005, end: 0.055 },
  { start: 0.025, end: 0.085 },
  { start: 0.002, end: 0.045 },
  { start: 0.015, end: 0.068 },
] as const;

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
