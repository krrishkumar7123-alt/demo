import { getTunnelMetrics } from "./timeline";

export interface TunnelBridgeState {
  /** Whether the Scene 2 tunnel section is mounted and WebGL-enabled */
  mounted: boolean;
  /** Whether the tunnel wrapper is currently intersecting the viewport (drives pause/resume) */
  inView: boolean;
  /** Whether the hero burst has begun and tunnel rendering should be visible */
  active: boolean;
  /** Current smoothed tunnel progress [0..1] (0 = start of hero burst, 1 = inside TV) */
  p: number;
  /** Smoothed forward travel in CSS px [0..L] */
  travel: number;
  /** Smoothed camera yaw in CSS deg */
  yaw: number;
  /** Smoothed camera pitch in CSS deg */
  pitch: number;
  /** Smoothed camera horizontal dolly toward Left/Right walls */
  camX: number;
  /** Smoothed camera vertical offset in CSS px (+up pans to Pillar, -down pans to Panel Message) */
  camY: number;
  /** Shared viewport & projection metrics (exact match to CSS 3D stage) */
  vw: number;
  vh: number;
  fovDeg: number;
  P: number;
  L: number;
  roomHalfW: number;
  roomHalfH: number;
  /** True when user device is low-end (disables grain/VHS shader accents & lowers dust count) */
  lowEnd: boolean;
  /** Direct callback allowing Scene 1 to check if hero should draw above tunnel */
  heroVisible: boolean;
  /** Latest hero canvas opacity so fixed canvas hides completely once scrolled into Events */
  heroProgress: number;
}

const defaultMetrics =
  typeof window !== "undefined"
    ? getTunnelMetrics(window.innerWidth || 1440, window.innerHeight || 900)
    : getTunnelMetrics(1440, 900);

export const tunnelBridge: { state: TunnelBridgeState } = {
  state: {
    mounted: false,
    inView: false,
    active: false,
    p: 0,
    travel: 0,
    yaw: 0,
    pitch: 0,
    camX: 0,
    camY: 0,
    vw: typeof window !== "undefined" ? window.innerWidth || 1440 : 1440,
    vh: typeof window !== "undefined" ? window.innerHeight || 900 : 900,
    fovDeg: defaultMetrics.fovDeg,
    P: defaultMetrics.P,
    L: defaultMetrics.L,
    roomHalfW: defaultMetrics.roomHalfW,
    roomHalfH: defaultMetrics.roomHalfH,
    lowEnd:
      typeof navigator !== "undefined" &&
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 4,
    heroVisible: true,
    heroProgress: 0,
  },
};

export function resetTunnelBridge() {
  tunnelBridge.state.mounted = false;
  tunnelBridge.state.inView = false;
  tunnelBridge.state.active = false;
  tunnelBridge.state.p = 0;
  tunnelBridge.state.travel = 0;
  tunnelBridge.state.yaw = 0;
  tunnelBridge.state.pitch = 0;
  tunnelBridge.state.camX = 0;
  tunnelBridge.state.camY = 0;
}
