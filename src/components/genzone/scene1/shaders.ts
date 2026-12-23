export const PARTICLE_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 aTarget;
  attribute vec3 aOrigin;
  attribute vec3 aColor;
  attribute vec3 aAccent;
  // x: delay/seed [0..1], y: sizeSeed [0..1], z: twinklePhase [0..1],
  // w: role (<0.2 logo edge-dust, 0.2..1.2 logo core, 1.5..2.5 ambient dust, 2.5..3.5 DOM text snapshot, >3.5 orbit/decor burst)
  attribute vec4 aSeed;
  attribute vec3 aDir;    // normalized outward explosion direction + speed variance

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uTime;
  uniform float uAssemble;
  uniform float uHoldPulse;
  uniform float uSettlePulse;
  uniform float uProgress;
  uniform float uExplode;
  uniform float uEasePow;
  uniform float uCrackFrac;
  uniform float uAlphaFadeStart;
  uniform float uPostFade;
  uniform float uRestEnd;
  uniform float uBlastRadius;
  uniform float uLogoFade;
  uniform float uLogoSize;
  uniform vec2 uVisSize;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform float uPointerActive;
  uniform float uRepelRadius;
  uniform float uRepelStrength;
  uniform float uSpiralFocus;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpark;

  void main() {
    float role = aSeed.w;
    bool isEdgeDust = role < 0.2;
    bool isAmbient = role > 1.5 && role < 2.5;
    bool isText = role >= 2.5 && role < 3.5;
    bool isBurst = role >= 3.5;

    // Early park for explosion-only particles while at rest / spiral / settle
    if ((isText || isBurst) && uExplode < 0.001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vColor = aAccent;
      vSpark = 0.0;
      return;
    }

    vec3 pos;
    float alpha = 1.0;
    float pSize = mix(1.9, 3.9, aSeed.y);
    float twinkle = 0.72 + 0.28 * sin(uTime * (2.0 + aSeed.y * 2.2) + aSeed.z * 6.2831);
    // Wide speed variance keeps slow embers near the center while fast shards race to screen edges
    float speedVar = 0.22 + 1.18 * aSeed.x;

    // Shared crack + slow-motion scatter curve driven purely by uExplode (100% reversible)
    float crackT = clamp(uExplode / max(0.05, uCrackFrac), 0.0, 1.0);
    float scatterT = clamp((uExplode - uCrackFrac * 0.65) / max(0.05, 1.0 - uCrackFrac * 0.65), 0.0, 1.0);
    float blast = pow(scatterT, uEasePow) * uBlastRadius * speedVar;
    float explodeFade = (1.0 - smoothstep(uAlphaFadeStart, 1.0, uExplode) * 0.32) * uPostFade;
    float burstMix = smoothstep(0.0, 0.34, uExplode);

    // Gentle curl-like swirl drift added during slow-motion scatter
    vec3 blastSwirl = vec3(
      sin(aSeed.z * 18.0 + uExplode * 4.5 + aDir.y * 3.0),
      cos(aSeed.x * 16.0 + uExplode * 4.0 + aDir.x * 2.6),
      sin(aSeed.y * 14.0 + uExplode * 3.2)
    ) * (0.28 * scatterT * (1.0 - 0.35 * scatterT) * uLogoSize);

    if (isAmbient) {
      float t = uTime * (0.18 + aSeed.y * 0.14) + aSeed.z * 6.2831;
      vec3 drift = vec3(
        sin(t * 0.7 + aSeed.x * 12.0) * 0.08,
        cos(t * 0.55 + aSeed.y * 9.0) * 0.07,
        sin(t * 0.4 + aSeed.z * 5.0) * 0.08
      );
      pos = aTarget + drift + aDir * (blast * 0.85) + blastSwirl * 0.6;
      float appear = smoothstep(0.05, 0.75, uAssemble);
      float ambTwinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aSeed.y * 1.4) + aSeed.z * 6.2831);
      alpha = appear * (0.26 + 0.34 * aSeed.x) * ambTwinkle * explodeFade;
      pSize = mix(1.6, 3.8, aSeed.y) * (1.0 + scatterT * 0.45);
      vColor = aAccent;
      vSpark = ambTwinkle;
    } else if (isText) {
      // DOM text snapshot particle (aligns pixel-for-pixel with h1 + subtitle at uExplode = 0)
      vec3 textWorld = vec3(aTarget.x * uVisSize.x, aTarget.y * uVisSize.y, aTarget.z);
      vec3 crackOffset = aDir * (0.045 * crackT * uLogoSize);
      pos = textWorld + crackOffset + aDir * (blast * 0.72) + blastSwirl * 0.85;
      float ignite = smoothstep(0.0, 0.04, uExplode);
      alpha = ignite * explodeFade * mix(0.88, 1.0, twinkle);
      pSize = mix(2.2, 4.4, aSeed.y) * (1.0 + 0.9 * scatterT);
      vColor = mix(aColor, aAccent, burstMix * 0.88);
      vSpark = twinkle * (1.0 + crackT * 0.45 * (1.0 - scatterT));
    } else if (isBurst) {
      // Orbit ribbon & decorative shape shatter burst
      vec3 crackOffset = aDir * (0.06 * crackT * uLogoSize);
      pos = aTarget + crackOffset + aDir * (blast * 0.92) + blastSwirl;
      float ignite = smoothstep(0.0, 0.05, uExplode);
      alpha = ignite * explodeFade * (0.78 + 0.22 * twinkle);
      pSize = mix(2.8, 5.4, aSeed.y) * (1.0 + 0.95 * scatterT);
      vColor = mix(aColor, aAccent, burstMix * 0.72);
      vSpark = twinkle * (1.0 + crackT * 0.4 * (1.0 - scatterT));
    } else {
      // Logo core + edge dust particles (assembly -> hold -> spiral -> settle -> explosion)
      float stagger = aSeed.x * 0.34;
      float localT = clamp((uAssemble - stagger) / 0.66, 0.0, 1.0);
      float ease = 1.0 - pow(1.0 - localT, 3.0);

      vec3 scaledTarget = aTarget * uLogoSize;
      vec3 basePos = mix(aOrigin, scaledTarget, ease);

      float flightArc = sin(localT * 3.14159265);
      float ph = aSeed.z * 6.28318 + uTime * 0.65;
      vec3 swirl = vec3(
        sin(ph + aOrigin.y * 1.9),
        cos(ph * 1.13 + aOrigin.x * 1.7),
        sin(ph * 0.87 + aOrigin.x * 1.2)
      ) * (0.28 * uLogoSize * flightArc * (1.0 - ease * 0.7));

      pos = basePos + swirl;

      // Soft arrival & settle anticipation pulses
      float pulse = 1.0 + uHoldPulse * 0.055 * (1.0 - length(aTarget.xy)) + uSettlePulse * 0.032;
      pos.xy *= pulse;

      // Persistent subtle edge dust around the assembled logo rim
      if (isEdgeDust && localT > 0.75) {
        float edgeLift = smoothstep(0.75, 1.0, localT) * (1.0 - scatterT);
        float t = uTime * (0.45 + aSeed.y * 0.35) + aSeed.z * 6.2831;
        vec2 outDir = normalize(aTarget.xy + vec2(0.0001, 0.0001));
        vec2 wobble = vec2(cos(t), sin(t * 0.83)) * 0.032 * uLogoSize;
        pos.xy += (outDir * (0.045 + 0.065 * aSeed.x) * uLogoSize + wobble) * edgeLift;
        pos.z += sin(t * 0.7) * 0.08 * uLogoSize * edgeLift;
      }

      // Desktop cursor repel strictly while assembled and at rest (progress < restEnd)
      float repelGate = uPointerActive * smoothstep(0.88, 1.0, uAssemble) * (1.0 - smoothstep(uRestEnd * 0.65, uRestEnd * 1.15, uProgress));
      if (repelGate > 0.001) {
        vec2 diff = pos.xy - uPointer;
        float dist = length(diff);
        if (dist < uRepelRadius && dist > 0.0001) {
          float falloff = pow(1.0 - dist / uRepelRadius, 2.0);
          pos.xy += normalize(diff) * falloff * uRepelStrength * uLogoSize * repelGate;
          pos.z += falloff * 0.14 * uLogoSize * repelGate;
        }
      }

      // Apply fracture crack + outward slow-motion explosion
      if (uExplode > 0.001) {
        vec3 crackOffset = aDir * (0.07 * crackT * uLogoSize);
        pos += crackOffset + aDir * blast + blastSwirl;
      }

      float colMix = smoothstep(0.35, 0.96, localT);
      vec3 settledColor = mix(aAccent, aColor, colMix);
      vColor = mix(settledColor, aAccent, burstMix * 0.78);
      vSpark = twinkle * (1.0 + crackT * 0.45 * (1.0 - scatterT));

      // Re-ignite core particles smoothly as the crisp logo image fractures away
      float coreBase = isEdgeDust ? 0.62 : mix(1.0, 0.08, uLogoFade);
      float coreKeep = mix(coreBase, 1.0, smoothstep(0.0, 0.08, uExplode));
      float arriveAlpha = smoothstep(0.0, 0.18, localT);
      alpha = arriveAlpha * coreKeep * mix(0.85, 1.0, twinkle) * mix(1.0, 0.9, uSpiralFocus) * explodeFade;
      pSize = mix(2.1, 4.4, aSeed.y) * mix(1.18, 0.9, ease) * (1.0 + scatterT * 0.95);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float distScale = clamp(3.2 / max(0.75, -mvPos.z), 0.72, 2.8);
    gl_PointSize = clamp(pSize * uPixelRatio * distScale, 1.2, 26.0);
    gl_Position = projectionMatrix * mvPos;
    vAlpha = alpha;
  }
`;

export const PARTICLE_FRAG = /* glsl */ `
  precision highp float;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSpark;

  void main() {
    if (vAlpha < 0.005) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d2 = dot(uv, uv);
    if (d2 > 0.25) discard;

    float core = exp(-d2 * 15.0);
    float halo = exp(-d2 * 5.2) * 0.74;
    float intensity = (core + halo) * vAlpha * 1.18;

    // Keep neon cyan/pink/purple saturated with just a subtle hot core spark
    vec3 col = mix(vColor, vec3(1.0), min(0.28, core * 0.16 * vSpark));
    gl_FragColor = vec4(col * intensity, min(intensity * 0.78, 1.0));
  }
`;

export const LOGO_QUAD_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uLogoSize;
  uniform float uHoldPulse;
  uniform float uSettlePulse;

  varying vec2 vUv;

  void main() {
    vUv = uv;
    float pulse = 1.0 + uHoldPulse * 0.035 + uSettlePulse * 0.025;
    vec3 p = position * (uLogoSize * pulse);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export const LOGO_QUAD_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D tMap;
  uniform float uAlpha;

  varying vec2 vUv;

  void main() {
    // Tight circular mask removing perimeter edge speckles
    vec2 c = vUv - 0.5;
    float dist = length(c);
    if (dist > 0.488) discard;

    vec4 tex = texture2D(tMap, vUv);
    float maxC = max(tex.r, max(tex.g, tex.b));
    float minC = min(tex.r, min(tex.g, tex.b));
    float chroma = maxC - minC;
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    float signal = max(maxC, lum + chroma * 0.22);

    // Key out black circular disc so only GENZONE lettering & vivid bevels render over corridor
    float discKey = smoothstep(0.08, 0.28, signal);
    vec3 cleanRgb = clamp(tex.rgb / max(discKey, 0.24), 0.0, 1.0);
    float rimEdge = smoothstep(0.486, 0.455, dist);
    float alpha = tex.a * discKey * rimEdge * uAlpha;
    if (alpha < 0.02) discard;

    // Premultiply RGB matching gl.ONE, gl.ONE_MINUS_SRC_ALPHA compositing
    gl_FragColor = vec4(cleanRgb * alpha, alpha);
  }
`;

export const WORD_SPIRAL_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uRadius;
  uniform float uArcRad;
  uniform float uPitch;
  uniform float uBaseAngle;
  uniform float uYOffset;
  uniform float uTiltX;
  uniform float uTiltZ;
  uniform float uWordHeight;
  uniform vec3 uFloatPos;
  uniform vec2 uFloatSize;
  uniform vec3 uDriftAmp;
  uniform float uDriftLoopSec;
  uniform vec2 uParallax;
  uniform vec3 uArcOffset;
  uniform float uWrap;      // 0..1 per-word eased progress from floating anchor -> helix strand
  uniform float uExplode;   // 0..1 fracturing outward during explosion
  uniform float uTime;
  uniform float uPhase;

  varying vec2 vUv;
  varying float vDepth;
  varying float vFacing;
  varying float vWrap;

  mat3 rotX(float a) {
    float s = sin(a), c = cos(a);
    return mat3(1.0, 0.0, 0.0,  0.0, c, -s,  0.0, s, c);
  }

  mat3 rotZ(float a) {
    float s = sin(a), c = cos(a);
    return mat3(c, -s, 0.0,  s, c, 0.0,  0.0, 0.0, 1.0);
  }

  void main() {
    vUv = uv;
    float localU = position.x;
    float localV = position.y;
    float wrapT = clamp(uWrap, 0.0, 1.0);
    vWrap = wrapT;

    // 1. Resting floating background pose (behind logo at z < 0, flat camera-facing, gentle 20s loop drift)
    float omega = 6.2831853 / max(1.0, uDriftLoopSec);
    float dAng = uTime * omega + uPhase;
    vec3 floatDrift = vec3(
      sin(dAng) * uDriftAmp.x,
      cos(dAng * 1.0 + uPhase * 0.37) * uDriftAmp.y,
      sin(dAng + 1.5707963) * uDriftAmp.z
    );
    vec3 floatVert = uFloatPos
      + floatDrift
      + vec3(uParallax.x, uParallax.y, 0.0)
      + vec3(localU * uFloatSize.x, localV * uFloatSize.y, 0.0);

    // 2. Curved 3D tilted helix ribbon pose (wraps tightly around the logo)
    float theta = uBaseAngle + localU * uArcRad;
    float expCrack = clamp(uExplode / 0.42, 0.0, 1.0);
    float flyRadius = uRadius * (1.0 + expCrack * 0.42);

    float waveY = sin(uTime * 0.9 + uPhase + localU * 2.0) * 0.025;
    float cx = sin(theta) * flyRadius;
    float cz = cos(theta) * flyRadius;
    float cy = uYOffset + localU * uPitch + localV * uWordHeight + waveY;

    float roll = 0.14 * sin(theta * 0.5);
    cz += localV * uWordHeight * roll;

    vec3 helixVert = rotZ(uTiltZ) * (rotX(uTiltX) * vec3(cx, cy, cz));

    // Quadratic Bezier arc swoop outward around the logo while wrapping (0 -> 1)
    float arcBump = 4.0 * wrapT * (1.0 - wrapT);
    vec3 p = mix(floatVert, helixVert, wrapT) + uArcOffset * arcBump;

    vec3 helixNormal = rotZ(uTiltZ) * (rotX(uTiltX) * vec3(sin(theta), 0.0, cos(theta)));
    vec3 normal = normalize(mix(vec3(0.0, 0.0, 1.0), helixNormal, wrapT));
    vFacing = normal.z;
    vDepth = p.z / max(0.001, uRadius);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

export const WORD_SPIRAL_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D tMap;
  uniform float uFloatReveal;
  uniform float uFloatOpacity;
  uniform float uExplode;
  uniform float uDim;

  varying vec2 vUv;
  varying float vDepth;
  varying float vFacing;
  varying float vWrap;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec4 tex = texture2D(tMap, vUv);
    if (tex.a < 0.02) discard;

    // Shatter-dissolve smoothly as burst particles ignite (0.0 -> 0.40 of uExplode)
    float dissolveT = clamp(uExplode / 0.40, 0.0, 1.0);
    if (dissolveT > 0.01) {
      float grain = hash21(floor(vUv * vec2(68.0, 18.0)));
      if (grain < dissolveT * 1.15) discard;
    }

    float depthT = clamp((vDepth + 1.0) * 0.5, 0.0, 1.0);
    float helixLight = mix(0.45, 1.15, depthT);
    // Keep resting floating words clearly legible on dark/AMOLED phone screens behind the logo
    float floatLight = mix(1.0, 1.15, depthT);
    float light = mix(floatLight, helixLight, vWrap);

    float helixFade = mix(0.32, 1.0, smoothstep(-0.3, 0.45, vFacing));
    float floatAlpha = uFloatOpacity * uFloatReveal;
    float fade = mix(floatAlpha, helixFade, vWrap);

    float explodeAlpha = 1.0 - smoothstep(0.12, 0.42, uExplode);
    float alpha = tex.a * fade * explodeAlpha * uDim;
    if (alpha < 0.015) discard;

    // Premultiplied Porter-Duff Over output (paired with gl.ONE, gl.ONE_MINUS_SRC_ALPHA on wordProgram)
    // so transparent WebGL canvas compositing matches exact single alpha on every mobile GPU.
    gl_FragColor = vec4(tex.rgb * light * alpha, alpha);
  }
`;

export const DECOR_VERT = /* glsl */ `
  precision highp float;

  attribute vec3 position;
  attribute vec2 uv;
  attribute vec3 aOffset;
  attribute vec4 aMeta; // x: size, y: shapeType (0 star, 1 square, 2 dot, 3 ring), z: rotSpeed, w: phase
  attribute vec3 aColor;

  uniform mat4 modelViewMatrix;
  uniform mat4 projectionMatrix;
  uniform float uTime;
  uniform float uReveal;
  uniform float uExplode;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vShape;
  varying float vAlpha;

  void main() {
    vUv = uv;
    vColor = aColor;
    vShape = aMeta.y;

    float ang = uTime * aMeta.z + aMeta.w + uExplode * 3.8 * (aMeta.z >= 0.0 ? 1.0 : -1.0);
    float s = sin(ang), c = cos(ang);
    vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aMeta.x * (1.0 + uExplode * 0.5);

    vec3 world = aOffset;
    world.y += sin(uTime * 0.65 + aMeta.w) * 0.08;
    world.x -= uPointer.x * (0.04 + aOffset.z * 0.02);
    world.y -= uPointer.y * (0.04 + aOffset.z * 0.02);

    vec2 outDir = normalize(aOffset.xy + vec2(0.0001));
    world.xy += outDir * pow(uExplode, 1.35) * 1.4;

    vAlpha = uReveal * (1.0 - smoothstep(0.08, 0.45, uExplode));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.xy + p, world.z, 1.0);
  }
`;

export const DECOR_FRAG = /* glsl */ `
  precision highp float;

  uniform float uExplode;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vShape;
  varying float vAlpha;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  void main() {
    if (vAlpha < 0.01) discard;
    if (uExplode > 0.02 && hash21(floor(vUv * 12.0)) < uExplode * 2.2) discard;

    vec2 q = (vUv - 0.5) * 2.0;
    float d = 1.0;
    float alpha = 0.0;

    if (vShape < 0.5) {
      vec2 a = abs(q);
      float star = pow(a.x, 0.55) + pow(a.y, 0.55);
      alpha = smoothstep(1.05, 0.72, star);
    } else if (vShape < 1.5) {
      float box = max(abs(q.x), abs(q.y));
      alpha = smoothstep(0.95, 0.82, box) * smoothstep(0.55, 0.68, box);
    } else if (vShape < 2.5) {
      d = length(q);
      alpha = smoothstep(0.82, 0.58, d);
    } else {
      d = length(q);
      alpha = smoothstep(0.92, 0.78, d) * smoothstep(0.54, 0.68, d);
    }

    float outA = alpha * vAlpha * 0.92;
    if (outA < 0.01) discard;
    gl_FragColor = vec4(vColor * outA, outA);
  }
`;
