import { Texture, type OGLRenderingContext } from "ogl";
import { supabase } from "@/lib/supabase";

export interface WordTextureEntry {
  word: string;
  variant: "solid" | "outline";
  color: string;
  texture: Texture;
  aspect: number;
  widthPx: number;
  heightPx: number;
}

const SOLID_COLORS = ["#00D9FF", "#FF168A", "#FFD500", "#FFFFFF"] as const;
const OUTLINE_COLORS = ["#FFFFFF", "#00D9FF", "#FF168A"] as const;

/**
 * Deduplicates marquee words while keeping first-seen order so DB rows duplicated
 * for alternating solid/outline styles yield unique words (each rendered in BOTH variants).
 */
export function dedupeMarqueeWords(raw: string[], fallback: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of raw) {
    const clean = w.trim().toUpperCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  if (out.length > 0) return out;
  return fallback.map((w) => w.trim().toUpperCase()).filter(Boolean);
}

export async function fetchUniqueMarqueeWords(fallback: string[]): Promise<string[]> {
  try {
    const { data, error } = await supabase
      .from("marquee_words")
      .select("word, sort_order")
      .order("sort_order", { ascending: true });
    if (!error && data && data.length > 0) {
      return dedupeMarqueeWords(
        data.map((r) => String(r.word ?? "")),
        fallback,
      );
    }
  } catch {
    // Ignore transient network errors and fall back cleanly
  }
  return dedupeMarqueeWords(fallback, fallback);
}

async function waitForDisplayFont(timeoutMs = 2500): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.ready,
        document.fonts.load('900 96px "Unbounded"').catch(() => []),
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // Proceed cleanly with loaded fallback font
  }
}

function drawWordCanvas(
  text: string,
  variant: "solid" | "outline",
  color: string,
): { canvas: HTMLCanvasElement; widthPx: number; heightPx: number } {
  const fontSize = 112;
  const strokeHalf = 4.5;
  const padX = 28;
  const padY = 24;
  const fontSpec = `900 ${fontSize}px "Unbounded", system-ui, sans-serif`;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  let textW = text.length * fontSize * 0.78;
  if (mctx) {
    mctx.font = fontSpec;
    textW = Math.ceil(mctx.measureText(text).width);
  }

  const width = Math.max(64, textW + padX * 2);
  const height = Math.max(64, Math.ceil(fontSize * 1.15) + padY * 2);

  // Next power-of-two height/width isn't strictly required in WebGL2, and keeping clean even dims preserves mipmaps
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { canvas, widthPx: width, heightPx: height };

  ctx.clearRect(0, 0, width, height);
  ctx.font = fontSpec;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const cx = width * 0.5;
  const cy = height * 0.52;

  if (variant === "outline") {
    // Stroke first, then punch out the interior with destination-out so Unbounded's
    // self-intersecting glyph paths disappear completely AND interiors stay transparent.
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.lineWidth = strokeHalf * 2;
    ctx.strokeStyle = color;
    ctx.strokeText(text, cx, cy);

    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "#000000";
    ctx.fillText(text, cx, cy);
    ctx.globalCompositeOperation = "source-over";
  } else {
    ctx.fillStyle = color;
    ctx.fillText(text, cx, cy);
  }

  return { canvas, widthPx: width, heightPx: height };
}

export async function buildWordTextureBank(
  gl: OGLRenderingContext,
  uniqueWords: string[],
): Promise<WordTextureEntry[]> {
  await waitForDisplayFont();

  const anisoExt =
    gl.getExtension("EXT_texture_filter_anisotropic") ||
    gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic") ||
    gl.getExtension("MOZ_EXT_texture_filter_anisotropic");
  const maxAniso = anisoExt
    ? Math.min(8, Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1)
    : 1;

  const entries: WordTextureEntry[] = [];
  uniqueWords.forEach((word, idx) => {
    const solidColor = SOLID_COLORS[idx % SOLID_COLORS.length]!;
    const outlineColor = OUTLINE_COLORS[idx % OUTLINE_COLORS.length]!;

    for (const variant of ["solid", "outline"] as const) {
      const color = variant === "solid" ? solidColor : outlineColor;
      const { canvas, widthPx, heightPx } = drawWordCanvas(word, variant, color);
      const texture = new Texture(gl, {
        image: canvas,
        generateMipmaps: true,
        minFilter: gl.LINEAR_MIPMAP_LINEAR,
        magFilter: gl.LINEAR,
        wrapS: gl.CLAMP_TO_EDGE,
        wrapT: gl.CLAMP_TO_EDGE,
        premultiplyAlpha: false,
        flipY: true,
        anisotropy: maxAniso,
      });
      entries.push({
        word,
        variant,
        color,
        texture,
        aspect: widthPx / Math.max(1, heightPx),
        widthPx,
        heightPx,
      });
    }
  });

  return entries;
}
