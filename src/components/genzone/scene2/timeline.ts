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
  0.04,
  0.22,
  0.22,
  0.22,
  0.22,
  0.46,
  0.46,
  0.46,
  0.46,
  0.64,
  0.64,
  0.64,
  0.64,
  0.84,
  0.84,
  0.84,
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
  desktop: 5400,
  mobile: 4200,
} as const;

export const TUNNEL_FOV_DEG = {
  desktop: 55,
  mobile: 62,
} as const;

export function getTunnelMetrics(vw: number, vh: number, flatMobile = false) {
  const portrait = vh > vw * 1.05 || vw < 768;
  const fovDeg = portrait ? TUNNEL_FOV_DEG.mobile : TUNNEL_FOV_DEG.desktop;
  const halfH = Math.max(1, vh * 0.5);
  const P = halfH / Math.tan(((fovDeg * 0.5) * Math.PI) / 180);
  const L = portrait ? TUNNEL_LENGTH_PX.mobile : TUNNEL_LENGTH_PX.desktop;

  // Generous concrete industrial corridor width & height
  const roomHalfW = portrait ? Math.max(vw * 0.84, 330) : Math.max(vw * 0.46, 560);
  const roomHalfH = portrait ? Math.max(vh * 0.46, 360) : Math.max(vh * 0.43, 370);

  return {
    portrait,
    fovDeg,
    P,
    L,
    roomHalfW,
    roomHalfH,
    // Keep desktop untouched; pull back portrait camera for wide corridor perspective showing surrounding bays
    yawScale: flatMobile ? 0 : portrait ? 38 / 56 : 1,
    pitchScale: flatMobile ? 0 : 1,
    camXScale: flatMobile ? 0 : portrait ? 0 : 1,
    camYScale: flatMobile ? 0 : portrait ? 0.58 : 1,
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
    const targetScreenW = portrait ? 202 : 540;
    const lowerScreenW = portrait ? 198 : 510;
    const upperWidthPx = Math.round(targetScreenW / Math.max(0.45, projXScale));
    const lowerWidthPx = Math.round(lowerScreenW / Math.max(0.45, projXScale));

    const upperBodyPx = Math.max(12, Math.min(18, Math.round((portrait ? 14.5 : 18) / Math.max(0.85, renderScale))));
    const lowerBodyPx = Math.max(12, Math.min(17, Math.round((portrait ? 14 : 17.5) / Math.max(0.85, renderScale))));
    const headingPx = Math.round((portrait ? 22 : 46) / Math.max(0.85, renderScale));
    const msgHeadingPx = Math.round((portrait ? 17 : 32) / Math.max(0.85, renderScale));

    return {
      key: pl.key,
      wall: pl.wall,
      zWall,
      depthFrac,
      upperWidthPx,
      lowerWidthPx,
      upperY: portrait ? 78 : 108,
      lowerY: portrait ? -86 : -136,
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

export interface MobileCameraStation {
  key: "entrance" | TunnelStationKey;
  wallSide: -1 | 0 | 1; // -1 left wall, 1 right wall, 0 center TV portal
  depthFrac: number;
  yaw: number;
  holdStart: number;
  holdEnd: number;
}

/**
 * Mobile straight-on wall camera stations: each section holds ~60% of its scroll range facing
 * a flat recessed concrete wall segment straight-on (±90°), then glides smoothly through the
 * corridor center to the next station without leaving the hallway.
 */
export const MOBILE_STATIONS: readonly MobileCameraStation[] = [
  { key: "about", wallSide: -1, depthFrac: 0.14, yaw: -90, holdStart: 0.035, holdEnd: 0.225 },
  { key: "mission", wallSide: -1, depthFrac: 0.35, yaw: -90, holdStart: 0.285, holdEnd: 0.44 },
  { key: "vision", wallSide: 1, depthFrac: 0.5, yaw: 90, holdStart: 0.5, holdEnd: 0.65 },
  { key: "experience", wallSide: 1, depthFrac: 0.66, yaw: 90, holdStart: 0.71, holdEnd: 0.82 },
  { key: "tv", wallSide: 0, depthFrac: 0.8, yaw: 0, holdStart: 0.905, holdEnd: 1.0 },
] as const;

/** Text crossfade windows [inStart, fullStart, fullEnd, outEnd] synced tightly with MOBILE_STATIONS holds. */
export const MOBILE_CARD_WINDOWS: ReadonlyArray<[number, number, number, number]> = [
  [0.0, 0.02, 0.215, 0.25],
  [0.265, 0.285, 0.43, 0.465],
  [0.48, 0.5, 0.64, 0.675],
  [0.69, 0.71, 0.81, 0.84],
];

export interface MobileCameraPose {
  travel: number;
  yaw: number;
  pitch: number;
  camX: number;
  camY: number;
  stationSide: number;
  stationDepth: number;
  calmHold: number;
  panelHalfZ: number;
  panelHalfY: number;
}

function easeSmooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function computeMobileWallOffsets(metrics: TunnelMetrics) {
  const halfFovRad = ((metrics.fovDeg * 0.5) * Math.PI) / 180;
  const tanHalfY = Math.max(0.15, Math.tan(halfFovRad));
  const aspect = Math.max(0.35, metrics.roomHalfW / Math.max(1, metrics.roomHalfH));
  // Cap stand-back distance so the corridor wall fills 100%+ of viewport height with no ceiling/floor edge leaks
  const maxDistY = (metrics.roomHalfH * 0.86) / tanHalfY;
  const dist = Math.min(metrics.roomHalfW * 1.5, maxDistY);
  const camXMag = Math.max(-metrics.roomHalfW * 0.45, Math.min(metrics.roomHalfW * 0.72, dist - metrics.roomHalfW));
  const visHalfH = dist * tanHalfY;
  const visHalfW = visHalfH * aspect;
  const panelHalfY = Math.min(0.84, Math.max(0.55, (visHalfH / Math.max(1, metrics.roomHalfH)) * 1.05));
  const panelHalfZ = Math.min(0.085, Math.max(0.042, (visHalfW / Math.max(1, metrics.L)) * 1.45));
  return { camXMag, panelHalfZ, panelHalfY };
}

export function sampleMobileCamera(
  p: number,
  metrics: TunnelMetrics,
  reduceMotion = false,
): MobileCameraPose {
  const clamped = Math.max(0, Math.min(1, p));
  const { camXMag, panelHalfZ, panelHalfY } = computeMobileWallOffsets(metrics);
  const camXFor = (side: -1 | 0 | 1) => (side === 0 ? 0 : -side * camXMag);
  // camera.position.z = P - travel -> travel = P + d * L places camera straight-on in front of wall depth d
  const travelFor = (st: MobileCameraStation) =>
    st.wallSide === 0 ? metrics.L : metrics.P + st.depthFrac * metrics.L;

  const first = MOBILE_STATIONS[0]!;
  // Hero burst -> Entrance turn-in (0 .. first.holdStart)
  if (clamped < first.holdStart) {
    if (reduceMotion) {
      return {
        travel: travelFor(first),
        yaw: first.yaw,
        pitch: 0,
        camX: camXFor(first.wallSide),
        camY: 0,
        stationSide: first.wallSide,
        stationDepth: first.depthFrac,
        calmHold: 1,
        panelHalfZ,
        panelHalfY,
      };
    }
    const e = easeSmooth01(clamped / Math.max(1e-5, first.holdStart));
    const startTravel = metrics.P * 0.6;
    const endTravel = travelFor(first);
    return {
      travel: startTravel + (endTravel - startTravel) * e,
      yaw: -36 + (first.yaw + 36) * e,
      pitch: 0,
      camX: camXFor(first.wallSide) * e,
      camY: 0,
      stationSide: first.wallSide,
      stationDepth: first.depthFrac,
      calmHold: 0.4 + 0.6 * e,
      panelHalfZ,
      panelHalfY,
    };
  }

  for (let i = 0; i < MOBILE_STATIONS.length; i += 1) {
    const st = MOBILE_STATIONS[i]!;
    if (clamped <= st.holdEnd) {
      return {
        travel: travelFor(st),
        yaw: st.yaw,
        pitch: 0,
        camX: camXFor(st.wallSide),
        camY: 0,
        stationSide: st.wallSide,
        stationDepth: st.depthFrac,
        calmHold: st.wallSide === 0 ? 0 : 1,
        panelHalfZ,
        panelHalfY,
      };
    }

    const next = MOBILE_STATIONS[i + 1];
    if (next && clamped < next.holdStart) {
      const span = Math.max(1e-5, next.holdStart - st.holdEnd);
      const u = (clamped - st.holdEnd) / span;

      if (reduceMotion) {
        const pick = u < 0.5 ? st : next;
        return {
          travel: travelFor(pick),
          yaw: pick.yaw,
          pitch: 0,
          camX: camXFor(pick.wallSide),
          camY: 0,
          stationSide: pick.wallSide,
          stationDepth: pick.depthFrac,
          calmHold: pick.wallSide === 0 ? 0 : 1,
          panelHalfZ,
          panelHalfY,
        };
      }

      const travelStart = travelFor(st);
      const travelEnd = travelFor(next);
      const travel = travelStart + (travelEnd - travelStart) * easeSmooth01(u);
      const xA = camXFor(st.wallSide);
      const xB = camXFor(next.wallSide);

      let yaw = 0;
      let camX = 0;
      if (next.wallSide === 0) {
        const e = easeSmooth01(u);
        yaw = st.yaw * (1 - e);
        camX = xA * (1 - e);
      } else if (u < 0.45) {
        const e = easeSmooth01(u / 0.45);
        yaw = st.yaw * (1 - e);
        camX = xA * (1 - e);
      } else if (u <= 0.55) {
        yaw = 0;
        camX = 0;
      } else {
        const e = easeSmooth01((u - 0.55) / 0.45);
        yaw = next.yaw * e;
        camX = xB * e;
      }

      const exitCalm = st.wallSide !== 0 && u < 0.18 ? 1 - easeSmooth01(u / 0.18) : 0;
      const enterCalm = next.wallSide !== 0 && u > 0.82 ? easeSmooth01((u - 0.82) / 0.18) : 0;
      const useNext = u >= 0.5 && next.wallSide !== 0;

      return {
        travel,
        yaw,
        pitch: 0,
        camX,
        camY: 0,
        stationSide: useNext ? next.wallSide : st.wallSide,
        stationDepth: useNext ? next.depthFrac : st.depthFrac,
        calmHold: Math.max(exitCalm, enterCalm),
        panelHalfZ,
        panelHalfY,
      };
    }
  }

  const last = MOBILE_STATIONS[MOBILE_STATIONS.length - 1]!;
  return {
    travel: travelFor(last),
    yaw: last.yaw,
    pitch: 0,
    camX: camXFor(last.wallSide),
    camY: 0,
    stationSide: last.wallSide,
    stationDepth: last.depthFrac,
    calmHold: 0,
    panelHalfZ,
    panelHalfY,
  };
}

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
