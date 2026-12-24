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
  createBrickConcreteCanvas,
  createConcreteFloorCanvas,
  createFluidSwirlMuralCanvas,
  createGenZoneGalleryHeroCanvas,
  createGlobePosterCanvas,
  createIndustrialCeilingCanvas,
  createPortalDoorwayFrameCanvas,
  createRightAngledBandsCanvas,
  createTrackSpotLightCanvas,
} from "./corridorArt";
import { SCENE1_AIR_DUST_ENABLED } from "../scene1/config";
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

  uniform sampler2D uWallTex;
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

    vec3 wallTex = texture2D(uWallTex, isBack > 0.5 ? vec2(u * 2.0, vUv.y * 1.4) : vec2(d * 8.0, (ny * 0.5 + 0.5) * 1.5)).rgb;
    vec3 floorTex = texture2D(uFloorTex, vec2(nx * 1.5, d * 9.0)).rgb;
    vec3 ceilTex = texture2D(uCeilTex, vec2(nx * 1.5 + 0.5, d * 8.5)).rgb;

    vec3 baseCol = wallTex * (isLeft + isRight + isBack) + ceilTex * isCeil + floorTex * isFloor;

    float edgeDist = min(u, 1.0 - u);
    float ao = 0.42 + 0.58 * smoothstep(0.0, 0.24, edgeDist);
    float baseAmbient = mix(0.56, 0.26, isCeil) * ao;

    vec3 GOLD = vec3(1.0, 0.72, 0.38);
    vec3 AMBER = vec3(0.92, 0.54, 0.22);
    vec3 CYAN = vec3(0.12, 0.84, 0.92);
    vec3 MAGENTA = vec3(0.86, 0.22, 0.56);

    // Warm gallery track spotlights spaced evenly along the corridor
    float p1 = pool(d, 0.14, 0.12, nx, 0.05, 0.58);
    float p2 = pool(d, 0.35, 0.12, nx, 0.05, 0.58);
    float p3 = pool(d, 0.55, 0.12, nx, -0.05, 0.58);
    float p4 = pool(d, 0.76, 0.13, nx, 0.0, 0.62);
    float lamps = (p1 + p2 + p3 + p4) * (0.98 + 0.02 * sin(uTime * 2.2));

    vec3 light = vec3(0.09, 0.085, 0.095);
    light += GOLD * lamps * (0.28 + 0.38 * isFloor + 0.18 * (isLeft + isRight));

    // Left matte plaster wall: subtle edge glow behind gold/cyan/magenta fluid murals
    float lGold = pool(d, 0.09, 0.12, ny, -0.2, 0.65);
    float lCyan = pool(d, 0.34, 0.14, ny, -0.35, 0.6);
    float lPink = pool(d, 0.68, 0.16, ny, -0.15, 0.65);
    light += isLeft * (GOLD * lGold * 0.48 + CYAN * lCyan * 0.42 + MAGENTA * lPink * 0.38);

    // Right wall: crisp cool-cyan slate sheen & deep portal edge warmth
    float rCyan = pool(d, 0.48, 0.16, ny, 0.0, 0.62);
    float rPink = pool(d, 0.74, 0.16, ny, -0.1, 0.62);
    float rGold = pool(d, 0.18, 0.14, ny, -0.2, 0.62);
    light += isRight * (CYAN * rCyan * 0.44 + MAGENTA * rPink * 0.42 + GOLD * rGold * 0.34);

    // Ceiling subtle track warmth
    light += isCeil * (GOLD * lamps * 0.34);

    // Mirror-sheen dark architectural floor reflections (warm doorway U-portal + left/right wall fluid reflections)
    if (isFloor > 0.5) {
      float floorSheen = 0.78 + 0.72 * pow(max(0.0, 1.0 - abs(nx)), 1.45);
      // Signature warm-amber vertical cove reflections from doorway portal frame at back
      float portalLeft = exp(-pow((nx + 0.54) / 0.12, 2.0)) * smoothstep(0.55, 0.98, d);
      float portalRight = exp(-pow((nx - 0.54) / 0.12, 2.0)) * smoothstep(0.55, 0.98, d);
      float fPortal = pool(d, 0.91, 0.18, nx, 0.0, 0.56);
      float fGold = pool(d, 0.12, 0.12, nx, -0.42, 0.44) + pool(d, 0.48, 0.16, nx, 0.0, 0.52);
      float fCyan = pool(d, 0.28, 0.14, nx, -0.25, 0.46) + pool(d, 0.56, 0.15, nx, 0.42, 0.46);
      float fPink = pool(d, 0.38, 0.15, nx, 0.35, 0.46) + pool(d, 0.76, 0.15, nx, 0.38, 0.48);
      light += (
        GOLD * (fPortal * 0.85 + (portalLeft + portalRight) * 1.15 + fGold * 0.42) +
        AMBER * fPortal * 0.35 +
        CYAN * fCyan * 0.46 +
        MAGENTA * fPink * 0.44
      ) * floorSheen;
    }

    // Back wall framing portal ambient glow + magenta wisp
    if (isBack > 0.5) {
      float bGold = exp(-((nx * nx) / 0.65 + (ny * ny) / 0.65));
      float bPink = exp(-(((nx - 0.52) * (nx - 0.52)) / 0.28 + ((ny - 0.12) * (ny - 0.12)) / 0.36));
      light += GOLD * bGold * 0.46 + MAGENTA * bPink * 0.36;
    }

    vec3 col = baseCol * (baseAmbient + light * 1.55);
    col += light * (isFloor > 0.5 ? 0.24 : 0.095);

    float haze = smoothstep(0.55, 1.0, d) * 0.14;
    col = mix(col, vec3(0.08, 0.075, 0.085) + GOLD * 0.04, haze);
    if (uLowEnd < 0.5) {
      float g = (hash12(floor(gl_FragCoord.xy) + floor(mod(uTime, 120.0) * 10.0)) - 0.5) * 0.024;
      col += g;
    }

    float approachDim = mix(1.0, 0.14, smoothstep(0.82, 0.95, uProgress));
    col *= approachDim;

    float a = clamp(uTunnelAlpha, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a);
  }
`;

const BEAM_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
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
    vec3 metal = mix(vec3(0.035, 0.035, 0.044), vec3(0.15, 0.11, 0.13), rim);
    float approachDim = mix(1.0, 0.12, smoothstep(0.80, 0.93, uProgress));
    float a = clamp(uTunnelAlpha * approachDim, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(metal * a, a);
  }
`;

const DECAL_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uWallMode; // 0 left, 1 right, 2 floor flat, 3 +Z face
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uDepthFrac;
  uniform float uCenterX;
  uniform float uCenterY;
  uniform float uSizeW;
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
      float zOff = position.x * -w;
      wp = vec3(-uHalfW + uInsetPx, uCenterY * uHalfH + position.y * h, zBase + zOff);
    } else if (uWallMode < 1.5) {
      float zOff = position.x * w;
      wp = vec3(uHalfW - uInsetPx, uCenterY * uHalfH + position.y * h, zBase + zOff);
    } else if (uWallMode < 2.5) {
      wp = vec3(uCenterX * uHalfW + position.x * w, -uHalfH + uInsetPx, zBase - position.y * h);
    } else {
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
  uniform float uKeepLate;

  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.02) discard;

    float dimStart = mix(0.78, 0.85, uKeepLate);
    float dimFloor = mix(0.14, 0.35, uKeepLate);
    float approachDim = mix(1.0, dimFloor, smoothstep(dimStart, 0.94, uProgress));
    float farFog = 1.0 - smoothstep(0.92, 1.05, vDepth) * 0.14;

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
    float endFade = 1.0 - smoothstep(0.82, 0.96, uProgress) * 0.82;
    float nearFade = smoothstep(10.0, 150.0, dist);
    float farFade = 1.0 - smoothstep(uLength * 0.6, uLength * 1.02, dist);
    vAlpha = twinkle * nearFade * farFade * endFade * uTunnelAlpha * 0.22;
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

function makeTexture(gl: OGLRenderingContext, canvas: HTMLCanvasElement, repeat = false): Texture {
  return new Texture(gl, {
    image: canvas,
    wrapS: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    wrapT: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR_MIPMAP_LINEAR,
    magFilter: gl.LINEAR,
    generateMipmaps: true,
    premultiplyAlpha: false,
  });
}

function buildCorridorGeometry(gl: OGLRenderingContext) {
  const segsZ = 20;
  const pos: number[] = [];
  const uvs: number[] = [];
  const wallIds: number[] = [];
  const indices: number[] = [];

  const defs: Array<{ id: number; p0: [number, number]; p1: [number, number] }> = [
    { id: 0, p0: [-1, -1], p1: [-1, 1] },
    { id: 1, p0: [1, 1], p1: [1, -1] },
    { id: 2, p0: [-1, 1], p1: [1, 1] },
    { id: 3, p0: [1, -1], p1: [-1, -1] },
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
  const pos = new Float32Array([
    -1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1,
    -1, -1, -1, 1, -1, -1, -1, -1, 1, 1, -1, 1,
  ]);
  const idx = new Uint16Array([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const instZ = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    instZ[i] = (i + 0.55) / (count + 0.5);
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
    [1.0, 0.2, 0.62],
    [0.68, 0.28, 1.0],
    [0.12, 0.85, 1.0],
    [1.0, 0.68, 0.28],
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

  // Matte gallery corridor base textures
  const wallTex = regTex(createBrickConcreteCanvas(), true);
  const floorTex = regTex(createConcreteFloorCanvas(), true);
  const ceilTex = regTex(createIndustrialCeilingCanvas(), true);

  // Gallery architectural murals, fluid edge swirls, diagonal slate bands, track spotlights & back portal
  const fluidGoldLeftTex = regTex(createFluidSwirlMuralCanvas("gold_cyan_pink"));
  const fluidPinkRightTex = regTex(createFluidSwirlMuralCanvas("pink_cyan_gold"));
  const heroGalleryTex = regTex(createGenZoneGalleryHeroCanvas());
  const rightBandsTex = regTex(createRightAngledBandsCanvas());
  const globeTex = regTex(createGlobePosterCanvas());
  const spotTex = regTex(createTrackSpotLightCanvas());
  const portalFrameTex = regTex(createPortalDoorwayFrameCanvas());

  const wallGeo = buildCorridorGeometry(gl);
  geometries.push(wallGeo);
  const wallProgram = new Program(gl, {
    vertex: WALL_VERT,
    fragment: WALL_FRAG,
    uniforms: {
      uWallTex: { value: wallTex },
      uFloorTex: { value: floorTex },
      uCeilTex: { value: ceilTex },
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4600 },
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

  const beamGeo = buildCeilingBeamsGeometry(gl, lowEnd ? 8 : 12);
  geometries.push(beamGeo);
  const beamProgram = new Program(gl, {
    vertex: BEAM_VERT,
    fragment: BEAM_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4600 },
      uTunnelAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    transparent: false,
    depthTest: true,
    depthWrite: true,
    cullFace: false,
  });
  const beamMesh = new Mesh(gl, { geometry: beamGeo, program: beamProgram });
  beamMesh.frustumCulled = false;
  beamMesh.renderOrder = 1;
  beamMesh.setParent(scene);

  const quadGeo = buildQuadGeometry(gl);
  geometries.push(quadGeo);

  // Clean architectural placement framing each DOM Pillar + Panel Message bay inside perimeter fluid waves
  const props: PropPlacement[] = [
    // --- ENTRANCE GALLERY MURAL ACCENTS (Left & Right) ---
    { tex: globeTex, wallMode: 0, depthFrac: 0.024, centerY: 0.72, sizeW: 0.22, sizeH: 0.26, insetPx: 8, brightness: 0.92, order: 2 },
    { tex: fluidGoldLeftTex, wallMode: 0, depthFrac: 0.055, centerY: -0.04, sizeW: 1.45, sizeH: 1.9, insetPx: 4, brightness: 0.95, order: 2 },
    { tex: rightBandsTex, wallMode: 1, depthFrac: 0.06, centerY: -0.1, sizeW: 0.95, sizeH: 1.1, insetPx: 4, brightness: 0.92, order: 2 },

    // --- BAY 1 (LEFT d=0.14): Perimeter fluid swirl framing 01 ABOUT + FACULTY MESSAGE ---
    { tex: fluidGoldLeftTex, wallMode: 0, depthFrac: 0.14, centerY: -0.02, sizeW: 1.65, sizeH: 1.92, insetPx: 4, brightness: 0.96, order: 2 },

    // --- GALLERY HERO MURAL BETWEEN BAY 1 & BAY 2 (compact so it never touches Bay 2 "OUR MISSION") ---
    { tex: heroGalleryTex, wallMode: 0, depthFrac: 0.242, centerY: 0.0, sizeW: 0.94, sizeH: 1.06, insetPx: 6, brightness: 1.0, order: 2 },

    // --- BAY 2 (LEFT d=0.325): Perimeter fluid swirl framing 02 MISSION + PRESIDENT MESSAGE ---
    { tex: fluidPinkRightTex, wallMode: 0, depthFrac: 0.325, centerY: -0.02, sizeW: 1.65, sizeH: 1.92, insetPx: 4, brightness: 0.96, order: 2 },

    // --- LEFT WALL FAR TRANSITION (diagonal subtle fluid waves leading to portal) ---
    { tex: fluidGoldLeftTex, wallMode: 0, depthFrac: 0.56, centerY: -0.08, sizeW: 1.75, sizeH: 1.86, insetPx: 4, brightness: 0.84, order: 2 },
    { tex: fluidPinkRightTex, wallMode: 0, depthFrac: 0.80, centerY: -0.1, sizeW: 1.65, sizeH: 1.82, insetPx: 4, brightness: 0.78, order: 2 },

    // --- RIGHT WALL SLATE BANDS & BAY 3 / BAY 4 FLUID FRAMES ---
    { tex: rightBandsTex, wallMode: 1, depthFrac: 0.26, centerY: 0.0, sizeW: 1.15, sizeH: 1.25, insetPx: 4, brightness: 0.9, order: 2 },
    { tex: globeTex, wallMode: 1, depthFrac: 0.39, centerY: 0.72, sizeW: 0.2, sizeH: 0.24, insetPx: 8, brightness: 0.88, order: 2 },
    { tex: fluidPinkRightTex, wallMode: 1, depthFrac: 0.505, centerY: -0.02, sizeW: 1.65, sizeH: 1.92, insetPx: 4, brightness: 0.96, order: 2 },
    { tex: fluidGoldLeftTex, wallMode: 1, depthFrac: 0.655, centerY: -0.02, sizeW: 1.65, sizeH: 1.92, insetPx: 4, brightness: 0.96, order: 2 },
    { tex: rightBandsTex, wallMode: 1, depthFrac: 0.84, centerY: -0.06, sizeW: 1.15, sizeH: 1.3, insetPx: 4, brightness: 0.88, keepLate: 1, order: 2 },

    // --- CEILING TRACK SPOTLIGHTS ---
    { tex: spotTex, wallMode: 3, depthFrac: 0.14, centerX: -0.18, centerY: 0.56, sizeW: 0.42, sizeH: 0.7, insetPx: 0, emissive: 1, brightness: 1.05, order: 4 },
    { tex: spotTex, wallMode: 3, depthFrac: 0.34, centerX: 0.2, centerY: 0.56, sizeW: 0.42, sizeH: 0.7, insetPx: 0, emissive: 1, brightness: 1.02, order: 4 },
    { tex: spotTex, wallMode: 3, depthFrac: 0.54, centerX: -0.12, centerY: 0.56, sizeW: 0.4, sizeH: 0.68, insetPx: 0, emissive: 1, brightness: 0.98, order: 4 },
    { tex: spotTex, wallMode: 3, depthFrac: 0.74, centerX: 0.16, centerY: 0.56, sizeW: 0.4, sizeH: 0.68, insetPx: 0, emissive: 1, brightness: 0.92, order: 4 },

    // --- SIGNATURE FAR END WARM-GOLD ARCHITECTURAL DOORWAY PORTAL FRAME ---
    { tex: portalFrameTex, wallMode: 3, depthFrac: 0.985, centerX: 0, centerY: -0.02, sizeW: 1.78, sizeH: 1.88, insetPx: 14, emissive: 1, brightness: 1.18, keepLate: 1, order: 3 },
  ];

  const decalPrograms: Program[] = [];
  for (const prop of props) {
    // Omit translucent overhead spotlight cone quads on mobile/low-end so no horizontal halo bars ghost the ceiling
    if (lowEnd && prop.tex === spotTex) continue;
    const prog = new Program(gl, {
      vertex: DECAL_VERT,
      fragment: DECAL_FRAG,
      uniforms: {
        uTex: { value: prop.tex },
        uWallMode: { value: prop.wallMode },
        uHalfW: { value: 640 },
        uHalfH: { value: 380 },
        uLength: { value: 4600 },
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

  const dustCount = lowEnd ? 220 : 440;
  const dustGeo = buildDustGeometry(gl, dustCount);
  geometries.push(dustGeo);
  const dustProgram = new Program(gl, {
    vertex: DUST_VERT,
    fragment: DUST_FRAG,
    uniforms: {
      uHalfW: { value: 640 },
      uHalfH: { value: 380 },
      uLength: { value: 4600 },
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
  dustMesh.visible = SCENE1_AIR_DUST_ENABLED;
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
      const fov = state.fovDeg;
      const far = state.L + state.P + 4000;

      if (Math.abs(fov - lastFov) > 0.01 || Math.abs(aspect - lastAspect) > 0.001 || Math.abs(far - lastFar) > 10) {
        lastFov = fov;
        lastAspect = aspect;
        lastFar = far;
        camera.perspective({ fov, aspect, near: 10, far });
      }

      // Exact camera match with CSS DOM transform:
      // perspective(P) -> translateZ(P) rotateX(pitch) rotateY(yaw) translate3d(-camX, camY, -P + travel)
      camera.position.set(state.camX, state.camY, state.P - state.travel);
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
