/**
 * Single source of truth for the Scene 2 3D tunnel timeline, camera stations,
 * and shared CSS-3D / WebGL projection math.
 *
 * `p = 0` corresponds to the exact start of the hero particle burst (`heroProgress = 0.36`).
 * `p = 1` settles at rest inside the real Retro TV testimonial loop.
 */

export const KEYS = [0, 0.12, 0.22, 0.34, 0.46, 0.57, 0.65, 0.7, 0.78, 0.92, 1] as const;

// Fraction of total tunnel length L travelled along -Z (monotonically increasing; "slows" still creeps forward)
export const TRAVEL = [0, 0.14, 0.17, 0.36, 0.39, 0.57, 0.59, 0.69, 0.71, 1, 1] as const;

// Camera look angles in CSS degrees (applied around the eye at translateZ(P))
export const YAW = [0, -12, -12, 0, 0, 12, 12, 0, 0, 0, 0] as const;
export const PITCH = [0, 0, 0, 10, 10, 0, 0, -10, -10, 0, 0] as const;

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
    panelTiltDeg: portrait ? 14 : 55,
    // Scale camera yaw/pitch gently on portrait screens so left/right panels never clip off 360px viewports
    yawScale: portrait ? 0.14 : 1,
    pitchScale: portrait ? 0.25 : 1,
  };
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
    travelFrac: 0.155,
    approachStart: 0.05,
    dwellStart: 0.12,
    dwellEnd: 0.22,
    exitEnd: 0.31,
    accent: "cyan",
  },
  {
    key: "mission",
    wall: "ceiling",
    travelFrac: 0.375,
    approachStart: 0.24,
    dwellStart: 0.34,
    dwellEnd: 0.46,
    exitEnd: 0.54,
    accent: "magenta",
  },
  {
    key: "vision",
    wall: "right",
    travelFrac: 0.58,
    approachStart: 0.47,
    dwellStart: 0.57,
    dwellEnd: 0.65,
    exitEnd: 0.71,
    accent: "amber",
  },
  {
    key: "experience",
    wall: "floor",
    travelFrac: 0.7,
    approachStart: 0.61,
    dwellStart: 0.7,
    dwellEnd: 0.78,
    exitEnd: 0.85,
    accent: "retro",
  },
];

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
