import { Camera, Geometry, Mesh, Program, Transform, type OGLRenderingContext, type Renderer } from "ogl";
import type { TunnelBridgeState } from "./tunnelBridge";

const DEG2RAD = Math.PI / 180;

const TUNNEL_WALL_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;
  attribute float aWallId; // 0 left, 1 right, 2 ceiling, 3 floor

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uZStart;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vWallId;

  void main() {
    // Expand unit corridor vertices cleanly to current viewport room metrics
    float z = mix(uZStart, -(uLength + 180.0), uv.y);
    vec3 wp = vec3(position.x * uHalfW, position.y * uHalfH, z);
    vWorldPos = wp;
    vUv = uv;
    vWallId = aWallId;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const TUNNEL_WALL_FRAG = /* glsl */ `
  precision highp float;

  uniform float uLength;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uTime;
  uniform float uTunnelAlpha;
  uniform float uProgress;
  uniform float uLowEnd;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vWallId;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    // Theme lives in SPACE (depth d along -Z), never a global crossfade
    float d = clamp(-vWorldPos.z / max(1.0, uLength), 0.0, 1.0);
    float toPurple = smoothstep(0.20, 0.34, d);
    float toRetro = smoothstep(0.46, 0.59, d);
    float toVelvet = smoothstep(0.72, 0.90, d);

    vec3 CYAN_BLUE = vec3(0.06, 0.78, 1.0);
    vec3 MAGENTA = vec3(0.95, 0.18, 0.78);
    vec3 AMBER = vec3(1.0, 0.56, 0.14);
    vec3 PINK = vec3(1.0, 0.16, 0.54);

    vec3 led = mix(mix(CYAN_BLUE, MAGENTA, toPurple), AMBER, toRetro);

    // Base architectural material per zone
    vec3 baseMetal = vec3(0.025, 0.03, 0.042);
    vec3 chromeTint = vec3(0.06, 0.028, 0.082);
    vec3 retroWall = vec3(0.055, 0.032, 0.028);
    vec3 wallCol = mix(mix(baseMetal, chromeTint, toPurple), retroWall, toRetro);

    // Subtle brushed longitudinal paneling seams
    float u = vUv.x;
    float seam = smoothstep(0.012, 0.0, abs(fract(u * 4.0) - 0.5)) * 0.35;
    float ribBand = smoothstep(0.05, 0.0, abs(fract(d * 24.0) - 0.5));

    // Corner LED rail glow along u=0 and u=1 edges of every surface
    float edgeDist = min(u, 1.0 - u);
    float railCore = smoothstep(0.024, 0.002, edgeDist);
    float railGlow = exp(-edgeDist * 14.0) * 0.42;

    // Corner Ambient Occlusion darkens seams slightly for depth
    float ao = 0.65 + 0.35 * smoothstep(0.0, 0.18, edgeDist);

    // Faint chrome scanlines in the purple/magenta zone (d = 0.22..0.52)
    float scanStrength = toPurple * (1.0 - smoothstep(0.56, 0.72, d));
    float scanline = scanStrength * 0.085 * step(0.5, fract(vWorldPos.y * 0.25 + uTime * 0.35));

    // Subtle metallic sheen along ribs in purple zone
    float chromeSheen = scanStrength * (0.06 + 0.06 * sin(u * 3.14159)) * (0.5 + 0.5 * ribBand);

    // Retro zone dual neon accent stripe (pink/cyan trim alongside amber)
    float retroMask = toRetro * (1.0 - toVelvet);
    float twinStripe = retroMask * smoothstep(0.014, 0.0, abs(u - 0.18)) * 0.32;
    float twinStripe2 = retroMask * smoothstep(0.014, 0.0, abs(u - 0.82)) * 0.28;

    // Fake glossy floor reflections (wallId == 3): mirrored soft LED rails + subtle wet gradient
    float isFloor = step(2.5, vWallId);
    float isCeil = step(1.5, vWallId) * (1.0 - isFloor);
    float floorRefl = isFloor * (exp(-edgeDist * 7.0) * 0.32 + ribBand * 0.06 + 0.05 * (1.0 - abs(u - 0.5) * 2.0));
    float floorCheck = isFloor * (0.02 + 0.025 * sin(d * 80.0)) * (1.0 - toVelvet);

    // Ceiling center strip glow
    float ceilStrip = isCeil * smoothstep(0.032, 0.004, abs(u - 0.5)) * (0.28 + 0.25 * toPurple);

    vec3 col = wallCol * ao;
    col += led * (railCore * 1.15 + railGlow * 0.78 + floorRefl + ceilStrip);
    col += PINK * twinStripe + CYAN_BLUE * twinStripe2;
    col += vec3(0.45, 0.55, 0.7) * (seam * 0.08 + ribBand * 0.045);
    col += vec3(0.8, 0.45, 0.95) * (scanline + chromeSheen);
    col += led * floorCheck;

    // Light subtle static grain in retro/experience zone (off on low-end)
    if (uLowEnd < 0.5) {
      float grainMask = smoothstep(0.55, 0.7, d) * (1.0 - toVelvet);
      float g = (hash12(floor(gl_FragCoord.xy * 0.5) + floor(uTime * 18.0)) - 0.5) * 0.07;
      col += g * grainMask;
    }

    // Walls ahead dim smoothly as viewer approaches the TV (only the TV stays lit!)
    float endDim = 1.0 - smoothstep(0.76, 0.96, d) * 0.88;
    float approachDim = mix(1.0, 0.22, smoothstep(0.78, 0.94, uProgress));
    float distFog = 1.0 - smoothstep(0.88, 1.0, d) * 0.5;
    col *= endDim * approachDim * distFog;

    // Warm dark ambient halo behind the TV end wall so landing melts into studio backdrop
    float backHalo = smoothstep(0.78, 0.98, d) * smoothstep(0.68, 0.92, uProgress) * 0.28;
    col += mix(vec3(0.05, 0.22, 0.34), vec3(0.32, 0.06, 0.24), u) * backHalo;

    float alpha = clamp(uTunnelAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const RIB_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position; // unit bar vertex with x,y in [-1..1] ring coords
  attribute float aInstZ;  // normalized depth [0..1] along corridor
  attribute float aThickness;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;

  varying float vDepth;
  varying float vEdge;

  void main() {
    vDepth = aInstZ;
    vEdge = aThickness;
    float z = -aInstZ * uLength;
    // Inset slightly inside wall surface (0.988) so ribs physically protrude and never z-fight walls
    vec3 wp = vec3(position.x * (uHalfW * 0.988), position.y * (uHalfH * 0.988), z + position.z * 16.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const RIB_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTunnelAlpha;
  uniform float uProgress;
  uniform float uTime;

  varying float vDepth;
  varying float vEdge;

  void main() {
    float toPurple = smoothstep(0.20, 0.34, vDepth);
    float toRetro = smoothstep(0.46, 0.59, vDepth);
    vec3 CYAN_BLUE = vec3(0.08, 0.82, 1.0);
    vec3 MAGENTA = vec3(0.96, 0.22, 0.82);
    vec3 AMBER = vec3(1.0, 0.58, 0.16);
    vec3 led = mix(mix(CYAN_BLUE, MAGENTA, toPurple), AMBER, toRetro);

    float pulse = 0.72 + 0.28 * sin(uTime * 1.4 - vDepth * 14.0);
    float endDim = 1.0 - smoothstep(0.75, 0.94, vDepth) * 0.9;
    float approachDim = mix(1.0, 0.18, smoothstep(0.78, 0.94, uProgress));
    float lum = mix(0.24, 1.15, vEdge) * pulse * endDim * approachDim;

    vec3 col = mix(vec3(0.06, 0.07, 0.09), led, smoothstep(0.2, 1.0, vEdge)) * lum;
    float a = clamp(uTunnelAlpha * (0.35 + 0.65 * vEdge) * endDim * approachDim, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * a, a);
  }
`;

const CRT_FRAME_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position; // local quad in [-0.5..0.5]
  attribute vec2 uv;
  attribute vec4 aInst; // x: side (-1 left, +1 right), y: yFrac, z: depthFrac, w: scale

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vDepth = aInst.z;
    float w = 155.0 * aInst.w;
    float h = 112.0 * aInst.w;
    float side = aInst.x;
    float x = side * (uHalfW - 22.0);
    float y = aInst.y * uHalfH;
    float z = -aInst.z * uLength + position.x * w;
    vec3 wp = vec3(x, y + position.y * h, z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const CRT_FRAME_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uTunnelAlpha;
  uniform float uProgress;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec2 e = abs(vUv - 0.5) * 2.0;
    float box = max(e.x, e.y);
    float rim = smoothstep(0.82, 0.9, box) * (1.0 - smoothstep(0.96, 1.0, box));
    float inner = 1.0 - smoothstep(0.76, 0.84, box);
    float scan = 0.08 * step(0.5, fract(vUv.y * 18.0 - uTime * 0.6));
    float glowBar = smoothstep(0.18, 0.0, abs(vUv.y - fract(uTime * 0.14 + vDepth * 3.0))) * 0.22;

    vec3 rimCol = mix(vec3(0.95, 0.22, 0.78), vec3(0.12, 0.84, 1.0), vUv.x);
    vec3 screenCol = vec3(0.08, 0.025, 0.12) + vec3(0.52, 0.16, 0.64) * (scan + glowBar);

    float fade = (1.0 - smoothstep(0.54, 0.68, vDepth)) * mix(1.0, 0.12, smoothstep(0.76, 0.92, uProgress));
    vec3 col = screenCol * inner + rimCol * rim * 1.1;
    float a = clamp((rim * 0.92 + inner * 0.78) * uTunnelAlpha * fade, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * a, a);
  }
`;

const DUST_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position; // x,y normalized [-1..1], z depth [0..1]
  attribute vec3 aColor;
  attribute vec3 aSeed; // x: size, y: phase, z: speed

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uTime;
  uniform float uDpr;
  uniform float uTunnelAlpha;
  uniform float uProgress;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float driftZ = fract(position.z - uTime * 0.015 * aSeed.z);
    float x = position.x * (uHalfW * 0.92) + sin(uTime * 0.5 + aSeed.y * 6.283) * 26.0;
    float y = position.y * (uHalfH * 0.88) + cos(uTime * 0.42 + aSeed.y * 5.1) * 22.0;
    float z = -driftZ * uLength;

    vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
    float dist = max(60.0, -mvPos.z);
    gl_PointSize = clamp((aSeed.x * 1600.0 * uDpr) / dist, 1.5, 9.0 * uDpr);

    float toRetro = smoothstep(0.45, 0.65, driftZ);
    vColor = mix(aColor, vec3(1.0, 0.62, 0.25), toRetro * 0.45);

    float twinkle = 0.55 + 0.45 * sin(uTime * 2.1 + aSeed.y * 12.0);
    float endFade = 1.0 - smoothstep(0.84, 0.98, uProgress) * 0.72;
    float nearFade = smoothstep(10.0, 140.0, dist);
    float farFade = 1.0 - smoothstep(uLength * 0.55, uLength * 1.02, dist);
    vAlpha = twinkle * nearFade * farFade * endFade * uTunnelAlpha * 0.78;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DUST_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c) * 2.0;
    if (r > 1.0) discard;
    float core = exp(-r * r * 3.4);
    float outA = core * vAlpha;
    if (outA < 0.01) discard;
    // Pure additive emissive light (alpha = 0 prevents premultiplied alpha overflow/black halos on bright ribs/floors)
    gl_FragColor = vec4(vColor * outA, 0.0);
  }
`;

const POST_VERT = /* glsl */ `
  precision highp float;
  attribute vec2 position;
  varying vec2 vUv;
  void main() {
    vUv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const POST_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uVhs;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    if (uVhs < 0.005) discard;
    float edge = smoothstep(0.32, 0.52, abs(vUv.x - 0.5));
    float bar = smoothstep(0.06, 0.0, abs(vUv.y - fract(uTime * 0.22))) * 0.28;
    float n = hash12(floor(vUv * vec2(320.0, 180.0)) + floor(uTime * 24.0)) * 0.16;

    // Light VHS chromatic edge fringe + fine analog grain (strictly off outside retro/experience beat)
    vec3 fringe = mix(vec3(1.0, 0.18, 0.42), vec3(0.08, 0.85, 1.0), step(0.5, vUv.x));
    vec3 col = fringe * (edge * 0.22) + vec3(1.0, 0.78, 0.55) * (bar * 0.35 + n * 0.45);
    float a = clamp((edge * 0.26 + bar * 0.2 + n * 0.22) * uVhs, 0.0, 0.26);
    gl_FragColor = vec4(col * a, a);
  }
`;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCorridorGeometry(gl: OGLRenderingContext) {
  // 4 surfaces: left(0), right(1), ceiling(2), floor(3), subdivided lightly along Z for smooth depth interp
  const segsZ = 20;
  const pos: number[] = [];
  const uvs: number[] = [];
  const wallIds: number[] = [];
  const indices: number[] = [];

  const defs: Array<{
    id: number;
    p0: [number, number];
    p1: [number, number];
  }> = [
    { id: 0, p0: [-1, -1], p1: [-1, 1] }, // left
    { id: 1, p0: [1, 1], p1: [1, -1] }, // right
    { id: 2, p0: [-1, 1], p1: [1, 1] }, // ceiling
    { id: 3, p0: [1, -1], p1: [-1, -1] }, // floor
  ];

  let vOffset = 0;
  for (const wall of defs) {
    for (let iz = 0; iz <= segsZ; iz += 1) {
      const vz = iz / segsZ;
      pos.push(wall.p0[0], wall.p0[1], 0);
      uvs.push(0, vz);
      wallIds.push(wall.id);

      pos.push(wall.p1[0], wall.p1[1], 0);
      uvs.push(1, vz);
      wallIds.push(wall.id);

      if (iz < segsZ) {
        const a = vOffset + iz * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, c, b, d);
      }
    }
    vOffset += (segsZ + 1) * 2;
  }

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(pos) },
    uv: { size: 2, data: new Float32Array(uvs) },
    aWallId: { size: 1, data: new Float32Array(wallIds) },
    index: { data: new Uint16Array(indices) },
  });
}

function buildInstancedRibsGeometry(gl: OGLRenderingContext, count: number) {
  // Single perimeter ring frame made of 4 thin rectangular strips (outer=1.0, inner=0.955)
  const inner = 0.952;
  const bars: Array<{ x0: number; y0: number; x1: number; y1: number; edgeIn: number; edgeOut: number }> = [
    { x0: -1, y0: inner, x1: 1, y1: 1, edgeIn: 1, edgeOut: 0 }, // top
    { x0: -1, y0: -1, x1: 1, y1: -inner, edgeIn: 0, edgeOut: 1 }, // bottom
    { x0: -1, y0: -1, x1: -inner, y1: 1, edgeIn: 0, edgeOut: 1 }, // left
    { x0: inner, y0: -1, x1: 1, y1: 1, edgeIn: 1, edgeOut: 0 }, // right
  ];

  const pos: number[] = [];
  const thick: number[] = [];
  const idx: number[] = [];

  bars.forEach((b, i) => {
    const o = i * 4;
    const isHoriz = i < 2;
    pos.push(
      b.x0, b.y0, 0,
      b.x1, b.y0, 0,
      b.x0, b.y1, 0,
      b.x1, b.y1, 0,
    );
    if (isHoriz) {
      thick.push(b.edgeIn, b.edgeIn, b.edgeOut, b.edgeOut);
    } else {
      thick.push(b.edgeOut, b.edgeIn, b.edgeOut, b.edgeIn);
    }
    idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  });

  const instZ = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    instZ[i] = (i + 0.5) / count;
  }

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(pos) },
    aThickness: { size: 1, data: new Float32Array(thick) },
    aInstZ: { instanced: 1, size: 1, data: instZ },
    index: { data: new Uint16Array(idx) },
  });
}

function buildInstancedCRTsGeometry(gl: OGLRenderingContext) {
  // 10 recessed CRT frames mounted along left & right walls in the purple/magenta zone (d = 0.25..0.51)
  const slots: Array<[number, number, number, number]> = [
    [-1, 0.22, 0.25, 1.0],
    [1, -0.18, 0.275, 0.92],
    [-1, -0.25, 0.31, 0.88],
    [1, 0.24, 0.335, 1.05],
    [-1, 0.16, 0.37, 0.94],
    [1, -0.22, 0.4, 0.9],
    [-1, -0.2, 0.43, 1.0],
    [1, 0.2, 0.46, 0.95],
    [-1, 0.24, 0.49, 0.85],
    [1, -0.14, 0.515, 0.92],
  ];
  const inst = new Float32Array(slots.length * 4);
  slots.forEach((s, i) => {
    inst[i * 4] = s[0];
    inst[i * 4 + 1] = s[1];
    inst[i * 4 + 2] = s[2];
    inst[i * 4 + 3] = s[3];
  });

  const pos = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]);
  const uvs = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
  const idx = new Uint16Array([0, 1, 2, 2, 1, 3]);

  return new Geometry(gl, {
    position: { size: 3, data: pos },
    uv: { size: 2, data: uvs },
    aInst: { instanced: 1, size: 4, data: inst },
    index: { data: idx },
  });
}

function buildDustGeometry(gl: OGLRenderingContext, count: number) {
  const rng = mulberry32(0xc0de77);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);

  const palette: Array<[number, number, number]> = [
    [0.0, 0.85, 1.0], // cyan
    [1.0, 0.09, 0.54], // pink
    [0.61, 0.32, 0.88], // purple
    [1.0, 1.0, 1.0], // white
  ];

  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = rng() * 2 - 1;
    pos[i * 3 + 1] = rng() * 2 - 1;
    pos[i * 3 + 2] = rng();
    const c = palette[i % palette.length]!;
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    seed[i * 3] = 1.2 + rng() * 2.4;
    seed[i * 3 + 1] = rng();
    seed[i * 3 + 2] = 0.6 + rng() * 1.1;
  }

  return new Geometry(gl, {
    position: { size: 3, data: pos },
    aColor: { size: 3, data: col },
    aSeed: { size: 3, data: seed },
  });
}

export interface TunnelRenderHandle {
  render: (
    renderer: Renderer,
    state: TunnelBridgeState,
    tSec: number,
    tunnelAlpha: number,
    dpr: number,
  ) => void;
  dispose: () => void;
}

export function createTunnelScene(gl: OGLRenderingContext, lowEnd: boolean): TunnelRenderHandle {
  const scene = new Transform();
  const postScene = new Transform();
  const camera = new Camera(gl, { fov: 55, aspect: 16 / 9, near: 10, far: 12000 });
  camera.rotation.order = "YXZ";

  const wallGeo = buildCorridorGeometry(gl);
  const wallProgram = new Program(gl, {
    vertex: TUNNEL_WALL_VERT,
    fragment: TUNNEL_WALL_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4200 },
      uZStart: { value: 420 },
      uTime: { value: 0 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
      uLowEnd: { value: lowEnd ? 1 : 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: true,
    cullFace: false,
  });
  wallProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const wallMesh = new Mesh(gl, { geometry: wallGeo, program: wallProgram });
  wallMesh.frustumCulled = false;
  wallMesh.renderOrder = 0;
  wallMesh.setParent(scene);

  const ribCount = lowEnd ? 18 : 26;
  const ribGeo = buildInstancedRibsGeometry(gl, ribCount);
  const ribProgram = new Program(gl, {
    vertex: RIB_VERT,
    fragment: RIB_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4200 },
      uTime: { value: 0 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    cullFace: false,
  });
  ribProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const ribMesh = new Mesh(gl, { geometry: ribGeo, program: ribProgram });
  ribMesh.frustumCulled = false;
  ribMesh.renderOrder = 2;
  ribMesh.setParent(scene);

  const crtGeo = buildInstancedCRTsGeometry(gl);
  const crtProgram = new Program(gl, {
    vertex: CRT_FRAME_VERT,
    fragment: CRT_FRAME_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4200 },
      uTime: { value: 0 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    cullFace: false,
  });
  crtProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const crtMesh = new Mesh(gl, { geometry: crtGeo, program: crtProgram });
  crtMesh.frustumCulled = false;
  crtMesh.renderOrder = 1;
  crtMesh.setParent(scene);

  const dustCount = lowEnd ? 320 : 680;
  const dustGeo = buildDustGeometry(gl, dustCount);
  const dustProgram = new Program(gl, {
    vertex: DUST_VERT,
    fragment: DUST_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4200 },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  dustProgram.setBlendFunc(gl.ONE, gl.ONE);
  const dustMesh = new Mesh(gl, { mode: gl.POINTS, geometry: dustGeo, program: dustProgram });
  dustMesh.frustumCulled = false;
  dustMesh.renderOrder = 3;
  dustMesh.setParent(scene);

  const postGeo = new Geometry(gl, {
    position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) },
  });
  const postProgram = new Program(gl, {
    vertex: POST_VERT,
    fragment: POST_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uVhs: { value: 0 },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  postProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const postMesh = new Mesh(gl, { geometry: postGeo, program: postProgram });
  postMesh.frustumCulled = false;
  postMesh.setParent(postScene);

  let lastFov = 0;
  let lastAspect = 0;
  let lastFar = 0;

  return {
    render(renderer, state, tSec, tunnelAlpha, dpr) {
      if (tunnelAlpha <= 0.004) return;
      const vw = Math.max(1, state.vw);
      const vh = Math.max(1, state.vh);
      const aspect = vw / vh;
      const fov = 2 * Math.atan(vh / 2 / Math.max(1, state.P)) * (180 / Math.PI);
      const far = state.L + state.P + 4000;

      if (Math.abs(fov - lastFov) > 0.01 || Math.abs(aspect - lastAspect) > 0.001 || Math.abs(far - lastFar) > 10) {
        lastFov = fov;
        lastAspect = aspect;
        lastFar = far;
        camera.perspective({ fov, aspect, near: 10, far });
      }

      // Exact camera match with CSS DOM transform:
      // translateZ(P) rotateX(pitch) rotateY(yaw) translateZ(-P) translateZ(travel)
      camera.position.set(0, 0, state.P - state.travel);
      camera.rotation.set(state.pitch * DEG2RAD, -state.yaw * DEG2RAD, 0);

      wallProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      wallProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      wallProgram.uniforms["uLength"]!.value = state.L;
      wallProgram.uniforms["uZStart"]!.value = state.P * 0.45;
      wallProgram.uniforms["uTime"]!.value = tSec;
      wallProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      wallProgram.uniforms["uProgress"]!.value = state.p;

      ribProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      ribProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      ribProgram.uniforms["uLength"]!.value = state.L;
      ribProgram.uniforms["uTime"]!.value = tSec;
      ribProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      ribProgram.uniforms["uProgress"]!.value = state.p;

      crtProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      crtProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      crtProgram.uniforms["uLength"]!.value = state.L;
      crtProgram.uniforms["uTime"]!.value = tSec;
      crtProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      crtProgram.uniforms["uProgress"]!.value = state.p;

      dustProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      dustProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      dustProgram.uniforms["uLength"]!.value = state.L;
      dustProgram.uniforms["uTime"]!.value = tSec;
      dustProgram.uniforms["uDpr"]!.value = dpr;
      dustProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      dustProgram.uniforms["uProgress"]!.value = state.p;

      // Render into the existing shared WebGL context (caller controls clear)
      renderer.render({ scene, camera, clear: false });

      // Single-pass VHS grain/fringe active strictly around 04 // EXPERIENCE (disabled on low-end)
      if (!lowEnd) {
        const vhsIn = Math.max(0, Math.min(1, (state.p - 0.62) / 0.08));
        const vhsOut = 1 - Math.max(0, Math.min(1, (state.p - 0.8) / 0.08));
        const vhs = vhsIn * vhsOut * tunnelAlpha;
        if (vhs > 0.006) {
          postProgram.uniforms["uTime"]!.value = tSec;
          postProgram.uniforms["uVhs"]!.value = vhs;
          renderer.render({ scene: postScene, camera, clear: false });
        }
      }
    },
    dispose() {
      wallGeo.remove();
      ribGeo.remove();
      crtGeo.remove();
      dustGeo.remove();
      postGeo.remove();
    },
  };
}
