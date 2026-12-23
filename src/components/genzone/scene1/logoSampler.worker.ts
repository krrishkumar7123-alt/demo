// OffscreenCanvas Web Worker for off-main-thread logo pixel sampling.
interface SampleWorkerRequest {
  id: number;
  url: string;
  targetCount: number;
  seed: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

self.onmessage = async (event: MessageEvent<SampleWorkerRequest>) => {
  const { id, url, targetCount, seed } = event.data;
  try {
    if (typeof OffscreenCanvas === "undefined" || typeof createImageBitmap === "undefined") {
      throw new Error("OffscreenCanvas unavailable in worker");
    }
    const resp = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    const bitmap = await createImageBitmap(blob);

    const SIZE = 512;
    const canvas = new OffscreenCanvas(SIZE, SIZE);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("2D context unavailable");

    ctx.clearRect(0, 0, SIZE, SIZE);
    const iw = bitmap.width;
    const ih = bitmap.height;
    const scale = Math.min(SIZE / iw, SIZE / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(bitmap, (SIZE - dw) * 0.5, (SIZE - dh) * 0.5, dw, dh);
    bitmap.close();

    const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
    const litIndices: number[] = [];
    const weights: number[] = [];
    let totalWeight = 0;

    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const o = i * 4;
      const r = data[o]! / 255;
      const g = data[o + 1]! / 255;
      const b = data[o + 2]! / 255;
      const a = data[o + 3]! / 255;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const chroma = maxC - minC;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      // Skip dark disc background & low-contrast perimeter compression speckles
      if (a <= 0.28 || maxC <= 0.22 || (lum <= 0.2 && chroma < 0.24)) continue;
      const px = i % SIZE;
      const py = (i - px) / SIZE;
      const rNorm = Math.hypot(px / SIZE - 0.5, py / SIZE - 0.5) * 2;
      if (rNorm > 0.94 && maxC < 0.48) continue;

      totalWeight += Math.pow(Math.max(lum, chroma * 0.9), 0.85) * a;
      litIndices.push(i);
      weights.push(totalWeight);
    }

    const rng = mulberry32(seed);
    const positions = new Float32Array(targetCount * 3);
    const colors = new Float32Array(targetCount * 3);
    const radii = new Float32Array(targetCount);

    if (litIndices.length === 0 || totalWeight <= 0) {
      for (let i = 0; i < targetCount; i += 1) {
        const ang = rng() * Math.PI * 2;
        const rad = 0.25 + rng() * 0.18;
        positions[i * 3] = Math.cos(ang) * rad;
        positions[i * 3 + 1] = Math.sin(ang) * rad;
        positions[i * 3 + 2] = (rng() - 0.5) * 0.02;
        colors[i * 3] = 1;
        colors[i * 3 + 1] = 1;
        colors[i * 3 + 2] = 1;
        radii[i] = rad;
      }
    } else {
      const len = litIndices.length;
      for (let i = 0; i < targetCount; i += 1) {
        const pick = rng() * totalWeight;
        let lo = 0;
        let hi = len - 1;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (weights[mid]! < pick) lo = mid + 1;
          else hi = mid;
        }
        const pxIdx = litIndices[lo]!;
        const px = pxIdx % SIZE;
        const py = (pxIdx - px) / SIZE;
        const nx = (px + (rng() - 0.5) * 0.9) / SIZE - 0.5;
        const ny = 0.5 - (py + (rng() - 0.5) * 0.9) / SIZE;
        positions[i * 3] = nx;
        positions[i * 3 + 1] = ny;
        positions[i * 3 + 2] = (rng() - 0.5) * 0.015;
        const o = pxIdx * 4;
        colors[i * 3] = data[o]! / 255;
        colors[i * 3 + 1] = data[o + 1]! / 255;
        colors[i * 3 + 2] = data[o + 2]! / 255;
        radii[i] = Math.min(1, Math.hypot(nx, ny) * 2);
      }
    }

    (self as unknown as Worker).postMessage(
      { id, ok: true, positions, colors, radii, count: targetCount, sourceUrl: url },
      [positions.buffer, colors.buffer, radii.buffer],
    );
  } catch (err) {
    (self as unknown as Worker).postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
