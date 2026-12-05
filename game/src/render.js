// render.js — every pixel of 《伪星 K-11》 is drawn here, in canvas, by
// hand: the iridescent four-clawed 候鸟号， the lava-storm sky of K-11, the
// star chart with its ledger and log, the canyon mining site, and the
// sealed final archive.  No image assets exist anywhere in this game.

import { createRng, deriveSeed, clamp, lerp } from './random.js';
import { RESOURCES, MISSION, CAPTAINS_WARNING, PETRIFIED_SHIPS } from './story.js';
import { SECTOR } from './world.js';

export const VIEW = { width: 1280, height: 720 };

// ------------------------------------------------------------------ text

export function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.save();
  ctx.fillStyle = `rgba(10, 8, 26, ${alpha})`;
  ctx.strokeStyle = 'rgba(178, 132, 255, 0.55)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, size, color, align = 'left', weight = 400) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Noto Sans SC", "PingFang SC", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight, maxLines) {
  ctx.save();
  ctx.font = `400 ${size}px "Noto Sans SC", "PingFang SC", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const chars = [...str];
  let line = '';
  let lines = 0;
  for (const ch of chars) {
    if (ctx.measureText(line + ch).width > maxWidth && line.length > 0) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      line = ch;
      if (lines >= maxLines) {
        ctx.restore();
        return y + lines * lineHeight;
      }
    } else {
      line += ch;
    }
  }
  if (line) ctx.fillText(line, x, y + lines * lineHeight);
  ctx.restore();
  return y + (lines + 1) * lineHeight;
}

export function formatAmount(value) {
  return Math.floor(value).toLocaleString('en-US');
}

// ------------------------------------------------------------- background

export function makeStarfield(seed, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rng = createRng(deriveSeed(seed, 'starfield'));

  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#070414');
  base.addColorStop(0.55, '#0d0724');
  base.addColorStop(1, '#150a2e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  // Nebula clouds: many soft radial blobs in purple / magenta / cyan.
  const palette = ['168, 85, 247', '217, 70, 239', '34, 211, 238', '124, 58, 237'];
  for (let i = 0; i < 26; i += 1) {
    const x = rng.range(0, width);
    const y = rng.range(0, height);
    const r = rng.range(120, 340);
    const color = palette[rng.int(0, palette.length - 1)];
    const blob = ctx.createRadialGradient(x, y, 0, x, y, r);
    blob.addColorStop(0, `rgba(${color}, ${rng.range(0.05, 0.13)})`);
    blob.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = blob;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Three depths of stars.
  const layers = [
    { count: 420, size: 1, alpha: 0.5 },
    { count: 220, size: 1.6, alpha: 0.75 },
    { count: 80, size: 2.4, alpha: 1 },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i += 1) {
      const x = rng.range(0, width);
      const y = rng.range(0, height);
      ctx.fillStyle = `rgba(235, 230, 255, ${layer.alpha * rng.range(0.5, 1)})`;
      ctx.beginPath();
      ctx.arc(x, y, layer.size * rng.range(0.6, 1.15), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

export function drawVignette(ctx, width, height) {
  const grad = ctx.createRadialGradient(
    width / 2, height / 2, height * 0.42,
    width / 2, height / 2, height * 0.95,
  );
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(2,0,10,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

export function drawEmbers(ctx, seed, t, width, height, count = 42) {
  const rng = createRng(deriveSeed(seed, 'embers'));
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const baseX = rng.range(0, width);
    const speed = rng.range(9, 30);
    const sway = rng.range(6, 26);
    const phase = rng.range(0, Math.PI * 2);
    const y = height - ((t * speed + rng.range(0, height)) % (height + 40)) + 20;
    const x = baseX + Math.sin(t * 0.7 + phase) * sway;
    const flicker = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.2 + phase * 3));
    ctx.fillStyle = `rgba(255, ${140 + Math.floor(70 * flicker)}, 60, ${0.5 * flicker})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + flicker * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ ship

/**
 * The 候鸟号： a rounded teardrop hull in iridescent purple, a lit dome,
 * twin navigation lights, and — behind it — a double drive ring carrying
 * FOUR curved glowing claw blades at exact 90° spacing.  Drawn pointing
 * along +x in local space; callers rotate the context.
 */
export function drawShipShape(ctx, scale, t, opts = {}) {
  const thrust = opts.thrust ? 1 : 0;
  ctx.save();
  ctx.scale(scale, scale);

  // Engine glow and thrust plume.
  if (thrust > 0) {
    const plume = 26 + Math.sin(t * 31) * 5;
    const flame = ctx.createLinearGradient(-52, 0, -52 - plume * 2.2, 0);
    flame.addColorStop(0, 'rgba(190, 120, 255, 0.85)');
    flame.addColorStop(0.4, 'rgba(90, 160, 255, 0.45)');
    flame.addColorStop(1, 'rgba(90, 160, 255, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-50, -7);
    ctx.lineTo(-52 - plume * 2.2, 0);
    ctx.lineTo(-50, 7);
    ctx.closePath();
    ctx.fill();
  }

  // Rear double ring, drawn first so the hull overlaps its hub.
  ctx.save();
  ctx.translate(-38, 0);
  const ringGlow = 0.65 + 0.35 * Math.sin(t * 2.4);
  for (const ringR of [30, 22]) {
    ctx.beginPath();
    ctx.strokeStyle = `rgba(196, 132, 255, ${0.5 + 0.3 * ringGlow})`;
    ctx.lineWidth = 3.4;
    ctx.shadowColor = 'rgba(178, 102, 255, 0.9)';
    ctx.shadowBlur = 12 * ringGlow;
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // Rotating energy arcs on the outer ring.
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(120, 220, 255, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.arc(0, 0, 30, t * 1.3, t * 1.3 + 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 30, t * 1.3 + Math.PI, t * 1.3 + Math.PI + 1.15);
  ctx.stroke();
  // FOUR claw blades at 90° intervals, curving forward like talons.
  for (let i = 0; i < 4; i += 1) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.save();
    ctx.rotate(a);
    const claw = ctx.createLinearGradient(26, 0, 52, 0);
    claw.addColorStop(0, '#8b5cf6');
    claw.addColorStop(1, '#e879f9');
    ctx.strokeStyle = claw;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(232, 121, 249, 0.8)';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.quadraticCurveTo(44, -3, 54, -16);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Teardrop hull: clean rounded bow, no forward claws (the owner's sketch).
  const hull = ctx.createLinearGradient(-46, -26, 46, 26);
  const shift = 0.5 + 0.5 * Math.sin(t * 0.8);
  hull.addColorStop(0, '#5b21b6');
  hull.addColorStop(0.45, shift > 0.5 ? '#a855f7' : '#9333ea');
  hull.addColorStop(0.75, '#d946ef');
  hull.addColorStop(1, '#67e8f9');
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.bezierCurveTo(44, -20, 8, -27, -26, -22);
  ctx.bezierCurveTo(-46, -18, -52, -8, -52, 0);
  ctx.bezierCurveTo(-52, 8, -46, 18, -26, 22);
  ctx.bezierCurveTo(8, 27, 44, 20, 58, 0);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.shadowColor = 'rgba(168, 85, 247, 0.55)';
  ctx.shadowBlur = 22;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(240, 220, 255, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Top sheen band and armour seams.
  ctx.beginPath();
  ctx.moveTo(46, -6);
  ctx.bezierCurveTo(20, -17, -10, -19, -34, -13);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(6, -24);
  ctx.quadraticCurveTo(10, 0, 6, 24);
  ctx.moveTo(-24, -21);
  ctx.quadraticCurveTo(-19, 0, -24, 21);
  ctx.strokeStyle = 'rgba(30, 10, 60, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Lit dome.
  const dome = ctx.createRadialGradient(18, -8, 1, 18, -6, 11);
  dome.addColorStop(0, 'rgba(210, 250, 255, 0.98)');
  dome.addColorStop(0.6, 'rgba(103, 232, 249, 0.75)');
  dome.addColorStop(1, 'rgba(103, 232, 249, 0.08)');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(18, -6, 10, 0, Math.PI * 2);
  ctx.fill();

  // Twin navigation lights: magenta above, cyan below.
  const blink = 0.55 + 0.45 * Math.sin(t * 4.2);
  ctx.fillStyle = `rgba(255, 90, 220, ${blink})`;
  ctx.beginPath();
  ctx.arc(-2, -23, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(90, 230, 255, ${1.1 - blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(-2, 23, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Cargo hold light — from day 58 on, something knocks behind it.
  ctx.fillStyle = 'rgba(255, 190, 90, 0.9)';
  ctx.beginPath();
  ctx.arc(-34, 8, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ------------------------------------------------------------- K-11 sky

/** The storm sky of K-11: pale giant sun, four moons between cloud
 *  layers, forked lightning, canyon silhouettes and a glowing lava river. */
export function drawStormSky(ctx, w, h, t, seed = 20261204) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1b1035');
  sky.addColorStop(0.45, '#3b1540');
  sky.addColorStop(0.75, '#5c1d33');
  sky.addColorStop(1, '#2a0d1c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const rng = createRng(deriveSeed(seed, 'k11-sky'));
  // Pale giant sun, low and huge.
  const sunX = w * 0.68;
  const sunY = h * 0.30;
  const sunR = h * 0.21;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 2.6);
  sunGlow.addColorStop(0, 'rgba(255, 226, 160, 0.55)');
  sunGlow.addColorStop(1, 'rgba(255, 226, 160, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - sunR * 2.6, sunY - sunR * 2.6, sunR * 5.2, sunR * 5.2);
  ctx.fillStyle = '#f5d78a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(214, 178, 110, 0.5)';
  ctx.beginPath();
  ctx.arc(sunX - sunR * 0.25, sunY + sunR * 0.3, sunR * 0.16, 0, Math.PI * 2);
  ctx.arc(sunX + sunR * 0.35, sunY - sunR * 0.2, sunR * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // The far cloud bank drifts low; sun and moons are drawn over it so
  // they sit between the far bank and the storm deck.
  drawCloudBank(ctx, w, h * 0.34, h * 0.075, 'rgba(24, 14, 44, 0.55)', rng, t * 2);

  // Four moons — one large, three small — set between cloud layers.
  const moons = [
    { x: 0.16, y: 0.16, r: 44 },
    { x: 0.34, y: 0.09, r: 17 },
    { x: 0.47, y: 0.20, r: 13 },
    { x: 0.86, y: 0.11, r: 20 },
  ];
  moons.forEach((moon, i) => {
    const mx = moon.x * w;
    const my = moon.y * h;
    const mg = ctx.createRadialGradient(mx - moon.r * 0.3, my - moon.r * 0.3, moon.r * 0.2, mx, my, moon.r);
    mg.addColorStop(0, '#ffd9a0');
    mg.addColorStop(1, '#c97b3d');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, moon.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 60, 25, 0.35)';
    ctx.beginPath();
    ctx.arc(mx + moon.r * 0.3, my + moon.r * 0.15, moon.r * 0.18, 0, Math.PI * 2);
    if (i === 0) ctx.arc(mx - moon.r * 0.35, my - moon.r * 0.3, moon.r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  });

  // Storm deck with forked lightning, hugging the top of the frame.
  drawCloudBank(ctx, w, h * 0.015, h * 0.085, 'rgba(16, 9, 34, 0.92)', rng, t * 3 + 40);
  drawLightning(ctx, w, h, t, rng);

  // Canyon walls.
  ctx.fillStyle = '#241126';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 64) ctx.lineTo(x, h * 0.62 + Math.sin(x * 0.011 + 2) * 18 + rng.range(-6, 6));
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#170a1c';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  for (let x = 0; x <= w; x += 54) ctx.lineTo(x, h * 0.78 + Math.sin(x * 0.017) * 12 + rng.range(-5, 5));
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  drawLavaRiver(ctx, w, h, t);
}

function drawCloudBank(ctx, w, y, thickness, color, rng, seedOffset) {
  // A bank of overlapping soft ellipses — never a filled rectangle, so the
  // bank has no straight lower edge to cut the sky in half.
  ctx.save();
  ctx.fillStyle = color;
  for (let x = -60; x <= w + 60; x += 52) {
    const bump = Math.sin(x * 0.016 + seedOffset) * thickness * 0.30 + rng.range(-3, 3);
    ctx.beginPath();
    ctx.ellipse(x, y + thickness * 0.5 + bump, 62 + (x % 3) * 9, thickness * (0.52 + ((x % 4) * 0.05)), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLightning(ctx, w, h, t, rng) {
  // Deterministic flash pattern: two strike windows per seven seconds.
  const cycle = t % 7;
  const flash = cycle < 0.12 || (cycle > 3.4 && cycle < 3.5) ? 1 : 0;
  if (!flash) return;
  ctx.save();
  ctx.fillStyle = 'rgba(210, 200, 255, 0.10)';
  ctx.fillRect(0, 0, w, h * 0.5);
  ctx.strokeStyle = 'rgba(235, 230, 255, 0.95)';
  ctx.shadowColor = 'rgba(170, 160, 255, 0.9)';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 2.4;
  let x = w * (0.22 + rng.nextFloat() * 0.1);
  let y = h * 0.10;
  ctx.beginPath();
  ctx.moveTo(x, y);
  while (y < h * 0.34) {
    x += rng.range(-16, 22);
    y += rng.range(18, 36);
    ctx.lineTo(x, y);
    if (rng.nextFloat() < 0.4) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.range(14, 42), y + rng.range(10, 26));
      ctx.moveTo(x, y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawLavaRiver(ctx, w, h, t) {
  const riverY = h * 0.885;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, riverY + 16);
  for (let x = 0; x <= w; x += 40) ctx.lineTo(x, riverY + Math.sin(x * 0.013 + 1.4) * 9);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  const lava = ctx.createLinearGradient(0, riverY, 0, h);
  lava.addColorStop(0, '#ff7a26');
  lava.addColorStop(0.5, '#e63d12');
  lava.addColorStop(1, '#7a1503');
  ctx.fillStyle = lava;
  ctx.fill();
  // Bright flow lines drifting downstream.
  ctx.strokeStyle = 'rgba(255, 205, 110, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i += 1) {
    const yy = riverY + 8 + i * ((h - riverY) / 7.5);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 32) {
      const flow = Math.sin(x * 0.02 + t * (1.1 + i * 0.13) + i * 2.1) * 3.4;
      if (x === 0) ctx.moveTo(x, yy + flow);
      else ctx.lineTo(x, yy + flow);
    }
    ctx.stroke();
  }
  // Dark crust plates.
  ctx.fillStyle = 'rgba(30, 6, 4, 0.55)';
  for (let i = 0; i < 12; i += 1) {
    const px = ((i * 173 + Math.floor(t * 6) * (i % 3)) % (w + 80)) - 40;
    const py = riverY + 10 + (i % 4) * ((h - riverY) / 4.4);
    ctx.beginPath();
    ctx.ellipse(px, py, 22 + (i % 3) * 9, 4.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ------------------------------------------------------------ HUD panels

export function drawLedgerPanel(ctx, state, x, y, w, opts = {}) {
  const rows = RESOURCES.length;
  const h = 34 + rows * 21 + 8;
  panel(ctx, x, y, w, h, 0.82);
  text(ctx, opts.title || '资源库存 · 货舱', x + 14, y + 9, 13, '#e9d5ff', 'left', 700);
  RESOURCES.forEach((res, i) => {
    const ry = y + 36 + i * 21;
    const held = Math.floor(state.stockpile[res.id] || 0);
    text(ctx, res.name, x + 14, ry, 12.5, '#cbb7f5');
    text(ctx, `${formatAmount(held)} ${res.unit}`, x + w - 96, ry, 12.5, '#ffffff', 'right', 700);
    text(ctx, `/ ${formatAmount(res.target)} ${res.unit}`, x + w - 14, ry, 12.5, '#8f83b8', 'right');
    const ratio = clamp(held / res.target, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x + 74, ry + 5, w - 190, 5);
    ctx.fillStyle = ratio >= 1 ? '#7CFC9A' : '#c084fc';
    ctx.fillRect(x + 74, ry + 5, (w - 190) * ratio, 5);
  });
  return h;
}

export function drawLogPanel(ctx, state, x, y, w, h, maxLines = 6) {
  panel(ctx, x, y, w, h, 0.82);
  text(ctx, '船长日志 · 发现记录', x + 14, y + 9, 13, '#e9d5ff', 'left', 700);
  text(ctx, `可信度 ${Math.round(state.credibility)}%`, x + w - 14, y + 9, 12, state.credibility < 60 ? '#ff9d9d' : '#9be7a8', 'right', 700);
  const entries = state.log.slice(-maxLines);
  let cy = y + 34;
  for (const entry of entries) {
    const color = entry.corrupted ? '#b8a6d9' : '#ddd3f7';
    cy = wrapText(ctx, entry.text, x + 14, cy, w - 28, 12, color, 16, 2);
    cy += 3;
    if (cy > y + h - 18) break;
  }
  return h;
}

export function drawStatusBar(ctx, state, t) {
  const w = VIEW.width;
  panel(ctx, 16, 14, 470, 58, 0.75);
  const clock = state.clockGlitch && state.day >= 15 ? '23:59:60' : '23:59:59';
  text(ctx, `任务第 ${state.day} 天 / ${MISSION.plannedDays} 天 · 档案止于第 ${MISSION.finalDay} 天`, 30, 22, 14, '#ffffff', 'left', 700);
  text(ctx, `船底座暗区 · ${MISSION.planetName} 勘测区 · EX-211 · 船钟 ${clock}`, 30, 46, 11.5, '#b7a8dd');
  // Fuel and hull on the right.
  panel(ctx, w - 330, 14, 314, 58, 0.75);
  drawMeter(ctx, w - 314, 24, 112, '燃料', state.ship.fuel, '#7dd3fc');
  drawMeter(ctx, w - 164, 24, 112, '船体', state.ship.hull, state.ship.hull < 35 ? '#f87171' : '#86efac');
  text(ctx, `童谣已听清：${state.rhymeWords.length ? state.rhymeWords.join(' · ') : '（只有风噪）'}`, w - 316, 48, 11.5, '#d8b4fe');
}

function drawMeter(ctx, x, y, w, label, value, color) {
  text(ctx, label, x, y, 11, '#cbb7f5');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 34, y + 2, w - 34, 8);
  ctx.fillStyle = color;
  ctx.fillRect(x + 34, y + 2, (w - 34) * clamp(value, 0, 100) / 100, 8);
  text(ctx, `${Math.round(value)}`, x + w + 4, y, 11, '#ffffff', 'left', 700);
}

// -------------------------------------------------------------- planets

export function drawWorldBody(ctx, world, t) {
  const { x, y, radius: r } = world;
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.1);
  const glowColor = world.isHome ? '255, 122, 38' : '168, 85, 247';
  glow.addColorStop(0, `rgba(${glowColor}, 0.20)`);
  glow.addColorStop(1, `rgba(${glowColor}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-r * 2.1, -r * 2.1, r * 4.2, r * 4.2);

  let body;
  if (world.kind === 'lava' || world.isHome) {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#ffb066');
    body.addColorStop(0.55, '#c2410c');
    body.addColorStop(1, '#431407');
  } else if (world.kind === 'ice') {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#e0fbff');
    body.addColorStop(0.6, '#38bdf8');
    body.addColorStop(1, '#0c2d4d');
  } else if (world.kind === 'gas') {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#fde68a');
    body.addColorStop(0.6, '#d97706');
    body.addColorStop(1, '#451a03');
  } else if (world.kind === 'crystal') {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#f5d0fe');
    body.addColorStop(0.6, '#a855f7');
    body.addColorStop(1, '#2e1065');
  } else if (world.kind === 'storm') {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#ddd6fe');
    body.addColorStop(0.6, '#6d28d9');
    body.addColorStop(1, '#1e1040');
  } else {
    body = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    body.addColorStop(0, '#d6c7a8');
    body.addColorStop(0.6, '#8a6d3b');
    body.addColorStop(1, '#2e2008');
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail: lava cracks / ice shards / gas bands / storm swirls.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  if (world.kind === 'gas') {
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = `rgba(255, 240, 200, ${0.10 + (i % 2) * 0.08})`;
      ctx.fillRect(-r, -r + (i * r * 2) / 5 + Math.sin(t * 0.4 + i) * 2, r * 2, r / 6);
    }
  } else if (world.kind === 'lava' || world.isHome) {
    ctx.strokeStyle = 'rgba(255, 170, 60, 0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-r + (i * r) / 2, -r * 0.7 + i * 4);
      ctx.lineTo(-r * 0.2 + i * 6, 0);
      ctx.lineTo(r * 0.5, r * 0.5 - i * 5);
      ctx.stroke();
    }
  } else if (world.kind === 'storm') {
    ctx.strokeStyle = 'rgba(230, 220, 255, 0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc((i - 1) * r * 0.3, (i - 1) * r * 0.25, r * 0.34, t * 0.3 + i, t * 0.3 + i + 3.6);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(-r * 0.4 + i * r * 0.27, -r * 0.3 + (i % 3) * r * 0.3, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (!world.charted) {
    ctx.fillStyle = 'rgba(6, 4, 18, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '?', -6, -11, 22, 'rgba(255,255,255,0.85)', 'left', 700);
  }
  ctx.restore();

  // Name plate.
  text(ctx, world.name, x, y + r + 8, 12.5, world.isHome ? '#ffb066' : '#e9d5ff', 'center', world.isHome ? 700 : 400);
  if (world.charted) {
    const kinds = Object.keys(world.deposits).filter((id) => world.deposits[id] > 0);
    text(ctx, kinds.length ? `矿点 ${kinds.length} 类 · 已测绘` : '已采空 · 已测绘', x, y + r + 26, 10.5, '#9fb4d8', 'center');
  }
}

export function drawAnomalyMarker(ctx, anomaly, t) {
  const { x, y } = anomaly;
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + 0.18 * Math.sin(t * 3);
  ctx.strokeStyle = anomaly.type === 'ark' ? 'rgba(255, 120, 120, 0.9)' : 'rgba(125, 249, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 13 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-7, -7, 14, 14);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = anomaly.type === 'ark' ? '#ff7878' : '#7df9ff';
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, anomaly.name, x, y + 18, 11.5, anomaly.type === 'ark' ? '#ff9d9d' : '#a5f3fc', 'center', 700);
}

// ------------------------------------------------------------- petrified

export function drawPetrifiedFleet(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  for (let i = 0; i < PETRIFIED_SHIPS.length; i += 1) {
    const px = (i % 6) * 86;
    const py = Math.floor(i / 6) * 64;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.12 + (i % 3) * 0.07);
    // The fossil drive ring still circles each hull.
    ctx.strokeStyle = 'rgba(120, 110, 140, 0.8)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-16, 0, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(96, 88, 110, 0.85)';
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.bezierCurveTo(18, -11, -8, -13, -24, -8);
    ctx.bezierCurveTo(-32, -4, -32, 4, -24, 8);
    ctx.bezierCurveTo(-8, 13, 18, 11, 30, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(50, 44, 66, 0.9)';
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
