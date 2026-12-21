import { mulberry32 } from "./logoSampler";

export interface TextSnapshotInput {
  lines: string[];
  subtitle: string;
  viewportW: number;
  viewportH: number;
  logoPx: number;
  /** Live DOM bounding rects relative to stage container */
  h1Rect: { left: number; top: number; width: number; height: number } | null;
  subRect: { left: number; top: number; width: number; height: number } | null;
  h1FontPx: number;
  subFontPx: number;
}

export interface SampledTextResult {
  /** World-space positions relative to viewport center (visW/visH scaled later or normalized to NDC*0.5) */
  normPositions: Float32Array;
  colors: Float32Array;
  count: number;
}

/**
 * Renders the hero headline (line 1 solid white, line 2 hollow outline, line 3 cyan-pink-yellow neon)
 * and subtitle onto an offscreen canvas matching the live DOM rects, then samples lit pixels
 * into normalized stage coordinates (x in [-0.5, 0.5] of stage width, y in [-0.5, 0.5] of stage height, Y-up).
 */
export function sampleHeroTextSnapshot(
  input: TextSnapshotInput,
  targetCount: number,
): SampledTextResult {
  const { viewportW, viewportH, lines, subtitle, h1Rect, subRect, h1FontPx, subFontPx } = input;
  if (targetCount <= 0 || viewportW <= 0 || viewportH <= 0) {
    return { normPositions: new Float32Array(0), colors: new Float32Array(0), count: 0 };
  }

  // Render at 0.5x logical stage resolution (capped) for crisp letterforms without heavy CPU cost
  const scale = Math.min(0.65, 768 / Math.max(1, viewportW));
  const cw = Math.max(128, Math.round(viewportW * scale));
  const ch = Math.max(128, Math.round(viewportH * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { normPositions: new Float32Array(0), colors: new Float32Array(0), count: 0 };
  }

  ctx.clearRect(0, 0, cw, ch);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  // Draw headline lines inside h1Rect
  const fallH1Top = viewportH * 0.5 + input.logoPx * 0.5 + Math.min(24, Math.max(14, viewportH * 0.022));
  const h1Top = (h1Rect ? h1Rect.top : fallH1Top) * scale;
  const h1Cx = (h1Rect ? h1Rect.left + h1Rect.width * 0.5 : viewportW * 0.5) * scale;
  const fs = Math.max(12, h1FontPx * scale);
  const lineH = fs * 0.98;
  ctx.font = `900 ${fs.toFixed(1)}px "Unbounded", system-ui, sans-serif`;

  lines.forEach((rawLine, idx) => {
    const text = rawLine.trim();
    if (!text) return;
    const y = h1Top + idx * lineH;
    if (idx === 1) {
      // Hollow outline matching .text-outline (stroke only, clean interior)
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.lineWidth = Math.max(1.5, fs * 0.09);
      ctx.strokeStyle = "#F7F7F7";
      ctx.strokeText(text, h1Cx, y);
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000000";
      ctx.fillText(text, h1Cx, y);
      ctx.globalCompositeOperation = "source-over";
    } else if (idx === 2) {
      const m = ctx.measureText(text).width;
      const grad = ctx.createLinearGradient(h1Cx - m * 0.5, y, h1Cx + m * 0.5, y);
      grad.addColorStop(0, "#00D9FF");
      grad.addColorStop(0.52, "#FF168A");
      grad.addColorStop(1, "#FFD500");
      ctx.fillStyle = grad;
      ctx.fillText(text, h1Cx, y);
    } else {
      ctx.fillStyle = "#F7F7F7";
      ctx.fillText(text, h1Cx, y);
    }
  });

  // Draw subtitle wrapped inside subRect
  const subText = subtitle.trim();
  if (subText) {
    const subFs = Math.max(7, subFontPx * scale);
    ctx.font = `400 ${subFs.toFixed(1)}px "Space Grotesk", system-ui, sans-serif`;
    ctx.fillStyle = "#A3A3A3";
    const subTop = (subRect ? subRect.top : (h1Top / scale) + lines.length * (h1FontPx * 0.98) + 12) * scale;
    const subCx = (subRect ? subRect.left + subRect.width * 0.5 : viewportW * 0.5) * scale;
    const maxW = (subRect ? subRect.width : Math.min(viewportW * 0.9, 544)) * scale;
    const words = subText.split(/\s+/);
    const wrapped: string[] = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(test).width > maxW && cur) {
        wrapped.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) wrapped.push(cur);
    const subLineH = subFs * 1.45;
    wrapped.forEach((line, i) => {
      ctx.fillText(line, subCx, subTop + i * subLineH);
    });
  }

  // Only scan the band containing h1 + subtitle for speed
  const scanTop = Math.max(0, Math.floor(h1Top - 6));
  const scanBot = Math.min(
    ch,
    Math.ceil(
      (subRect ? (subRect.top + subRect.height) * scale : h1Top + lineH * 4 + 60 * scale) + 10,
    ),
  );
  const scanH = Math.max(1, scanBot - scanTop);
  const data = ctx.getImageData(0, scanTop, cw, scanH).data;

  const lit: number[] = [];
  const weights: number[] = [];
  let totalW = 0;
  for (let i = 0; i < cw * scanH; i += 1) {
    const o = i * 4;
    const a = data[o + 3]! / 255;
    if (a <= 0.18) continue;
    const r = data[o]! / 255;
    const g = data[o + 1]! / 255;
    const b = data[o + 2]! / 255;
    const lum = Math.max(0.25, 0.299 * r + 0.587 * g + 0.114 * b);
    totalW += a * lum;
    lit.push(i);
    weights.push(totalW);
  }

  const rng = mulberry32(0x7e57a1);
  const normPositions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);

  if (lit.length === 0 || totalW <= 0) {
    return { normPositions: new Float32Array(0), colors: new Float32Array(0), count: 0 };
  }

  const len = lit.length;
  for (let i = 0; i < targetCount; i += 1) {
    const pick = rng() * totalW;
    let lo = 0;
    let hi = len - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (weights[mid]! < pick) lo = mid + 1;
      else hi = mid;
    }
    const idx = lit[lo]!;
    const px = idx % cw;
    const py = scanTop + (idx - px) / cw;
    const nx = (px + (rng() - 0.5) * 0.8) / cw - 0.5;
    const ny = 0.5 - (py + (rng() - 0.5) * 0.8) / ch;
    normPositions[i * 3] = nx;
    normPositions[i * 3 + 1] = ny;
    normPositions[i * 3 + 2] = 0.04 + (rng() - 0.5) * 0.04;

    const o = idx * 4;
    colors[i * 3] = data[o]! / 255;
    colors[i * 3 + 1] = data[o + 1]! / 255;
    colors[i * 3 + 2] = data[o + 2]! / 255;
  }

  return { normPositions, colors, count: targetCount };
}
