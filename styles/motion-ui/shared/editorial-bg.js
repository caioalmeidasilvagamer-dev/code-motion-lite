// Motion UI v4 — Layered Vox-Style Textured Editorial Backgrounds, Film Grain & 3D Parallax Debris
// Zero flat solid backdrops: combines low-contrast archival receipt/chart scans, architectural grids,
// deep vignette, film grain, and blurred foreground 3D parallax props ($100 bills & ink droplets).

function seededRand(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

function addMonochromeNoise(ctx, w, h, amp = 7, seed = 4219) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let s = seed | 0;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1664525 + 1013904223) | 0;
    const n = (((s >>> 24) & 255) - 128) * (amp / 128);
    const delta = n | 0;
    d[i] = Math.max(0, Math.min(255, d[i] + delta));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta));
  }
  ctx.putImageData(img, 0, 0);
}

function drawArchivalReceiptScan(c, x, y, w, h, rotRad, inkRgb = '17, 17, 17', alpha = 0.065) {
  c.save();
  c.translate(x, y);
  c.rotate(rotRad);
  c.globalAlpha = alpha;
  // Receipt body outline & perforation edge
  c.fillStyle = `rgba(${inkRgb}, 0.14)`;
  c.fillRect(-w * 0.5, -h * 0.5, w, h);
  c.strokeStyle = `rgba(${inkRgb}, 0.55)`;
  c.lineWidth = 1.5;
  c.strokeRect(-w * 0.5, -h * 0.5, w, h);

  c.fillStyle = `rgb(${inkRgb})`;
  c.font = '700 16px monospace';
  c.textAlign = 'left';
  const lines = [
    'RETAIL RECEIPT #4829-B       09:41',
    'INKJET STARTER UNIT         $59.00',
    'BLACK CARTRIDGE (5ML)       $34.99',
    'TRI-COLOR CARTRIDGE         $41.99',
    'SUBTOTAL                   $135.98',
    '----------------------------------',
    'COST / GALLON REF       $12,000.00',
    'GALLON EQUIV RATIO          8.00 X',
  ];
  let yy = -h * 0.5 + 34;
  for (const ln of lines) {
    if (yy > h * 0.5 - 50) break;
    c.fillText(ln, -w * 0.5 + 18, yy);
    yy += 26;
  }
  // Archival barcode stripes at bottom of receipt scan
  const rand = seededRand(9911);
  let bx = -w * 0.5 + 22;
  while (bx < w * 0.5 - 24) {
    const bw = 1 + Math.floor(rand() * 4);
    if (rand() > 0.42) c.fillRect(bx, h * 0.5 - 48, bw, 30);
    bx += bw + 1 + Math.floor(rand() * 3);
  }
  c.restore();
}

function drawArchivalNewspaperClip(c, x, y, w, h, rotRad, fgCol = 'rgba(244,244,242,0.08)') {
  c.save();
  c.translate(x, y);
  c.rotate(rotRad);
  c.strokeStyle = fgCol;
  c.fillStyle = fgCol;
  c.lineWidth = 1.5;
  c.strokeRect(-w * 0.5, -h * 0.5, w, h);
  // Headline block
  c.fillRect(-w * 0.5 + 18, -h * 0.5 + 18, w - 36, 26);
  c.fillRect(-w * 0.5 + 18, -h * 0.5 + 52, (w - 36) * 0.72, 18);
  // Double-column text rules & tiny medical/bar chart inside archival scan
  const colW = (w - 52) * 0.5;
  for (let row = 0; row < 12; row++) {
    const ry = -h * 0.5 + 90 + row * 16;
    if (ry > h * 0.5 - 24) break;
    c.fillRect(-w * 0.5 + 18, ry, colW * (0.75 + ((row * 17) % 5) * 0.05), 5);
    c.fillRect(-w * 0.5 + 32 + colW, ry, colW * (0.65 + ((row * 13) % 6) * 0.05), 5);
  }
  c.restore();
}

function drawGrid(c, W, H, step, color) {
  c.save();
  c.strokeStyle = color;
  c.lineWidth = 1;
  c.beginPath();
  for (let x = (W % step) * 0.5; x < W; x += step) {
    c.moveTo(x, 0); c.lineTo(x, H);
  }
  for (let y = (H % step) * 0.5; y < H; y += step) {
    c.moveTo(0, y); c.lineTo(W, y);
  }
  c.stroke();
  c.restore();
}

function drawVignette(c, W, H, strength = 0.28) {
  const g = c.createRadialGradient(W * 0.5, H * 0.48, W * 0.28, W * 0.5, H * 0.5, H * 0.76);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}

/**
 * Pre-render and cache all 4 Motion UI v4 Vox-style layered textured background plates.
 * Keys: 'paper-receipt', 'crimson-grid', 'charcoal-archival', 'crimson-paper-split'.
 */
export function createEditorialPlates(W = 1080, H = 1920) {
  const plates = {};

  // 1. Warm Paper + Archival Receipt Scans + Grid + Subtle Vignette
  {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const bg = c.createRadialGradient(W * 0.5, H * 0.36, 120, W * 0.5, H * 0.5, H * 0.8);
    bg.addColorStop(0, '#FAFAF8');
    bg.addColorStop(0.65, '#F4F4F2');
    bg.addColorStop(1, '#E6E4DF');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    drawGrid(c, W, H, 120, 'rgba(17, 17, 17, 0.048)');
    drawArchivalReceiptScan(c, W * 0.24, H * 0.22, 420, 310, -0.14, '17, 17, 17', 0.055);
    drawArchivalReceiptScan(c, W * 0.78, H * 0.76, 440, 320, 0.11, '17, 17, 17', 0.055);
    drawArchivalNewspaperClip(c, W * 0.74, H * 0.26, 380, 280, 0.09, 'rgba(17, 17, 17, 0.04)');
    // Soft diagonal paper fold crease
    c.save();
    c.strokeStyle = 'rgba(17, 17, 17, 0.035)';
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, H * 0.42); c.lineTo(W, H * 0.36); c.stroke();
    c.restore();
    addMonochromeNoise(c, W, H, 8, 1029);
    drawVignette(c, W, H, 0.14);
    plates['paper-receipt'] = cv;
  }

  // 2. Deep Editorial Crimson Grid (#C70808 -> #B51722 -> #7A0404 + 216px grid + halftone noise)
  {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const bg = c.createRadialGradient(W * 0.5, H * 0.44, 80, W * 0.5, H * 0.5, H * 0.76);
    bg.addColorStop(0, '#C70808');
    bg.addColorStop(0.45, '#B51722');
    bg.addColorStop(1, '#7A0404');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    drawGrid(c, W, H, 216, 'rgba(255, 255, 255, 0.085)');
    drawGrid(c, W, H, 54, 'rgba(255, 255, 255, 0.025)');
    drawArchivalReceiptScan(c, W * 0.26, H * 0.78, 420, 300, -0.10, '255, 255, 255', 0.045);
    drawArchivalNewspaperClip(c, W * 0.76, H * 0.20, 380, 290, 0.08, 'rgba(255, 255, 255, 0.045)');
    addMonochromeNoise(c, W, H, 9, 4401);
    drawVignette(c, W, H, 0.34);
    plates['crimson-grid'] = cv;
  }

  // 3. Dark Textured Charcoal (#0E0E10 + archival newspaper/medical chart clippings + film texture)
  {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const bg = c.createRadialGradient(W * 0.5, H * 0.42, 100, W * 0.5, H * 0.5, H * 0.78);
    bg.addColorStop(0, '#18181B');
    bg.addColorStop(0.6, '#0E0E10');
    bg.addColorStop(1, '#070709');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    drawGrid(c, W, H, 120, 'rgba(244, 244, 242, 0.042)');
    drawArchivalNewspaperClip(c, W * 0.25, H * 0.24, 460, 340, -0.11, 'rgba(244, 244, 242, 0.075)');
    drawArchivalNewspaperClip(c, W * 0.76, H * 0.68, 440, 320, 0.09, 'rgba(244, 244, 242, 0.065)');
    drawArchivalReceiptScan(c, W * 0.72, H * 0.22, 360, 260, 0.06, '244, 244, 242', 0.05);
    addMonochromeNoise(c, W, H, 8, 8821);
    drawVignette(c, W, H, 0.38);
    plates['charcoal-archival'] = cv;
  }

  // 4. Beat 6 Crimson + Torn-Paper Split
  {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.drawImage(plates['paper-receipt'], 0, 0);
    // Clip upper 48% with jagged torn-paper divider edge & paint crimson-grid inside
    c.save();
    const rand = seededRand(7711);
    const tearY = H * 0.485;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(W, 0);
    c.lineTo(W, tearY);
    for (let x = W; x >= 0; x -= 14) {
      const n = (Math.sin(x * 0.032) * 8 + Math.cos(x * 0.095) * 4 + (rand() - 0.5) * 7);
      c.lineTo(x, tearY + n);
    }
    c.closePath();
    c.save();
    c.clip();
    c.drawImage(plates['crimson-grid'], 0, 0);
    c.restore();

    // Subtle torn paper white fiber highlight & drop shadow along seam
    c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    c.lineWidth = 4;
    c.beginPath();
    const rand2 = seededRand(7711);
    for (let x = W; x >= 0; x -= 14) {
      const n = (Math.sin(x * 0.032) * 8 + Math.cos(x * 0.095) * 4 + (rand2() - 0.5) * 7);
      if (x === W) c.moveTo(x, tearY + n);
      else c.lineTo(x, tearY + n);
    }
    c.stroke();
    c.restore();
    plates['crimson-paper-split'] = cv;
  }

  return plates;
}

let GRAIN_TILE = null;
/** Subtle animated 30fps cinema film grain using tiled monochrome noise patch. */
export function drawFilmGrain(ctx, W, H, frameIdx, alpha = 0.045) {
  if (!GRAIN_TILE) {
    GRAIN_TILE = document.createElement('canvas');
    GRAIN_TILE.width = 256;
    GRAIN_TILE.height = 256;
    const gc = GRAIN_TILE.getContext('2d');
    const img = gc.createImageData(256, 256);
    const d = img.data;
    const rand = seededRand(5150);
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.floor(rand() * 255);
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    gc.putImageData(img, 0, 0);
  }
  const ox = ((frameIdx * 73) % 256);
  const oy = ((frameIdx * 139) % 256);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'overlay';
  for (let y = -oy; y < H; y += 256) {
    for (let x = -ox; x < W; x += 256) {
      ctx.drawImage(GRAIN_TILE, x, y);
    }
  }
  ctx.restore();
}

/** Stylized engraved US $100 currency note cutout panel for blurred foreground Z-parallax debris. */
export function createBillCutoutPanel(stage) {
  const p = stage.createPanel(380, 175, 24, (c, { w, h, ts }) => {
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.34)';
    c.shadowBlur = 18 * ts;
    c.shadowOffsetX = 6 * ts;
    c.shadowOffsetY = 12 * ts;
    c.fillStyle = '#DAE4D2';
    c.fillRect(0, 0, w, h);
    c.restore();

    c.strokeStyle = '#1E3F24';
    c.lineWidth = 6;
    c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = '#2F5E38';
    c.lineWidth = 2;
    c.strokeRect(18, 18, w - 36, h - 36);

    // High-contrast dark green center medallion & bold "100" corners so bokeh reads unmistakably as US currency!
    c.fillStyle = 'rgba(30, 63, 36, 0.28)';
    c.beginPath();
    c.arc(w * 0.5, h * 0.5, 52, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#143019';
    c.font = '900 42px Inter, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.fillText('$100', 24, 22);
    c.textAlign = 'right';
    c.textBaseline = 'bottom';
    c.fillText('100', w - 24, h - 18);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 34px Georgia, serif';
    c.fillText('$100', w * 0.5, h * 0.52);
  });
  p.redraw();
  return p;
}

/** Organic glossy/matte ink droplet panel for foreground 3D parallax debris. */
export function createInkDropPanel(stage, color = '#B51722') {
  const p = stage.createPanel(110, 145, 20, (c, { w, h }) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(w * 0.5, 8);
    c.bezierCurveTo(w * 0.96, h * 0.48, w * 0.92, h * 0.94, w * 0.5, h - 8);
    c.bezierCurveTo(w * 0.08, h * 0.94, w * 0.04, h * 0.48, w * 0.5, 8);
    c.fill();
  });
  p.redraw();
  return p;
}
