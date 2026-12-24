import {
  Camera,
  Geometry,
  Mesh,
  Program,
  Renderer,
  Texture,
  Transform,
  type OGLRenderingContext,
} from "ogl";
import {
  DEFAULT_SCENE1_CONFIG,
  detectInitialTier,
  hexToRgbVec,
  stepDownTier,
  type Scene1Config,
  type Scene1StrandConfig,
  type Scene1Tier,
} from "./config";
import { loadAndSampleLogo, mulberry32 } from "./logoSampler";
import { createCorridorScene, type CorridorQualityOverride } from "./corridor";
import { sampleHeroTextSnapshot, type TextSnapshotInput } from "./textSampler";
import {
  DECOR_FRAG,
  DECOR_VERT,
  LOGO_QUAD_FRAG,
  LOGO_QUAD_VERT,
  PARTICLE_FRAG,
  PARTICLE_VERT,
  WORD_SPIRAL_FRAG,
  WORD_SPIRAL_VERT,
} from "./shaders";
import {
  buildWordTextureBank,
  fetchUniqueMarqueeWords,
  type WordTextureEntry,
} from "./wordTextures";
import type { TunnelRenderHandle } from "@/components/genzone/scene2/tunnelScene";
import { tunnelBridge } from "@/components/genzone/scene2/tunnelBridge";

// Session-scoped performance downgrade ceiling (never upgrades back up in the same session)
let sessionLockedTier: Scene1Tier | null = null;
let sessionLockedMobileDprCap = 1.25;
let sessionTunnelLowDetail = false;

export interface Scene1EngineCallbacks {
  onReady?: () => void;
  onFirstFrame?: () => void;
  onAssemblyComplete?: () => void;
  onFallback?: (reason: string) => void;
  onLogoMetric?: (logoPx: number) => void;
  onTierChange?: (tier: Scene1Tier) => void;
}

export interface Scene1EngineHandle {
  setProgress: (p: number) => void;
  setPointer: (clientX: number, clientY: number, active: boolean) => void;
  setWords: (words: string[]) => void;
  setLogoUrl: (url: string) => void;
  setTextSnapshot: (input: TextSnapshotInput) => void;
  skipAssembly: () => void;
  setInView: (inView: boolean) => void;
  dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildCurvedRibbonGeometry(gl: OGLRenderingContext, segs = 24) {
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices = new Uint16Array(segs * 6);

  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const x = u - 0.5;
    const v0 = i * 2;
    const v1 = v0 + 1;

    positions[v0 * 3] = x;
    positions[v0 * 3 + 1] = -0.5;
    positions[v0 * 3 + 2] = 0;
    uvs[v0 * 2] = u;
    uvs[v0 * 2 + 1] = 0;

    positions[v1 * 3] = x;
    positions[v1 * 3 + 1] = 0.5;
    positions[v1 * 3 + 2] = 0;
    uvs[v1 * 2] = u;
    uvs[v1 * 2 + 1] = 1;

    if (i < segs) {
      const o = i * 6;
      indices[o] = v0;
      indices[o + 1] = v0 + 2;
      indices[o + 2] = v1;
      indices[o + 3] = v1;
      indices[o + 4] = v0 + 2;
      indices[o + 5] = v1 + 2;
    }
  }

  return new Geometry(gl, {
    position: { size: 3, data: positions },
    uv: { size: 2, data: uvs },
    index: { data: indices },
  });
}

function buildUnitQuadGeometry(gl: OGLRenderingContext) {
  return new Geometry(gl, {
    position: {
      size: 3,
      data: new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]),
    },
    uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]) },
    index: { data: new Uint16Array([0, 1, 2, 2, 1, 3]) },
  });
}

function buildDecorGeometry(gl: OGLRenderingContext, palette: Scene1Config["palette"]) {
  // Subtle hero perimeter stars / squares / dots / rings matching the settled composition
  const items: Array<{
    ox: number;
    oy: number;
    oz: number;
    size: number;
    shape: number;
    rotSpeed: number;
    phase: number;
    color: string;
  }> = [
    { ox: -0.76, oy: 0.58, oz: 0.2, size: 0.14, shape: 1, rotSpeed: 0.18, phase: 0.4, color: palette.cyan },
    { ox: 0.78, oy: 0.62, oz: 0.35, size: 0.16, shape: 0, rotSpeed: 0.14, phase: 1.8, color: palette.pink },
    { ox: -0.68, oy: -0.52, oz: 0.15, size: 0.08, shape: 2, rotSpeed: 0.0, phase: 2.3, color: palette.yellow },
    { ox: 0.73, oy: -0.56, oz: -0.1, size: 0.13, shape: 3, rotSpeed: 0.0, phase: 0.9, color: palette.pink },
    { ox: -0.52, oy: 0.74, oz: -0.2, size: 0.09, shape: 0, rotSpeed: -0.22, phase: 3.7, color: palette.purple },
    { ox: 0.54, oy: -0.74, oz: 0.1, size: 0.07, shape: 2, rotSpeed: 0.0, phase: 4.5, color: palette.cyan },
    { ox: -0.86, oy: 0.04, oz: -0.15, size: 0.11, shape: 0, rotSpeed: 0.16, phase: 5.1, color: palette.yellow },
    { ox: 0.87, oy: 0.08, oz: 0.22, size: 0.1, shape: 1, rotSpeed: -0.15, phase: 2.9, color: palette.white },
  ];

  const n = items.length;
  const positions = new Float32Array(n * 4 * 3);
  const uvs = new Float32Array(n * 4 * 2);
  const offsets = new Float32Array(n * 4 * 3);
  const metas = new Float32Array(n * 4 * 4);
  const colors = new Float32Array(n * 4 * 3);
  const indices = new Uint16Array(n * 6);

  const cornerPos = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ];
  const cornerUv = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ];

  items.forEach((it, idx) => {
    const rgb = hexToRgbVec(it.color);
    for (let c = 0; c < 4; c += 1) {
      const v = idx * 4 + c;
      positions[v * 3] = cornerPos[c]![0]!;
      positions[v * 3 + 1] = cornerPos[c]![1]!;
      positions[v * 3 + 2] = 0;
      uvs[v * 2] = cornerUv[c]![0]!;
      uvs[v * 2 + 1] = cornerUv[c]![1]!;

      offsets[v * 3] = it.ox;
      offsets[v * 3 + 1] = it.oy;
      offsets[v * 3 + 2] = it.oz;

      metas[v * 4] = it.size;
      metas[v * 4 + 1] = it.shape;
      metas[v * 4 + 2] = it.rotSpeed;
      metas[v * 4 + 3] = it.phase;

      colors[v * 3] = rgb[0];
      colors[v * 3 + 1] = rgb[1];
      colors[v * 3 + 2] = rgb[2];
    }
    const i0 = idx * 4;
    const o = idx * 6;
    indices[o] = i0;
    indices[o + 1] = i0 + 1;
    indices[o + 2] = i0 + 2;
    indices[o + 3] = i0 + 2;
    indices[o + 4] = i0 + 1;
    indices[o + 5] = i0 + 3;
  });

  const geo = new Geometry(gl, {
    position: { size: 3, data: positions },
    uv: { size: 2, data: uvs },
    aOffset: { size: 3, data: offsets },
    aMeta: { size: 4, data: metas },
    aColor: { size: 3, data: colors },
    index: { data: indices },
  });
  return { geo, items };
}

interface WordMeshSlot {
  mesh: Mesh;
  program: Program;
  strandIndex: number;
  strand: Scene1StrandConfig;
  wordIndex: number;
  wordsOnStrand: number;
  variant: "solid" | "outline";
  aspect: number;
  phase: number;
  slotRank: number;
  floatRank: number;
  floatOpacity: number;
  floatZ: number;
  floatPos: [number, number, number];
  floatSize: [number, number];
  driftAmp: [number, number, number];
  arcOffset: [number, number, number];
}

// Curated screen-normalized anchor directions (nx, ny in [-1..1], depthZ < 0 behind logo at z = 0)
// Offset from perimeter decor shapes and kept strictly clear of nav, logo, headline/sub-copy, and scroll cue.
const DESKTOP_FLOAT_ANCHORS: ReadonlyArray<[number, number, number]> = [
  [-0.54, 0.5, -1.05],
  [0.54, 0.48, -1.25],
  [-0.64, 0.14, -1.45],
  [0.64, 0.18, -1.0],
  [-0.58, -0.26, -1.2],
  [0.58, -0.24, -1.45],
  [-0.24, 0.58, -1.55],
  [0.26, 0.56, -1.15],
  [-0.76, -0.74, -1.35],
  [0.76, -0.72, -1.18],
  [-0.8, -0.08, -1.65],
  [0.8, -0.12, -1.6],
];

// Mobile (< 768px): 7 curated airy slots in upper sky + bottom outer flanks (zero overlap with headline/sub/logo/cue)
const MOBILE_FLOAT_ANCHORS: ReadonlyArray<[number, number, number]> = [
  [-0.56, 0.64, -1.1],
  [0.56, 0.6, -1.35],
  [0.02, 0.52, -1.6],
  [-0.58, 0.36, -1.2],
  [0.58, 0.33, -1.05],
  [-0.56, -0.74, -1.3],
  [0.56, -0.76, -1.15],
];

export async function mountScene1Engine(
  container: HTMLElement,
  options: {
    logoUrl: string | null;
    initialWords: string[];
    assemblyDurationMs: number;
    skipInitialAssembly: boolean;
    config?: Scene1Config;
    callbacks?: Scene1EngineCallbacks;
  },
): Promise<Scene1EngineHandle> {
  const cfg = options.config ?? DEFAULT_SCENE1_CONFIG;
  const cb = options.callbacks ?? {};

  let disposed = false;
  const isCoarseMobile =
    typeof window !== "undefined" &&
    (window.innerWidth < 768 ||
      (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches));
  let tier: Scene1Tier = sessionLockedTier ?? detectInitialTier(window.innerWidth);
  if (isCoarseMobile && tier === "tablet") tier = "mobile";
  cb.onTierChange?.(tier);

  const getEffectiveDpr = () => {
    const rawDpr = window.devicePixelRatio || 1;
    const tierMax =
      tier === "mobile" || isCoarseMobile
        ? Math.min(cfg.tiers[tier].maxDpr, sessionLockedMobileDprCap)
        : cfg.tiers[tier].maxDpr;
    return Math.min(rawDpr, tierMax);
  };

  const renderer = new Renderer({
    alpha: true,
    antialias: !isCoarseMobile,
    depth: true,
    preserveDrawingBuffer: false,
    dpr: getEffectiveDpr(),
    webgl: 2,
    powerPreference: "high-performance",
  });

  const gl = renderer.gl;
  if (!(gl instanceof WebGL2RenderingContext)) {
    throw new Error("WebGL2 unavailable");
  }

  // Transparent canvas so the HTML backdrop fades away during explosion (0.72..0.90)
  // exposing About + .scene1-handoff-glow directly underneath the flying particles
  gl.clearColor(0, 0, 0, 0);
  const canvas = gl.canvas as HTMLCanvasElement;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.setAttribute("aria-hidden", "true");
  container.innerHTML = "";
  container.appendChild(canvas);

  const camZ = 5.0;
  const fovDeg = 38;
  const camera = new Camera(gl, { fov: fovDeg, near: 0.1, far: 40 });
  camera.position.set(0, 0, camZ);
  const scene = new Transform();
  let corridor: ReturnType<typeof createCorridorScene> | null = createCorridorScene(gl, cfg, tier);
  // Lazy-loaded AFTER hero intro finishes so Scene 2 textures never block hero startup
  let tunnel: TunnelRenderHandle | null = null;
  let tunnelLoading = false;
  let tunnelModulePromise: Promise<typeof import("@/components/genzone/scene2/tunnelScene")> | null = null;
  const triggerTunnelLoad = () => {
    if (disposed || tunnel || tunnelLoading) return;
    tunnelLoading = true;
    if (!tunnelModulePromise) {
      tunnelModulePromise = import("@/components/genzone/scene2/tunnelScene");
    }
    void tunnelModulePromise
      .then(({ createTunnelScene }) => {
        if (disposed || tunnel) return;
        const lowEnd = tunnelBridge.state.lowEnd || isCoarseMobile || window.innerWidth < 768 || tier === "mobile";
        const created = createTunnelScene(gl, lowEnd);
        if (sessionTunnelLowDetail) created.setLowDetail(true);
        tunnel = created;
        tunnelBridge.state.lastActivityMs = performance.now();
        ensureLoopRunning();
      })
      .finally(() => {
        tunnelLoading = false;
      });
  };

  const posterMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("corridorPoster") === "1";

  let vw = window.innerWidth || 1440;
  let vh = window.innerHeight || 900;
  let visH = 2 * camZ * Math.tan((fovDeg * Math.PI) / 360);
  let visW = visH * (vw / vh);
  let logoPx = 240;
  let logoWorldSize = 1.2;

  const paletteRgb = [
    hexToRgbVec(cfg.palette.cyan),
    hexToRgbVec(cfg.palette.violet),
    hexToRgbVec(cfg.palette.pink),
    hexToRgbVec(cfg.palette.orange),
    hexToRgbVec(cfg.palette.yellow),
  ];

  // Shared GPU resources to dispose cleanly on unmount
  const texturesToDispose: Texture[] = [];
  const geometriesToDispose: Geometry[] = [];

  const logoQuadGeo = buildUnitQuadGeometry(gl);
  geometriesToDispose.push(logoQuadGeo);
  const ribbonGeo = buildCurvedRibbonGeometry(gl, 24);
  geometriesToDispose.push(ribbonGeo);
  const decorBuilt = buildDecorGeometry(gl, cfg.palette);
  geometriesToDispose.push(decorBuilt.geo);

  // Pure analytic radial glow quad slightly behind the logo (z = -0.06) using Scene 1 palette stops only
  const glowProgram = new Program(gl, {
    vertex: LOGO_QUAD_VERT,
    fragment: /* glsl */ `
      precision highp float;
      uniform vec3 uCyan;
      uniform vec3 uPink;
      uniform vec3 uViolet;
      uniform float uAlpha;
      uniform float uHoldPulse;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float inner = exp(-r * r * 6.5);
        float outer = exp(-r * r * 3.0) * smoothstep(1.0, 0.25, r);
        vec3 col = mix(uCyan, uPink, smoothstep(-0.6, 0.6, p.x));
        col = mix(col, uViolet, smoothstep(0.25, 0.85, r));
        float intensity = (inner * 0.20 + outer * 0.11) * uAlpha * (1.0 + uHoldPulse * 0.45);
        gl_FragColor = vec4(col * intensity, intensity);
      }
    `,
    uniforms: {
      uCyan: { value: hexToRgbVec(cfg.palette.cyan) },
      uPink: { value: hexToRgbVec(cfg.palette.pink) },
      uViolet: { value: hexToRgbVec(cfg.palette.violet) },
      uLogoSize: { value: 2.2 },
      uHoldPulse: { value: 0 },
      uSettlePulse: { value: 0 },
      uAlpha: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  glowProgram.setBlendFunc(gl.ONE, gl.ONE);
  const glowMesh = new Mesh(gl, { geometry: logoQuadGeo, program: glowProgram });
  glowMesh.position.z = -0.06;
  glowMesh.renderOrder = 0;
  glowMesh.setParent(scene);

  // 1x1 transparent fallback texture while logo loads
  const emptyTex = new Texture(gl, {
    image: new Uint8Array([0, 0, 0, 0]),
    width: 1,
    height: 1,
    generateMipmaps: false,
  });
  texturesToDispose.push(emptyTex);

  // Crisp full-res circular logo quad at z = 0 with premultiplied soft disc cutout
  const logoProgram = new Program(gl, {
    vertex: LOGO_QUAD_VERT,
    fragment: LOGO_QUAD_FRAG,
    uniforms: {
      tMap: { value: emptyTex },
      uLogoSize: { value: 1.2 },
      uHoldPulse: { value: 0 },
      uSettlePulse: { value: 0 },
      uAlpha: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: true,
  });
  logoProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const logoMesh = new Mesh(gl, { geometry: logoQuadGeo, program: logoProgram });
  logoMesh.position.z = 0;
  logoMesh.renderOrder = 1;
  logoMesh.setParent(scene);

  // Decorative floating perimeter sprites gated behind SCENE1_SHAPES_ENABLED
  const decorProgram = new Program(gl, {
    vertex: DECOR_VERT,
    fragment: DECOR_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: options.skipInitialAssembly ? 1 : 0 },
      uExplode: { value: 0 },
      uPointer: { value: [0, 0] },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const decorMesh = new Mesh(gl, { geometry: decorBuilt.geo, program: decorProgram });
  decorMesh.renderOrder = 3;
  decorMesh.visible = cfg.flags.shapesEnabled;
  decorMesh.setParent(scene);

  // Particle system state (rebuilt only on tier downgrade or text snapshot update)
  let particleMesh: Mesh | null = null;
  let particleProgram: Program | null = null;
  let particleGeo: Geometry | null = null;
  let logoTexture: Texture | null = null;
  let activeLogoUrl: string | null = options.logoUrl;
  let logoBuffersReady = false;
  let lastTextSnapshot: TextSnapshotInput | null = null;
  let clearedAfterFade = false;

  // Spiral word meshes & textures
  let wordSlots: WordMeshSlot[] = [];
  let wordEntries: WordTextureEntry[] = [];
  let activeWords = options.initialWords;

  let heroResourcesDisposed = false;
  const disposeHeroResources = () => {
    if (heroResourcesDisposed) return;
    heroResourcesDisposed = true;
    if (corridor) {
      corridor.dispose();
      corridor = null;
    }
    clearWordMeshes();
    if (logoTexture && logoTexture.texture) {
      gl.deleteTexture(logoTexture.texture);
    }
    logoTexture = null;
    logoProgram.uniforms["tMap"]!.value = emptyTex;
    if (particleMesh) {
      particleMesh.setParent(null);
    }
    particleMesh = null;
    particleProgram = null;
    if (particleGeo) {
      particleGeo.remove();
      particleGeo = null;
    }
    logoBuffersReady = false;
  };

  const restoreHeroResourcesIfNeeded = () => {
    if (!heroResourcesDisposed || disposed) return;
    heroResourcesDisposed = false;
    corridor = createCorridorScene(gl, cfg, tier);
    if (sessionTunnelLowDetail) corridor.setQualityOverride("no-reflection");
    if (!rebuildingTier) {
      rebuildingTier = true;
      void buildParticleCloud(tier)
        .then(() => {
          if (!disposed && cfg.flags.wordsEnabled) return rebuildWordSpiral(activeWords);
          return Promise.resolve();
        })
        .finally(() => {
          rebuildingTier = false;
        });
    }
  };

  const updateViewportMetrics = () => {
    vw = container.clientWidth || window.innerWidth || 1440;
    vh = container.clientHeight || window.innerHeight || 900;
    const dpr = getEffectiveDpr();
    const targetBufW = Math.max(1, Math.round(vw * dpr));
    const targetBufH = Math.max(1, Math.round(vh * dpr));
    if (renderer.dpr !== dpr || canvas.width !== targetBufW || canvas.height !== targetBufH) {
      renderer.dpr = dpr;
      renderer.setSize(vw, vh);
      camera.perspective({ aspect: vw / Math.max(1, vh) });
    }
    visH = 2 * camZ * Math.tan((fovDeg * Math.PI) / 360);
    visW = visH * (vw / Math.max(1, vh));

    logoPx =
      vw < 640
        ? Math.min(vw * 0.42, 176)
        : vw < 1024
          ? Math.min(vw * 0.24, 216)
          : Math.min(vw * 0.2, 260);
    logoWorldSize = (logoPx / Math.max(1, vh)) * visH;
    cb.onLogoMetric?.(logoPx);

    glowProgram.uniforms["uLogoSize"]!.value = logoWorldSize * 2.1;
    logoProgram.uniforms["uLogoSize"]!.value = logoWorldSize;
    if (particleProgram) {
      particleProgram.uniforms["uLogoSize"]!.value = logoWorldSize;
      particleProgram.uniforms["uVisSize"]!.value = [visW, visH];
      particleProgram.uniforms["uBlastRadius"]!.value =
        Math.hypot(visW, visH) * 0.5 * cfg.explosion.radiusDiagMul;
      particleProgram.uniforms["uPixelRatio"]!.value = dpr;
      particleProgram.uniforms["uRepelRadius"]!.value =
        (cfg.pointer.repelRadiusPx / Math.max(1, vh)) * visH;
    }

    // Position decorative sprites proportionally to live viewport bounds
    // Keep lower dots away from subtitle copy on narrow mobile screens (< 640px)
    const offAttr = decorBuilt.geo.attributes["aOffset"];
    const offData = offAttr?.data;
    if (offAttr && offData instanceof Float32Array) {
      const mobile = vw < 640;
      decorBuilt.items.forEach((it, idx) => {
        let ox = it.ox;
        let oy = it.oy;
        if (mobile && oy < -0.4 && oy > -0.7) {
          oy = -0.82;
          ox = it.ox < 0 ? -0.78 : 0.78;
        }
        for (let c = 0; c < 4; c += 1) {
          const v = idx * 4 + c;
          offData[v * 3] = ox * (visW * 0.48);
          offData[v * 3 + 1] = oy * (visH * 0.42);
          offData[v * 3 + 2] = it.oz;
        }
      });
      offAttr.needsUpdate = true;
    }

    layoutFloatingAnchors();
  };

  /**
   * Computes perspective-accurate resting floating anchors behind the logo (z < 0).
   * Mathematically clamps every word inside viewport margins accounting for drift amplitude
   * so no word is ever clipped at rest (e.g. on 390px, 690px, or 1440px screens).
   */
  const layoutFloatingAnchors = () => {
    if (wordSlots.length === 0) return;
    const isNarrow = vw < 768;
    const anchors = isNarrow ? MOBILE_FLOAT_ANCHORS : DESKTOP_FLOAT_ANCHORS;
    const targetVisible = isNarrow
      ? Math.min(cfg.spiral.floating.mobileVisibleCount, anchors.length, wordSlots.length)
      : Math.min(anchors.length, wordSlots.length);

    // Order visible slots so all 6 unique words appear first (prioritizing strand 0 / solid+outline contrast)
    const sortedIndices = wordSlots
      .map((_, idx) => idx)
      .sort((a, b) => {
        const sa = wordSlots[a]!;
        const sb = wordSlots[b]!;
        if (sa.wordIndex !== sb.wordIndex) return sa.wordIndex - sb.wordIndex;
        return sa.strandIndex - sb.strandIndex;
      });

    const visibleMap = new Map<number, number>();
    for (let rank = 0; rank < targetVisible; rank += 1) {
      const slotIdx = sortedIndices[rank];
      if (slotIdx !== undefined) visibleMap.set(slotIdx, rank);
    }

    const baseRestScreenH = (vw < 640 ? 0.036 : isNarrow ? 0.038 : 0.044) * visH;
    const rng = mulberry32(0x9a37b1);
    const opMin = cfg.spiral.floating.opacityMin;
    const opMax = cfg.spiral.floating.opacityMax;

    // Safe vertical bounds (clear of top Nav pill & bottom scroll cue)
    const maxNavNy = isNarrow ? 0.72 : 0.68;
    const cueTopNy = -0.78;
    const cueHalfNx = isNarrow ? 0.36 : 0.24;

    wordSlots.forEach((slot, idx) => {
      const floatRank = visibleMap.get(idx);
      const anchor =
        floatRank !== undefined
          ? anchors[floatRank % anchors.length]!
          : anchors[idx % anchors.length]!;
      const [nx, ny, zRest] = anchor;
      const perspScale = (camZ - zRest) / camZ;
      const halfWAtZ = visW * 0.5 * perspScale;
      const halfHAtZ = visH * 0.5 * perspScale;

      let wordH = baseRestScreenH * perspScale * (0.86 + slot.strand.wordScale * 0.14);
      let wordW = wordH * slot.aspect;
      // Ensure wide words like PERFORM / REPEAT never exceed safe mobile band width
      const maxWordW = halfWAtZ * (isNarrow ? 0.78 : 0.52);
      if (wordW > maxWordW) {
        const shrink = maxWordW / Math.max(0.01, wordW);
        wordW *= shrink;
        wordH *= shrink;
      }

      const driftX = (0.016 + rng() * 0.014) * halfWAtZ;
      const driftY = (0.02 + rng() * 0.018) * halfHAtZ;
      const driftZ = 0.05 + rng() * 0.05;

      const marginX = halfWAtZ * 0.095;
      const marginY = halfHAtZ * 0.08;
      const maxCx = Math.max(0, halfWAtZ - wordW * 0.5 - marginX - driftX);
      const maxCy = Math.max(0, halfHAtZ - wordH * 0.5 - marginY - driftY);

      let cx = clamp(nx * halfWAtZ, -maxCx, maxCx);
      let cy = clamp(Math.min(ny, maxNavNy) * halfHAtZ, -maxCy, maxCy);

      // Push clear of scroll cue box at bottom-center
      if (cy < cueTopNy * halfHAtZ && Math.abs(cx) < cueHalfNx * halfWAtZ + wordW * 0.5) {
        cx = cx < 0 ? Math.max(-maxCx, -(cueHalfNx * halfWAtZ + wordW * 0.5 + 0.04)) : Math.min(maxCx, cueHalfNx * halfWAtZ + wordW * 0.5 + 0.04);
      }

      // Push clear of centered logo disk (z-buffer already keeps words behind logo, this avoids occlusion too)
      const logoClearR = logoWorldSize * 0.62 * perspScale;
      const dist = Math.hypot(cx, cy);
      if (dist < logoClearR) {
        const pushAngle = Math.atan2(cy || 1, cx || 0.2);
        cx = clamp(Math.cos(pushAngle) * logoClearR, -maxCx, maxCx);
        cy = clamp(Math.sin(pushAngle) * logoClearR, -maxCy, maxCy);
      }

      // Curved Bezier swoop outward around the logo center during wrap
      const outLen = Math.hypot(cx, cy) || 1;
      const perpX = -cy / outLen;
      const perpY = cx / outLen;
      const sideSign = idx % 2 === 0 ? 1 : -1;
      const arcBoost = logoWorldSize * (isNarrow ? 0.34 : 0.44);

      slot.floatZ = zRest;
      slot.floatPos = [cx, cy, zRest];
      slot.floatSize = [wordW, wordH];
      slot.driftAmp = [driftX, driftY, driftZ];
      slot.arcOffset = [perpX * arcBoost * sideSign, perpY * arcBoost * sideSign, 0.42];
      slot.floatRank = floatRank ?? -1;
      if (floatRank !== undefined && cfg.spiral.floating.enabled) {
        // Deeper words subtly dimmer inside [opacityMin..opacityMax]; boost thin outline strokes for mobile legibility
        const depthNorm = clamp((zRest + 1.8) / 0.85, 0, 1);
        const baseOp = opMin + (opMax - opMin) * (0.3 + 0.7 * depthNorm);
        slot.floatOpacity = slot.variant === "outline" ? Math.min(0.95, baseOp + 0.2) : baseOp;
      } else {
        slot.floatOpacity = 0;
      }

      const u = slot.program.uniforms;
      u["uFloatPos"]!.value = slot.floatPos;
      u["uFloatSize"]!.value = slot.floatSize;
      u["uDriftAmp"]!.value = slot.driftAmp;
      u["uDriftLoopSec"]!.value = cfg.spiral.floating.driftLoopSec;
      u["uArcOffset"]!.value = slot.arcOffset;
      u["uFloatOpacity"]!.value = slot.floatOpacity;
    });
  };

  // Lightweight scattered dust cloud rendered immediately (<500ms) while logo fetch/sampling finishes
  function buildInstantDustCloud(forTier: Scene1Tier) {
    const dustCount = Math.max(800, cfg.tiers[forTier].dustParticles || 1200);
    const targets = new Float32Array(dustCount * 3);
    const origins = new Float32Array(dustCount * 3);
    const colors = new Float32Array(dustCount * 3);
    const accents = new Float32Array(dustCount * 3);
    const seeds = new Float32Array(dustCount * 4);
    const dirs = new Float32Array(dustCount * 3);
    const rng = mulberry32(0x5eed1);

    const pal = [
      hexToRgbVec(cfg.palette.cyan),
      hexToRgbVec(cfg.palette.pink),
      hexToRgbVec(cfg.palette.purple),
      hexToRgbVec(cfg.palette.white),
    ];

    for (let j = 0; j < dustCount; j += 1) {
      const i3 = j * 3;
      const i4 = j * 4;
      const u = rng() * 2 - 1;
      const phi = rng() * Math.PI * 2;
      const r = 0.25 + rng() * Math.max(visW, visH) * 0.55;
      targets[i3] = Math.cos(phi) * r * (0.7 + rng() * 0.4);
      targets[i3 + 1] = u * visH * 0.54;
      targets[i3 + 2] = (rng() * 2 - 1) * 1.8;
      origins[i3] = targets[i3]!;
      origins[i3 + 1] = targets[i3 + 1]!;
      origins[i3 + 2] = targets[i3 + 2]!;
      const c = pal[j % pal.length]!;
      colors[i3] = c[0];
      colors[i3 + 1] = c[1];
      colors[i3 + 2] = c[2];
      accents[i3] = c[0];
      accents[i3 + 1] = c[1];
      accents[i3 + 2] = c[2];
      dirs[i3] = rng() * 2 - 1;
      dirs[i3 + 1] = rng() * 2 - 1;
      dirs[i3 + 2] = rng() * 2 - 1;
      seeds[i4] = 0.5 + rng() * 0.5;
      seeds[i4 + 1] = 0.3 + rng() * 0.7;
      seeds[i4 + 2] = rng();
      seeds[i4 + 3] = 2.0; // ambient dust marker — visible immediately
    }

    if (particleMesh) {
      particleMesh.setParent(null);
      particleGeo?.remove();
    }
    particleGeo = new Geometry(gl, {
      aTarget: { size: 3, data: targets },
      aOrigin: { size: 3, data: origins },
      aColor: { size: 3, data: colors },
      aAccent: { size: 3, data: accents },
      aSeed: { size: 4, data: seeds },
      aDir: { size: 3, data: dirs },
    });
    particleProgram = new Program(gl, {
      vertex: PARTICLE_VERT,
      fragment: PARTICLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: 0.7 }, // makes ambient dust visible immediately before logo arrives
        uHoldPulse: { value: 0 },
        uSettlePulse: { value: 0 },
        uProgress: { value: 0 },
        uExplode: { value: 0 },
        uEasePow: { value: cfg.explosion.easePow },
        uCrackFrac: { value: cfg.explosion.crackFraction },
        uAlphaFadeStart: { value: cfg.explosion.alphaFadeStart },
        uPostFade: { value: 1 },
        uRestEnd: { value: cfg.timeline.restEnd },
        uBlastRadius: { value: Math.hypot(visW, visH) * 0.5 * cfg.explosion.radiusDiagMul },
        uLogoFade: { value: 0 },
        uLogoSize: { value: logoWorldSize },
        uVisSize: { value: [visW, visH] },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, cfg.tiers[forTier].maxDpr) },
        uPointer: { value: [0, 0] },
        uPointerActive: { value: 0 },
        uRepelRadius: { value: (cfg.pointer.repelRadiusPx / Math.max(1, vh)) * visH },
        uRepelStrength: { value: cfg.pointer.repelStrength },
        uSpiralFocus: { value: 0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    particleProgram.setBlendFunc(gl.ONE, gl.ONE);
    particleMesh = new Mesh(gl, {
      mode: gl.POINTS,
      geometry: particleGeo,
      program: particleProgram,
    });
    particleMesh.renderOrder = 4;
    particleMesh.setParent(scene);
  }

  async function buildParticleCloud(forTier: Scene1Tier) {
    const tierCfg = cfg.tiers[forTier];
    if (tierCfg.logoParticles <= 0) {
      cb.onFallback?.("tier-fallback");
      return;
    }

    const sampled = await loadAndSampleLogo(
      activeLogoUrl,
      tierCfg.logoParticles,
      cfg.fallbackRasterLogo,
      cfg.fallbackSvgLogo,
    );
    if (disposed) return;

    try {
      performance.mark("scene1:logo-sampled");
    } catch {
      // ignore
    }

    if (logoTexture && logoTexture.image !== sampled.image) {
      if (logoTexture.texture) gl.deleteTexture(logoTexture.texture);
      logoTexture = null;
    }
    if (!logoTexture) {
      logoTexture = new Texture(gl, {
        image: sampled.image,
        generateMipmaps: true,
        minFilter: gl.LINEAR_MIPMAP_LINEAR,
        magFilter: gl.LINEAR,
      });
      texturesToDispose.push(logoTexture);
      logoProgram.uniforms["tMap"]!.value = logoTexture;
    }

    const textSample = lastTextSnapshot
      ? sampleHeroTextSnapshot(lastTextSnapshot, tierCfg.textParticles)
      : { normPositions: new Float32Array(0), colors: new Float32Array(0), count: 0 };
    const orbitBurstCount =
      cfg.flags.wordsEnabled || cfg.flags.shapesEnabled ? tierCfg.orbitBurstParticles : 0;
    const dustCount = cfg.flags.airDustEnabled ? tierCfg.dustParticles : 0;
    const total = sampled.count + dustCount + textSample.count + orbitBurstCount;
    const targets = new Float32Array(total * 3);
    const origins = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const accents = new Float32Array(total * 3);
    const seeds = new Float32Array(total * 4);
    const dirs = new Float32Array(total * 3);
    const rng = mulberry32(0x1f2e3d);

    // Burst palette sourced exclusively from GENZONE headline gradient stops
    const burstPalette = [
      hexToRgbVec(cfg.palette.cyan),
      hexToRgbVec(cfg.palette.violet),
      hexToRgbVec(cfg.palette.pink),
      hexToRgbVec(cfg.palette.orange),
      hexToRgbVec(cfg.palette.yellow),
    ];

    const spiralPalette = burstPalette;

    // Logo particles
    for (let i = 0; i < sampled.count; i += 1) {
      const i3 = i * 3;
      const i4 = i * 4;
      targets[i3] = sampled.positions[i3]!;
      targets[i3 + 1] = sampled.positions[i3 + 1]!;
      targets[i3 + 2] = sampled.positions[i3 + 2]!;

      colors[i3] = sampled.colors[i3]!;
      colors[i3 + 1] = sampled.colors[i3 + 1]!;
      colors[i3 + 2] = sampled.colors[i3 + 2]!;

      const accent = burstPalette[i % burstPalette.length]!;
      accents[i3] = accent[0];
      accents[i3 + 1] = accent[1];
      accents[i3 + 2] = accent[2];

      // Origin distributed across spherical shell and viewport edges
      const fromEdge = rng() < 0.45;
      if (fromEdge) {
        const edge = Math.floor(rng() * 4);
        const spanX = visW * 0.62;
        const spanY = visH * 0.62;
        origins[i3] =
          edge === 0 ? -spanX : edge === 1 ? spanX : (rng() * 2 - 1) * spanX;
        origins[i3 + 1] =
          edge === 2 ? spanY : edge === 3 ? -spanY : (rng() * 2 - 1) * spanY;
        origins[i3 + 2] = (rng() * 2 - 1) * 2.2;
      } else {
        const u = rng() * 2 - 1;
        const phi = rng() * Math.PI * 2;
        const sq = Math.sqrt(Math.max(0, 1 - u * u));
        const shellR = 2.1 + rng() * 2.4;
        origins[i3] = sq * Math.cos(phi) * shellR;
        origins[i3 + 1] = u * shellR * 0.78;
        origins[i3 + 2] = sq * Math.sin(phi) * shellR;
      }

      const dLen = Math.hypot(
        sampled.positions[i3]!,
        sampled.positions[i3 + 1]!,
        sampled.positions[i3 + 2]! + 0.01,
      );
      dirs[i3] = sampled.positions[i3]! / Math.max(0.001, dLen);
      dirs[i3 + 1] = sampled.positions[i3 + 1]! / Math.max(0.001, dLen);
      dirs[i3 + 2] = (rng() - 0.35) * 0.9;

      seeds[i4] = rng(); // delay offset [0..1]
      seeds[i4 + 1] = rng(); // size seed [0..1]
      seeds[i4 + 2] = rng(); // twinkle phase [0..1]
      // Mark ~20% of logo particles as persistent edge dust
      seeds[i4 + 3] = rng() < cfg.assembly.edgeDustRatio ? 0.1 : 0.6;
    }

    // Ambient atmospheric dust particles (gated off by default behind SCENE1_AIR_DUST_ENABLED)
    for (let j = 0; j < dustCount; j += 1) {
      const i = sampled.count + j;
      const i3 = i * 3;
      const i4 = i * 4;
      targets[i3] = (rng() * 2 - 1) * visW * 0.62;
      targets[i3 + 1] = (rng() * 2 - 1) * visH * 0.58;
      targets[i3 + 2] = (rng() * 2 - 1) * 1.9;
      origins[i3] = targets[i3]!;
      origins[i3 + 1] = targets[i3 + 1]!;
      origins[i3 + 2] = targets[i3 + 2]!;

      const accent = paletteRgb[j % paletteRgb.length]!;
      colors[i3] = accent[0];
      colors[i3 + 1] = accent[1];
      colors[i3 + 2] = accent[2];
      accents[i3] = accent[0];
      accents[i3 + 1] = accent[1];
      accents[i3 + 2] = accent[2];

      dirs[i3] = rng() * 2 - 1;
      dirs[i3 + 1] = rng() * 2 - 1;
      dirs[i3 + 2] = rng() * 2 - 1;

      seeds[i4] = rng();
      seeds[i4 + 1] = rng();
      seeds[i4 + 2] = rng();
      seeds[i4 + 3] = 2.0; // ambient dust marker
    }

    // DOM text snapshot particles (role = 3.0) — align pixel-for-pixel with h1 + subtitle at uExplode = 0
    const textOffset = sampled.count + dustCount;
    for (let j = 0; j < textSample.count; j += 1) {
      const i = textOffset + j;
      const i3 = i * 3;
      const i4 = i * 4;
      const j3 = j * 3;
      const nx = textSample.normPositions[j3]!;
      const ny = textSample.normPositions[j3 + 1]!;
      targets[i3] = nx;
      targets[i3 + 1] = ny;
      targets[i3 + 2] = textSample.normPositions[j3 + 2]!;
      origins[i3] = targets[i3]!;
      origins[i3 + 1] = targets[i3 + 1]!;
      origins[i3 + 2] = targets[i3 + 2]!;

      colors[i3] = textSample.colors[j3]!;
      colors[i3 + 1] = textSample.colors[j3 + 1]!;
      colors[i3 + 2] = textSample.colors[j3 + 2]!;

      const accent = burstPalette[j % burstPalette.length]!;
      accents[i3] = accent[0];
      accents[i3 + 1] = accent[1];
      accents[i3 + 2] = accent[2];

      const dLen = Math.hypot(nx, ny, 0.08);
      dirs[i3] = (nx / dLen) + (rng() - 0.5) * 0.35;
      dirs[i3 + 1] = (ny / dLen) - 0.1 + (rng() - 0.5) * 0.35;
      dirs[i3 + 2] = (rng() - 0.25) * 0.9;

      seeds[i4] = rng();
      seeds[i4 + 1] = rng();
      seeds[i4 + 2] = rng();
      seeds[i4 + 3] = 3.0;
    }

    // Orbit ribbon & decorative shape shatter burst particles (role = 4.0)
    const burstOffset = textOffset + textSample.count;
    const baseSpiralRInit = Math.max(
      logoWorldSize * 1.18,
      vw < 640 ? visW * 0.42 : Math.min(visW * 0.3, visH * 0.52),
    );
    const activeStrands = cfg.spiral.strands.slice(0, Math.min(tierCfg.strands, cfg.spiral.strands.length));
    for (let j = 0; j < orbitBurstCount; j += 1) {
      const i = burstOffset + j;
      const i3 = i * 3;
      const i4 = i * 4;
      const useDecor = j >= Math.floor(orbitBurstCount * 0.8) && decorBuilt.items.length > 0;
      let px = 0;
      let py = 0;
      let pz = 0;
      if (useDecor) {
        const it = decorBuilt.items[j % decorBuilt.items.length]!;
        const oy = vw < 640 && it.oy < -0.4 && it.oy > -0.7 ? -0.82 : it.oy;
        const ox = vw < 640 && it.oy < -0.4 && it.oy > -0.7 ? (it.ox < 0 ? -0.78 : 0.78) : it.ox;
        px = ox * (visW * 0.48) + (rng() - 0.5) * 0.18;
        py = oy * (visH * 0.42) + (rng() - 0.5) * 0.18;
        pz = it.oz + (rng() - 0.5) * 0.12;
      } else {
        const st = activeStrands[j % Math.max(1, activeStrands.length)] ?? cfg.spiral.strands[0]!;
        const ang = rng() * Math.PI * 2;
        const r = baseSpiralRInit * st.radiusMul * (0.94 + rng() * 0.12);
        const rawX = Math.sin(ang) * r;
        const rawZ = Math.cos(ang) * r;
        const rawY = st.yOffset * logoWorldSize + (rng() - 0.5) * 0.28;
        const tx = (st.tiltXDeg * Math.PI) / 180;
        const tz = (st.tiltZDeg * Math.PI) / 180;
        const y1 = rawY * Math.cos(tx) + rawZ * Math.sin(tx);
        const z1 = -rawY * Math.sin(tx) + rawZ * Math.cos(tx);
        px = rawX * Math.cos(tz) - y1 * Math.sin(tz);
        py = rawX * Math.sin(tz) + y1 * Math.cos(tz);
        pz = z1;
      }

      targets[i3] = px;
      targets[i3 + 1] = py;
      targets[i3 + 2] = pz;
      origins[i3] = px;
      origins[i3 + 1] = py;
      origins[i3 + 2] = pz;

      const spCol = spiralPalette[j % spiralPalette.length]!;
      colors[i3] = spCol[0];
      colors[i3 + 1] = spCol[1];
      colors[i3 + 2] = spCol[2];
      const accent = burstPalette[j % burstPalette.length]!;
      accents[i3] = accent[0];
      accents[i3 + 1] = accent[1];
      accents[i3 + 2] = accent[2];

      const dLen = Math.hypot(px, py, pz + 0.05);
      dirs[i3] = px / Math.max(0.01, dLen) + (rng() - 0.5) * 0.3;
      dirs[i3 + 1] = py / Math.max(0.01, dLen) + (rng() - 0.5) * 0.3;
      dirs[i3 + 2] = pz / Math.max(0.01, dLen) * 0.55 + (rng() - 0.3) * 0.7;

      seeds[i4] = rng();
      seeds[i4 + 1] = rng();
      seeds[i4 + 2] = rng();
      seeds[i4 + 3] = 4.0;
    }

    // Tear down previous cloud if rebuilding after tier auto-downgrade
    if (particleMesh) {
      particleMesh.setParent(null);
      particleGeo?.remove();
    }

    particleGeo = new Geometry(gl, {
      aTarget: { size: 3, data: targets },
      aOrigin: { size: 3, data: origins },
      aColor: { size: 3, data: colors },
      aAccent: { size: 3, data: accents },
      aSeed: { size: 4, data: seeds },
      aDir: { size: 3, data: dirs },
    });

    particleProgram = new Program(gl, {
      vertex: PARTICLE_VERT,
      fragment: PARTICLE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: options.skipInitialAssembly ? 1 : 0 },
        uHoldPulse: { value: 0 },
        uSettlePulse: { value: 0 },
        uProgress: { value: 0 },
        uExplode: { value: 0 },
        uEasePow: { value: cfg.explosion.easePow },
        uCrackFrac: { value: cfg.explosion.crackFraction },
        uAlphaFadeStart: { value: cfg.explosion.alphaFadeStart },
        uPostFade: { value: 1 },
        uRestEnd: { value: cfg.timeline.restEnd },
        uBlastRadius: { value: Math.hypot(visW, visH) * 0.5 * cfg.explosion.radiusDiagMul },
        uLogoFade: { value: options.skipInitialAssembly ? 1 : 0 },
        uLogoSize: { value: logoWorldSize },
        uVisSize: { value: [visW, visH] },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, tierCfg.maxDpr) },
        uPointer: { value: [0, 0] },
        uPointerActive: { value: 0 },
        uRepelRadius: { value: (cfg.pointer.repelRadiusPx / Math.max(1, vh)) * visH },
        uRepelStrength: { value: cfg.pointer.repelStrength },
        uSpiralFocus: { value: 0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    particleProgram.setBlendFunc(gl.ONE, gl.ONE);

    particleMesh = new Mesh(gl, {
      mode: gl.POINTS,
      geometry: particleGeo,
      program: particleProgram,
    });
    particleMesh.renderOrder = 4;
    particleMesh.setParent(scene);
    logoBuffersReady = true;
    try {
      performance.mark("scene1:buffers-ready");
    } catch {
      // ignore
    }
  }

  function clearWordMeshes() {
    for (const slot of wordSlots) {
      slot.mesh.setParent(null);
    }
    wordSlots = [];
    for (const entry of wordEntries) {
      if (entry.texture.texture) {
        gl.deleteTexture(entry.texture.texture);
      }
    }
    wordEntries = [];
  }

  async function rebuildWordSpiral(rawWords: string[]) {
    if (!cfg.flags.wordsEnabled) {
      clearWordMeshes();
      return;
    }
    const words =
      rawWords.length > 0 ? rawWords : await fetchUniqueMarqueeWords(cfg.spiral.defaultWords);
    if (disposed) return;

    const bank = await buildWordTextureBank(gl, words);
    if (disposed) {
      bank.forEach((b) => b.texture.texture && gl.deleteTexture(b.texture.texture));
      return;
    }

    clearWordMeshes();
    wordEntries = bank;

    const strandCount = Math.min(cfg.tiers[tier].strands, cfg.spiral.strands.length);
    const uniqueCount = Math.max(1, words.length);

    for (let sIdx = 0; sIdx < strandCount; sIdx += 1) {
      const strand = cfg.spiral.strands[sIdx]!;
      for (let wIdx = 0; wIdx < uniqueCount; wIdx += 1) {
        // Alternate solid & outline variants across words AND strands so both variants always appear
        const wantOutline = strand.preferOutline ? wIdx % 2 === 0 : wIdx % 2 === 1;
        const entry =
          bank[wIdx * 2 + (wantOutline ? 1 : 0)] ?? bank[wIdx % bank.length]!;

        const program = new Program(gl, {
          vertex: WORD_SPIRAL_VERT,
          fragment: WORD_SPIRAL_FRAG,
          uniforms: {
            tMap: { value: entry.texture },
            uRadius: { value: 1.5 },
            uArcRad: { value: 0.7 },
            uPitch: { value: 0.08 },
            uBaseAngle: { value: 0 },
            uYOffset: { value: 0 },
            uTiltX: { value: (strand.tiltXDeg * Math.PI) / 180 },
            uTiltZ: { value: (strand.tiltZDeg * Math.PI) / 180 },
            uWordHeight: { value: 0.24 },
            uFloatPos: { value: [0, 0, -1.2] },
            uFloatSize: { value: [0.4, 0.1] },
            uDriftAmp: { value: [0.02, 0.02, 0.05] },
            uDriftLoopSec: { value: cfg.spiral.floating.driftLoopSec },
            uParallax: { value: [0, 0] },
            uArcOffset: { value: [0, 0.3, 0.3] },
            uWrap: { value: 0 },
            uFloatReveal: { value: 0 },
            uFloatOpacity: { value: 0 },
            uExplode: { value: 0 },
            uTime: { value: 0 },
            uPhase: { value: sIdx * 1.7 + wIdx * 0.9 },
            uDim: { value: 1 },
          },
          transparent: true,
          depthTest: true,
          depthWrite: false,
          cullFace: false,
        });

        if (!checkProgram(program)) {
          cb.onFallback?.("word-shader-compile-failed");
          return;
        }
        // Standard premultiplied Porter-Duff Over matches Renderer({ alpha: true }) compositing
        program.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const mesh = new Mesh(gl, { geometry: ribbonGeo, program });
        mesh.renderOrder = 2;
        mesh.setParent(scene);
        wordSlots.push({
          mesh,
          program,
          strandIndex: sIdx,
          strand,
          wordIndex: wIdx,
          wordsOnStrand: uniqueCount,
          variant: entry.variant,
          aspect: entry.aspect,
          phase: sIdx * 1.7 + wIdx * 0.9,
          slotRank: wordSlots.length,
          floatRank: -1,
          floatOpacity: 0,
          floatZ: -1.2,
          floatPos: [0, 0, -1.2],
          floatSize: [0.4, 0.1],
          driftAmp: [0.02, 0.02, 0.05],
          arcOffset: [0, 0.3, 0.3],
        });
      }
    }

    layoutFloatingAnchors();
  }

  // Runtime animation state
  let rafId = 0;
  let lastNow = 0;
  let startTime = 0;
  let firstFrameRendered = false;
  let firstLogoFrameRendered = false;
  let inView = true;
  let contextLost = false;
  let targetProgress = 0;
  let smoothProgress = 0;
  let assemble = options.skipInitialAssembly ? 1 : 0;
  // CRITICAL FIX: assembleStart MUST be 0 when playing the assembly (was inverted to 1!)
  let assembleStart = options.skipInitialAssembly ? 1 : 0;
  const assembleTarget = 1;
  let assembleDurMs = options.skipInitialAssembly ? 1 : Math.max(1, options.assemblyDurationMs);
  let assembleElapsedMs = options.skipInitialAssembly ? 1 : 0;
  let assemblyFired = options.skipInitialAssembly;
  let logoFadeElapsed = options.skipInitialAssembly ? cfg.assembly.logoCrossfadeMs : 0;
  let floatFadeElapsed = options.skipInitialAssembly ? 10_000 : 0;
  let holdPulseElapsed = -1;
  let pointerTarget: [number, number] = [0, 0];
  const pointerCur: [number, number] = [0, 0];
  let pointerActive = 0;

  // Continuous frame-time monitor (>22ms for 20 consecutive frames permanently steps down once per session)
  let slowFrameStreak = 0;
  let downgradeLevel = sessionTunnelLowDetail ? 2 : 0;
  let rebuildingTier = false;
  let lastRenderNow = 0;
  let lastActivityAt = performance.now();

  const applySessionDowngrade = () => {
    // Only trim subtle noise / mobile DPR on sustained slow frames — never strip desktop tier, murals, spotlights, or floor reflections mid-view
    if (downgradeLevel === 0) {
      downgradeLevel = 1;
      if (tier === "mobile") {
        sessionLockedMobileDprCap = 1.0;
        updateViewportMetrics();
      }
      sessionTunnelLowDetail = true;
      tunnel?.setLowDetail(true);
    } else if (downgradeLevel === 1) {
      downgradeLevel = 2;
      if (tier === "mobile") {
        sessionLockedMobileDprCap = 1.0;
        updateViewportMetrics();
      }
      sessionTunnelLowDetail = true;
      tunnel?.setLowDetail(true);
    }
  };

  const ensureLoopRunning = () => {
    if (disposed || rafId !== 0 || contextLost || document.hidden) return;
    const tb = tunnelBridge.state;
    const tunnelOnScreen = tb.mounted && tb.inView;
    if (!inView && !tunnelOnScreen) return;
    lastNow = 0;
    rafId = requestAnimationFrame(tick);
  };
  tunnelBridge.state.onWake = ensureLoopRunning;

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    cb.onFallback?.("webglcontextlost");
  };
  const handleContextRestored = () => {
    contextLost = false;
    lastNow = 0;
    ensureLoopRunning();
  };
  const handleVisibility = () => {
    if (!document.hidden) {
      lastNow = 0;
      lastActivityAt = performance.now();
      ensureLoopRunning();
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };
  canvas.addEventListener("webglcontextlost", handleContextLost);
  canvas.addEventListener("webglcontextrestored", handleContextRestored);
  document.addEventListener("visibilitychange", handleVisibility);

  let posterDoneTimer: ReturnType<typeof setTimeout> | null = null;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSizedW = 0;
  let lastSizedH = 0;

  const scheduleViewportUpdate = (force = false) => {
    const nextW = container.clientWidth || window.innerWidth || 1440;
    const nextH = container.clientHeight || window.innerHeight || 900;
    // Ignore mobile browser URL-bar height-only jitters (< 16% height change with unchanged width)
    if (
      !force &&
      lastSizedW > 0 &&
      nextW < 768 &&
      Math.abs(nextW - lastSizedW) < 4 &&
      Math.abs(nextH - lastSizedH) < lastSizedH * 0.16
    ) {
      return;
    }
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      updateViewportMetrics();
      lastSizedW = vw;
      lastSizedH = vh;
    }, 120);
  };

  const onResize = () => scheduleViewportUpdate(false);
  window.addEventListener("resize", onResize);
  const resizeObserver =
    typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => scheduleViewportUpdate(false)) : null;
  resizeObserver?.observe(container);

  const checkProgram = (p: Program) => Boolean(p.uniformLocations);

  const noopHandle: Scene1EngineHandle = {
    setProgress: () => {},
    setPointer: () => {},
    setWords: () => {},
    setLogoUrl: () => {},
    setTextSnapshot: () => {},
    skipAssembly: () => {},
    setInView: () => {},
    dispose: () => {},
  };

  if (!checkProgram(glowProgram) || !checkProgram(logoProgram) || !checkProgram(decorProgram)) {
    cb.onFallback?.("shader-compile-failed");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return noopHandle;
  }

  updateViewportMetrics();
  lastSizedW = vw;
  lastSizedH = vh;

  // Render live architectural corridor IMMEDIATELY (no instant air dust dots when SCENE1_AIR_DUST_ENABLED is false)
  if (!options.skipInitialAssembly && cfg.flags.airDustEnabled) {
    buildInstantDustCloud(tier);
  }

  const tick = (now: number) => {
    rafId = 0;
    if (disposed || contextLost || document.hidden) {
      lastNow = 0;
      return;
    }

    // Pause clock & stop rAF completely when NEITHER hero NOR tunnel is on-screen
    const tb = tunnelBridge.state;
    const tunnelOnScreen = tb.mounted && tb.inView;
    if (!inView && !tunnelOnScreen) {
      lastNow = 0;
      if (canvas.style.visibility !== "hidden") canvas.style.visibility = "hidden";
      return;
    }

    rafId = requestAnimationFrame(tick);

    // Establish t0 strictly on the FIRST rendered frame (delta = 0 on frame 1 -> scattered particles!)
    let rawDtMs = 0;
    if (lastNow === 0) {
      lastNow = now;
      if (startTime === 0) startTime = now;
    } else {
      rawDtMs = Math.max(0, now - lastNow);
      lastNow = now;
    }

    // Strictly clamp every frame delta to 50ms (no wall-clock jumps!)
    const clampedDtMs = Math.min(50, rawDtMs);
    const dtSec = Math.max(0.001, clampedDtMs / 1000);
    const tSec = (now - startTime) / 1000;

    // Snappy scroll progress follow so touch swipes & flicks feel immediate
    smoothProgress += (targetProgress - smoothProgress) * (1 - Math.exp(-dtSec * 22));

    // In mobile flat mode, single rAF smooths tunnel progress & updates visible card transforms without extra rAF loops
    const isMobileCanvas = tier === "mobile" || isCoarseMobile || vw < 768;
    if (tb.mobileFlat && tb.mounted) {
      if (Math.abs(tb.targetP - tb.p) > 0.35 || !firstFrameRendered) {
        tb.p = tb.targetP;
      } else {
        tb.p += (tb.targetP - tb.p) * (1 - Math.exp(-dtSec * 22));
      }
      tb.active = tb.p > 0.002;
      tb.onMobileFrame?.(tb.p);
    }

    const activeAnimating =
      !assemblyFired ||
      holdPulseElapsed >= 0 ||
      Math.abs(targetProgress - smoothProgress) > 0.0004 ||
      (tb.mounted && Math.abs(tb.targetP - tb.p) > 0.0004) ||
      now - Math.max(lastActivityAt, tb.lastActivityMs) < 220;

    // Throttle mobile idle WebGL renders to <= 30 FPS while page is idle (never delays active scrolling)
    if (isMobileCanvas && !activeAnimating && firstFrameRendered && lastRenderNow > 0 && now - lastRenderNow < 33.3) {
      return;
    }
    lastRenderNow = now;

    // Lazy-load tunnel chunk strictly after hero intro completes (or user scrolls near reveal)
    if (!posterMode && (assemblyFired || smoothProgress >= cfg.timeline.explodeStart - 0.04 || tb.p > 0.01)) {
      triggerTunnelLoad();
    }

    const heroActive =
      inView &&
      !(smoothProgress >= 0.94 && targetProgress >= 0.94) &&
      !(tb.mounted && tb.p > 0.22);
    const tunnelActive = tunnelOnScreen && (tb.active || smoothProgress >= cfg.timeline.explodeStart - 0.01);

    // Dispose hero corridor & particle VRAM once tunnel owns the screen, and rebuild cleanly if scrolled back
    if (!heroActive && tunnelActive && tunnel && (tb.p > 0.24 || smoothProgress > 0.68)) {
      disposeHeroResources();
    } else if (heroActive && heroResourcesDisposed) {
      restoreHeroResourcesIfNeeded();
    }

    if (!heroActive && !tunnelActive) {
      if (!clearedAfterFade) {
        clearedAfterFade = true;
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      }
      if (canvas.style.visibility !== "hidden") canvas.style.visibility = "hidden";
      return;
    }
    if (canvas.style.visibility !== "visible") canvas.style.visibility = "visible";
    clearedAfterFade = false;

    // Also skip the expensive hero uniform update loop once hero particles have fully dispersed into tunnel dust
    let corridorFocus = 1;
    let corridorDolly = 0;
    let corridorFlare = 0;
    let corridorAlpha = 0;
    let pointerNormX = 0;
    let pointerNormY = 0;

    if (heroActive) {
      const explodeSpan = Math.max(0.01, cfg.timeline.explodeEnd - cfg.timeline.explodeStart);
      const rawExplodeT = clamp((smoothProgress - cfg.timeline.explodeStart) / explodeSpan, 0, 1);
      // Drive explosion strictly from hero timeline (0.12..0.55) so crossing revealStart never re-triggers a second burst
      const explodeT = rawExplodeT;
      // Dissolve all burst particles cleanly before Scene 2 tunnel opens so zero air specks remain in tunnel
      const postFade = 1 - smoothstep(cfg.timeline.revealStart - 0.12, cfg.timeline.revealStart + 0.04, smoothProgress);
      const settleSpan = Math.max(0.01, cfg.timeline.settleEnd - cfg.timeline.settleStart);
      const settleLocal = clamp((smoothProgress - cfg.timeline.settleStart) / settleSpan, 0, 1);
      const settlePulse =
        smoothProgress >= cfg.timeline.settleStart && smoothProgress <= cfg.timeline.explodeStart + 0.02
          ? Math.sin(
              clamp(
                (smoothProgress - cfg.timeline.settleStart) /
                  Math.max(0.01, cfg.timeline.explodeStart + 0.02 - cfg.timeline.settleStart),
                0,
                1,
              ) * Math.PI,
            )
          : 0;

      corridorFocus = options.skipInitialAssembly || posterMode ? 1 : smoothstep(0.12, 0.96, assemble);
      corridorDolly = clamp(settleLocal * 0.14 + explodeT * 0.86, 0, 1);
      corridorFlare = Math.sin(explodeT * Math.PI) * 0.85;
      // Keep Scene 1 corridor lit underneath while Scene 2 dissolves seamlessly over it (zero black dip!)
      corridorAlpha = 1;

      // Only advance the assembly clock once real logo particle buffers are uploaded
      // AND after the first logo frame has actually rendered at assemble = 0!
      if (!posterMode && logoBuffersReady && !options.skipInitialAssembly) {
        if (!firstLogoFrameRendered) {
          firstLogoFrameRendered = true;
          assemble = 0;
          assembleStart = 0;
          assembleElapsedMs = 0;
          try {
            performance.mark("scene1:t0-assembly-start");
          } catch {
            // ignore
          }
          cb.onFirstFrame?.();
        } else if (assemble < assembleTarget) {
          assembleElapsedMs += clampedDtMs;
          const frac = clamp(assembleElapsedMs / Math.max(1, assembleDurMs), 0, 1);
          assemble = assembleStart + (assembleTarget - assembleStart) * frac;
          if (assemble >= 0.999) {
            assemble = 1;
            if (!assemblyFired) {
              assemblyFired = true;
              holdPulseElapsed = 0;
              try {
                performance.mark("scene1:assembly-complete");
              } catch {
                // ignore
              }
              cb.onAssemblyComplete?.();
            }
          }
        }
      }

      // Crisp logo & soft glow fade in strictly AFTER particle assembly completes
      let revealAlpha = posterMode ? 0 : 0;
      if (!posterMode && assemblyFired) {
        logoFadeElapsed += clampedDtMs;
        revealAlpha = smoothstep(0, cfg.assembly.logoCrossfadeMs, logoFadeElapsed);
        if (cfg.flags.wordsEnabled && cfg.spiral.floating.enabled) {
          floatFadeElapsed += clampedDtMs;
        }
      }

      // Soft arrival pulse
      let holdPulse = 0;
      if (holdPulseElapsed >= 0 && holdPulseElapsed < 750) {
        holdPulseElapsed += clampedDtMs;
        holdPulse = Math.sin((holdPulseElapsed / 750) * Math.PI);
      }

      // Pointer smoothing
      pointerCur[0] += (pointerTarget[0] - pointerCur[0]) * (1 - Math.exp(-dtSec * 14));
      pointerCur[1] += (pointerTarget[1] - pointerCur[1]) * (1 - Math.exp(-dtSec * 14));
      const pWeight = pointerActive > 0 ? 1 : 0;
      pointerNormX = clamp(pointerCur[0] / Math.max(1, visW * 0.5), -1, 1) * pWeight;
      pointerNormY = clamp(pointerCur[1] / Math.max(1, visH * 0.5), -1, 1) * pWeight;

      const spiralSpan = Math.max(0.01, cfg.timeline.spiralEnd - cfg.timeline.spiralStart);
      const wrapGlobal = clamp((smoothProgress - cfg.timeline.spiralStart) / spiralSpan, 0, 1);

      if (particleProgram && !posterMode) {
        particleProgram.uniforms["uTime"]!.value = tSec;
        particleProgram.uniforms["uAssemble"]!.value = logoBuffersReady ? assemble : 0.7;
        particleProgram.uniforms["uHoldPulse"]!.value = holdPulse;
        particleProgram.uniforms["uSettlePulse"]!.value = settlePulse;
        particleProgram.uniforms["uProgress"]!.value = smoothProgress;
        particleProgram.uniforms["uExplode"]!.value = explodeT;
        particleProgram.uniforms["uPostFade"]!.value = postFade;
        particleProgram.uniforms["uRestEnd"]!.value = cfg.timeline.restEnd;
        particleProgram.uniforms["uLogoFade"]!.value = revealAlpha;
        particleProgram.uniforms["uPointer"]!.value = pointerCur;
        particleProgram.uniforms["uPointerActive"]!.value = pointerActive;
        particleProgram.uniforms["uSpiralFocus"]!.value = wrapGlobal;
      }

      const logoExplodeFade = 1 - smoothstep(0, 0.16, explodeT);
      logoProgram.uniforms["uAlpha"]!.value = posterMode ? 0 : revealAlpha * logoExplodeFade;
      logoProgram.uniforms["uHoldPulse"]!.value = holdPulse;
      logoProgram.uniforms["uSettlePulse"]!.value = settlePulse;
      glowProgram.uniforms["uAlpha"]!.value = posterMode
        ? 0
        : revealAlpha * (0.78 + 0.24 * holdPulse + 0.28 * settlePulse) * (1 - smoothstep(0, 0.35, explodeT));
      glowProgram.uniforms["uHoldPulse"]!.value = holdPulse;
      glowProgram.uniforms["uSettlePulse"]!.value = settlePulse;

      if (cfg.flags.shapesEnabled) {
        decorProgram.uniforms["uTime"]!.value = tSec;
        decorProgram.uniforms["uReveal"]!.value = revealAlpha;
        decorProgram.uniforms["uExplode"]!.value = explodeT;
        decorProgram.uniforms["uPointer"]!.value = pointerCur;
      }

      if (cfg.flags.wordsEnabled && wordSlots.length > 0) {
        const totalScrollRad = (cfg.spiral.totalScrollDeg * Math.PI) / 180;
        const idleRad = ((cfg.spiral.idleDriftDegPerSec * Math.PI) / 180) * tSec;
        const baseSpiralR = Math.max(
          logoWorldSize * 0.92,
          vw < 640 ? visW * 0.34 : Math.min(visW * 0.22, visH * 0.3),
        );
        const baseWordH = (vw < 640 ? 0.05 : 0.068) * visH;
        const wordDim = 1.0;
        const staggerMs = cfg.spiral.floating.staggerMs;
        const fadeInMs = cfg.spiral.floating.fadeInMs;
        const wrapStagger = cfg.spiral.floating.wrapStaggerFrac;
        const desktopParallax = vw >= 768 && pointerActive > 0;
        const pNormX = desktopParallax ? clamp(pointerCur[0] / Math.max(1, visW * 0.5), -1, 1) : 0;
        const pNormY = desktopParallax ? clamp(pointerCur[1] / Math.max(1, visH * 0.5), -1, 1) : 0;
        const slotDenom = Math.max(1, wordSlots.length - 1);

        for (let i = 0; i < wordSlots.length; i += 1) {
          const slot = wordSlots[i]!;
          const st = slot.strand;
          const radius = baseSpiralR * st.radiusMul;
          const wordH = baseWordH * st.wordScale;
          const wordWorldW = wordH * slot.aspect;
          const arcRad = Math.min(1.18, wordWorldW / Math.max(0.4, radius));

          const stepRad = (Math.PI * 2) / Math.max(1, slot.wordsOnStrand);
          const baseAngle =
            slot.wordIndex * stepRad +
            (st.phaseOffsetDeg * Math.PI) / 180 +
            idleRad * st.speedMul +
            wrapGlobal * totalScrollRad * st.speedMul;

          const delayNorm = (slot.slotRank / slotDenom) * wrapStagger;
          const localWrap = clamp((wrapGlobal - delayNorm) / Math.max(0.01, 1 - wrapStagger), 0, 1);
          const easeWrap = 1 - Math.pow(1 - localWrap, 3);

          const floatReveal =
            cfg.spiral.floating.enabled && slot.floatRank >= 0
              ? smoothstep(slot.floatRank * staggerMs, slot.floatRank * staggerMs + fadeInMs, floatFadeElapsed)
              : 0;

          const pScale = cfg.spiral.floating.pointerParallax * (1 + Math.abs(slot.floatZ) * 0.35) * (1 - easeWrap);
          const yWave = Math.sin(baseAngle + slot.strandIndex) * st.yAmplitude * logoWorldSize;
          const u = slot.program.uniforms;
          u["uRadius"]!.value = radius;
          u["uArcRad"]!.value = arcRad;
          u["uPitch"]!.value = st.yAmplitude * 0.38 * Math.cos(baseAngle);
          u["uBaseAngle"]!.value = baseAngle;
          u["uYOffset"]!.value = st.yOffset * logoWorldSize + yWave;
          u["uWordHeight"]!.value = wordH;
          u["uWrap"]!.value = easeWrap;
          u["uFloatReveal"]!.value = floatReveal;
          u["uParallax"]!.value = [pNormX * pScale, pNormY * pScale];
          u["uExplode"]!.value = explodeT;
          u["uTime"]!.value = tSec;
          u["uDim"]!.value = wordDim;
        }
      }
    }

    // Single shared WebGL2 frame (guaranteed full clear every frame, preserveDrawingBuffer: false):
    // Crossfade Scene 2 premultiplied directly over Scene 1 across revealStart-0.05..revealStart+0.08 so the background never dips to black.
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const tunnelIn =
      !posterMode && tunnelActive && tunnel !== null
        ? smoothstep(cfg.timeline.revealStart - 0.05, cfg.timeline.revealStart + 0.08, smoothProgress)
        : 0;
    const tunnelOut = 1 - smoothstep(0.91, 0.96, tb.p);
    const tunnelAlpha = tunnelIn * tunnelOut;
    const useScene2Tunnel = !posterMode && tunnelActive && tunnel !== null && tunnelAlpha > 0.004;
    const drawHeroCorridor =
      heroActive && corridor && cfg.corridor.enabled && corridorAlpha > 0.004 && (!useScene2Tunnel || tunnelIn < 0.995);

    if (drawHeroCorridor && corridor) {
      corridor.render(renderer, {
        vw,
        vh,
        tSec,
        dollyT: corridorDolly,
        breatheT: tSec,
        pointerNormX,
        pointerNormY,
        focus: corridorFocus,
        flare: corridorFlare,
        corridorAlpha,
        farScreenEnabled: cfg.flags.farScreenEnabled,
      });
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    if (useScene2Tunnel && tunnel) {
      tunnel.render(renderer, tb, tSec, tunnelAlpha, getEffectiveDpr());
      if (heroActive) {
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
    }
    if (heroActive && !posterMode && (!useScene2Tunnel || smoothProgress < cfg.timeline.revealStart + 0.05)) {
      renderer.render({ scene, camera, clear: false });
    }

    if (!firstFrameRendered) {
      firstFrameRendered = true;
      document.documentElement.setAttribute("data-scene1-canvas", "ready");
      if (!posterMode) {
        posterDoneTimer = setTimeout(() => {
          document.documentElement.setAttribute("data-scene1-poster", "done");
          window.dispatchEvent(new Event("gz:scene1-poster-done"));
        }, cfg.corridor.posterCrossfadeMs + 40);
      }
      try {
        performance.mark("scene1:first-rendered-frame");
      } catch {
        // ignore
      }
      if (options.skipInitialAssembly || posterMode) {
        cb.onFirstFrame?.();
      }
    }

    // Step down mobile shader noise & DPR cleanly if sustained frame time exceeds 22 ms (desktop keeps 42 ms margin)
    if (activeAnimating && rawDtMs > 0 && rawDtMs < 150) {
      const slowThresholdMs = isMobileCanvas ? 22 : 42;
      const slowStreakTarget = isMobileCanvas ? 8 : 35;
      if (rawDtMs > slowThresholdMs) {
        slowFrameStreak += 1;
        if (slowFrameStreak >= slowStreakTarget && downgradeLevel < 2) {
          slowFrameStreak = 0;
          applySessionDowngrade();
        }
      } else {
        slowFrameStreak = 0;
      }
    }
  };

  // Start rendering dust IMMEDIATELY (frame 1 < 500ms) while logo + spiral load in parallel
  rafId = requestAnimationFrame(tick);

  let pendingLogoUrl: string | null = null;
  rebuildingTier = true;
  void buildParticleCloud(tier)
    .then(() => {
      if (disposed) return;
      if (particleProgram && !checkProgram(particleProgram)) {
        cb.onFallback?.("particle-shader-compile-failed");
        return;
      }
      cb.onReady?.();
      if (options.skipInitialAssembly) {
        cb.onAssemblyComplete?.();
      }
      if (cfg.flags.wordsEnabled) {
        void rebuildWordSpiral(activeWords);
      }
    })
    .catch(() => {
      if (!disposed) cb.onFallback?.("particle-build-failed");
    })
    .finally(() => {
      rebuildingTier = false;
      if (!disposed && pendingLogoUrl && pendingLogoUrl !== activeLogoUrl) {
        const nextUrl = pendingLogoUrl;
        pendingLogoUrl = null;
        activeLogoUrl = nextUrl;
        rebuildingTier = true;
        void buildParticleCloud(tier).finally(() => {
          rebuildingTier = false;
        });
      }
    });

  return {
    setProgress(p: number) {
      const next = clamp(p, 0, 1);
      if (Math.abs(next - targetProgress) > 0.0001) {
        if (Math.abs(next - targetProgress) > 0.4 && Math.abs(next - smoothProgress) > 0.4) {
          smoothProgress = next;
        }
        lastActivityAt = performance.now();
        targetProgress = next;
        ensureLoopRunning();
      }
    },
    setPointer(clientX: number, clientY: number, active: boolean) {
      if (!active || !cfg.pointer.repelEnabled) {
        pointerActive = 0;
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = 1 - ((clientY - rect.top) / Math.max(1, rect.height)) * 2;
      pointerTarget = [nx * (visW * 0.5), ny * (visH * 0.5)];
      pointerActive = 1;
      lastActivityAt = performance.now();
      ensureLoopRunning();
    },
    setWords(words: string[]) {
      if (words.length === 0) return;
      const keyNext = words.join("|");
      const keyPrev = activeWords.join("|");
      if (keyNext === keyPrev) return;
      activeWords = words;
      void rebuildWordSpiral(words);
    },
    setLogoUrl(url: string) {
      if (disposed || !url || url === activeLogoUrl) return;
      if (rebuildingTier) {
        pendingLogoUrl = url;
        return;
      }
      activeLogoUrl = url;
      rebuildingTier = true;
      void buildParticleCloud(tier).finally(() => {
        rebuildingTier = false;
      });
    },
    setTextSnapshot(input: TextSnapshotInput) {
      if (disposed) return;
      lastTextSnapshot = input;
      if (logoBuffersReady && !rebuildingTier) {
        rebuildingTier = true;
        void buildParticleCloud(tier).finally(() => {
          rebuildingTier = false;
        });
      }
    },
    skipAssembly() {
      if (!logoBuffersReady || assemble >= 0.999) return;
      assembleStart = assemble;
      assembleElapsedMs = 0;
      assembleDurMs = cfg.assembly.skipDurationMs;
      lastActivityAt = performance.now();
      ensureLoopRunning();
    },
    setInView(visible: boolean) {
      inView = visible;
      if (visible) {
        lastNow = 0;
        lastActivityAt = performance.now();
        ensureLoopRunning();
      }
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      if (tunnelBridge.state.onWake === ensureLoopRunning) {
        tunnelBridge.state.onWake = null;
      }
      if (posterDoneTimer) clearTimeout(posterDoneTimer);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      resizeObserver?.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.documentElement.removeAttribute("data-scene1-canvas");
      document.documentElement.removeAttribute("data-scene1-poster");
      clearWordMeshes();
      corridor?.dispose();
      corridor = null;
      tunnel?.dispose();
      tunnel = null;
      if (particleGeo) particleGeo.remove();
      geometriesToDispose.forEach((g) => g.remove());
      texturesToDispose.forEach((t) => {
        if (t.texture) gl.deleteTexture(t.texture);
      });
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
