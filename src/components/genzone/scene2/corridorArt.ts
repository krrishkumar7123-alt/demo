/**
 * Procedural Canvas2D texture builders for the Scene 2 industrial GenZone studio corridor.
 * Produces crisp neon tube signs, wheatpaste posters, vinyl LPs, wooden bench + boombox + amber lamp,
 * hanging ivy, distant potted plant, pendant lamps, and the dark metal AV cart beneath the real CRT TV.
 */

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function addPaperNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength = 0.08,
  warm = true,
) {
  ctx.save();
  let seed = (w * 73856093) ^ (h * 19349663);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < Math.floor((w * h) / 48); i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const a = rand() * strength;
    const v = rand() > 0.5 ? (warm ? "245,232,210" : "220,220,220") : "25,20,18";
    ctx.fillStyle = `rgba(${v},${a.toFixed(3)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle creased edge vignette
  const g = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(18,12,10,0.42)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawNeonStroke(
  ctx: CanvasRenderingContext2D,
  draw: () => void,
  glowHex: string,
  midHex: string,
  coreHex = "#ffffff",
  baseWidth = 10,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // Outer atmospheric wall wash
  ctx.strokeStyle = glowHex;
  ctx.shadowColor = glowHex;
  ctx.shadowBlur = baseWidth * 5.2;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = baseWidth * 2.1;
  draw();
  // Rich neon glass halo
  ctx.shadowBlur = baseWidth * 2.4;
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = glowHex;
  ctx.lineWidth = baseWidth * 1.15;
  draw();
  // Colored tube body
  ctx.shadowBlur = baseWidth * 0.9;
  ctx.globalAlpha = 1;
  ctx.strokeStyle = midHex;
  ctx.lineWidth = baseWidth * 0.72;
  draw();
  // Hot incandescent white filament core
  ctx.shadowBlur = 4;
  ctx.strokeStyle = coreHex;
  ctx.lineWidth = Math.max(2, baseWidth * 0.28);
  draw();
  ctx.restore();
}

export function createGenZoneNeonCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(640, 260);
  // Subtle ambient pink halo behind the cursive tube
  const glow = ctx.createRadialGradient(320, 128, 22, 320, 128, 285);
  glow.addColorStop(0, "rgba(255,22,125,0.34)");
  glow.addColorStop(0.5, "rgba(255,22,125,0.12)");
  glow.addColorStop(1, "rgba(255,22,125,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 640, 260);

  ctx.save();
  ctx.translate(320, 130);
  ctx.rotate(-0.075);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "italic 700 116px 'Brush Script MT', 'Segoe Script', 'Snell Roundhand', 'Georgia', cursive";

  const drawText = () => {
    ctx.strokeText("GENZONE", 0, -14);
  };
  drawNeonStroke(ctx, drawText, "#ff147a", "#ff6eb6", "#fff6fb", 9);

  // Underlined flourish curve
  const drawUnderline = () => {
    ctx.beginPath();
    ctx.moveTo(-214, 52);
    ctx.quadraticCurveTo(-10, 26, 224, 48);
    ctx.stroke();
  };
  drawNeonStroke(ctx, drawUnderline, "#ff147a", "#ff5aa8", "#fff0f7", 8);
  ctx.restore();
  return c;
}

export function createStarNeonCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  const cx = 128;
  const cy = 128;
  const outer = 86;
  const inner = 36;
  const path = () => {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5 + 0.12;
      const r = i % 2 === 0 ? outer : inner;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  };
  drawNeonStroke(ctx, path, "#ff9900", "#ffd84d", "#fffbe0", 9);
  return c;
}

export function createRetroVibesNeonCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 360);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 58px 'Oswald', 'Arial Narrow', sans-serif";
  const lines = ["RETRO", "VIBES", "ONLY"];
  const draw = () => {
    lines.forEach((line, idx) => {
      ctx.strokeText(line, 140, 88 + idx * 92);
    });
  };
  drawNeonStroke(ctx, draw, "#00c8ff", "#7eeeff", "#f0fdff", 7);
  ctx.restore();
  return c;
}

export function createBoltNeonCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(220, 320);
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(132, 34);
    ctx.lineTo(54, 174);
    ctx.lineTo(116, 174);
    ctx.lineTo(88, 286);
    ctx.lineTo(168, 138);
    ctx.lineTo(112, 138);
    ctx.closePath();
    ctx.stroke();
  };
  drawNeonStroke(ctx, draw, "#ffaa00", "#ffe056", "#fffde8", 9);
  return c;
}

export function createCyanStripCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 96);
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(36, 48);
    ctx.lineTo(476, 48);
    ctx.stroke();
  };
  drawNeonStroke(ctx, draw, "#00d4ff", "#7ef4ff", "#ffffff", 11);
  return c;
}

export function createDreamBigPosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(384, 460);
  ctx.fillStyle = "#dfd4be";
  ctx.fillRect(0, 0, 384, 460);
  addPaperNoise(ctx, 384, 460, 0.14);
  // Subtle tape strips at corners
  ctx.fillStyle = "rgba(180,165,130,0.55)";
  ctx.fillRect(20, 4, 58, 18);
  ctx.fillRect(306, 8, 56, 18);
  ctx.fillStyle = "#161311";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 104px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("DREAM", 192, 175);
  ctx.font = "900 146px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("BIG", 192, 315);
  // Scuff lines
  ctx.strokeStyle = "rgba(223,212,190,0.38)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(20, 220);
  ctx.lineTo(360, 204);
  ctx.moveTo(40, 340);
  ctx.lineTo(340, 355);
  ctx.stroke();
  return c;
}

export function createGoodVibesPosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(320, 410);
  ctx.fillStyle = "#181515";
  ctx.fillRect(0, 0, 320, 410);
  addPaperNoise(ctx, 320, 410, 0.1, false);
  ctx.strokeStyle = "rgba(235,225,205,0.22)";
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 292, 382);
  ctx.fillStyle = "#e8dec8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 94px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("GOOD", 160, 146);
  ctx.font = "900 90px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("VIBES", 160, 258);
  return c;
}

export function createSmileyCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 280);
  const cx = 140;
  const cy = 140;
  ctx.fillStyle = "#e4ad26";
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#171412";
  ctx.stroke();
  // Eyes
  ctx.fillStyle = "#171412";
  ctx.beginPath();
  ctx.ellipse(98, 108, 11, 24, 0, 0, Math.PI * 2);
  ctx.ellipse(182, 108, 11, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  // Big smile
  ctx.beginPath();
  ctx.arc(cx, 134, 72, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.strokeStyle = "#171412";
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.stroke();
  addPaperNoise(ctx, 280, 280, 0.08);
  // Clip back to circle
  ctx.globalCompositeOperation = "destination-in";
  ctx.beginPath();
  ctx.arc(cx, cy, 126, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  return c;
}

export function createCassettePosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(384, 270);
  ctx.fillStyle = "#dfd4be";
  ctx.fillRect(0, 0, 384, 270);
  // Outer cassette shell
  ctx.fillStyle = "#201c1a";
  ctx.fillRect(34, 34, 316, 202);
  // Orange/cream vintage label
  ctx.fillStyle = "#e28938";
  ctx.fillRect(54, 54, 276, 36);
  ctx.fillStyle = "#eae1cf";
  ctx.fillRect(54, 90, 276, 86);
  // Tape window
  ctx.fillStyle = "#1d1a1a";
  ctx.fillRect(92, 108, 200, 50);
  // Twin white spools
  ctx.fillStyle = "#d9d0c0";
  ctx.beginPath();
  ctx.arc(138, 133, 21, 0, Math.PI * 2);
  ctx.arc(246, 133, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b1817";
  ctx.beginPath();
  ctx.arc(138, 133, 9, 0, Math.PI * 2);
  ctx.arc(246, 133, 9, 0, Math.PI * 2);
  ctx.fill();
  // Bottom trapezoid
  ctx.fillStyle = "#36302d";
  ctx.beginPath();
  ctx.moveTo(86, 236);
  ctx.lineTo(106, 192);
  ctx.lineTo(278, 192);
  ctx.lineTo(298, 236);
  ctx.closePath();
  ctx.fill();
  addPaperNoise(ctx, 384, 270, 0.12);
  return c;
}

export function createJustBeYouPosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(320, 440);
  ctx.fillStyle = "#e6dcc9";
  ctx.fillRect(0, 0, 320, 440);
  addPaperNoise(ctx, 320, 440, 0.12);
  ctx.fillStyle = "#141210";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 108px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("JUST", 160, 112);
  ctx.fillText("BE", 160, 224);
  ctx.fillText("YOU", 160, 336);
  return c;
}

export function createPlayMorePosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(300, 420);
  ctx.fillStyle = "#e4d8c2";
  ctx.fillRect(0, 0, 300, 420);
  addPaperNoise(ctx, 300, 420, 0.12);
  ctx.fillStyle = "#151210";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 84px 'Oswald', 'Arial Black', sans-serif";
  ctx.fillText("PLAY", 150, 96);
  ctx.fillText("MORE", 150, 182);
  const smiley = createSmileyCanvas();
  ctx.drawImage(smiley, 62, 222, 176, 176);
  return c;
}

export function createCheckerPosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 340);
  const cols = 7;
  const rows = 9;
  const cw = 280 / cols;
  const ch = 340 / rows;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#ded4bf" : "#151313";
      ctx.fillRect(x * cw, y * ch, cw + 1, ch + 1);
    }
  }
  addPaperNoise(ctx, 280, 340, 0.16);
  return c;
}

export function createGlobePosterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 340);
  ctx.strokeStyle = "rgba(232,226,216,0.78)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(140, 170, 98, 0, Math.PI * 2);
  ctx.stroke();
  for (const rx of [28, 60, 84]) {
    ctx.beginPath();
    ctx.ellipse(140, 170, rx, 98, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const ry of [-56, -24, 0, 24, 56]) {
    const rw = Math.sqrt(Math.max(0, 98 * 98 - ry * ry));
    ctx.beginPath();
    ctx.moveTo(140 - rw, 170 + ry);
    ctx.lineTo(140 + rw, 170 + ry);
    ctx.stroke();
  }
  return c;
}

export function createFlyerCollageCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(320, 420);
  ctx.fillStyle = "#201b1b";
  ctx.fillRect(0, 0, 320, 420);
  const blocks: Array<[number, number, number, number, string]> = [
    [12, 16, 146, 180, "#d7cbb4"],
    [172, 26, 134, 130, "#a83364"],
    [22, 214, 128, 178, "#2e3540"],
    [164, 174, 142, 212, "#cbbda2"],
  ];
  for (const [x, y, w, h, col] of blocks) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(18,14,14,0.68)";
    ctx.fillRect(x + 12, y + 18, w - 24, 20);
    ctx.fillRect(x + 12, y + 50, w - 42, 10);
    ctx.fillRect(x + 12, y + 72, w - 30, h - 98);
  }
  addPaperNoise(ctx, 320, 420, 0.14);
  return c;
}

export function createVinylCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(320, 320);
  const cx = 160;
  const cy = 160;
  // Soft base disc
  const g = ctx.createRadialGradient(cx, cy, 42, cx, cy, 152);
  g.addColorStop(0, "#101012");
  g.addColorStop(0.38, "#1b1c20");
  g.addColorStop(0.7, "#0b0b0d");
  g.addColorStop(1, "#050506");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 150, 0, Math.PI * 2);
  ctx.fill();
  // Specular neon sheen wedges (matches glossy red/pink/cyan LP reflection)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.45);
  const sheen = ctx.createLinearGradient(-150, -30, 150, 30);
  sheen.addColorStop(0, "rgba(255,35,110,0.42)");
  sheen.addColorStop(0.38, "rgba(255,255,255,0.06)");
  sheen.addColorStop(0.55, "rgba(0,0,0,0)");
  sheen.addColorStop(0.78, "rgba(0,217,255,0.22)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 148, -0.35, 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 148, Math.PI - 0.35, Math.PI + 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Concentric vinyl grooves
  for (let r = 56; r < 146; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Center label
  ctx.fillStyle = "#b8324a";
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8d2b0";
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#080808";
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function createBenchPropsCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(768, 320);
  // Warm amber table lamp wall splash glow
  const lampGlow = ctx.createRadialGradient(640, 128, 12, 640, 128, 175);
  lampGlow.addColorStop(0, "rgba(255,212,120,0.92)");
  lampGlow.addColorStop(0.28, "rgba(255,148,42,0.52)");
  lampGlow.addColorStop(1, "rgba(255,120,20,0)");
  ctx.fillStyle = lampGlow;
  ctx.fillRect(450, 0, 318, 280);

  // Wooden bench legs + thick rustic slab
  ctx.fillStyle = "#3a2113";
  ctx.fillRect(48, 224, 24, 92);
  ctx.fillRect(360, 224, 24, 92);
  ctx.fillRect(674, 224, 24, 92);
  ctx.fillStyle = "#5c341c";
  ctx.fillRect(24, 200, 720, 30);
  ctx.fillStyle = "rgba(255,178,100,0.22)";
  ctx.fillRect(24, 200, 720, 5);

  // Stack of books & record crates (left)
  const books: Array<[number, number, number, number, string]> = [
    [60, 180, 118, 20, "#23262e"],
    [68, 162, 108, 18, "#6f3328"],
    [54, 146, 122, 16, "#cfc4ae"],
    [194, 126, 22, 74, "#2d2a32"],
    [218, 134, 18, 66, "#913245"],
    [238, 120, 24, 80, "#2b4252"],
    [264, 132, 20, 68, "#c2a878"],
  ];
  for (const [x, y, w, h, col] of books) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.strokeRect(x, y, w, h);
  }

  // Vintage silver dual-cassette boombox
  ctx.fillStyle = "#6c7076";
  ctx.fillRect(334, 108, 240, 94);
  ctx.strokeStyle = "#b8bcc4";
  ctx.lineWidth = 3;
  ctx.strokeRect(334, 108, 240, 94);
  // Handle bar
  ctx.strokeStyle = "#8f949d";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(356, 108);
  ctx.lineTo(368, 86);
  ctx.lineTo(540, 86);
  ctx.lineTo(552, 108);
  ctx.stroke();
  // Speaker cones
  for (const sx of [380, 528]) {
    ctx.fillStyle = "#191b1f";
    ctx.beginPath();
    ctx.arc(sx, 156, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#9da2ab";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#2d3138";
    ctx.beginPath();
    ctx.arc(sx, 156, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Center dual deck & glowing tuning bar
  ctx.fillStyle = "#24272c";
  ctx.fillRect(422, 122, 64, 62);
  ctx.fillStyle = "#f2a65a";
  ctx.fillRect(428, 128, 52, 9);
  ctx.fillStyle = "#111214";
  ctx.fillRect(428, 144, 24, 26);
  ctx.fillRect(456, 144, 24, 26);

  // Small glowing amber table lamp
  ctx.fillStyle = "#2f221b";
  ctx.fillRect(622, 192, 36, 9);
  ctx.fillRect(636, 148, 8, 44);
  const shade = ctx.createLinearGradient(640, 92, 640, 150);
  shade.addColorStop(0, "#ffe49e");
  shade.addColorStop(1, "#f29b2e");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(616, 94);
  ctx.lineTo(664, 94);
  ctx.lineTo(682, 152);
  ctx.lineTo(598, 152);
  ctx.closePath();
  ctx.fill();
  return c;
}

export function createIvyCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 420);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let s = 0; s < 9; s += 1) {
    const startX = 28 + s * 28 + (rand() - 0.5) * 14;
    const len = 160 + rand() * 235;
    ctx.strokeStyle = "rgba(42,68,30,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    let x = startX;
    let y = 0;
    while (y < len) {
      y += 22 + rand() * 14;
      x += (rand() - 0.5) * 18;
      ctx.lineTo(x, y);
      // Draw lush heart-shaped pothos leaf
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((rand() - 0.5) * 1.4);
      const sz = 14 + rand() * 14;
      ctx.fillStyle = rand() > 0.35 ? "#355e28" : "#4b7b34";
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.9);
      ctx.bezierCurveTo(-sz * 0.9, sz * 0.2, -sz * 0.7, -sz * 0.7, 0, -sz * 0.2);
      ctx.bezierCurveTo(sz * 0.7, -sz * 0.7, sz * 0.9, sz * 0.2, 0, sz * 0.9);
      ctx.fill();
      ctx.strokeStyle = "rgba(18,32,12,0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    ctx.stroke();
  }
  return c;
}

export function createTallPlantCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 520);
  // Ceramic pot
  ctx.fillStyle = "#2b2524";
  ctx.beginPath();
  ctx.moveTo(86, 398);
  ctx.lineTo(194, 398);
  ctx.lineTo(176, 512);
  ctx.lineTo(104, 512);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3c3432";
  ctx.fillRect(80, 386, 120, 18);
  // Trunk
  ctx.strokeStyle = "#2c221b";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(140, 392);
  ctx.quadraticCurveTo(132, 290, 146, 188);
  ctx.stroke();
  // Lush arched sword leaves
  const leaves: Array<[number, number, number, number, string]> = [
    [-1.4, -1.6, 118, 22, "#2f5724"],
    [-0.9, -1.1, 134, 24, "#3b682c"],
    [-0.3, -1.4, 144, 22, "#467732"],
    [0.2, -1.5, 138, 24, "#355f27"],
    [0.8, -1.2, 130, 22, "#416f2f"],
    [1.3, -0.7, 118, 22, "#2c4f21"],
    [-1.1, -0.4, 108, 20, "#24431b"],
    [1.0, -0.2, 104, 20, "#27471d"],
    [-0.5, -0.6, 122, 22, "#3a652a"],
    [0.5, -0.5, 118, 22, "#315824"],
  ];
  for (const [dx, dy, len, w, col] of leaves) {
    ctx.save();
    ctx.translate(142, 210);
    const ang = Math.atan2(dy, dx);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.45, -w, len, 12);
    ctx.quadraticCurveTo(len * 0.45, w * 0.4, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  return c;
}

export function createPendantLampCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 360);
  // Hanging cord
  ctx.strokeStyle = "#18181b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 92);
  ctx.stroke();
  // Soft volumetric warm amber light cone
  const cone = ctx.createLinearGradient(128, 126, 128, 356);
  cone.addColorStop(0, "rgba(255,196,102,0.52)");
  cone.addColorStop(0.35, "rgba(255,152,48,0.18)");
  cone.addColorStop(1, "rgba(255,130,30,0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(92, 126);
  ctx.lineTo(164, 126);
  ctx.lineTo(250, 356);
  ctx.lineTo(6, 356);
  ctx.closePath();
  ctx.fill();
  // Industrial metal shade
  ctx.fillStyle = "#1c1a1c";
  ctx.beginPath();
  ctx.moveTo(114, 88);
  ctx.lineTo(142, 88);
  ctx.lineTo(168, 130);
  ctx.lineTo(88, 130);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,196,120,0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Glowing filament bulb
  const bulb = ctx.createRadialGradient(128, 132, 2, 128, 132, 34);
  bulb.addColorStop(0, "#fffbe8");
  bulb.addColorStop(0.35, "#ffd06b");
  bulb.addColorStop(1, "rgba(255,148,42,0)");
  ctx.fillStyle = bulb;
  ctx.beginPath();
  ctx.arc(128, 132, 34, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function createAvCartCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 220);
  // Metal uprights
  ctx.fillStyle = "#1a1b1f";
  ctx.fillRect(36, 0, 18, 210);
  ctx.fillRect(458, 0, 18, 210);
  // Top shelf, mid shelf, bottom shelf
  for (const y of [8, 96, 178]) {
    ctx.fillStyle = "#24262b";
    ctx.fillRect(22, y, 468, 16);
    ctx.fillStyle = "rgba(255,190,140,0.18)";
    ctx.fillRect(22, y, 468, 3);
  }
  // Vintage VCR / tape deck silhouettes on shelf
  ctx.fillStyle = "#141518";
  ctx.fillRect(72, 62, 180, 34);
  ctx.fillRect(272, 66, 152, 30);
  ctx.fillStyle = "#00d9ff";
  ctx.globalAlpha = 0.65;
  ctx.fillRect(88, 76, 44, 6);
  ctx.fillStyle = "#ff9944";
  ctx.fillRect(292, 78, 30, 5);
  ctx.globalAlpha = 1;
  // Subtle rubber caster wheels
  ctx.fillStyle = "#101114";
  ctx.beginPath();
  ctx.arc(46, 208, 10, 0, Math.PI * 2);
  ctx.arc(466, 208, 10, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/**
 * Tileable matte dark architectural micro-plaster wall with subtle gallery panel seams
 * and fine mineral grain (matched to the modern gallery corridor reference).
 */
export function createBrickConcreteCanvas(lowEnd = false): HTMLCanvasElement {
  const size = lowEnd ? 256 : 512;
  const [c, ctx] = makeCanvas(size, size);
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Smooth matte obsidian-charcoal plaster base
  ctx.fillStyle = "#141418";
  ctx.fillRect(0, 0, size, size);

  // Clean wide architectural wall panel reveals
  const step = lowEnd ? 128 : 256;
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = "rgba(6,6,9,0.56)";
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = "rgba(255,250,245,0.035)";
    ctx.fillRect(x + 2, 0, 1.5, size);
  }

  // Soft cloudy Venetian micro-cement sheen variation
  const cloudCount = lowEnd ? 16 : 55;
  const scale = size / 512;
  for (let i = 0; i < cloudCount; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (36 + rand() * 110) * scale;
    const g = ctx.createRadialGradient(x, y, 4 * scale, x, y, r);
    const bright = rand() > 0.5;
    g.addColorStop(0, bright ? "rgba(56,56,64,0.13)" : "rgba(7,7,10,0.18)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Crisp ultra-fine gallery wall mineral texture (gives rich matte depth under spotlight cones)
  const grainCount = lowEnd ? 900 : 11000;
  for (let i = 0; i < grainCount; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const s = rand() > 0.85 ? 1.8 : 1.1;
    ctx.fillStyle = rand() > 0.5 ? "rgba(235,232,226,0.045)" : "rgba(4,4,6,0.14)";
    ctx.fillRect(x, y, s, s);
  }
  return c;
}

/**
 * Tileable polished dark architectural gallery floor ready for luminous doorway & fluid reflections.
 */
export function createConcreteFloorCanvas(lowEnd = false): HTMLCanvasElement {
  const size = lowEnd ? 256 : 512;
  const [c, ctx] = makeCanvas(size, size);
  let seed = 445566;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = "#111115";
  ctx.fillRect(0, 0, size, size);

  const blotches = lowEnd ? 18 : 70;
  const scale = size / 512;
  for (let i = 0; i < blotches; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (42 + rand() * 96) * scale;
    const g = ctx.createRadialGradient(x, y, 6 * scale, x, y, r);
    const bright = rand() > 0.45;
    g.addColorStop(0, bright ? "rgba(62,60,68,0.14)" : "rgba(6,6,9,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Subtle architectural floor slab joints
  ctx.strokeStyle = "rgba(4,4,6,0.6)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  const specks = lowEnd ? 600 : 4200;
  for (let i = 0; i < specks; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(230,226,220,0.04)" : "rgba(0,0,0,0.12)";
    ctx.fillRect(x, y, 1.5, 1.2);
  }
  return c;
}

/**
 * Tileable sleek matte-black gallery ceiling with structural beams & overhead spotlight track rails.
 */
export function createIndustrialCeilingCanvas(lowEnd = false): HTMLCanvasElement {
  const size = lowEnd ? 256 : 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#09090c";
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#0f1014";
  ctx.fillRect(0, 0, size, size);
  const stepY = lowEnd ? 32 : 64;
  for (let y = 0; y < size; y += stepY) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, y, size, lowEnd ? 4 : 8);
    ctx.fillStyle = "rgba(255,244,230,0.025)";
    ctx.fillRect(0, y + (lowEnd ? 4 : 8), size, 2);
  }

  const rails: ReadonlyArray<[number, number]> = lowEnd
    ? [
        [59, 6],
        [188, 6],
      ]
    : [
        [118, 12],
        [376, 12],
      ];
  for (const [rx, rw] of rails) {
    const g = ctx.createLinearGradient(rx, 0, rx + rw, 0);
    g.addColorStop(0, "#050507");
    g.addColorStop(0.45, "#23232a");
    g.addColorStop(0.55, "rgba(255,232,205,0.14)");
    g.addColorStop(1, "#050507");
    ctx.fillStyle = g;
    ctx.fillRect(rx, 0, rw, size);
  }
  return c;
}

/**
 * Overhead flat vintage faded Persian rug texture laid on the foreground corridor floor.
 */
export function createPersianRugCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 360;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#3f1c20";
  ctx.fillRect(0, 0, w, h);

  // Outer distressed woven borders
  const borders: Array<[number, string, number]> = [
    [14, "#1d222b", 18],
    [34, "#8a6d48", 5],
    [46, "#4d2024", 24],
    [72, "#20242d", 6],
    [82, "#6c4832", 4],
  ];
  for (const [inset, col, lw] of borders) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
  }

  // Ornamental border rosettes
  ctx.fillStyle = "#9c7b56";
  for (let x = 28; x < w - 24; x += 26) {
    ctx.fillRect(x, 10, 8, 8);
    ctx.fillRect(x, h - 18, 8, 8);
  }
  for (let y = 30; y < h - 24; y += 26) {
    ctx.fillRect(10, y, 8, 8);
    ctx.fillRect(w - 18, y, 8, 8);
  }

  // Central diamond medallion
  const cx = w * 0.5;
  const cy = h * 0.5;
  const drawDiamond = (rx: number, ry: number, fill: string, stroke: string) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.lineTo(cx + rx, cy);
    ctx.lineTo(cx, cy + ry);
    ctx.lineTo(cx - rx, cy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  };
  drawDiamond(118, 76, "#202631", "#9b7b52");
  drawDiamond(78, 48, "#6a282c", "#bba079");
  drawDiamond(36, 22, "#222933", "#c4a374");

  // Distressed corner spandrels
  ctx.fillStyle = "#232833";
  const spandrels: Array<[number, number]> = [
    [84, 84],
    [w - 84, 84],
    [84, h - 84],
    [w - 84, h - 84],
  ];
  for (const [px, py] of spandrels) {
    ctx.beginPath();
    ctx.arc(px, py, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy vintage thread wear / fading noise
  addPaperNoise(ctx, w, h, 0.22);
  let seed = 77331;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < h; y += 3) {
    ctx.fillStyle = `rgba(22,14,14,${(0.08 + rand() * 0.14).toFixed(3)})`;
    ctx.fillRect(0, y, w, 1);
  }
  return c;
}

/**
 * Gritty monochrome halftone wheatpaste poster of a classical marble statue bust
 * wearing chunky 8-bit pixelated black sunglasses (matches the left wall artwork!).
 */
export function createDavidPosterCanvas(): HTMLCanvasElement {
  const w = 320;
  const h = 420;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#c8c0b4";
  ctx.fillRect(0, 0, w, h);

  // Darker aged studio backdrop inside poster
  const bg = ctx.createRadialGradient(160, 185, 24, 160, 210, 240);
  bg.addColorStop(0, "#75706a");
  bg.addColorStop(1, "#2a2726");
  ctx.fillStyle = bg;
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Sculpted classical shoulders & neck
  ctx.fillStyle = "#d9d3ca";
  ctx.beginPath();
  ctx.moveTo(64, 406);
  ctx.quadraticCurveTo(86, 328, 128, 306);
  ctx.lineTo(132, 260);
  ctx.lineTo(192, 260);
  ctx.lineTo(196, 308);
  ctx.quadraticCurveTo(238, 330, 258, 406);
  ctx.closePath();
  ctx.fill();

  // Neck shadow
  ctx.fillStyle = "rgba(38,34,32,0.52)";
  ctx.beginPath();
  ctx.moveTo(132, 260);
  ctx.quadraticCurveTo(158, 286, 192, 260);
  ctx.lineTo(192, 314);
  ctx.lineTo(148, 322);
  ctx.closePath();
  ctx.fill();

  // Marble head shape
  const faceG = ctx.createLinearGradient(104, 108, 216, 266);
  faceG.addColorStop(0, "#ebe6de");
  faceG.addColorStop(0.55, "#c9c2b8");
  faceG.addColorStop(1, "#625d57");
  ctx.fillStyle = faceG;
  ctx.beginPath();
  ctx.ellipse(162, 182, 62, 82, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Sculpted classical curls crown
  const curls: Array<[number, number, number, string]> = [
    [104, 134, 28, "#8e8880"],
    [118, 104, 30, "#c8c2b9"],
    [146, 86, 32, "#dfd9d0"],
    [178, 86, 32, "#cbc4bb"],
    [206, 106, 28, "#9c958d"],
    [222, 138, 26, "#6b655f"],
    [98, 168, 22, "#7e7871"],
    [116, 122, 20, "#e2ddd5"],
    [164, 96, 22, "#ede8e0"],
    [194, 122, 18, "#aaa49b"],
  ];
  for (const [cx, cy, r, col] of curls) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(42,38,36,0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Nose bridge & lips shadow
  ctx.fillStyle = "rgba(58,52,48,0.48)";
  ctx.beginPath();
  ctx.moveTo(156, 182);
  ctx.lineTo(148, 214);
  ctx.lineTo(166, 216);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(45,40,38,0.62)";
  ctx.beginPath();
  ctx.ellipse(159, 238, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e6e0d6";
  ctx.beginPath();
  ctx.ellipse(159, 234, 16, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chunky retro 8-bit pixelated black sunglasses ("deal with it" style)
  ctx.fillStyle = "#0b0b0c";
  const px = 8;
  const rows = [
    "XXXXXXXXXXXXXXXXXXXXX",
    ".XXXXXXX..X..XXXXXXX.",
    "..XXXXX.......XXXXX..",
    "...XXX.........XXX...",
  ];
  const sx = 86;
  const sy = 158;
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx += 1) {
      if (row[rx] === "X") {
        ctx.fillRect(sx + rx * px, sy + ry * px, px + 0.5, px + 0.5);
      }
    }
  });
  // Crisp white pixel lens glint squares
  ctx.fillStyle = "#f2f0ec";
  ctx.fillRect(sx + 2 * px, sy + px, px, px);
  ctx.fillRect(sx + 3 * px, sy + 2 * px, px, px);
  ctx.fillRect(sx + 14 * px, sy + px, px, px);
  ctx.fillRect(sx + 15 * px, sy + 2 * px, px, px);

  // Subtle horizontal halftone screenprint dots
  ctx.fillStyle = "rgba(18,16,16,0.12)";
  for (let y = 14; y < h - 14; y += 6) {
    for (let x = 14; x < w - 14; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  addPaperNoise(ctx, w, h, 0.14);
  return c;
}

/**
 * Pre-rendered rough dark stone slab texture used inside the 4 carved wall/ceiling/floor niches.
 * Generated once on client mount (never animated!).
 */
export function createStoneSlabDataUrl(): string {
  const w = 512;
  const h = 384;
  const [c, ctx] = makeCanvas(w, h);
  let seed = 314159;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Rich dark weathered slate-concrete stone tablet lit softly from above so engraved warm ivory/tinted inlays stay ultra-readable
  const base = ctx.createRadialGradient(w * 0.5, h * 0.28, 24, w * 0.5, h * 0.54, w * 0.74);
  base.addColorStop(0, "#4b3d35");
  base.addColorStop(0.55, "#342a24");
  base.addColorStop(1, "#1e1714");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Broad mottled mineral patches & damp stone blotches
  for (let i = 0; i < 85; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 24 + rand() * 88;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? "rgba(210,188,166,0.16)" : "rgba(38,28,22,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Subtle diagonal hand-dressed chisel striations across the tablet face
  ctx.strokeStyle = "rgba(42,30,24,0.08)";
  ctx.lineWidth = 1;
  for (let i = -h; i < w; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + h * 0.35 + (rand() - 0.5) * 18, h);
    ctx.stroke();
  }

  // Fine sandstone aggregate pits & bright quartz flecks
  for (let i = 0; i < 9500; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const sz = rand() > 0.82 ? 2.4 : 1.3;
    ctx.fillStyle =
      rand() > 0.48
        ? `rgba(255,238,218,${(0.05 + rand() * 0.1).toFixed(3)})`
        : `rgba(24,16,12,${(0.08 + rand() * 0.18).toFixed(3)})`;
    ctx.fillRect(x, y, sz, sz * 0.9);
  }

  // Vertical soot/moisture drip streaks falling from the recessed top brick lintel
  for (let i = 0; i < 18; i += 1) {
    const sx = rand() * w;
    const sw = 6 + rand() * 20;
    const sh = 40 + rand() * 140;
    const sg = ctx.createLinearGradient(sx, 0, sx, sh);
    sg.addColorStop(0, "rgba(18,12,10,0.42)");
    sg.addColorStop(1, "rgba(18,12,10,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 0, sw, sh);
  }

  // Crisp weathered hairline fractures
  ctx.strokeStyle = "rgba(22,15,12,0.44)";
  ctx.lineWidth = 1.15;
  for (let k = 0; k < 6; k += 1) {
    let cx = rand() * w;
    let cy = rand() * h;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 9; s += 1) {
      cx += (rand() - 0.5) * 42;
      cy += (rand() - 0.5) * 30;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Inner edge darkening so the tablet visually sits recessed inside the brick cavity
  const edge = ctx.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, "rgba(12,8,6,0.52)");
  edge.addColorStop(0.16, "rgba(12,8,6,0)");
  edge.addColorStop(0.88, "rgba(12,8,6,0)");
  edge.addColorStop(1, "rgba(255,212,168,0.16)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  return c.toDataURL("image/png");
}

/**
 * Subtle matte architectural plaster pore mask (kept light for crisp gallery lettering).
 */
export function createBrickMortarMaskDataUrl(): string {
  const w = 256;
  const h = 128;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  let seed = 882211;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1200; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = `rgba(0,0,0,${(0.06 + rand() * 0.16).toFixed(2)})`;
    ctx.fillRect(x, y, 1.8, 1.8);
  }
  return c.toDataURL("image/png");
}

/** Neon linear tube strip builders (pink, amber, purple vertical, & floor arrow / props from street ref) */
export function createPinkTubeCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 96);
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(32, 48);
    ctx.lineTo(480, 48);
    ctx.stroke();
  };
  drawNeonStroke(ctx, draw, "#ff1e8a", "#ff7ec2", "#fff5fb", 11);
  return c;
}

export function createAmberTubeCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 96);
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(32, 48);
    ctx.lineTo(480, 48);
    ctx.stroke();
  };
  drawNeonStroke(ctx, draw, "#ff8c1a", "#ffc76b", "#fffaf0", 10);
  return c;
}

export function createPurpleVerticalTubeCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(96, 512);
  const draw = () => {
    ctx.beginPath();
    ctx.moveTo(48, 24);
    ctx.lineTo(48, 488);
    ctx.stroke();
  };
  drawNeonStroke(ctx, draw, "#a838ff", "#d494ff", "#faf0ff", 10);
  return c;
}

/** Bold street-art white/black GENZONE wall mural with yellow crown (no typo!) matching photo. */
export function createGenZoneStreetGraffitiCanvas(): HTMLCanvasElement {
  const w = 720;
  const h = 320;
  const [c, ctx] = makeCanvas(w, h);

  // Dark spray overspray backing cloud
  const mist = ctx.createRadialGradient(w * 0.5, h * 0.56, 30, w * 0.5, h * 0.56, 330);
  mist.addColorStop(0, "rgba(8,7,9,0.72)");
  mist.addColorStop(1, "rgba(8,7,9,0)");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, w, h);

  // Yellow hand-drawn street crown above GENZONE
  ctx.save();
  ctx.translate(455, 68);
  ctx.rotate(0.08);
  ctx.strokeStyle = "#f2b629";
  ctx.fillStyle = "rgba(242,182,41,0.18)";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-48, 30);
  ctx.lineTo(-56, -12);
  ctx.lineTo(-18, 12);
  ctx.lineTo(0, -24);
  ctx.lineTo(18, 12);
  ctx.lineTo(54, -10);
  ctx.lineTo(46, 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Giant bold hand-painted chalk/white GENZONE with thick black throw-up outline & paint drips
  ctx.save();
  ctx.translate(w * 0.5, h * 0.62);
  ctx.rotate(-0.075);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 124px 'Oswald', 'Unbounded', 'Impact', sans-serif";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#080708";
  ctx.lineWidth = 24;
  ctx.strokeText("GENZONE", 0, 0);
  ctx.fillStyle = "#e6dfd4";
  ctx.fillText("GENZONE", 0, 0);
  // Paint drips beneath letterforms
  ctx.fillStyle = "#080708";
  for (const dx of [-220, -110, 15, 130, 235]) {
    ctx.fillRect(dx, 46, 6, 32);
  }
  ctx.fillStyle = "#e6dfd4";
  for (const dx of [-222, -112, 13, 128, 233]) {
    ctx.fillRect(dx, 44, 5, 24);
  }
  ctx.restore();
  return c;
}

/** Distressed painted white directional arrow stencil flat on the concrete floor */
export function createFloorArrowCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 320);
  ctx.fillStyle = "rgba(224,218,208,0.82)";
  ctx.beginPath();
  ctx.moveTo(140, 24);
  ctx.lineTo(246, 124);
  ctx.lineTo(176, 124);
  ctx.lineTo(176, 296);
  ctx.lineTo(104, 296);
  ctx.lineTo(104, 124);
  ctx.lineTo(34, 124);
  ctx.closePath();
  ctx.fill();
  addPaperNoise(ctx, 280, 320, 0.28, false);
  ctx.globalCompositeOperation = "destination-in";
  ctx.beginPath();
  ctx.moveTo(140, 24);
  ctx.lineTo(246, 124);
  ctx.lineTo(176, 124);
  ctx.lineTo(176, 296);
  ctx.lineTo(104, 296);
  ctx.lineTo(104, 124);
  ctx.lineTo(34, 124);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  return c;
}

/** Yellow spray-painted X-eyes smiley tag on left concrete wall */
export function createXSmileyCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 280);
  const cx = 140;
  const cy = 140;
  ctx.fillStyle = "#e0a922";
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#141110";
  ctx.stroke();

  // X-eyes
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  for (const ex of [96, 184]) {
    ctx.beginPath();
    ctx.moveTo(ex - 16, 92);
    ctx.lineTo(ex + 16, 124);
    ctx.moveTo(ex + 16, 92);
    ctx.lineTo(ex - 16, 124);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, 134, 68, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  return c;
}

/** Leaning worn street skateboard + black milk crate against lower left concrete wall */
export function createSkateboardCrateCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(380, 360);
  // Leaning deck
  ctx.save();
  ctx.translate(104, 184);
  ctx.rotate(-0.18);
  ctx.fillStyle = "#2b2421";
  ctx.beginPath();
  ctx.roundRect(-42, -162, 84, 324, 40);
  ctx.fill();
  ctx.strokeStyle = "#d8b48a";
  ctx.lineWidth = 4;
  ctx.stroke();
  // Sticker / scuff stripes
  ctx.fillStyle = "#e63975";
  ctx.fillRect(-26, -60, 52, 22);
  ctx.fillStyle = "#1be8ff";
  ctx.fillRect(-22, 18, 44, 16);
  // Metal trucks & polyurethane wheels
  ctx.fillStyle = "#8a8e94";
  ctx.fillRect(-34, -98, 68, 10);
  ctx.fillRect(-34, 86, 68, 10);
  ctx.fillStyle = "#dfd7cb";
  ctx.fillRect(-44, -104, 12, 22);
  ctx.fillRect(32, -104, 12, 22);
  ctx.fillRect(-44, 80, 12, 22);
  ctx.fillRect(32, 80, 12, 22);
  ctx.restore();

  // Black lattice milk crate beside it
  ctx.fillStyle = "#131417";
  ctx.fillRect(190, 228, 164, 126);
  ctx.strokeStyle = "#2c2e35";
  ctx.lineWidth = 5;
  ctx.strokeRect(190, 228, 164, 126);
  ctx.fillStyle = "#08090b";
  for (let gx = 208; gx < 340; gx += 32) {
    for (let gy = 250; gy < 340; gy += 28) {
      ctx.fillRect(gx, gy, 20, 16);
    }
  }
  return c;
}

/** Crisp wireframe hand-sketched retro TV graffiti tag (upper right concrete wall) */
export function createTvSketchCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(280, 260);
  ctx.strokeStyle = "#e6e0d6";
  ctx.fillStyle = "rgba(12,11,14,0.65)";
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Antenna ears
  ctx.beginPath();
  ctx.moveTo(118, 52);
  ctx.lineTo(74, 18);
  ctx.moveTo(156, 52);
  ctx.lineTo(202, 16);
  ctx.stroke();
  // Box body + rounded CRT bezel
  ctx.fillRect(34, 52, 212, 164);
  ctx.strokeRect(34, 52, 212, 164);
  ctx.strokeRect(52, 70, 146, 128);
  // Tuning dials
  ctx.beginPath();
  ctx.arc(220, 98, 10, 0, Math.PI * 2);
  ctx.arc(220, 134, 8, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

/** Glowing small cyan floor monitor sitting on a crate in the foreground right corner */
export function createMiniFloorCrtCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(260, 240);
  // Blue floor glow
  const glow = ctx.createRadialGradient(130, 86, 12, 130, 86, 120);
  glow.addColorStop(0, "rgba(110,232,255,0.48)");
  glow.addColorStop(1, "rgba(110,232,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 260, 220);
  // Black milk crate base
  ctx.fillStyle = "#141518";
  ctx.fillRect(48, 134, 164, 98);
  ctx.strokeStyle = "#2b2d34";
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 134, 164, 98);
  // CRT chassis + bright white-cyan static screen
  ctx.fillStyle = "#1c1e24";
  ctx.fillRect(58, 44, 144, 92);
  ctx.fillStyle = "#b8f4ff";
  ctx.fillRect(72, 58, 116, 62);
  ctx.fillStyle = "rgba(255,255,255,0.42)";
  for (let y = 62; y < 118; y += 6) {
    ctx.fillRect(72, y, 116, 2);
  }
  return c;
}

/**
 * Feathers all 4 edges of an offscreen mural canvas to alpha=0 so quads blend invisibly into concrete walls.
 */
function featherCanvasBorders(ctx: CanvasRenderingContext2D, w: number, h: number, padFrac = 0.16) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, "rgba(0,0,0,0)");
  gx.addColorStop(padFrac, "rgba(0,0,0,1)");
  gx.addColorStop(1 - padFrac, "rgba(0,0,0,1)");
  gx.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);

  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, "rgba(0,0,0,0)");
  gy.addColorStop(padFrac, "rgba(0,0,0,1)");
  gy.addColorStop(1 - padFrac * 0.72, "rgba(0,0,0,1)");
  gy.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/**
 * Flowing organic fluid-smoke paint waves hugging the bottom and outer perimeter of a matte gallery bay,
 * leaving a quiet, unobstructed charcoal plaster center behind typography.
 */
export function createFluidSwirlMuralCanvas(
  variant: "gold_cyan_pink" | "pink_cyan_gold" = "gold_cyan_pink",
  lowEnd = false,
): HTMLCanvasElement {
  const w = lowEnd ? 384 : 768;
  const h = lowEnd ? 256 : 512;
  const scale = w / 768;
  const [c, ctx] = makeCanvas(w, h);

  const isFlip = variant === "pink_cyan_gold";
  const leftRgb = isFlip ? "214,62,138" : "228,142,68";
  const rightRgb = isFlip ? "228,142,68" : "212,56,136";
  const midRgb = "36,204,218";

  // Soft perimeter color clouds concentrated along lower & side edges (never muddy across center text)
  const drawBloom = (cx: number, cy: number, r: number, rgb: string, peak: number) => {
    const sr = r * scale;
    const g = ctx.createRadialGradient(cx, cy, sr * 0.06, cx, cy, sr);
    g.addColorStop(0, `rgba(${rgb},${peak})`);
    g.addColorStop(0.55, `rgba(${rgb},${(peak * 0.34).toFixed(2)})`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  drawBloom(w * 0.09, h * 0.68, 220, leftRgb, 0.42);
  drawBloom(w * 0.2, h * 0.9, 210, leftRgb, 0.48);
  drawBloom(w * 0.5, h * 0.92, 220, midRgb, 0.44);
  drawBloom(w * 0.84, h * 0.78, 230, rightRgb, 0.44);
  drawBloom(w * 0.92, h * 0.46, 175, isFlip ? midRgb : "138,62,214", 0.32);

  // Silky feathered contour smoke ribbons strictly along bottom border & outer corners
  let seed = isFlip ? 4091 : 2029;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  ctx.save();
  ctx.shadowBlur = lowEnd ? 0 : 12;
  const horizCount = lowEnd ? 14 : 34;
  for (let i = 0; i < horizCount; i += 1) {
    const t = i / Math.max(1, horizCount - 1);
    const baseY = h * (0.8 + (rand() - 0.3) * 0.24);
    const amp = (14 + rand() * 32) * scale;
    const phase = rand() * Math.PI * 2;
    const freq = (0.007 + rand() * 0.007) / scale;

    const grad = ctx.createLinearGradient(0, baseY - 40 * scale, w, baseY + 40 * scale);
    grad.addColorStop(0, `rgba(${leftRgb},${(0.05 + rand() * 0.08).toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(${midRgb},${(0.045 + rand() * 0.075).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rightRgb},${(0.05 + rand() * 0.08).toFixed(3)})`);

    ctx.strokeStyle = grad;
    if (!lowEnd) ctx.shadowColor = t < 0.45 ? `rgba(${leftRgb},0.22)` : `rgba(${rightRgb},0.22)`;
    ctx.lineWidth = (8 + rand() * 18) * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    const xStep = lowEnd ? 24 : 18;
    for (let x = -10; x <= w + 10; x += xStep) {
      const edgeLift = Math.pow(Math.abs(x / w - 0.5) * 2, 1.8) * 145 * scale;
      const y = baseY - edgeLift * (0.45 + t * 0.5) + Math.sin(x * freq + phase) * amp;
      if (x === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const vertCount = lowEnd ? 6 : 14;
  for (const side of [-1, 1] as const) {
    const rgb = side === -1 ? leftRgb : rightRgb;
    for (let k = 0; k < vertCount; k += 1) {
      const xBase = side === -1 ? (26 + k * 7) * scale : w - (26 + k * 7) * scale;
      ctx.strokeStyle = `rgba(${rgb},${(0.04 + rand() * 0.07).toFixed(3)})`;
      if (!lowEnd) ctx.shadowColor = `rgba(${rgb},0.2)`;
      ctx.lineWidth = (8 + rand() * 14) * scale;
      ctx.beginPath();
      const yStep = lowEnd ? 24 : 18;
      for (let y = h + 10; y >= h * 0.22; y -= yStep) {
        const wave = Math.sin((y / scale) * 0.022 + k * 0.55) * (12 + rand() * 16) * scale;
        const pull = (1 - y / h) * 22 * scale;
        const x = xBase + wave + side * -pull * 0.3;
        if (y === h + 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();

  featherCanvasBorders(ctx, w, h, 0.16);
  return c;
}

/**
 * Architectural feature mural directly matching the left gallery wall reference:
 * wireframe white globe top-left, sleek horizontal rules, "TURNING TRENDS INTO / GENZONE",
 * and organic warm-gold / teal-cyan / magenta smoke paint waves around the perimeter.
 */
export function createGenZoneGalleryHeroCanvas(lowEnd = false): HTMLCanvasElement {
  const w = lowEnd ? 480 : 960;
  const h = lowEnd ? 270 : 540;
  const scale = w / 960;
  const [c, ctx] = makeCanvas(w, h);

  const swirl = createFluidSwirlMuralCanvas("gold_cyan_pink", lowEnd);
  ctx.drawImage(swirl, 0, 0, w, h);

  // Subtle warm top-center spotlight grazing onto the matte plaster behind typography
  const spot = ctx.createRadialGradient(w * 0.5, 45 * scale, 12 * scale, w * 0.5, 160 * scale, 320 * scale);
  spot.addColorStop(0, "rgba(255,220,175,0.18)");
  spot.addColorStop(0.55, "rgba(255,205,155,0.05)");
  spot.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  // Crisp small white wireframe globe in top-left corner
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(105, 84);
  ctx.strokeStyle = "rgba(240,236,230,0.88)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const rx of [10, 22]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.moveTo(-24, -10);
  ctx.lineTo(24, -10);
  ctx.moveTo(-24, 10);
  ctx.lineTo(24, 10);
  ctx.stroke();
  ctx.restore();

  // Horizontal flanking rules + "TURNING TRENDS INTO" eyebrow
  ctx.save();
  ctx.scale(scale, scale);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = "rgba(232,226,216,0.58)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(205, 206);
  ctx.lineTo(308, 206);
  ctx.moveTo(652, 206);
  ctx.lineTo(755, 206);
  ctx.stroke();

  ctx.fillStyle = "#e6dfd4";
  ctx.font = "600 24px 'Space Grotesk', 'Arial', sans-serif";
  ctx.fillText("TURNING TRENDS INTO", 480, 206);

  // Wide bold geometric display wordmark "GENZONE"
  ctx.fillStyle = "#ece6dc";
  if (!lowEnd) {
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 18;
  }
  ctx.font = "900 100px 'Unbounded', 'Arial Black', sans-serif";
  ctx.fillText("GENZONE", 480, 294);
  ctx.restore();

  featherCanvasBorders(ctx, w, h, 0.12);
  return c;
}

/**
 * Right-wall sleek diagonal slate & icy cyan architectural stripes (matched to gallery reference).
 */
export function createRightAngledBandsCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 420;
  const [c, ctx] = makeCanvas(w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(0.42);
  const bands: Array<[number, number, string]> = [
    [-68, 24, "rgba(74,98,118,0.4)"],
    [-16, 18, "rgba(130,185,205,0.32)"],
    [32, 28, "rgba(38,48,58,0.44)"],
  ];
  for (const [y, bh, fill] of bands) {
    ctx.fillStyle = fill;
    ctx.fillRect(-340, y, 680, bh);
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(w * 0.65, h * 0.78, 20, w * 0.65, h * 0.78, 220);
  glow.addColorStop(0, "rgba(212,56,136,0.22)");
  glow.addColorStop(0.55, "rgba(36,204,218,0.14)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  featherCanvasBorders(ctx, w, h, 0.18);
  return c;
}

/**
 * Matte black ceiling track-spotlight fixture casting a warm directional gallery beam.
 */
export function createTrackSpotLightCanvas(): HTMLCanvasElement {
  const w = 260;
  const h = 340;
  const [c, ctx] = makeCanvas(w, h);

  // Soft downward architectural warm cone
  const cone = ctx.createLinearGradient(w * 0.5, 74, w * 0.5, 336);
  cone.addColorStop(0, "rgba(255,228,185,0.46)");
  cone.addColorStop(0.28, "rgba(255,196,132,0.16)");
  cone.addColorStop(1, "rgba(255,175,110,0)");
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 16, 74);
  ctx.lineTo(w * 0.5 + 16, 74);
  ctx.lineTo(w * 0.5 + 112, 336);
  ctx.lineTo(w * 0.5 - 112, 336);
  ctx.closePath();
  ctx.fill();

  // Ceiling stem & dark cylindrical canister
  ctx.fillStyle = "#0b0b0e";
  ctx.fillRect(w * 0.5 - 5, 0, 10, 28);
  ctx.fillStyle = "#16161c";
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 18, 24, 36, 52, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,232,200,0.14)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Warm cream LED baffle glow at canister mouth
  const bulb = ctx.createRadialGradient(w * 0.5, 75, 2, w * 0.5, 75, 26);
  bulb.addColorStop(0, "#fff8ec");
  bulb.addColorStop(0.42, "rgba(255,212,150,0.85)");
  bulb.addColorStop(1, "rgba(255,180,100,0)");
  ctx.fillStyle = bulb;
  ctx.beginPath();
  ctx.arc(w * 0.5, 75, 26, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/**
 * Iconic glowing warm-amber/cream architectural U-frame doorway arch for the back wall,
 * with delicate crimson-magenta smoke curl on its inside-right edge framing the Retro TV.
 */
export function createPortalDoorwayFrameCanvas(): HTMLCanvasElement {
  const w = 720;
  const h = 540;
  const [c, ctx] = makeCanvas(w, h);

  // Subtle magenta fluid wisp curling inward along right doorway wall (matched to ref!)
  const wisp = ctx.createRadialGradient(w * 0.78, h * 0.44, 18, w * 0.74, h * 0.46, 210);
  wisp.addColorStop(0, "rgba(218,52,134,0.44)");
  wisp.addColorStop(0.55, "rgba(168,42,138,0.18)");
  wisp.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = wisp;
  ctx.fillRect(w * 0.42, 40, w * 0.48, h - 60);

  // Crisp glowing U-shaped architectural portal cove (left jamb -> wide header -> right jamb)
  const drawArch = () => {
    ctx.beginPath();
    ctx.moveTo(56, h - 10);
    ctx.lineTo(56, 26);
    ctx.lineTo(w - 56, 26);
    ctx.lineTo(w - 56, h - 10);
    ctx.stroke();
  };
  drawNeonStroke(ctx, drawArch, "#f4a45a", "#ffdfad", "#fffcf5", 8);
  return c;
}

