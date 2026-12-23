import {
  Camera,
  Geometry,
  Mesh,
  Program,
  Texture,
  Transform,
  type OGLRenderingContext,
  type Renderer,
} from "ogl";
import {
  createAvCartCanvas,
  createBenchPropsCanvas,
  createBoltNeonCanvas,
  createBrickConcreteCanvas,
  createCassettePosterCanvas,
  createCheckerPosterCanvas,
  createConcreteFloorCanvas,
  createCyanStripCanvas,
  createDavidPosterCanvas,
  createDreamBigPosterCanvas,
  createFlyerCollageCanvas,
  createGenZoneNeonCanvas,
  createGlobePosterCanvas,
  createGoodVibesPosterCanvas,
  createIndustrialCeilingCanvas,
  createIvyCanvas,
  createJustBeYouPosterCanvas,
  createPendantLampCanvas,
  createPersianRugCanvas,
  createPlayMorePosterCanvas,
  createRetroVibesNeonCanvas,
  createSmileyCanvas,
  createStarNeonCanvas,
  createTallPlantCanvas,
  createVinylCanvas,
} from "./corridorArt";
import type { TunnelBridgeState } from "./tunnelBridge";

const DEG2RAD = Math.PI / 180;

const WALL_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;
  attribute float aWallId; // 0 left, 1 right, 2 ceiling, 3 floor, 4 back wall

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
    vec3 wp;
    if (aWallId > 3.5) {
      wp = vec3(position.x * uHalfW, position.y * uHalfH, -(uLength + 120.0));
    } else {
      float z = mix(uZStart, -(uLength + 120.0), uv.y);
      wp = vec3(position.x * uHalfW, position.y * uHalfH, z);
    }
    vWorldPos = wp;
    vUv = uv;
    vWallId = aWallId;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const WALL_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uBrickTex;
  uniform sampler2D uFloorTex;
  uniform sampler2D uCeilTex;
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

  // Smooth isotropic light pool in normalized corridor space
  float pool(float d, float d0, float wd, float y, float y0, float wy) {
    float dd = (d - d0) / wd;
    float yy = (y - y0) / wy;
    return exp(-(dd * dd + yy * yy));
  }

  void main() {
    float d = clamp(-vWorldPos.z / max(1.0, uLength), 0.0, 1.05);
    float u = vUv.x;
    float ny = clamp(vWorldPos.y / max(1.0, uHalfH), -1.0, 1.0);
    float nx = clamp(vWorldPos.x / max(1.0, uHalfW), -1.0, 1.0);

    float isLeft = step(vWallId, 0.5);
    float isRight = step(0.5, vWallId) * step(vWallId, 1.5);
    float isCeil = step(1.5, vWallId) * step(vWallId, 2.5);
    float isFloor = step(2.5, vWallId) * step(vWallId, 3.5);
    float isBack = step(3.5, vWallId);

    // Tileable physical surface textures
    vec3 brickCol = texture2D(uBrickTex, isBack > 0.5 ? vec2(u * 2.2, vUv.y * 1.4) : vec2(d * 8.5, (ny * 0.5 + 0.5) * 1.6)).rgb;
    vec3 floorCol = texture2D(uFloorTex, vec2(nx * 1.5, d * 9.0)).rgb;
    vec3 ceilCol = texture2D(uCeilTex, vec2(nx * 1.4 + 0.5, d * 8.5)).rgb;

    vec3 baseCol = brickCol * (isLeft + isRight + isBack) + ceilCol * isCeil + floorCol * isFloor;

    // Corner ambient occlusion grounds walls into floor & ceiling
    float edgeDist = min(u, 1.0 - u);
    float ao = 0.44 + 0.56 * smoothstep(0.0, 0.25, edgeDist);
    float baseAmbient = mix(0.46, 0.24, isCeil) * ao;

    vec3 PINK = vec3(1.0, 0.12, 0.52);
    vec3 YELLOW = vec3(1.0, 0.68, 0.16);
    vec3 CYAN = vec3(0.05, 0.80, 1.0);
    vec3 AMBER = vec3(1.0, 0.54, 0.18);
    vec3 CRT_WHITE = vec3(0.76, 0.86, 1.0);

    // Warm industrial overhead pendant light pools along corridor
    float pendantFlicker = 0.96 + 0.04 * sin(uTime * 3.1);
    float p1 = pool(d, 0.16, 0.10, nx, 0.18, 0.55);
    float p2 = pool(d, 0.36, 0.11, nx, 0.14, 0.58);
    float p3 = pool(d, 0.56, 0.11, nx, 0.12, 0.58);
    float p4 = pool(d, 0.76, 0.12, nx, 0.05, 0.62);
    float pendants = (p1 + p2 + p3 + p4) * pendantFlicker;

    vec3 light = vec3(0.075, 0.058, 0.056); // moody dark warm-soot fill
    light += AMBER * pendants * (0.28 + 0.52 * isFloor + 0.18 * (isLeft + isRight));

    // Left wall neon washes (GENZONE pink, star yellow, RETRO VIBES cyan, table lamp amber)
    float lPink = pool(d, 0.165, 0.095, ny, 0.36, 0.42) + 0.55 * pool(d, 0.48, 0.09, ny, 0.34, 0.45);
    float lYellow = pool(d, 0.225, 0.055, ny, 0.26, 0.32);
    float lCyan = pool(d, 0.305, 0.065, ny, 0.08, 0.42) + 0.45 * pool(d, 0.62, 0.075, ny, 0.12, 0.42);
    float lLamp = pool(d, 0.26, 0.065, ny, -0.45, 0.38) + 0.45 * pool(d, 0.58, 0.07, ny, -0.44, 0.36);

    light += isLeft * (PINK * lPink * 0.92 + YELLOW * lYellow * 0.72 + CYAN * lCyan * 0.68 + AMBER * lLamp * 0.85);

    // Right wall neon washes (yellow lightning bolt + upper cyan-blue strip + pink bounce)
    float rBolt = pool(d, 0.215, 0.065, ny, 0.04, 0.36) + 0.5 * pool(d, 0.56, 0.075, ny, 0.06, 0.36);
    float rStrip = smoothstep(0.08, 0.22, d) * (1.0 - smoothstep(0.76, 0.9, d)) * exp(-pow((ny - 0.52) / 0.34, 2.0));
    float rPink = pool(d, 0.22, 0.14, ny, -0.18, 0.55) + 0.4 * pool(d, 0.52, 0.14, ny, -0.15, 0.5);

    light += isRight * (YELLOW * rBolt * 0.78 + CYAN * rStrip * 0.52 + PINK * rPink * 0.34);

    // Ceiling subtle bounce from upper signs
    light += isCeil * (
      PINK * pool(d, 0.165, 0.12, nx, -0.68, 0.48) * 0.5 +
      CYAN * pool(d, 0.36, 0.22, nx, 0.65, 0.42) * 0.4 +
      AMBER * pendants * 0.38
    );

    // Polished concrete floor Fresnel specular reflections (vibrant pink/cyan/amber streaks!)
    if (isFloor > 0.5) {
      float floorSheen = 0.72 + 0.65 * pow(max(0.0, 1.0 - abs(nx)), 1.4);
      float fPink = pool(d, 0.18, 0.12, nx, -0.45, 0.46) + 0.55 * pool(d, 0.5, 0.12, nx, -0.42, 0.46);
      float fCyan = pool(d, 0.34, 0.15, nx, 0.14, 0.42) + 0.55 * pool(d, 0.64, 0.15, nx, 0.36, 0.45);
      float fAmber = pool(d, 0.26, 0.11, nx, 0.42, 0.42) + 0.55 * pool(d, 0.72, 0.13, nx, 0.28, 0.42);
      float fCrt = pool(d, 0.88, 0.16, nx, 0.0, 0.36);
      light += (PINK * fPink * 0.82 + CYAN * fCyan * 0.54 + AMBER * fAmber * 0.72 + CRT_WHITE * fCrt * 0.42) * floorSheen;
    }

    // Back brick wall behind CRT TV receives cool white static glow + warm side bounce
    if (isBack > 0.5) {
      float bCrt = exp(-((nx * nx) / 0.32 + (ny * ny) / 0.35));
      float bPink = exp(-(((nx + 0.7) * (nx + 0.7)) / 0.45 + (ny * ny) / 0.5));
      float bAmber = exp(-(((nx - 0.7) * (nx - 0.7)) / 0.45 + (ny * ny) / 0.5));
      light += CRT_WHITE * bCrt * 0.42 + PINK * bPink * 0.26 + AMBER * bAmber * 0.28;
    }

    vec3 col = baseCol * (baseAmbient + light * 1.65);
    // Add crisp colored bounce even on very dark brick mortar so neon blooms authentically
    col += light * (isFloor > 0.5 ? 0.26 : 0.11);

    // Subtle dusty atmospheric haze & 35mm film grain (off on low-end)
    float haze = smoothstep(0.45, 0.98, d) * 0.22;
    col = mix(col, vec3(0.11, 0.075, 0.095) + CRT_WHITE * 0.08, haze);
    if (uLowEnd < 0.5) {
      float g = (hash12(floor(gl_FragCoord.xy * 0.65) + floor(uTime * 16.0)) - 0.5) * 0.035;
      col += g;
    }

    // Smoothly dim hallway as viewer pushes inside the real Retro TV studio landing (0.78 -> 0.93)
    float approachDim = mix(1.0, 0.16, smoothstep(0.78, 0.94, uProgress));
    col *= approachDim;

    float a = clamp(uTunnelAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a);
  }
`;

const BEAM_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position; // unit bar across ceiling [-1..1]
  attribute float aInstZ;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;

  varying float vDepth;
  varying float vY;

  void main() {
    vDepth = aInstZ;
    vY = position.y;
    float z = -aInstZ * uLength;
    vec3 wp = vec3(
      position.x * (uHalfW * 0.99),
      uHalfH * (0.91 + position.y * 0.055),
      z + position.z * 18.0
    );
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTunnelAlpha;
  uniform float uProgress;

  varying float vDepth;
  varying float vY;

  void main() {
    float rim = smoothstep(0.3, -0.5, vY);
    vec3 metal = mix(vec3(0.04, 0.038, 0.046), vec3(0.16, 0.11, 0.09), rim);
    // Warm pink/cyan side reflection hint along underside of girders
    float approachDim = mix(1.0, 0.12, smoothstep(0.78, 0.93, uProgress));
    float a = clamp(uTunnelAlpha * approachDim, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(metal * a, a);
  }
`;

const DECAL_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position; // local quad [-0.5..0.5]
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uWallMode; // 0 left, 1 right, 2 floor rug, 3 back/hanging face (+Z)
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uDepthFrac;
  uniform float uCenterX; // normalized [-1..1] for floor/back/hang
  uniform float uCenterY; // normalized [-1..1] for wall/back/hang
  uniform float uSizeW;   // fraction of uHalfH (consistent proportions across viewports!)
  uniform float uSizeH;
  uniform float uInsetPx;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vDepth = uDepthFrac;
    float w = uSizeW * uHalfH;
    float h = uSizeH * uHalfH;
    float zBase = -uDepthFrac * uLength;
    vec3 wp;

    if (uWallMode < 0.5) {
      // Left wall (+X normal): u=0 closer (+Z), u=1 farther (-Z) -> text reads L->R!
      float zOff = position.x * -w;
      wp = vec3(-uHalfW + uInsetPx, uCenterY * uHalfH + position.y * h, zBase + zOff);
    } else if (uWallMode < 1.5) {
      // Right wall (-X normal): u=0 farther (-Z), u=1 closer (+Z) -> text reads L->R!
      float zOff = position.x * w;
      wp = vec3(uHalfW - uInsetPx, uCenterY * uHalfH + position.y * h, zBase + zOff);
    } else if (uWallMode < 2.5) {
      // Flat floor Persian rug
      wp = vec3(uCenterX * uHalfW + position.x * w, -uHalfH + uInsetPx, zBase - position.y * h);
    } else {
      // Facing +Z (hanging pendant lamps, distant potted plant, metal AV cart)
      wp = vec3(uCenterX * uHalfW + position.x * w, uCenterY * uHalfH + position.y * h, zBase + uInsetPx);
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const DECAL_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uTex;
  uniform float uEmissive;
  uniform float uBrightness;
  uniform float uTunnelAlpha;
  uniform float uProgress;
  uniform float uKeepLate; // 1 for TV cart & distant plant, 0 for corridor props

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.02) discard;

    float dimStart = mix(0.75, 0.84, uKeepLate);
    float dimFloor = mix(0.14, 0.35, uKeepLate);
    float approachDim = mix(1.0, dimFloor, smoothstep(dimStart, 0.94, uProgress));
    float farFog = 1.0 - smoothstep(0.92, 1.05, vDepth) * 0.15;

    float gain = mix(uBrightness, uBrightness * 1.18, uEmissive);
    vec3 col = tex.rgb * gain * approachDim * farFog;
    float a = clamp(tex.a * uTunnelAlpha * approachDim, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * a, a);
  }
`;

const DUST_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec3 aColor;
  attribute vec3 aSeed;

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
    float driftZ = fract(position.z - uTime * 0.012 * aSeed.z);
    float x = position.x * (uHalfW * 0.86) + sin(uTime * 0.45 + aSeed.y * 6.283) * 24.0;
    float y = position.y * (uHalfH * 0.84) + cos(uTime * 0.38 + aSeed.y * 5.1) * 18.0;
    float z = -driftZ * uLength;

    vec4 mvPos = modelViewMatrix * vec4(x, y, z, 1.0);
    float dist = max(60.0, -mvPos.z);
    gl_PointSize = clamp((aSeed.x * 1350.0 * uDpr) / dist, 1.4, 7.2 * uDpr);

    vColor = aColor;
    float twinkle = 0.45 + 0.55 * sin(uTime * 1.9 + aSeed.y * 11.0);
    float endFade = 1.0 - smoothstep(0.8, 0.96, uProgress) * 0.82;
    float nearFade = smoothstep(10.0, 150.0, dist);
    float farFade = 1.0 - smoothstep(uLength * 0.6, uLength * 1.02, dist);
    vAlpha = twinkle * nearFade * farFade * endFade * uTunnelAlpha * 0.58;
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
    float core = exp(-r * r * 3.6);
    float outA = core * vAlpha;
    if (outA < 0.01) discard;
    // Pure additive emissive light (alpha = 0 prevents black halos on bright surfaces)
    gl_FragColor = vec4(vColor * outA, 0.0);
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

function makeTexture(
  gl: OGLRenderingContext,
  canvas: HTMLCanvasElement,
  repeat = false,
): Texture {
  const tex = new Texture(gl, {
    image: canvas,
    wrapS: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    wrapT: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR_MIPMAP_LINEAR,
    magFilter: gl.LINEAR,
    generateMipmaps: true,
    premultiplyAlpha: false,
  });
  return tex;
}

function buildCorridorGeometry(gl: OGLRenderingContext) {
  const segsZ = 18;
  const pos: number[] = [];
  const uvs: number[] = [];
  const wallIds: number[] = [];
  const indices: number[] = [];

  const defs: Array<{ id: number; p0: [number, number]; p1: [number, number] }> = [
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

  // Far back brick wall (wallId = 4) enclosing the vanishing point behind the TV
  const bo = vOffset;
  pos.push(-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0);
  uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
  wallIds.push(4, 4, 4, 4);
  indices.push(bo, bo + 1, bo + 2, bo + 2, bo + 1, bo + 3);

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(pos) },
    uv: { size: 2, data: new Float32Array(uvs) },
    aWallId: { size: 1, data: new Float32Array(wallIds) },
    index: { data: new Uint16Array(indices) },
  });
}

function buildCeilingBeamsGeometry(gl: OGLRenderingContext, count: number) {
  // Simple sturdy 3D girder beam box face across the ceiling (bottom + front + back)
  const pos = new Float32Array([
    // front face facing camera (+Z)
    -1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1,
    // bottom underside facing floor (-Y)
    -1, -1, -1, 1, -1, -1, -1, -1, 1, 1, -1, 1,
  ]);
  const idx = new Uint16Array([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const instZ = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    instZ[i] = (i + 0.6) / (count + 0.5);
  }
  return new Geometry(gl, {
    position: { size: 3, data: pos },
    aInstZ: { instanced: 1, size: 1, data: instZ },
    index: { data: idx },
  });
}

function buildQuadGeometry(gl: OGLRenderingContext) {
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]) },
    uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]) },
    index: { data: new Uint16Array([0, 1, 2, 2, 1, 3]) },
  });
}

function buildDustGeometry(gl: OGLRenderingContext, count: number) {
  const rng = mulberry32(0x6e2042);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  const palette: Array<[number, number, number]> = [
    [1.0, 0.66, 0.28], // warm amber pendant dust
    [1.0, 0.22, 0.56], // neon pink bloom dust
    [0.12, 0.85, 1.0], // cyan neon dust
    [0.98, 0.9, 0.78], // warm studio speck
  ];
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = rng() * 2 - 1;
    pos[i * 3 + 1] = rng() * 2 - 1;
    pos[i * 3 + 2] = rng();
    const c = palette[i % palette.length]!;
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    seed[i * 3] = 1.1 + rng() * 2.1;
    seed[i * 3 + 1] = rng();
    seed[i * 3 + 2] = 0.5 + rng() * 0.9;
  }
  return new Geometry(gl, {
    position: { size: 3, data: pos },
    aColor: { size: 3, data: col },
    aSeed: { size: 3, data: seed },
  });
}

interface PropPlacement {
  tex: Texture;
  wallMode: 0 | 1 | 2 | 3; // 0 left, 1 right, 2 floor, 3 +Z face
  depthFrac: number;
  centerX?: number;
  centerY: number;
  sizeW: number;
  sizeH: number;
  insetPx?: number;
  emissive?: number;
  brightness?: number;
  keepLate?: number;
  order?: number;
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
  const camera = new Camera(gl, { fov: 55, aspect: 16 / 9, near: 10, far: 14000 });
  camera.rotation.order = "YXZ";

  const textures: Texture[] = [];
  const geometries: Geometry[] = [];

  const regTex = (canvas: HTMLCanvasElement, repeat = false) => {
    const t = makeTexture(gl, canvas, repeat);
    textures.push(t);
    return t;
  };

  // Surface textures (seamless tileable)
  const brickTex = regTex(createBrickConcreteCanvas(), true);
  const floorTex = regTex(createConcreteFloorCanvas(), true);
  const ceilTex = regTex(createIndustrialCeilingCanvas(), true);

  // Wall signage, wheatpaste posters, vinyl LPs & studio props
  const rugTex = regTex(createPersianRugCanvas());
  const genzoneNeonTex = regTex(createGenZoneNeonCanvas());
  const starNeonTex = regTex(createStarNeonCanvas());
  const retroNeonTex = regTex(createRetroVibesNeonCanvas());
  const boltNeonTex = regTex(createBoltNeonCanvas());
  const cyanStripTex = regTex(createCyanStripCanvas());
  const dreamBigTex = regTex(createDreamBigPosterCanvas());
  const goodVibesTex = regTex(createGoodVibesPosterCanvas());
  const smileyTex = regTex(createSmileyCanvas());
  const cassetteTex = regTex(createCassettePosterCanvas());
  const davidTex = regTex(createDavidPosterCanvas());
  const justBeYouTex = regTex(createJustBeYouPosterCanvas());
  const playMoreTex = regTex(createPlayMorePosterCanvas());
  const checkerTex = regTex(createCheckerPosterCanvas());
  const globeTex = regTex(createGlobePosterCanvas());
  const flyersTex = regTex(createFlyerCollageCanvas());
  const vinylTex = regTex(createVinylCanvas());
  const benchTex = regTex(createBenchPropsCanvas());
  const ivyTex = regTex(createIvyCanvas());
  const tallPlantTex = regTex(createTallPlantCanvas());
  const pendantTex = regTex(createPendantLampCanvas());
  const avCartTex = regTex(createAvCartCanvas());

  // 1. Industrial Brick/Concrete Corridor Walls + Floor + Ceiling + Far Brick Wall
  const wallGeo = buildCorridorGeometry(gl);
  geometries.push(wallGeo);
  const wallProgram = new Program(gl, {
    vertex: WALL_VERT,
    fragment: WALL_FRAG,
    uniforms: {
      uBrickTex: { value: brickTex },
      uFloorTex: { value: floorTex },
      uCeilTex: { value: ceilTex },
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

  // 2. Exposed Industrial Ceiling Steel I-Beams
  const beamGeo = buildCeilingBeamsGeometry(gl, lowEnd ? 10 : 14);
  geometries.push(beamGeo);
  const beamProgram = new Program(gl, {
    vertex: BEAM_VERT,
    fragment: BEAM_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4200 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    cullFace: false,
  });
  beamProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const beamMesh = new Mesh(gl, { geometry: beamGeo, program: beamProgram });
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = 1;
  beamMesh.setParent(scene);

  // Shared quad geometry for all wall/floor/hanging decals
  const quadGeo = buildQuadGeometry(gl);
  geometries.push(quadGeo);

  const props: PropPlacement[] = [
    // Foreground vintage Persian rug flat on floor
    {
      tex: rugTex,
      wallMode: 2,
      depthFrac: 0.145,
      centerX: -0.1,
      centerY: 0,
      sizeW: 1.48,
      sizeH: 1.15,
      insetPx: 4,
      emissive: 0,
      brightness: 0.85,
      order: 2,
    },

    // --- LEFT WALL: Hero cultural showcase (front -> back) ---
    { tex: ivyTex, wallMode: 0, depthFrac: 0.06, centerY: 0.56, sizeW: 0.58, sizeH: 0.88, insetPx: 26, brightness: 0.82 },
    { tex: vinylTex, wallMode: 0, depthFrac: 0.065, centerY: -0.34, sizeW: 0.66, sizeH: 0.66, insetPx: 14, brightness: 0.92 },
    { tex: vinylTex, wallMode: 0, depthFrac: 0.09, centerY: 0.16, sizeW: 0.42, sizeH: 0.42, insetPx: 14, brightness: 0.88 },
    { tex: dreamBigTex, wallMode: 0, depthFrac: 0.125, centerY: -0.28, sizeW: 0.62, sizeH: 0.74, insetPx: 10, brightness: 0.86 },
    { tex: smileyTex, wallMode: 0, depthFrac: 0.14, centerY: 0.12, sizeW: 0.42, sizeH: 0.42, insetPx: 12, brightness: 0.9 },
    { tex: genzoneNeonTex, wallMode: 0, depthFrac: 0.165, centerY: 0.48, sizeW: 1.24, sizeH: 0.5, insetPx: 22, emissive: 1, brightness: 1.24, order: 4 },
    { tex: goodVibesTex, wallMode: 0, depthFrac: 0.19, centerY: 0.08, sizeW: 0.46, sizeH: 0.58, insetPx: 10, brightness: 0.86 },
    { tex: cassetteTex, wallMode: 0, depthFrac: 0.21, centerY: -0.28, sizeW: 0.54, sizeH: 0.38, insetPx: 12, brightness: 0.88 },
    { tex: starNeonTex, wallMode: 0, depthFrac: 0.228, centerY: 0.38, sizeW: 0.42, sizeH: 0.42, insetPx: 22, emissive: 1, brightness: 1.22, order: 4 },
    { tex: davidTex, wallMode: 0, depthFrac: 0.255, centerY: 0.02, sizeW: 0.56, sizeH: 0.74, insetPx: 11, brightness: 0.9 },
    { tex: benchTex, wallMode: 0, depthFrac: 0.265, centerY: -0.58, sizeW: 1.48, sizeH: 0.62, insetPx: 30, brightness: 1.0, order: 4 },
    { tex: retroNeonTex, wallMode: 0, depthFrac: 0.312, centerY: 0.22, sizeW: 0.42, sizeH: 0.54, insetPx: 22, emissive: 1, brightness: 1.24, order: 4 },

    // Left wall deeper layer (keeps corridor rich around stations 02/03/04!)
    { tex: flyersTex, wallMode: 0, depthFrac: 0.39, centerY: -0.02, sizeW: 0.74, sizeH: 0.96, insetPx: 10, brightness: 0.78 },
    { tex: ivyTex, wallMode: 0, depthFrac: 0.45, centerY: 0.58, sizeW: 0.54, sizeH: 0.82, insetPx: 24, brightness: 0.72 },
    { tex: genzoneNeonTex, wallMode: 0, depthFrac: 0.495, centerY: 0.44, sizeW: 1.1, sizeH: 0.44, insetPx: 22, emissive: 1, brightness: 1.15, order: 4 },
    { tex: dreamBigTex, wallMode: 0, depthFrac: 0.54, centerY: -0.22, sizeW: 0.56, sizeH: 0.68, insetPx: 10, brightness: 0.8 },
    { tex: vinylTex, wallMode: 0, depthFrac: 0.59, centerY: 0.16, sizeW: 0.44, sizeH: 0.44, insetPx: 14, brightness: 0.85 },
    { tex: retroNeonTex, wallMode: 0, depthFrac: 0.64, centerY: 0.2, sizeW: 0.4, sizeH: 0.52, insetPx: 22, emissive: 1, brightness: 1.16, order: 4 },
    { tex: flyersTex, wallMode: 0, depthFrac: 0.71, centerY: -0.1, sizeW: 0.78, sizeH: 0.98, insetPx: 10, brightness: 0.74 },

    // --- RIGHT WALL: Posters, lightning bolt, checkered graphics & cyan strip ---
    { tex: cyanStripTex, wallMode: 1, depthFrac: 0.16, centerY: 0.52, sizeW: 1.18, sizeH: 0.22, insetPx: 20, emissive: 1, brightness: 1.18, order: 4 },
    { tex: checkerTex, wallMode: 1, depthFrac: 0.11, centerY: -0.46, sizeW: 0.5, sizeH: 0.62, insetPx: 10, brightness: 0.86 },
    { tex: playMoreTex, wallMode: 1, depthFrac: 0.145, centerY: -0.14, sizeW: 0.52, sizeH: 0.72, insetPx: 12, brightness: 0.88 },
    { tex: globeTex, wallMode: 1, depthFrac: 0.165, centerY: 0.26, sizeW: 0.48, sizeH: 0.58, insetPx: 10, brightness: 0.82 },
    { tex: justBeYouTex, wallMode: 1, depthFrac: 0.195, centerY: 0.28, sizeW: 0.56, sizeH: 0.76, insetPx: 12, brightness: 0.92 },
    { tex: boltNeonTex, wallMode: 1, depthFrac: 0.225, centerY: 0.04, sizeW: 0.4, sizeH: 0.58, insetPx: 22, emissive: 1, brightness: 1.24, order: 4 },
    { tex: flyersTex, wallMode: 1, depthFrac: 0.27, centerY: -0.22, sizeW: 0.68, sizeH: 0.88, insetPx: 10, brightness: 0.8 },
    { tex: cyanStripTex, wallMode: 1, depthFrac: 0.34, centerY: 0.52, sizeW: 1.18, sizeH: 0.22, insetPx: 20, emissive: 1, brightness: 1.18, order: 4 },
    { tex: justBeYouTex, wallMode: 1, depthFrac: 0.46, centerY: 0.24, sizeW: 0.54, sizeH: 0.74, insetPx: 12, brightness: 0.82 },
    { tex: boltNeonTex, wallMode: 1, depthFrac: 0.535, centerY: 0.06, sizeW: 0.4, sizeH: 0.58, insetPx: 22, emissive: 1, brightness: 1.18, order: 4 },
    { tex: playMoreTex, wallMode: 1, depthFrac: 0.6, centerY: -0.18, sizeW: 0.52, sizeH: 0.72, insetPx: 12, brightness: 0.82 },
    { tex: checkerTex, wallMode: 1, depthFrac: 0.65, centerY: -0.45, sizeW: 0.52, sizeH: 0.62, insetPx: 10, brightness: 0.78 },
    { tex: cyanStripTex, wallMode: 1, depthFrac: 0.66, centerY: 0.52, sizeW: 1.18, sizeH: 0.22, insetPx: 20, emissive: 1, brightness: 1.15, order: 4 },
    { tex: flyersTex, wallMode: 1, depthFrac: 0.74, centerY: -0.04, sizeW: 0.72, sizeH: 0.92, insetPx: 10, brightness: 0.74 },

    // --- CEILING: Hanging industrial amber pendant lamps receding down the hallway ---
    { tex: pendantTex, wallMode: 3, depthFrac: 0.16, centerX: 0.22, centerY: 0.58, sizeW: 0.54, sizeH: 0.76, insetPx: 0, emissive: 1, brightness: 1.12, order: 4 },
    { tex: pendantTex, wallMode: 3, depthFrac: 0.36, centerX: 0.14, centerY: 0.58, sizeW: 0.52, sizeH: 0.74, insetPx: 0, emissive: 1, brightness: 1.08, order: 4 },
    { tex: pendantTex, wallMode: 3, depthFrac: 0.56, centerX: 0.12, centerY: 0.58, sizeW: 0.5, sizeH: 0.72, insetPx: 0, emissive: 1, brightness: 1.04, order: 4 },
    { tex: pendantTex, wallMode: 3, depthFrac: 0.76, centerX: 0.08, centerY: 0.58, sizeW: 0.48, sizeH: 0.7, insetPx: 0, emissive: 1, brightness: 0.96, order: 4 },

    // --- FAR END: Tall indoor potted plant next to the TV & dark metal AV cart beneath TV ---
    { tex: tallPlantTex, wallMode: 3, depthFrac: 0.985, centerX: -0.44, centerY: -0.34, sizeW: 0.68, sizeH: 1.24, insetPx: 20, brightness: 0.85, keepLate: 1, order: 4 },
    { tex: avCartTex, wallMode: 3, depthFrac: 0.99, centerX: 0, centerY: -0.58, sizeW: 1.18, sizeH: 0.5, insetPx: 14, brightness: 0.95, keepLate: 1, order: 4 },
  ];

  const decalPrograms: Program[] = [];
  for (const prop of props) {
    const prog = new Program(gl, {
      vertex: DECAL_VERT,
      fragment: DECAL_FRAG,
      uniforms: {
        uTex: { value: prop.tex },
        uWallMode: { value: prop.wallMode },
        uHalfW: { value: 640 },
        uHalfH: { value: 380 },
        uLength: { value: 4200 },
        uDepthFrac: { value: prop.depthFrac },
        uCenterX: { value: prop.centerX ?? 0 },
        uCenterY: { value: prop.centerY },
        uSizeW: { value: prop.sizeW },
        uSizeH: { value: prop.sizeH },
        uInsetPx: { value: prop.insetPx ?? 10 },
        uEmissive: { value: prop.emissive ?? 0 },
        uBrightness: { value: prop.brightness ?? 0.9 },
        uTunnelAlpha: { value: 0 },
        uProgress: { value: 0 },
        uKeepLate: { value: prop.keepLate ?? 0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      cullFace: false,
    });
    prog.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    decalPrograms.push(prog);
    const mesh = new Mesh(gl, { geometry: quadGeo, program: prog });
    mesh.frustumCulled = false;
    mesh.renderOrder = prop.order ?? 3;
    mesh.setParent(scene);
  }

  // 4. Floating neon/amber dust motes catching corridor light beams
  const dustCount = lowEnd ? 240 : 480;
  const dustGeo = buildDustGeometry(gl, dustCount);
  geometries.push(dustGeo);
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
  dustMesh.renderOrder = 5;
  dustMesh.setParent(scene);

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

      beamProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      beamProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      beamProgram.uniforms["uLength"]!.value = state.L;
      beamProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      beamProgram.uniforms["uProgress"]!.value = state.p;

      for (const dp of decalPrograms) {
        dp.uniforms["uHalfW"]!.value = state.roomHalfW;
        dp.uniforms["uHalfH"]!.value = state.roomHalfH;
        dp.uniforms["uLength"]!.value = state.L;
        dp.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
        dp.uniforms["uProgress"]!.value = state.p;
      }

      dustProgram.uniforms["uHalfW"]!.value = state.roomHalfW;
      dustProgram.uniforms["uHalfH"]!.value = state.roomHalfH;
      dustProgram.uniforms["uLength"]!.value = state.L;
      dustProgram.uniforms["uTime"]!.value = tSec;
      dustProgram.uniforms["uDpr"]!.value = dpr;
      dustProgram.uniforms["uTunnelAlpha"]!.value = tunnelAlpha;
      dustProgram.uniforms["uProgress"]!.value = state.p;

      renderer.render({ scene, camera, clear: false });
    },
    dispose() {
      geometries.forEach((g) => g.remove());
      textures.forEach((t) => {
        if (t.texture) gl.deleteTexture(t.texture);
      });
    },
  };
}
