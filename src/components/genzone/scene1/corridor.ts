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
  createGlobePosterCanvas,
  createIndustrialCeilingCanvas,
  createRightAngledBandsCanvas,
  createTrackSpotLightCanvas,
} from "@/components/genzone/scene2/corridorArt";
import { hexToRgbVec, type Scene1Config, type Scene1Tier } from "./config";

const DEG2RAD = Math.PI / 180;

const CORRIDOR_VERTEX = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;
  attribute float aSurfaceId; // 0 left wall, 1 right wall, 2 ceiling, 3 floor, 4 back wall

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uZStart;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vSurfaceId;

  void main() {
    vec3 wp;
    if (aSurfaceId > 3.5) {
      wp = vec3(position.x * uHalfW, position.y * uHalfH, -uLength);
    } else {
      float z = mix(uZStart, -uLength, uv.y);
      wp = vec3(position.x * uHalfW, position.y * uHalfH, z);
    }
    vWorldPos = wp;
    vUv = uv;
    vSurfaceId = aSurfaceId;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

// Shared palette + fbm + calm-zone GLSL utilities injected into each surface shader
const SHARED_GLSL = /* glsl */ `
  uniform vec3 uCyan;
  uniform vec3 uViolet;
  uniform vec3 uPink;
  uniform vec3 uOrange;
  uniform vec3 uYellow;
  uniform vec3 uCharcoalDark;
  uniform vec3 uCharcoalLight;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uTime;
  uniform float uRibbonOpacity;
  uniform float uRibbonSpeed;
  uniform float uGrainOpacity;
  uniform float uCalmCenterFrac;
  uniform float uFogDensity;
  uniform float uOctaves;
  uniform float uFlare;
  uniform float uFocus;
  uniform float uBrightness;
  uniform float uAlpha;
  uniform float uFarScreenEnabled;
  uniform float uFarScreenBright;
  uniform float uFloorReflection;
  uniform float uLowEnd;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p, float octs) {
    float sum = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.82, -0.57, 0.57, 0.82);
    for (int i = 0; i < 4; i += 1) {
      if (float(i) >= octs) break;
      sum += amp * vnoise(p);
      p = rot * p * 2.04 + vec2(11.3, 4.7);
      amp *= 0.5;
    }
    return sum;
  }

  // Smooth cyclic ping-pong mapping [0..1] across cyan -> violet -> pink -> orange -> yellow with ZERO fract jumps
  vec3 samplePalette(float t) {
    float cyc = abs(fract(t * 0.5) * 2.0 - 1.0);
    float s = cyc * 4.0;
    vec3 c0 = mix(uCyan, uViolet, smoothstep(0.0, 1.0, s));
    vec3 c1 = mix(c0, uPink, smoothstep(1.0, 2.0, s));
    vec3 c2 = mix(c1, uOrange, smoothstep(2.0, 3.0, s));
    return mix(c2, uYellow, smoothstep(3.0, 4.0, s));
  }

  vec3 triDither(vec2 fragCoord, float timeSec) {
    vec2 ip = floor(fragCoord);
    float n1 = hash12(ip + fract(timeSec) * 19.3);
    float n2 = hash12(ip + vec2(17.1, 31.7) + fract(timeSec) * 7.1);
    return vec3((n1 + n2 - 1.0) * (1.0 / 255.0));
  }

  // Wrap time safely so Android GPUs never lose float mantissa precision after long uptime
  vec3 evalSilkRibbon(vec2 flowUv, float d, float dofBlur, float speedMul, float sideBias) {
    float t = mod(uTime, 120.0) * uRibbonSpeed * speedMul;
    vec2 warpedUv = vec2(flowUv.x * 0.92, flowUv.y * 0.68);
    vec2 q = vec2(
      fbm(warpedUv + vec2(t * 0.7, -t * 0.28), uOctaves),
      fbm(warpedUv * 1.24 + vec2(4.6 - t * 0.42, 1.9 + t * 0.48), uOctaves)
    );
    float w1 = fbm(warpedUv * 1.15 + 1.85 * q + vec2(-t * 0.25, 0.12 * t), uOctaves);
    float w2 = fbm(warpedUv * 0.85 - 1.45 * q.yx + vec2(2.3, t * 0.22), uOctaves);

    float bandA = exp(-pow((w1 - 0.50) / (0.14 + dofBlur * 0.14), 2.0));
    float bandB = exp(-pow((w2 - 0.48) / (0.19 + dofBlur * 0.16), 2.0)) * 0.72;
    float veil = exp(-pow((q.x - 0.50) / 0.26, 2.0)) * 0.42;
    float silk = clamp((bandA * 0.78 + bandB * 0.56 + veil * 0.45), 0.0, 1.0);
    silk = smoothstep(0.08, 0.95, silk);

    float palIdx = d * 1.15 + sideBias + q.y * 0.42 + w2 * 0.25;
    vec3 palCol = samplePalette(palIdx);
    return palCol * silk;
  }
`;

// 1. SIDE & BACK WALL FRAGMENT SHADER (panel seams, AO, calm middle zones, silky aurora ribbons, fine grain)
const CORRIDOR_WALL_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uWallTex;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vSurfaceId;

  ${SHARED_GLSL}

  void main() {
    float isBack = step(3.5, vSurfaceId);
    float isLeft = step(vSurfaceId, 0.5);
    float d = clamp(-vWorldPos.z / max(1.0, uLength), 0.0, 1.0);
    float ny = clamp(vWorldPos.y / max(1.0, uHalfH), -1.0, 1.0);
    float nx = clamp(vWorldPos.x / max(1.0, uHalfW), -1.0, 1.0);

    // Satin concrete + recessed architectural wall panel grid (zero flat fill)
    vec2 surfaceUv = isBack > 0.5
      ? vec2((nx * 0.5 + 0.5) * 1.8, (ny * 0.5 + 0.5) * 1.4)
      : vec2(d * 7.5, (ny * 0.5 + 0.5) * 1.6);
    vec3 texCol = texture2D(uWallTex, surfaceUv).rgb;
    vec3 matte = mix(uCharcoalDark, uCharcoalLight, smoothstep(0.03, 0.18, texCol.r));

    // Recessed architectural wall panel bays & micro ambient-occlusion seams
    float panelCoord = isBack > 0.5 ? (nx * 0.5 + 0.5) * 3.0 : d * 7.0;
    float panelFract = fract(panelCoord);
    float vBayFract = fract((ny * 0.5 + 0.5) * 2.0);
    float seamX = min(panelFract, 1.0 - panelFract);
    float seamY = min(vBayFract, 1.0 - vBayFract);
    float minSeam = min(seamX, seamY * 0.72);
    float seamAo = 0.44 + 0.56 * smoothstep(0.0, 0.085, minSeam);
    float recessedSheen = mix(0.87, 1.07, smoothstep(0.035, 0.085, minSeam));
    matte = matte * seamAo * recessedSheen;

    // Subtle ceiling/floor corner ambient occlusion
    float vertEdge = min(ny * 0.5 + 0.5, 1.0 - (ny * 0.5 + 0.5));
    matte *= 0.50 + 0.50 * smoothstep(0.0, 0.25, vertEdge);

    // Thin hairline glow hugging selected vertical panel seams
    float hairlineMask = exp(-pow(seamX / 0.014, 2.0)) * smoothstep(0.22, 0.55, abs(ny));
    vec3 seamTint = samplePalette(floor(panelCoord) * 0.32 + (1.0 - isLeft) * 0.5);
    vec3 seamGlow = seamTint * hairlineMask * (0.085 + uFlare * 0.07);

    // Calm-zone masks (>= 45% of each wall remains dark, low-detail calm charcoal):
    // 1) Quiet middle bands; 2) Calm bays alternating down depth so dark spaces sit cleanly between ribbons
    float bandBottom = smoothstep(-0.16, -0.82, ny);
    float bandTop = smoothstep(0.36, 0.88, ny);
    float bayWave = 0.55 + 0.45 * sin(d * 12.5 + isLeft * 2.1);
    float seamBand = exp(-pow(seamX / 0.14, 2.0)) * 0.65;
    float calmWallZone = clamp((max(bandBottom, bandTop * 0.72) * bayWave) + seamBand * 0.35, 0.0, 1.0);
    // Keep center horizontal bay quiet behind centered logo
    float centerQuiet = isBack > 0.5
      ? smoothstep(uCalmCenterFrac * 0.45, uCalmCenterFrac * 1.15, abs(nx))
      : 1.0 - exp(-pow((ny + 0.04) / 0.26, 2.0)) * 0.78;

    float dofBlur = (1.0 - smoothstep(0.08, 0.68, d)) * (0.72 + (1.0 - uFocus) * 0.85);
    vec2 flowUv = isBack > 0.5
      ? vec2(nx * 2.0, ny * 2.2)
      : vec2(d * 3.4 + (1.0 - isLeft) * 1.7, ny * 2.0);
    vec3 silkCol = evalSilkRibbon(flowUv, d, dofBlur, isLeft > 0.5 ? 1.0 : -0.85, isLeft > 0.5 ? 0.05 : 0.68);
    float ribbonGain = min(uRibbonOpacity, 0.34) * (1.0 + uFlare * 0.32);
    vec3 ribbonLight = silkCol * ribbonGain * calmWallZone * centerQuiet * (1.0 - isBack * 0.76);

    // Subtle overhead warm-amber / yellow spotlight scallops along side walls
    float s0 = exp(-pow((d - 0.18) / 0.11, 2.0));
    float s1 = exp(-pow((d - 0.46) / 0.12, 2.0));
    float s2 = exp(-pow((d - 0.76) / 0.13, 2.0));
    float spotScallop = (s0 + s1 + s2) * smoothstep(-0.3, 0.85, ny);
    vec3 spotColor = mix(uYellow, uOrange, 0.48);

    // Combine shaded surface + restrained palette highlights
    vec3 lit = matte * (0.78 + spotScallop * 0.35)
      + spotColor * spotScallop * 0.055 * (1.0 + uFlare * 0.25)
      + seamGlow
      + ribbonLight;

    // Back wall soft framing aura behind portal (kept well dimmer than centered hero logo)
    if (isBack > 0.5 && uFarScreenEnabled > 0.5) {
      float portalAura = exp(-((nx * nx) / 0.28 + (ny * ny) / 0.34));
      lit += mix(uViolet, uPink, 0.5) * portalAura * (0.09 * uFarScreenBright);
    }

    // Exp2 atmospheric depth fog pulling deep wall toward dark charcoal
    float dist = max(0.0, -vWorldPos.z + uHalfW * 0.3);
    float fogT = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    lit = mix(lit, uCharcoalDark * 0.92, clamp(fogT * 0.88, 0.0, 0.92));

    // Integer-pixel grain on desktop only (mobile avoids screen-space beat/scanlines on high-DPR displays)
    if (uLowEnd < 0.5) {
      float grain = (hash12(floor(gl_FragCoord.xy)) - 0.5) * uGrainOpacity;
      lit += grain;
    }
    lit += triDither(gl_FragCoord.xy, uTime);
    lit *= mix(0.42, 1.0, uFocus) * uBrightness;

    float a = clamp(uAlpha, 0.0, 1.0);
    gl_FragColor = vec4(max(vec3(0.0), lit) * a, a);
  }
`;

// 2. CEILING FRAGMENT SHADER (perforated recessed acoustic panels, beam shadow troughs, spotlight wash, grain)
const CORRIDOR_CEILING_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uCeilTex;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  ${SHARED_GLSL}

  void main() {
    float d = clamp(-vWorldPos.z / max(1.0, uLength), 0.0, 1.0);
    float nx = clamp(vWorldPos.x / max(1.0, uHalfW), -1.0, 1.0);

    vec3 texCol = texture2D(uCeilTex, vec2(nx * 1.4 + 0.5, d * 8.0)).rgb;
    vec3 baseCeil = mix(uCharcoalDark * 0.88, uCharcoalLight * 0.95, smoothstep(0.02, 0.22, texCol.r));

    // Repeating architectural recessed acoustic ceiling tile grid & fine micro-perforation texture
    vec2 tileUv = vec2((nx * 0.5 + 0.5) * 4.0, d * 14.0);
    vec2 tf = fract(tileUv);
    float tileEdge = min(min(tf.x, 1.0 - tf.x), min(tf.y, 1.0 - tf.y));
    float tileAo = 0.5 + 0.5 * smoothstep(0.0, 0.09, tileEdge);

    vec2 perfCell = fract(tileUv * vec2(18.0, 18.0));
    float perfDist = length(perfCell - 0.5);
    float perfMask = mix(0.84, 1.02, smoothstep(0.18, 0.34, perfDist)) * step(0.06, tileEdge);

    // Subtle track-rail bounce light & gentle ribbon wash along ceiling edges
    float sideBounce = smoothstep(0.32, 0.96, abs(nx));
    vec3 bounceCol = samplePalette(d * 1.2 + nx * 0.22);
    float spotGlow = exp(-pow((d - 0.22) / 0.12, 2.0) - pow((nx + 0.18) / 0.42, 2.0))
      + exp(-pow((d - 0.50) / 0.13, 2.0) - pow((nx - 0.18) / 0.42, 2.0));

    vec3 lit = baseCeil * tileAo * perfMask * (0.85 + spotGlow * 0.4)
      + mix(uYellow, uOrange, 0.45) * spotGlow * 0.08 * (1.0 + uFlare * 0.2)
      + bounceCol * sideBounce * min(uRibbonOpacity, 0.32) * 0.22;

    float dist = max(0.0, -vWorldPos.z + uHalfW * 0.2);
    float fogT = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    lit = mix(lit, uCharcoalDark * 0.88, clamp(fogT * 0.9, 0.0, 0.92));

    if (uLowEnd < 0.5) {
      float grain = (hash12(floor(gl_FragCoord.xy)) - 0.5) * uGrainOpacity;
      lit += grain;
    }
    lit += triDither(gl_FragCoord.xy, uTime);
    lit *= mix(0.42, 1.0, uFocus) * uBrightness;

    float a = clamp(uAlpha, 0.0, 1.0);
    gl_FragColor = vec4(max(vec3(0.0), lit) * a, a);
  }
`;

// 3. FLOOR FRAGMENT SHADER (polished speckled concrete, slab joints, wet streaks, blurred mirror reflections)
const CORRIDOR_FLOOR_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uFloorTex;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  ${SHARED_GLSL}

  void main() {
    float d = clamp(-vWorldPos.z / max(1.0, uLength), 0.0, 1.0);
    float nx = clamp(vWorldPos.x / max(1.0, uHalfW), -1.0, 1.0);

    vec3 texCol = texture2D(uFloorTex, vec2(nx * 1.4, d * 8.5)).rgb;
    vec3 concrete = mix(uCharcoalDark, uCharcoalLight, smoothstep(0.02, 0.22, texCol.r));

    // Soft concrete slab tile joints + micro mineral aggregate speckle
    vec2 slab = fract(vec2((nx * 0.5 + 0.5) * 3.0, d * 10.0));
    float joint = min(min(slab.x, 1.0 - slab.x), min(slab.y, 1.0 - slab.y));
    float jointAo = 0.62 + 0.38 * smoothstep(0.0, 0.045, joint);

    // Subtle directional wet-concrete sheen streaks along Z
    float wetNoise = fbm(vec2(nx * 4.5, d * 9.0), min(uOctaves, 2.0));
    float wetStreak = smoothstep(0.42, 0.72, wetNoise);
    concrete *= jointAo * (0.85 + 0.28 * wetStreak);

    // Desktop/tablet blurred mirror reflections of ribbons, overhead spotlights & far screen
    vec3 reflection = vec3(0.0);
    if (uFloorReflection > 0.5) {
      float mirrorBand = smoothstep(0.18, 0.96, abs(nx));
      float absX = abs(nx);
      vec2 reflUv = vec2(d * 3.1 + (nx < 0.0 ? 0.0 : 1.7), -0.45 + absX * 0.45);
      vec3 ribbonRefl = evalSilkRibbon(reflUv, d, 0.92 + (1.0 - wetStreak) * 0.35, nx < 0.0 ? 0.9 : -0.75, nx < 0.0 ? 0.05 : 0.68);
      reflection += ribbonRefl * mirrorBand * min(uRibbonOpacity, 0.32) * (0.34 + 0.38 * wetStreak) * (1.0 + uFlare * 0.25);

      // Overhead warm-amber spotlight floor pools
      float p1 = exp(-pow((d - 0.22) / 0.11, 2.0) - pow((nx + 0.16) / 0.42, 2.0));
      float p2 = exp(-pow((d - 0.50) / 0.12, 2.0) - pow((nx - 0.16) / 0.44, 2.0));
      float p3 = exp(-pow((d - 0.76) / 0.13, 2.0) - pow(nx / 0.48, 2.0));
      reflection += mix(uYellow, uOrange, 0.45) * (p1 + p2 + p3) * (0.14 + 0.08 * wetStreak) * (1.0 + uFlare * 0.25);

      // Far doorway gentle floor reflection strip
      if (uFarScreenEnabled > 0.5) {
        float farStreak = exp(-pow(nx / 0.28, 2.0)) * smoothstep(0.55, 0.98, d);
        reflection += mix(uOrange, uViolet, 0.55) * farStreak * (0.24 * uFarScreenBright) * (0.65 + 0.35 * wetStreak);
      }
    }

    vec3 lit = concrete + reflection;

    float dist = max(0.0, -vWorldPos.z + uHalfW * 0.25);
    float fogT = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    lit = mix(lit, uCharcoalDark * 0.9, clamp(fogT * 0.88, 0.0, 0.92));

    if (uLowEnd < 0.5) {
      float grain = (hash12(floor(gl_FragCoord.xy)) - 0.5) * uGrainOpacity;
      lit += grain;
    }
    lit += triDither(gl_FragCoord.xy, uTime);
    lit *= mix(0.42, 1.0, uFocus) * uBrightness;

    float a = clamp(uAlpha, 0.0, 1.0);
    gl_FragColor = vec4(max(vec3(0.0), lit) * a, a);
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
      uHalfH * (0.915 + position.y * 0.055),
      z + position.z * 16.0
    );
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uCharcoalDark;
  uniform vec3 uCharcoalLight;
  uniform vec3 uViolet;
  uniform float uFocus;
  uniform float uBrightness;
  uniform float uAlpha;

  varying float vDepth;
  varying float vY;

  void main() {
    float rim = smoothstep(0.35, -0.55, vY);
    vec3 metal = mix(uCharcoalDark, uCharcoalLight + uViolet * 0.035, rim) * mix(0.45, 1.0, uFocus) * uBrightness;
    float a = clamp(uAlpha, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(metal * a, a);
  }
`;

// Volumetric conical spotlight haze (low opacity, strictly palette stops, zero dotted particles)
const HAZE_CONE_VERT = /* glsl */ `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uDepthFrac;
  uniform float uCenterX;
  uniform float uTopW;
  uniform float uBotW;
  uniform float uHeightFrac;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    float z = -uDepthFrac * uLength;
    float tY = position.y + 0.5; // 0 bottom, 1 top
    float halfSpanX = mix(uBotW, uTopW, tY) * uHalfW * 0.5;
    float topY = uHalfH * 0.90;
    float botY = topY - uHeightFrac * uHalfH * 2.0;
    float wy = mix(botY, topY, tY);
    float wx = uCenterX * uHalfW + position.x * halfSpanX * 2.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wx, wy, z, 1.0);
  }
`;

const HAZE_CONE_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uTime;
  uniform float uAlpha;
  uniform float uFocus;
  uniform float uFlare;

  varying vec2 vUv;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float xDist = abs(vUv.x - 0.5) * 2.0;
    float radial = exp(-xDist * xDist * 3.8) * smoothstep(1.0, 0.15, xDist);
    float vert = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
    float mist = 0.72 + 0.28 * vnoise(vec2(vUv.x * 4.0 + uTime * 0.04, vUv.y * 3.5 - uTime * 0.05));
    vec3 col = mix(uColorB, uColorA, vUv.y);
    float intensity = radial * vert * mist * (0.095 + uFlare * 0.04) * mix(0.45, 1.0, uFocus) * uAlpha;
    if (intensity < 0.004) discard;
    gl_FragColor = vec4(col * intensity, 0.0);
  }
`;

// Minimal wall decals: wireframe globe & hairline diagonal lines only (ZERO wall text)
const ACCENT_DECAL_VERT = /* glsl */ `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uSide; // -1 left wall, +1 right wall, 0 +Z facing
  uniform float uHalfW;
  uniform float uHalfH;
  uniform float uLength;
  uniform float uDepthFrac;
  uniform float uCenterX;
  uniform float uCenterY;
  uniform float uSizeW;
  uniform float uSizeH;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    float w = uSizeW * uHalfH;
    float h = uSizeH * uHalfH;
    float zBase = -uDepthFrac * uLength;
    vec3 wp;
    if (uSide < -0.5) {
      wp = vec3(-uHalfW + 6.0, uCenterY * uHalfH + position.y * h, zBase - position.x * w);
    } else if (uSide > 0.5) {
      wp = vec3(uHalfW - 6.0, uCenterY * uHalfH + position.y * h, zBase + position.x * w);
    } else {
      wp = vec3(uCenterX * uHalfW + position.x * w, uCenterY * uHalfH + position.y * h, zBase + 6.0);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const ACCENT_DECAL_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uTex;
  uniform vec3 uTint;
  uniform vec3 uCharcoalDark;
  uniform float uFocus;
  uniform float uAlpha;
  uniform float uGain;

  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uTex, vUv);
    if (tex.a < 0.02) discard;
    float lum = max(tex.r, max(tex.g, tex.b));
    vec3 tinted = mix(uCharcoalDark * 1.15, uTint * lum * 1.12, smoothstep(0.16, 0.72, lum));
    vec3 col = tinted * uGain * mix(0.45, 1.0, uFocus);
    float a = clamp(tex.a * uGain * uAlpha, 0.0, 1.0);
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * a, a);
  }
`;

// Dim architectural far-end screen/doorway (capped well below hero logo luminance/saturation)
const FAR_SCREEN_FRAG = /* glsl */ `
  precision highp float;
  uniform vec3 uCyan;
  uniform vec3 uViolet;
  uniform vec3 uPink;
  uniform vec3 uOrange;
  uniform vec3 uYellow;
  uniform vec3 uCharcoalDark;
  uniform float uTime;
  uniform float uFocus;
  uniform float uBrightness;
  uniform float uAlpha;

  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float frameDist = max(abs(p.x), abs(p.y));
    if (frameDist > 1.0) discard;

    // Outer recessed slim doorway trim in dim warm-amber / violet
    float archBorder = smoothstep(0.90, 0.945, frameDist) * smoothstep(0.995, 0.95, frameDist) * step(-0.90, p.y);
    float innerMask = step(frameDist, 0.895);

    // Softly glowing muted screen glass with fine scanlines & calm palette horizon gradient (dimmer than hero logo)
    float scan = 0.88 + 0.12 * sin(vUv.y * 88.0 + uTime * 1.4);
    float radial = exp(-dot(p, p) * 1.55);
    vec3 screenCol = mix(uCharcoalDark * 1.15, mix(uViolet, uCyan, vUv.x * 0.65), radial * 0.55) * scan;
    vec3 archCol = mix(uOrange, uYellow, 0.42) * 0.78;

    vec3 col = (screenCol * innerMask + archCol * archBorder) * clamp(uBrightness * 1.35, 0.25, 0.65) * mix(0.45, 1.0, uFocus);
    float outA = clamp((innerMask * 0.82 + archBorder * 0.95) * uAlpha, 0.0, 1.0);
    if (outA < 0.01) discard;
    gl_FragColor = vec4(col * outA, outA);
  }
`;

function buildSurfaceSliceGeometry(
  gl: OGLRenderingContext,
  surfaceId: number,
  p0: [number, number],
  p1: [number, number],
  segsZ: number,
  isBack = false,
) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const ids: number[] = [];
  const indices: number[] = [];

  if (isBack) {
    pos.push(-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    ids.push(surfaceId, surfaceId, surfaceId, surfaceId);
    indices.push(0, 1, 2, 2, 1, 3);
  } else {
    for (let iz = 0; iz <= segsZ; iz += 1) {
      const vz = iz / segsZ;
      pos.push(p0[0], p0[1], 0, p1[0], p1[1], 0);
      uvs.push(0, vz, 1, vz);
      ids.push(surfaceId, surfaceId);
      if (iz < segsZ) {
        const a = iz * 2;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    }
  }

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(pos) },
    uv: { size: 2, data: new Float32Array(uvs) },
    aSurfaceId: { size: 1, data: new Float32Array(ids) },
    index: { data: new Uint16Array(indices) },
  });
}

function buildBeamsGeometry(gl: OGLRenderingContext, count: number) {
  const pos = new Float32Array([
    -1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1,
    -1, -1, -1, 1, -1, -1, -1, -1, 1, 1, -1, 1,
  ]);
  const idx = new Uint16Array([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  const instZ = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    instZ[i] = (i + 0.55) / (count + 0.45);
  }
  return new Geometry(gl, {
    position: { size: 3, data: pos },
    aInstZ: { instanced: 1, size: 1, data: instZ },
    index: { data: idx },
  });
}

function buildUnitQuadGeometry(gl: OGLRenderingContext) {
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0]) },
    uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]) },
    index: { data: new Uint16Array([0, 1, 2, 2, 1, 3]) },
  });
}

function createMipTexture(gl: OGLRenderingContext, canvas: HTMLCanvasElement, repeat: boolean): Texture {
  const anisoExt =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic") ||
    gl.getExtension("MOZ_EXT_texture_filter_anisotropic");
  const maxAniso = anisoExt
    ? Math.min(8, Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1)
    : 1;
  return new Texture(gl, {
    image: canvas,
    wrapS: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    wrapT: repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR_MIPMAP_LINEAR,
    magFilter: gl.LINEAR,
    generateMipmaps: true,
    premultiplyAlpha: false,
    anisotropy: maxAniso,
  });
}

export interface CorridorRenderParams {
  vw: number;
  vh: number;
  tSec: number;
  dollyT: number;
  breatheT: number;
  pointerNormX: number;
  pointerNormY: number;
  focus: number;
  flare: number;
  corridorAlpha: number;
  farScreenEnabled: boolean;
}

export type CorridorQualityOverride = "full" | "static-ribbons" | "no-reflection";

export interface Scene1CorridorHandle {
  render: (renderer: Renderer, params: CorridorRenderParams) => void;
  setTier: (tier: Scene1Tier) => void;
  setQualityOverride: (mode: CorridorQualityOverride) => void;
  dispose: () => void;
}

export function createCorridorScene(
  gl: OGLRenderingContext,
  cfg: Scene1Config,
  initialTier: Scene1Tier,
): Scene1CorridorHandle {
  const scene = new Transform();
  const camera = new Camera(gl, { fov: 56, aspect: 16 / 9, near: 10, far: 9000 });
  camera.rotation.order = "YXZ";

  const textures: Texture[] = [];
  const geometries: Geometry[] = [];
  const regTex = (c: HTMLCanvasElement, rep: boolean) => {
    const t = createMipTexture(gl, c, rep);
    textures.push(t);
    return t;
  };

  const wallTex = regTex(createBrickConcreteCanvas(), true);
  const ceilTex = regTex(createIndustrialCeilingCanvas(), true);
  const floorTex = regTex(createConcreteFloorCanvas(), true);
  const globeTex = regTex(createGlobePosterCanvas(), false);
  const bandsTex = regTex(createRightAngledBandsCanvas(), false);
  const spotTex = regTex(createTrackSpotLightCanvas(), false);

  const length = 3400;
  const halfW = 640;
  const halfH = 380;
  const zStart = 520;

  let curTier = initialTier;
  let qualityMode: CorridorQualityOverride = "full";

  const cyanRgb = hexToRgbVec(cfg.palette.cyan);
  const violetRgb = hexToRgbVec(cfg.palette.violet);
  const pinkRgb = hexToRgbVec(cfg.palette.pink);
  const orangeRgb = hexToRgbVec(cfg.palette.orange);
  const yellowRgb = hexToRgbVec(cfg.palette.yellow);
  const charDarkRgb = hexToRgbVec(cfg.palette.charcoalDark);
  const charLightRgb = hexToRgbVec(cfg.palette.charcoalLight);

  const makeSharedUniforms = () => ({
    uCyan: { value: cyanRgb },
    uViolet: { value: violetRgb },
    uPink: { value: pinkRgb },
    uOrange: { value: orangeRgb },
    uYellow: { value: yellowRgb },
    uCharcoalDark: { value: charDarkRgb },
    uCharcoalLight: { value: charLightRgb },
    uHalfW: { value: halfW },
    uHalfH: { value: halfH },
    uLength: { value: length },
    uZStart: { value: zStart },
    uTime: { value: 0 },
    uRibbonOpacity: { value: cfg.corridor.ribbonOpacityDesktop },
    uRibbonSpeed: { value: cfg.corridor.ribbonScrollSpeed },
    uGrainOpacity: { value: cfg.corridor.grainOpacity },
    uCalmCenterFrac: { value: cfg.corridor.calmCenterWidthFrac },
    uFogDensity: { value: cfg.corridor.fogDensity },
    uOctaves: { value: cfg.tiers[curTier].ribbonOctaves },
    uFlare: { value: 0 },
    uFocus: { value: 0 },
    uBrightness: { value: 1 },
    uAlpha: { value: 1 },
    uFarScreenEnabled: { value: cfg.flags.farScreenEnabled ? 1 : 0 },
    uFarScreenBright: { value: cfg.corridor.farScreenBrightness },
    uFloorReflection: { value: cfg.tiers[curTier].floorReflection ? 1 : 0 },
    uLowEnd: { value: curTier === "mobile" || curTier === "fallback" ? 1 : 0 },
  });

  const leftWallGeo = buildSurfaceSliceGeometry(gl, 0, [-1, -1], [-1, 1], 18);
  const rightWallGeo = buildSurfaceSliceGeometry(gl, 1, [1, 1], [1, -1], 18);
  const backWallGeo = buildSurfaceSliceGeometry(gl, 4, [-1, -1], [1, 1], 1, true);
  const ceilGeo = buildSurfaceSliceGeometry(gl, 2, [-1, 1], [1, 1], 18);
  const floorGeo = buildSurfaceSliceGeometry(gl, 3, [1, -1], [-1, -1], 18);
  geometries.push(leftWallGeo, rightWallGeo, backWallGeo, ceilGeo, floorGeo);

  const wallProgram = new Program(gl, {
    vertex: CORRIDOR_VERTEX,
    fragment: CORRIDOR_WALL_FRAG,
    uniforms: { ...makeSharedUniforms(), uWallTex: { value: wallTex } },
    transparent: true,
    depthTest: true,
    depthWrite: true,
    cullFace: false,
  });
  wallProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const ceilProgram = new Program(gl, {
    vertex: CORRIDOR_VERTEX,
    fragment: CORRIDOR_CEILING_FRAG,
    uniforms: { ...makeSharedUniforms(), uCeilTex: { value: ceilTex } },
    transparent: true,
    depthTest: true,
    depthWrite: true,
    cullFace: false,
  });
  ceilProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const floorProgram = new Program(gl, {
    vertex: CORRIDOR_VERTEX,
    fragment: CORRIDOR_FLOOR_FRAG,
    uniforms: { ...makeSharedUniforms(), uFloorTex: { value: floorTex } },
    transparent: true,
    depthTest: true,
    depthWrite: true,
    cullFace: false,
  });
  floorProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  for (const [geo, prog, order] of [
    [leftWallGeo, wallProgram, 0],
    [rightWallGeo, wallProgram, 0],
    [backWallGeo, wallProgram, 0],
    [ceilGeo, ceilProgram, 0],
    [floorGeo, floorProgram, 0],
  ] as const) {
    const m = new Mesh(gl, { geometry: geo, program: prog });
    m.frustumCulled = false;
    m.renderOrder = order;
    m.setParent(scene);
  }

  const beamGeo = buildBeamsGeometry(gl, curTier === "mobile" ? 7 : 11);
  geometries.push(beamGeo);
  // Opaque depth-writing beams eliminate overlapping translucent ceiling ghost bands
  const beamProgram = new Program(gl, {
    vertex: BEAM_VERT,
    fragment: BEAM_FRAG,
    uniforms: {
      uCharcoalDark: { value: charDarkRgb },
      uCharcoalLight: { value: charLightRgb },
      uViolet: { value: violetRgb },
      uHalfW: { value: halfW },
      uHalfH: { value: halfH },
      uLength: { value: length },
      uFocus: { value: 0 },
      uBrightness: { value: 1 },
      uAlpha: { value: 1 },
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

  const quadGeo = buildUnitQuadGeometry(gl);
  geometries.push(quadGeo);

  // Sparse wall architectural line-art decals (zero text; spot overlays hidden on mobile tier)
  const decalPrograms: Array<{ prog: Program; mesh: Mesh; isSpot: boolean }> = [];
  const decalSpecs = [
    { tex: globeTex, side: -1, depth: 0.14, cx: 0, cy: 0.56, w: 0.24, h: 0.28, tint: cyanRgb, gain: 0.26, isSpot: false },
    { tex: bandsTex, side: 1, depth: 0.22, cx: 0, cy: -0.05, w: 0.78, h: 0.88, tint: violetRgb, gain: 0.35, isSpot: false },
    { tex: globeTex, side: 1, depth: 0.44, cx: 0, cy: 0.58, w: 0.21, h: 0.24, tint: pinkRgb, gain: 0.24, isSpot: false },
    { tex: spotTex, side: 0, depth: 0.22, cx: -0.18, cy: 0.60, w: 0.34, h: 0.56, tint: yellowRgb, gain: 0.58, isSpot: true },
    { tex: spotTex, side: 0, depth: 0.50, cx: 0.18, cy: 0.60, w: 0.32, h: 0.54, tint: orangeRgb, gain: 0.54, isSpot: true },
  ];
  for (const sp of decalSpecs) {
    const prog = new Program(gl, {
      vertex: ACCENT_DECAL_VERT,
      fragment: ACCENT_DECAL_FRAG,
      uniforms: {
        uTex: { value: sp.tex },
        uSide: { value: sp.side },
        uHalfW: { value: halfW },
        uHalfH: { value: halfH },
        uLength: { value: length },
        uDepthFrac: { value: sp.depth },
        uCenterX: { value: sp.cx },
        uCenterY: { value: sp.cy },
        uSizeW: { value: sp.w },
        uSizeH: { value: sp.h },
        uTint: { value: sp.tint },
        uCharcoalDark: { value: charDarkRgb },
        uFocus: { value: 0 },
        uAlpha: { value: 1 },
        uGain: { value: sp.gain },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      cullFace: false,
    });
    prog.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const mesh = new Mesh(gl, { geometry: quadGeo, program: prog });
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.setParent(scene);
    decalPrograms.push({ prog, mesh, isSpot: sp.isSpot });
  }

  // Far-end dim glowing screen / portal (never competes with centered GENZONE logo)
  const farScreenProgram = new Program(gl, {
    vertex: ACCENT_DECAL_VERT,
    fragment: FAR_SCREEN_FRAG,
    uniforms: {
      uSide: { value: 0 },
      uHalfW: { value: halfW },
      uHalfH: { value: halfH },
      uLength: { value: length },
      uDepthFrac: { value: 0.992 },
      uCenterX: { value: 0 },
      uCenterY: { value: -0.02 },
      uSizeW: { value: 0.72 },
      uSizeH: { value: 0.56 },
      uCyan: { value: cyanRgb },
      uViolet: { value: violetRgb },
      uPink: { value: pinkRgb },
      uOrange: { value: orangeRgb },
      uYellow: { value: yellowRgb },
      uCharcoalDark: { value: charDarkRgb },
      uTime: { value: 0 },
      uFocus: { value: 0 },
      uBrightness: { value: cfg.corridor.farScreenBrightness },
      uAlpha: { value: 1 },
    },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    cullFace: false,
  });
  farScreenProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const farScreenMesh = new Mesh(gl, { geometry: quadGeo, program: farScreenProgram });
  farScreenMesh.frustumCulled = false;
  farScreenMesh.renderOrder = 1;
  farScreenMesh.setParent(scene);

  // Volumetric conical haze beams under overhead spotlights (max 3 on desktop, 1 on mobile)
  const hazeSpecs = [
    { depth: 0.22, cx: -0.18, topW: 0.08, botW: 0.55, hFrac: 0.62, colA: yellowRgb, colB: orangeRgb },
    { depth: 0.50, cx: 0.18, topW: 0.08, botW: 0.52, hFrac: 0.60, colA: pinkRgb, colB: violetRgb },
    { depth: 0.76, cx: 0.0, topW: 0.09, botW: 0.58, hFrac: 0.60, colA: cyanRgb, colB: violetRgb },
  ];
  const hazeEntries = hazeSpecs.map((hz, idx) => {
    const prog = new Program(gl, {
      vertex: HAZE_CONE_VERT,
      fragment: HAZE_CONE_FRAG,
      uniforms: {
        uHalfW: { value: halfW },
        uHalfH: { value: halfH },
        uLength: { value: length },
        uDepthFrac: { value: hz.depth },
        uCenterX: { value: hz.cx },
        uTopW: { value: hz.topW },
        uBotW: { value: hz.botW },
        uHeightFrac: { value: hz.hFrac },
        uColorA: { value: hz.colA },
        uColorB: { value: hz.colB },
        uTime: { value: 0 },
        uAlpha: { value: 1 },
        uFocus: { value: 0 },
        uFlare: { value: 0 },
      },
      transparent: true,
      depthTest: true,
      depthWrite: false,
      cullFace: false,
    });
    prog.setBlendFunc(gl.ONE, gl.ONE);
    const mesh = new Mesh(gl, { geometry: quadGeo, program: prog });
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.setParent(scene);
    return { prog, mesh, idx };
  });

  const surfacePrograms = [wallProgram, ceilProgram, floorProgram];
  const allPrograms = [
    wallProgram,
    ceilProgram,
    floorProgram,
    beamProgram,
    farScreenProgram,
    ...decalPrograms.map((d) => d.prog),
    ...hazeEntries.map((h) => h.prog),
  ];
  const highpFmt = gl.getShaderPrecisionFormat?.(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  const hasHighp = !highpFmt || highpFmt.precision >= 16;
  const programsValid = allPrograms.every((p) => Boolean(p.uniformLocations));
  let lastAspect = 0;

  return {
    setTier(nextTier) {
      curTier = nextTier;
    },
    setQualityOverride(mode) {
      qualityMode = mode;
    },
    render(renderer, params) {
      if (!programsValid || params.corridorAlpha <= 0.004) return;
      const vw = Math.max(1, params.vw);
      const vh = Math.max(1, params.vh);
      const aspect = vw / vh;
      if (Math.abs(aspect - lastAspect) > 0.002) {
        lastAspect = aspect;
        camera.perspective({ fov: 56, aspect, near: 10, far: 9000 });
      }

      const isMobile = curTier === "mobile" || curTier === "fallback" || vw < 768;
      // Camera framing: vanishing point strictly behind centered GENZONE logo (0, 0, -L)
      const swayRad = (cfg.corridor.swayDeg * DEG2RAD) * Math.sin(params.tSec * 0.42);
      const parallaxMax = isMobile ? 0 : cfg.corridor.pointerParallaxDeg * DEG2RAD;
      const camYaw = swayRad + params.pointerNormX * parallaxMax;
      const camPitch = -params.pointerNormY * parallaxMax * 0.65 + (cfg.corridor.swayDeg * 0.35 * DEG2RAD) * Math.cos(params.tSec * 0.33);
      const baseZ = 560;
      const breatheZ = Math.sin(params.breatheT * 0.55) * 28;
      const dollyZ = clampDolly(params.dollyT) * length * cfg.corridor.dollyFraction;
      camera.position.set(params.pointerNormX * (isMobile ? 0 : 18), params.pointerNormY * (isMobile ? 0 : 12), baseZ - breatheZ - dollyZ);
      camera.rotation.set(camPitch, -camYaw, 0);

      const octs = !hasHighp ? 1 : isMobile ? 2 : cfg.tiers[curTier].ribbonOctaves;
      const speed = isMobile || !hasHighp || qualityMode !== "full" ? 0 : cfg.corridor.ribbonScrollSpeed;
      const ribbonOp = isMobile ? cfg.corridor.ribbonOpacityMobile : cfg.corridor.ribbonOpacityDesktop;
      const floorRefl =
        !isMobile && qualityMode !== "no-reflection" && cfg.tiers[curTier].floorReflection ? 1 : 0;

      for (const prog of surfacePrograms) {
        const u = prog.uniforms;
        u["uTime"]!.value = params.tSec;
        u["uRibbonOpacity"]!.value = ribbonOp;
        u["uRibbonSpeed"]!.value = speed;
        u["uOctaves"]!.value = octs;
        u["uFlare"]!.value = params.flare;
        u["uFocus"]!.value = params.focus;
        u["uBrightness"]!.value = params.corridorAlpha;
        u["uAlpha"]!.value = 1;
        u["uFarScreenEnabled"]!.value = params.farScreenEnabled ? 1 : 0;
        u["uFloorReflection"]!.value = floorRefl;
        u["uLowEnd"]!.value = isMobile ? 1 : 0;
      }

      beamProgram.uniforms["uFocus"]!.value = params.focus;
      beamProgram.uniforms["uBrightness"]!.value = params.corridorAlpha;
      beamProgram.uniforms["uAlpha"]!.value = 1;

      for (const { prog, mesh, isSpot } of decalPrograms) {
        mesh.visible = !(isMobile && isSpot);
        if (!mesh.visible) continue;
        prog.uniforms["uFocus"]!.value = params.focus;
        prog.uniforms["uAlpha"]!.value = params.corridorAlpha;
      }

      farScreenMesh.visible = params.farScreenEnabled;
      if (params.farScreenEnabled) {
        farScreenProgram.uniforms["uTime"]!.value = params.tSec;
        farScreenProgram.uniforms["uFocus"]!.value = params.focus;
        farScreenProgram.uniforms["uAlpha"]!.value = params.corridorAlpha;
      }

      // On mobile tier, omit volumetric haze cones completely to avoid horizontal band ghosting
      hazeEntries.forEach(({ prog, mesh }) => {
        mesh.visible = !isMobile;
        if (!mesh.visible) return;
        prog.uniforms["uTime"]!.value = params.tSec;
        prog.uniforms["uAlpha"]!.value = params.corridorAlpha;
        prog.uniforms["uFocus"]!.value = params.focus;
        prog.uniforms["uFlare"]!.value = params.flare;
      });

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

function clampDolly(v: number): number {
  return Math.max(0, Math.min(1, v));
}
