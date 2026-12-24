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
  /** True when mobile flat-card tunnel overlay is active (<768px or coarse pointer) */
  mobileFlat: boolean;
  /** Active mobile camera station wall side (-1 left wall, 1 right wall, 0 center corridor/TV) */
  mobileStationSide: number;
  /** Active mobile wall station normalized depth along corridor [0..1] */
  mobileStationDepth: number;
  /** 0..1 calm-hold weight (1 = holding straight-on facing wall panel, 0 = gliding down corridor) */
  mobileCalmHold: number;
  /** Normalized depth half-span of calm recessed wall region */
  mobilePanelHalfZ: number;
  /** Normalized height half-span of calm recessed wall region */
  mobilePanelHalfY: number;
  /** Raw target scroll progress [0..1] written by mobile passive scroll handler */
  targetP: number;
  /** Timestamp (performance.now()) of latest scroll/input activity for 30fps idle throttle */
  lastActivityMs: number;
  /** Direct wake callback for paused single rAF loop when tunnel scrolls into view */
  onWake: (() => void) | null;
  /** Single-rAF DOM update callback driving mobile flat cards without React re-renders */
  onMobileFrame: ((pSmooth: number) => void) | null;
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
    mobileFlat: false,
    mobileStationSide: 0,
    mobileStationDepth: 0.085,
    mobileCalmHold: 0,
    mobilePanelHalfZ: 0.042,
    mobilePanelHalfY: 0.64,
    targetP: 0,
    lastActivityMs: 0,
    onWake: null,
    onMobileFrame: null,
    heroVisible: true,
    heroProgress: 0,
  },
};

export function resetTunnelBridge() {
  tunnelBridge.state.mounted = false;
  tunnelBridge.state.inView = false;
  tunnelBridge.state.active = false;
  tunnelBridge.state.p = 0;
  tunnelBridge.state.targetP = 0;
  tunnelBridge.state.mobileCalmHold = 0;
  tunnelBridge.state.mobileStationSide = 0;
  tunnelBridge.state.travel = 0;
  tunnelBridge.state.yaw = 0;
  tunnelBridge.state.pitch = 0;
  tunnelBridge.state.camX = 0;
  tunnelBridge.state.camY = 0;
  tunnelBridge.state.onMobileFrame = null;
}
