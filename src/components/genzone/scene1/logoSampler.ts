export interface SampledLogoResult {
  sourceUrl: string;
  image: HTMLImageElement;
  /** Lit pixel positions normalized to [-0.5, +0.5] (Y up for WebGL) */
  positions: Float32Array;
  /** Sampled pixel colors RGB [0..1] */
  colors: Float32Array;
  /** Radial distance from center normalized [0..1] */
  radii: Float32Array;
  count: number;
}

interface CachedSamplePayload {
  sourceUrl: string;
  positions: Float32Array;
  colors: Float32Array;
  radii: Float32Array;
  count: number;
}

const SAMPLE_SEED = 0x6e7a31;
const IDB_NAME = "gz_scene1_samples_v1";
const IDB_STORE = "samples";
const CACHE_VER = "v2";

/**
 * Generates an alpha-transparent cutout data URL from a dark-backed circular logo image
 * using max-channel luminance/chroma keying (zero dark disc, zero gray halo) for DOM fallbacks.
 */
export function buildTransparentLogoDataUrl(image: HTMLImageElement): string | null {
  try {
    const w = Math.min(512, Math.max(64, image.naturalWidth || 256));
    const h = Math.min(512, Math.max(64, image.naturalHeight || 256));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const maxR = Math.min(halfW, halfH);

    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const r = d[i]! / 255;
        const g = d[i + 1]! / 255;
        const b = d[i + 2]! / 255;
        const a = d[i + 3]! / 255;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const signal = Math.max(maxC, lum + (maxC - minC) * 0.22);

        const tKey = Math.max(0, Math.min(1, (signal - 0.08) / 0.2));
        const key = tKey * tKey * (3 - 2 * tKey);
        const dist = Math.hypot(x - halfW, y - halfH) / maxR;
        const rimT = Math.max(0, Math.min(1, (0.975 - dist) / 0.055));
        const rim = rimT * rimT * (3 - 2 * rimT);

        const outA = a * key * rim;
        if (outA < 0.015) {
          d[i + 3] = 0;
        } else {
          const dehalo = 1 / Math.max(key, 0.24);
          d[i] = Math.min(255, Math.round(r * dehalo * 255));
          d[i + 1] = Math.min(255, Math.round(g * dehalo * 255));
          d[i + 2] = Math.min(255, Math.round(b * dehalo * 255));
          d[i + 3] = Math.min(255, Math.round(outA * 255));
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL("image/png");
  } catch {
    return null;
  }
}

const sampleCache = new Map<string, SampledLogoResult>();
const imagePromiseCache = new Map<string, Promise<HTMLImageElement>>();

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function openSampleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbSample(key: string): Promise<CachedSamplePayload | null> {
  const db = await openSampleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = req.result as CachedSamplePayload | undefined;
        if (val && val.positions instanceof Float32Array && val.colors instanceof Float32Array) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbSample(key: string, payload: CachedSamplePayload): Promise<void> {
  const db = await openSampleDb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(payload, key);
  } catch {
    // Ignore storage quota/access errors
  }
}

export function loadCorsImage(url: string): Promise<HTMLImageElement> {
  const existing = imagePromiseCache.get(url);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (typeof img.decode === "function") {
        void img.decode().catch(() => {}).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => {
      imagePromiseCache.delete(url);
      reject(new Error(`Failed to load logo image: ${url}`));
    };
    img.src = url;
  });
  imagePromiseCache.set(url, p);
  return p;
}

async function resolveLogoImage(
  primaryUrl: string | null,
  fallbackRaster: string,
  fallbackSvg: string,
): Promise<{ url: string; image: HTMLImageElement }> {
  const candidates = [primaryUrl, fallbackRaster, fallbackSvg].filter(
    (u): u is string => typeof u === "string" && u.trim().length > 0,
  );
  const seen = new Set<string>();
  let lastErr: unknown = null;

  for (const url of candidates) {
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const image = await loadCorsImage(url);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        return { url, image };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("No usable logo image found");
}

function sampleViaWorker(url: string, targetCount: number): Promise<CachedSamplePayload | null> {
  if (
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined" ||
    typeof createImageBitmap === "undefined"
  ) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let worker: Worker | null = null;
    const timer = setTimeout(() => {
      worker?.terminate();
      resolve(null);
    }, 4500);
    try {
      worker = new Worker(new URL("./logoSampler.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent) => {
        clearTimeout(timer);
        worker?.terminate();
        const d = e.data as {
          ok?: boolean;
          sourceUrl?: string;
          positions?: Float32Array;
          colors?: Float32Array;
          radii?: Float32Array;
          count?: number;
        };
        if (d?.ok && d.positions && d.colors && d.radii && d.count) {
          resolve({
            sourceUrl: d.sourceUrl ?? url,
            positions: d.positions,
            colors: d.colors,
            radii: d.radii,
            count: d.count,
          });
        } else {
          resolve(null);
        }
      };
      worker.onerror = () => {
        clearTimeout(timer);
        worker?.terminate();
        resolve(null);
      };
      const absUrl = url.startsWith("http") ? url : new URL(url, window.location.href).href;
      worker.postMessage({ id: 1, url: absUrl, targetCount, seed: SAMPLE_SEED });
    } catch {
      clearTimeout(timer);
      worker?.terminate();
      resolve(null);
    }
  });
}

function sampleOnMainThread(image: HTMLImageElement, targetCount: number): Omit<CachedSamplePayload, "sourceUrl"> {
  const SIZE = 512;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable for logo sampling");

  ctx.clearRect(0, 0, SIZE, SIZE);
  const iw = image.naturalWidth;
  const ih = image.naturalHeight;
  const scale = Math.min(SIZE / iw, SIZE / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(image, (SIZE - dw) * 0.5, (SIZE - dh) * 0.5, dw, dh);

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
    // Skip black disc interior & low-contrast dark speckles around rim
    if (a <= 0.28 || maxC <= 0.22 || (lum <= 0.2 && chroma < 0.24)) continue;
    const px = i % SIZE;
    const py = (i - px) / SIZE;
    const rNorm = Math.hypot(px / SIZE - 0.5, py / SIZE - 0.5) * 2;
    if (rNorm > 0.94 && maxC < 0.48) continue;

    totalWeight += Math.pow(Math.max(lum, chroma * 0.9), 0.85) * a;
    litIndices.push(i);
    weights.push(totalWeight);
  }

  const rng = mulberry32(SAMPLE_SEED);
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

  return { positions, colors, radii, count: targetCount };
}

/**
 * Loads & samples the logo using memory cache → IndexedDB cache → OffscreenCanvas Web Worker
 * (with main-thread fallback). Returns sampled lit pixels + decoded HTMLImageElement.
 */
export async function loadAndSampleLogo(
  primaryUrl: string | null,
  targetCount: number,
  fallbackRaster: string,
  fallbackSvg: string,
): Promise<SampledLogoResult> {
  const cacheKey = `${CACHE_VER}|${primaryUrl ?? fallbackRaster}|${targetCount}`;
  const mem = sampleCache.get(cacheKey);
  if (mem) return mem;

  // Start image fetch + IndexedDB lookup in parallel
  const imgPromise = resolveLogoImage(primaryUrl, fallbackRaster, fallbackSvg);
  const idbPromise = readIdbSample(cacheKey);

  const [resolved, idbHit] = await Promise.all([imgPromise, idbPromise]);
  if (idbHit && idbHit.count === targetCount && idbHit.sourceUrl === resolved.url) {
    const out: SampledLogoResult = { ...idbHit, image: resolved.image };
    sampleCache.set(cacheKey, out);
    return out;
  }

  // Try off-main-thread Web Worker first, then fall back to main thread
  let payload = await sampleViaWorker(resolved.url, targetCount);
  if (!payload) {
    const sampled = sampleOnMainThread(resolved.image, targetCount);
    payload = { sourceUrl: resolved.url, ...sampled };
  }

  void writeIdbSample(cacheKey, payload);
  const result: SampledLogoResult = { ...payload, image: resolved.image };
  sampleCache.set(cacheKey, result);
  return result;
}
