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
  ctx.fillStyle = "#151416";
  ctx.fillRect(0, 0, 280, 340);
  ctx.strokeStyle = "#dfd5c2";
  ctx.lineWidth = 3;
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
  addPaperNoise(ctx, 280, 340, 0.11, false);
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
 * Tileable weathered industrial concrete & aged dark brick wall albedo map.
 */
export function createBrickConcreteCanvas(): HTMLCanvasElement {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Base aged concrete charcoal-soot mortar coat
  ctx.fillStyle = "#131011";
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical grime / soot washes
  for (let i = 0; i < 48; i += 1) {
    const x = rand() * size;
    const w = 18 + rand() * 58;
    const g = ctx.createLinearGradient(x, 0, x, size);
    const warm = rand() > 0.45;
    g.addColorStop(0, warm ? "rgba(42,32,27,0.34)" : "rgba(8,7,9,0.44)");
    g.addColorStop(0.5, warm ? "rgba(30,24,22,0.18)" : "rgba(8,8,10,0.32)");
    g.addColorStop(1, "rgba(10,8,9,0.5)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }

  // Running-bond aged dark brick blended with raw concrete plaster patches
  const rows = 16;
  const cols = 8;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col += 1) {
      const bx = col * bw + offset;
      const by = r * bh;
      const concretePatch =
        Math.sin((bx / size) * Math.PI * 2 + 1.1) * Math.cos((by / size) * Math.PI * 2 - 0.6);
      const isExposed = concretePatch < 0.14;
      const baseR = isExposed ? 36 + Math.floor(rand() * 20) : 34 + Math.floor(rand() * 14);
      const baseG = isExposed ? 26 + Math.floor(rand() * 12) : 30 + Math.floor(rand() * 12);
      const baseB = isExposed ? 24 + Math.floor(rand() * 10) : 30 + Math.floor(rand() * 11);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      const pad = isExposed ? 2.6 : 0.8;
      ctx.fillRect(bx + pad, by + pad, bw - pad * 2, bh - pad * 2);

      if (isExposed) {
        ctx.fillStyle = "rgba(170,145,125,0.045)";
        ctx.fillRect(bx + pad, by + pad, bw - pad * 2, 2);
        ctx.fillStyle = "rgba(4,3,3,0.34)";
        ctx.fillRect(bx + pad, by + bh - pad - 2, bw - pad * 2, 2);
      }
    }
  }

  // Fine mineral grain, pitting, and hairline concrete cracks
  for (let i = 0; i < 6500; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const s = rand() > 0.85 ? 3 : 1.6;
    const light = rand() > 0.55;
    ctx.fillStyle = light ? "rgba(210,190,170,0.07)" : "rgba(8,6,6,0.16)";
    ctx.fillRect(x, y, s, s);
  }
  ctx.strokeStyle = "rgba(8,6,6,0.42)";
  for (let k = 0; k < 6; k += 1) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s += 1) {
      cx += (rand() - 0.5) * 28;
      cy += 12 + rand() * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  return c;
}

/**
 * Tileable polished worn industrial concrete floor albedo/roughness variation map.
 */
export function createConcreteFloorCanvas(): HTMLCanvasElement {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  let seed = 445566;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = "#19171a";
  ctx.fillRect(0, 0, size, size);

  // Soft cloudy trowel patches
  for (let i = 0; i < 90; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 36 + rand() * 88;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const bright = rand() > 0.45;
    g.addColorStop(0, bright ? "rgba(74,68,72,0.16)" : "rgba(10,9,11,0.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Subtle concrete expansion joint lines
  ctx.strokeStyle = "rgba(6,5,7,0.52)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  // Micro scuff specks
  for (let i = 0; i < 5000; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(220,210,205,0.05)" : "rgba(0,0,0,0.14)";
    ctx.fillRect(x, y, 2, 1.5);
  }
  return c;
}

/**
 * Tileable dark exposed warehouse ceiling (corrugated steel ribs, dark iron conduits & soot).
 */
export function createIndustrialCeilingCanvas(): HTMLCanvasElement {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#100f12";
  ctx.fillRect(0, 0, size, size);

  // Corrugated steel deck ridges running lengthwise
  for (let x = 0; x < size; x += 24) {
    ctx.fillStyle = "#1c1a1e";
    ctx.fillRect(x, 0, 10, size);
    ctx.fillStyle = "rgba(255,210,165,0.04)";
    ctx.fillRect(x, 0, 2, size);
    ctx.fillStyle = "#08070a";
    ctx.fillRect(x + 12, 0, 12, size);
  }

  // Heavy longitudinal metal conduit pipes & central ventilation duct
  const pipes: Array<[number, number, string]> = [
    [64, 18, "#262328"],
    [94, 10, "#1f1d21"],
    [224, 64, "#1a191e"],
    [396, 16, "#262328"],
    [426, 22, "#1e1c20"],
  ];
  for (const [px, pw, col] of pipes) {
    const g = ctx.createLinearGradient(px, 0, px + pw, 0);
    g.addColorStop(0, "#0b0a0d");
    g.addColorStop(0.35, col);
    g.addColorStop(0.55, "rgba(180,150,130,0.22)");
    g.addColorStop(1, "#09080b");
    ctx.fillStyle = g;
    ctx.fillRect(px, 0, pw, size);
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
 * Static brick-mortar speckle mask applied over spray-painted graffiti so brick mortar
 * seams and pitted concrete show naturally through the paint without animating any filter.
 */
export function createBrickMortarMaskDataUrl(): string {
  const w = 256;
  const h = 128;
  const [c, ctx] = makeCanvas(w, h);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Darken horizontal & vertical mortar seams so spray paint breaks naturally over bricks
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  const rows = 4;
  const cols = 4;
  const bh = h / rows;
  const bw = w / cols;
  for (let r = 0; r < rows; r += 1) {
    ctx.fillRect(0, r * bh, w, 3.2);
    const off = r % 2 === 0 ? 0 : bw * 0.5;
    for (let col = 0; col <= cols; col += 1) {
      ctx.fillRect(col * bw + off, r * bh, 3.2, bh);
    }
  }

  // Subtle pitting speckle
  let seed = 882211;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 1600; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = `rgba(0,0,0,${(0.15 + rand() * 0.35).toFixed(2)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  return c.toDataURL("image/png");
}

