// Motion UI v3 — Dual Presets: "Light-Studio Editorial" & "Dark-Mode Tech"
// Palette tokens, typography presets, and glossy editorial display-type renderer for Canvas & DOM.

export const PRESETS = {
  lightStudioEditorial: {
    id: 'light-studio-editorial',
    name: 'Light-Studio Editorial',
    bg: '#F4F4F5',
    bgTop: '#FFFFFF',
    bgEdge: '#E4E4E7',
    grid: 'rgba(17, 24, 39, 0.048)',
    gridSize: 54,
    ink: '#111827',
    inkMuted: '#4B5563',
    inkFaint: '#9CA3AF',
    accent: '#DC2626',
    accentLight: '#EF4444',
    accentDark: '#991B1B',
    accentRGB: [220, 38, 38],
    accentSoft: '#FEE2E2',
    pixelPalette: ['#DC2626', '#991B1B', '#F43F5E', '#FB7185', '#FDA4AF', '#111827'],
    cardBg: '#FFFFFF',
    cardBgAlt: '#111827',
    cardBorder: '#DC2626',
    cardBorderSubtle: 'rgba(17, 24, 39, 0.11)',
    fogColor: [0.957, 0.957, 0.961], // #F4F4F5
    floorReflectAlpha: 0.16,
    skyTop: '#0284C7',
    skyMid: '#38BDF8',
    skyBot: '#E0F2FE',
    fonts: {
      lead: 'italic 300 {size}px "Inter", "Segoe UI", system-ui, sans-serif',
      leadThin: 'italic 200 {size}px "Inter", "Segoe UI", system-ui, sans-serif',
      display: '900 {size}px "InterDisplay", "Inter", system-ui, sans-serif',
      ui: '700 {size}px "Inter", system-ui, sans-serif',
      uiBold: '800 {size}px "Inter", system-ui, sans-serif',
      mono: '700 {size}px ui-monospace, Consolas, monospace',
    },
  },
  darkModeTech: {
    id: 'dark-mode-tech',
    name: 'Dark-Mode Tech',
    bg: '#08090A',
    bgTop: '#0E1110',
    bgEdge: '#040505',
    grid: 'rgba(255, 255, 255, 0.032)',
    gridSize: 48,
    ink: '#FFFFFF',
    inkMuted: '#B6BCB5',
    inkFaint: '#6E756E',
    accent: '#B8FF00',
    accentLight: '#D9FF66',
    accentDark: '#7FB300',
    accentRGB: [184, 255, 0],
    accentSoft: 'rgba(184, 255, 0, 0.14)',
    pixelPalette: ['#B8FF00', '#7FB300', '#34D399', '#38BDF8', '#FFFFFF', '#181A19'],
    cardBg: 'rgba(22, 25, 23, 0.92)',
    cardBgAlt: '#121413',
    cardBorder: 'rgba(184, 255, 0, 0.45)',
    cardBorderSubtle: 'rgba(255, 255, 255, 0.10)',
    fogColor: [0.031, 0.035, 0.039], // #08090A
    floorReflectAlpha: 0.22,
    skyTop: '#090D16',
    skyMid: '#0F172A',
    skyBot: '#1E293B',
    fonts: {
      lead: 'italic 300 {size}px "Inter", system-ui, sans-serif',
      leadThin: 'italic 200 {size}px "Inter", system-ui, sans-serif',
      display: '900 {size}px "InterDisplay", "Inter", system-ui, sans-serif',
      ui: '700 {size}px "Inter", system-ui, sans-serif',
      uiBold: '800 {size}px "Inter", system-ui, sans-serif',
      mono: '700 {size}px ui-monospace, Consolas, monospace',
    },
  },
};

export function getPreset(name = 'light-studio-editorial') {
  if (name === 'dark-mode-tech' || name === 'dark') return PRESETS.darkModeTech;
  return PRESETS.lightStudioEditorial;
}

/** Draw the crisp Light-Studio Editorial off-white studio backdrop with key-light gradient & subtle grid. */
export function drawLightStudioBackdrop(ctx, w, h, opts = {}) {
  const {
    t = 0,
    preset = PRESETS.lightStudioEditorial,
    gridOpacity = 1,
    vignette = 0.09,
    spotX = w * 0.5 + Math.sin(t * 0.5) * 70,
    spotY = h * 0.22,
  } = opts;

  // Base crisp studio off-white
  ctx.fillStyle = preset.bg;
  ctx.fillRect(0, 0, w, h);

  // Soft overhead studio softbox key light
  const key = ctx.createRadialGradient(spotX, spotY, 30, w * 0.5, h * 0.44, h * 0.85);
  key.addColorStop(0, preset.bgTop);
  key.addColorStop(0.55, preset.bg);
  key.addColorStop(1, preset.bgEdge);
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural grid (integer aligned + 2px crisp line so it never shimmers on camera drift)
  if (gridOpacity > 0.01) {
    ctx.save();
    ctx.globalAlpha = gridOpacity;
    ctx.strokeStyle = preset.grid;
    ctx.lineWidth = 1.5;
    const gs = preset.gridSize;
    const ox = Math.round((w % gs) * 0.5);
    const oy = Math.round((h % gs) * 0.5);
    ctx.beginPath();
    for (let x = ox; x <= w; x += gs) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = oy; y <= h; y += gs) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Ultra-subtle studio corner falloff
  if (vignette > 0) {
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.32, w * 0.5, h * 0.5, h * 0.72);
    vig.addColorStop(0, 'rgba(17, 24, 39, 0)');
    vig.addColorStop(1, `rgba(17, 24, 39, ${vignette})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}

/**
 * Draw giant heavy glossy display typography with vertical gradient (#DC2626 -> #991B1B),
 * lacquer top highlight sheen, and soft editorial drop shadow (scaled cleanly by `ts`).
 */
export function drawGlossyDisplayWord(ctx, text, cx, cy, opts = {}) {
  const {
    size = 180,
    ts = 1,
    style = 'crimson', // 'crimson' | 'charcoal' | 'white'
    tracking = -0.052,
    sheen = 0.28,
    shadow = true,
    align = 'center',
  } = opts;

  ctx.save();
  ctx.font = `900 ${size}px "InterDisplay", "Inter", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * tracking).toFixed(1)}px`;

  // 1. Soft layered agency drop shadow
  if (shadow) {
    ctx.save();
    ctx.shadowColor = style === 'crimson'
      ? 'rgba(153, 27, 27, 0.26)'
      : style === 'white'
        ? 'rgba(15, 23, 42, 0.34)'
        : 'rgba(17, 24, 39, 0.16)';
    ctx.shadowBlur = 32 * ts;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 14 * ts;
    ctx.fillStyle = style === 'crimson' ? '#991B1B' : style === 'white' ? '#FFFFFF' : '#111827';
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }

  // 2. Main glossy vertical gradient fill (deep luxury crimson lacquer #EF4444 -> #DC2626 -> #991B1B)
  const g = ctx.createLinearGradient(cx, cy - size * 0.52, cx, cy + size * 0.52);
  if (style === 'crimson') {
    g.addColorStop(0.0, '#EF4444');
    g.addColorStop(0.24, '#DC2626');
    g.addColorStop(0.70, '#B91C1C');
    g.addColorStop(1.0, '#7F1D1D');
  } else if (style === 'white') {
    g.addColorStop(0.0, '#FFFFFF');
    g.addColorStop(0.65, '#F8FAFC');
    g.addColorStop(1.0, '#CBD5E1');
  } else {
    g.addColorStop(0.0, '#374151');
    g.addColorStop(0.32, '#1F2937');
    g.addColorStop(0.75, '#111827');
    g.addColorStop(1.0, '#030712');
  }
  ctx.fillStyle = g;
  ctx.fillText(text, cx, cy);

  // 3. Subtle upper-half lacquer specular gloss (clipped cleanly to the text glyphs)
  if (sheen > 0.01) {
    ctx.save();
    const gTop = ctx.createLinearGradient(cx, cy - size * 0.48, cx, cy - size * 0.06);
    gTop.addColorStop(0, `rgba(255, 255, 255, ${(sheen * 0.72).toFixed(3)})`);
    gTop.addColorStop(0.55, `rgba(255, 255, 255, ${(sheen * 0.16).toFixed(3)})`);
    gTop.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = gTop;
    ctx.fillText(text, cx, cy);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw a crisp thin italic sans-serif editorial lead-in ("My name is", "Stop editing like", etc.).
 */
export function drawEditorialLeadIn(ctx, text, cx, cy, opts = {}) {
  const {
    size = 54,
    weight = 300,
    color = '#374151',
    tracking = -0.015,
    align = 'center',
    shadow = false,
    ts = 1,
  } = opts;
  ctx.save();
  ctx.font = `italic ${weight} ${size}px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * tracking).toFixed(1)}px`;
  if (shadow) {
    ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
    ctx.shadowBlur = 16 * ts;
    ctx.shadowOffsetY = 4 * ts;
  }
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.restore();
}
