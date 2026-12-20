import * as THREE from 'three';

export interface TrainPalette {
  name: string;
  body: string;
  stripe: string;
  roof: string;
  accent: string;
}

export const TRAIN_PALETTES: readonly TrainPalette[] = [
  {
    name: 'Metro Carmesí',
    body: '#c8332b',
    stripe: '#e8edf2',
    roof: '#495057',
    accent: '#f59e0b',
  },
  {
    name: 'Expreso Cobalto',
    body: '#1d4e89',
    stripe: '#f1f5f9',
    roof: '#3b424d',
    accent: '#38bdf8',
  },
  {
    name: 'Urbano Acero',
    body: '#334155',
    stripe: '#eab308',
    roof: '#1e293b',
    accent: '#fb923c',
  },
];

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBallastTextures(anisotropy: number) {
  const [colorCanvas, cCtx] = makeCanvas(512, 512);
  const [bumpCanvas, bCtx] = makeCanvas(512, 512);

  cCtx.fillStyle = '#4a4e54';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Deterministic pseudo-random gravel pebbles
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 1.5 + rand() * 4.2;
    const shade = Math.floor(52 + rand() * 68);
    const warm = Math.floor(rand() * 10 - 5);
    cCtx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade - warm})`;
    cCtx.beginPath();
    cCtx.ellipse(x, y, r, r * (0.65 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    cCtx.fill();

    const bVal = Math.floor(90 + rand() * 150);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle dark grease/ballast compaction bands under each of the 3 tracks
  const laneOffsets = [0.22, 0.5, 0.78];
  for (const lx of laneOffsets) {
    const cx = lx * 512;
    const grad = cCtx.createLinearGradient(cx - 48, 0, cx + 48, 0);
    grad.addColorStop(0, 'rgba(20, 22, 26, 0)');
    grad.addColorStop(0.5, 'rgba(20, 22, 26, 0.34)');
    grad.addColorStop(1, 'rgba(20, 22, 26, 0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(cx - 48, 0, 96, 512);
  }

  return {
    map: finalizeColorTexture(colorCanvas, anisotropy, 1, 3),
    bumpMap: finalizeDataTexture(bumpCanvas, anisotropy, 1, 3),
  };
}

export function createWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#4b3626';
  ctx.fillRect(0, 0, 256, 128);

  let seed = 9182;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 80; i++) {
    const y = rand() * 128;
    const h = 1 + rand() * 3;
    const lum = Math.floor(38 + rand() * 36);
    ctx.fillStyle = `rgba(${lum + 22}, ${lum + 8}, ${lum - 4}, 0.55)`;
    ctx.fillRect(0, y, 256, h);
  }
  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createWallTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 256);
  const [bump, bCtx] = makeCanvas(512, 256);

  ctx.fillStyle = '#6c737d';
  ctx.fillRect(0, 0, 512, 256);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, 512, 256);

  // Architectural concrete panel grid
  ctx.strokeStyle = '#484e57';
  ctx.lineWidth = 4;
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 5;

  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, 256);
    bCtx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(512, 128);
  ctx.stroke();

  // Weathering grime at bottom
  const grime = ctx.createLinearGradient(0, 170, 0, 256);
  grime.addColorStop(0, 'rgba(30, 34, 40, 0)');
  grime.addColorStop(1, 'rgba(24, 27, 32, 0.58)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 170, 512, 86);

  // Subtle safety yellow curb stripe near bottom
  ctx.fillStyle = '#d49b1a';
  ctx.fillRect(0, 214, 512, 10);

  // Concrete aggregate speckles
  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const v = Math.floor(85 + rand() * 55);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeColorTexture(canvas, anisotropy, 2, 1),
    bumpMap: finalizeDataTexture(bump, anisotropy, 2, 1),
  };
}

export function createHazardTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#181b20';
  for (let x = -64; x < 320; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 20, 0);
    ctx.lineTo(x - 16, 64);
    ctx.lineTo(x - 36, 64);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle top/bottom metallic rim
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(0, 0, 256, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 60, 256, 4);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createTrainSideTexture(
  palette: TrainPalette,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 256);

  // Main painted steel hull
  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, 1024, 256);

  // Corrugated lower skirt & upper trim
  ctx.fillStyle = '#1e242b';
  ctx.fillRect(0, 214, 1024, 42);
  ctx.fillStyle = palette.roof;
  ctx.fillRect(0, 0, 1024, 26);

  // Signature horizontal livery stripe
  ctx.fillStyle = palette.stripe;
  ctx.fillRect(0, 146, 1024, 24);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 170, 1024, 7);

  // Sliding doors + passenger windows
  const doorPositions = [180, 512, 844];
  for (const dx of doorPositions) {
    // Door frame
    ctx.fillStyle = '#2b323b';
    ctx.fillRect(dx - 44, 40, 88, 172);
    ctx.fillStyle = '#cfd8e3';
    ctx.fillRect(dx - 40, 44, 80, 166);
    // Center seam
    ctx.fillStyle = '#475569';
    ctx.fillRect(dx - 2, 44, 4, 166);
    // Door glass panes
    ctx.fillStyle = '#111927';
    ctx.fillRect(dx - 32, 54, 24, 68);
    ctx.fillRect(dx + 8, 54, 24, 68);
    // Glass diagonal sheen
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.beginPath();
    ctx.moveTo(dx - 32, 54);
    ctx.lineTo(dx - 16, 54);
    ctx.lineTo(dx - 32, 92);
    ctx.closePath();
    ctx.fill();
  }

  // Long passenger windows between doors
  const windowRanges: [number, number][] = [
    [34, 118],
    [244, 448],
    [576, 780],
    [906, 990],
  ];
  for (const [startX, endX] of windowRanges) {
    const w = endX - startX;
    // Outer rubber gasket
    ctx.fillStyle = '#141920';
    ctx.fillRect(startX - 4, 52, w + 8, 72);
    // Interior warm-tinted window glass
    const wGrad = ctx.createLinearGradient(0, 56, 0, 120);
    wGrad.addColorStop(0, '#172536');
    wGrad.addColorStop(0.6, '#263b52');
    wGrad.addColorStop(1, '#3b4f66');
    ctx.fillStyle = wGrad;
    ctx.fillRect(startX, 56, w, 64);

    // Subtle interior reflection streak
    ctx.fillStyle = 'rgba(224, 242, 254, 0.18)';
    ctx.fillRect(startX + 6, 62, w - 12, 8);
  }

  // Panel rivets & seam lines
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 0; x < 1024; x += 64) {
    ctx.fillRect(x, 26, 2, 188);
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createTrainFrontTexture(
  palette: TrainPalette,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = palette.body;
  ctx.fillRect(0, 0, 256, 256);

  // Dark cab surround
  ctx.fillStyle = '#181e26';
  ctx.fillRect(18, 30, 220, 118);

  // Split cab windshield
  const glassGrad = ctx.createLinearGradient(0, 42, 0, 128);
  glassGrad.addColorStop(0, '#1e3a5f');
  glassGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = glassGrad;
  ctx.fillRect(28, 42, 94, 78);
  ctx.fillRect(134, 42, 94, 78);

  // Windshield reflection
  ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
  ctx.beginPath();
  ctx.moveTo(32, 46);
  ctx.lineTo(80, 46);
  ctx.lineTo(32, 100);
  ctx.closePath();
  ctx.fill();

  // Destination LED strip
  ctx.fillStyle = '#090d12';
  ctx.fillRect(54, 16, 148, 18);
  ctx.fillStyle = palette.accent;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('METRO L-04', 128, 29);

  // Front stripe & bumper
  ctx.fillStyle = palette.stripe;
  ctx.fillRect(0, 158, 256, 22);
  ctx.fillStyle = '#1f262e';
  ctx.fillRect(0, 212, 256, 44);

  // Warning chevron on bumper
  ctx.fillStyle = '#eab308';
  ctx.fillRect(24, 222, 208, 12);

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createRampTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#3f4752';
  ctx.fillRect(0, 0, 256, 512);

  // Yellow safety edges
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);

  // Directional chevrons pointing up
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  for (let y = 64; y < 512; y += 96) {
    ctx.beginPath();
    ctx.moveTo(68, y + 28);
    ctx.lineTo(128, y - 16);
    ctx.lineTo(188, y + 28);
    ctx.stroke();
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 1);
}

export function createBuildingTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#475161';
  ctx.fillRect(0, 0, 256, 512);

  // Horizontal floor bands
  ctx.fillStyle = '#38414f';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 5);
  }

  let seed = 7731;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Recessed windows (some softly warm-lit)
  for (let row = 0; row < 15; row++) {
    const wy = row * 32 + 10;
    for (let col = 0; col < 6; col++) {
      const wx = col * 40 + 14;
      const lit = rand() > 0.72;
      ctx.fillStyle = lit ? '#e2c98a' : '#252d3a';
      ctx.fillRect(wx, wy, 24, 16);
      if (!lit) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(wx + 2, wy + 2, 20, 4);
      }
    }
  }

  return finalizeColorTexture(canvas, anisotropy, 1, 2);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 14, 20, 0.72)');
  grad.addColorStop(0.55, 'rgba(10, 14, 20, 0.35)');
  grad.addColorStop(1, 'rgba(10, 14, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
