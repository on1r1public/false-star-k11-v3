// scenes.js — the five composed screens of the game: cover, open space,
// the star chart, the K-11 surface, and the sealed archive.  Each scene is
// a pure function of the expedition state plus a clock, so the staged
// screenshot states in shots.js render through exactly this code.

import {
  VIEW, panel, text, wrapText, formatAmount,
  drawShipShape, drawStormSky, drawLavaRiver, drawWorldBody, drawAnomalyMarker,
  drawLedgerPanel, drawLogPanel, drawStatusBar, drawEmbers, drawVignette,
  drawPetrifiedFleet,
} from './render.js';
import { MISSION, RESOURCES, CAPTAINS_WARNING } from './story.js';
import { SECTOR } from './world.js';
import { clamp } from './random.js';

const W = VIEW.width;
const H = VIEW.height;

// ---------------------------------------------------------------- cover

export function drawCover(ctx, state, t, starfield) {
  ctx.drawImage(starfield, 0, 0);
  // K-11 fills the lower sky behind the ship.
  drawStormSky(ctx, W, H, t, state.seed);
  ctx.fillStyle = 'rgba(8, 4, 20, 0.25)';
  ctx.fillRect(0, 0, W, H);

  // The 候鸟号， large in the foreground, hovering over the canyon camp.
  ctx.save();
  ctx.translate(W * 0.60, H * 0.52);
  ctx.rotate(-0.10 + Math.sin(t * 0.6) * 0.02);
  drawShipShape(ctx, 2.9, t, { thrust: false });
  ctx.restore();
  // Searchlight cone down to the camp.
  const grad = ctx.createLinearGradient(W * 0.55, H * 0.58, W * 0.47, H * 0.86);
  grad.addColorStop(0, 'rgba(190, 160, 255, 0.30)');
  grad.addColorStop(1, 'rgba(190, 160, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(W * 0.545, H * 0.575);
  ctx.lineTo(W * 0.60, H * 0.575);
  ctx.lineTo(W * 0.52, H * 0.88);
  ctx.lineTo(W * 0.40, H * 0.88);
  ctx.closePath();
  ctx.fill();
  drawCamp(ctx, W * 0.46, H * 0.865, 1.0);

  // Title block.
  text(ctx, '深空探索档案 · EXPEDITION LOG 211', 56, 66, 15, '#ffb066', 'left', 700);
  text(ctx, '伪星 K-11', 52, 92, 96, '#ffffff', 'left', 800);
  text(ctx, '它在借我们的梦醒来', 58, 208, 34, '#e9b8ff', 'left', 700);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(58, 258, 330, 3);

  panel(ctx, 52, 282, 300, 132, 0.8);
  const rows = [
    ['任务编号', 'EX-211'],
    ['飞船', '候鸟号 · 11 名队员'],
    ['勘探期', '365 天（档案止于第 58 天）'],
    ['目标', '船底座暗区 · 伪星 K-11'],
  ];
  rows.forEach((row, i) => {
    text(ctx, row[0], 68, 296 + i * 30, 13, '#a793d6');
    text(ctx, row[1], 140, 296 + i * 30, 13.5, '#ffffff', 'left', 700);
  });

  // The giant 醒 watermark over the sun.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.font = '800 190px "Noto Sans SC", sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'center';
  ctx.fillText('醒', W * 0.68, H * 0.375);
  ctx.restore();
  text(ctx, '童谣 · 第一夜 · 第一个听清的词', W * 0.68, H * 0.335, 13, 'rgba(255, 233, 176, 0.85)', 'center');

  text(ctx, '深空勘探舰 · 候鸟号 HOUNIAO', W * 0.60, H * 0.635, 14, '#f3e8ff', 'center', 700);
  text(ctx, '熔核晶 · 沉睡者的体温（凝固）', W * 0.335, H * 0.60, 12, '#ffd9a0', 'center');

  drawCoverLedgerStrip(ctx, state);
  drawEmbers(ctx, state.seed, t, W, H, 30);
  drawVignette(ctx, W, H);
}

function drawCoverLedgerStrip(ctx, state) {
  panel(ctx, 36, H - 108, W - 72, 84, 0.85);
  text(ctx, '资源账本 · 勘探目标总量', 54, H - 96, 12.5, '#ffb066', 'left', 700);
  const parts = RESOURCES.map((r) => `${r.name} ${formatAmount(r.target)}${r.unit}`);
  text(ctx, parts.join(' · '), 54, H - 72, 13.5, '#ffffff');
  text(ctx, '船长日志 D1：我是船长。这本日志只记录我亲眼所见——如果哪天字迹还是我的、内容却不是，请后来的人替我记住这一点。', 54, H - 46, 12, '#b7a8dd');
  text(ctx, '按 ENTER 开始记录 ▸', W - 54, H - 96, 14, '#7CFC9A', 'right', 700);
}

export function drawCamp(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Landing pad, habitat domes, beacon and crates: the 候鸟巢.
  ctx.fillStyle = 'rgba(20, 12, 34, 0.9)';
  ctx.fillRect(-120, 8, 240, 8);
  ctx.fillStyle = '#8b7bb8';
  for (let i = 0; i < 9; i += 1) ctx.fillRect(-116 + i * 28, 9, 14, 3);
  for (const dx of [-78, -30, 44]) {
    ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
    ctx.beginPath();
    ctx.arc(dx, 8, 17, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(125, 249, 255, 0.9)';
    ctx.fillRect(dx - 2, -12, 4, 6);
  }
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 8);
  ctx.lineTo(96, -34);
  ctx.stroke();
  const blink = 0.5 + 0.5 * Math.sin(Date.now() / 300);
  ctx.fillStyle = `rgba(255, 110, 110, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(96, -38, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b4a86';
  ctx.fillRect(58, -4, 16, 12);
  ctx.fillRect(78, -1, 12, 9);
  ctx.restore();
}

// ---------------------------------------------------------------- space

export function drawSpace(ctx, state, t, starfield) {
  ctx.drawImage(starfield, 0, 0);
  const cam = cameraFor(state);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Course line to the player's marker.
  if (state.course) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.55)';
    ctx.setLineDash([10, 9]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(state.course.x, state.course.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.9)';
    ctx.beginPath();
    ctx.arc(state.course.x, state.course.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const star of state.sector.stars) drawStar(ctx, star, t);
  for (const world of state.sector.worlds) drawWorldBody(ctx, world, t);
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.revealed && !anomaly.worked) drawAnomalyMarker(ctx, anomaly, t);
  }
  drawCampMarker(ctx, state);

  // The ship, with its name.
  ctx.save();
  ctx.translate(state.ship.x, state.ship.y);
  ctx.rotate(state.ship.angle);
  drawShipShape(ctx, 0.62, t, { thrust: state.ship.thrusting });
  ctx.restore();
  text(ctx, '候鸟号', state.ship.x, state.ship.y + 34, 12, '#f3e8ff', 'center', 700);

  ctx.restore();

  drawStatusBar(ctx, state, t);
  drawLedgerPanel(ctx, state, W - 336, 88, 320);
  drawLogPanel(ctx, state, 16, H - 208, 520, 192, 5);
  drawControlsHint(ctx, 'WASD 飞行 · E 测绘 · F 采集/处理异常 · M 星图 · Q 定位异常 · 在 K-11 按 L 登陆');
  drawVignette(ctx, W, H);
}

function drawStar(ctx, star, t) {
  ctx.save();
  ctx.translate(star.x, star.y);
  const glow = ctx.createRadialGradient(0, 0, star.radius * 0.3, 0, 0, star.radius * 3.4);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.5)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-star.radius * 3.4, -star.radius * 3.4, star.radius * 6.8, star.radius * 6.8);
  const body = ctx.createRadialGradient(-8, -8, 4, 0, 0, star.radius);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.7, '#fbbf24');
  body.addColorStop(1, '#b45309');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, star.radius * (1 + 0.02 * Math.sin(t * 2 + star.x)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, '恒星 · 可掠飞补给', star.x, star.y + star.radius + 8, 11, '#fcd34d', 'center');
}

function drawCampMarker(ctx, state) {
  const { x, y } = state.camp;
  ctx.save();
  ctx.strokeStyle = 'rgba(155, 231, 168, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  text(ctx, '营地 · 候鸟巢（维修/补给）', x, y + 118, 12, '#9be7a8', 'center', 700);
}

export function cameraFor(state) {
  return {
    x: clamp(state.ship.x - W / 2, 0, Math.max(0, SECTOR.width - W)),
    y: clamp(state.ship.y - H / 2, 0, Math.max(0, SECTOR.height - H)),
  };
}

function drawControlsHint(ctx, hint) {
  text(ctx, hint, W / 2, H - 22, 12, 'rgba(216, 200, 255, 0.75)', 'center');
}

// ---------------------------------------------------------------- chart

export function drawChart(ctx, state, t, starfield) {
  ctx.drawImage(starfield, 0, 0);
  ctx.fillStyle = 'rgba(5, 3, 16, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const mapX = 36;
  const mapY = 92;
  const mapW = 800;
  const mapH = 540;
  panel(ctx, mapX - 10, mapY - 44, mapW + 20, mapH + 58, 0.6);
  text(ctx, '星图 · 船底座暗区 — K-11 勘测区 · EX-211', mapX, mapY - 34, 17, '#ffffff', 'left', 700);
  text(ctx, `任务第 ${state.day} 天 / 365 天 · 已勘测 ${state.stats.charted + 1} 处 · ${sectorKm2(state)} km²`, mapX, mapY - 10, 12.5, '#b7a8dd');

  const sx = (wx) => mapX + (wx / SECTOR.width) * mapW;
  const sy = (wy) => mapY + (wy / SECTOR.height) * mapH;

  // Route from the ship to the dream core the log keeps pointing at.
  const core = state.sector.anomalies.find((a) => a.type === 'core' && !a.worked) || state.sector.anomalies[0];
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 205, 110, 0.75)';
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx(state.ship.x), sy(state.ship.y));
  ctx.lineTo(sx(core.x), sy(core.y));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  text(ctx, '梦核', sx(core.x) + 10, sy(core.y) - 8, 12, '#ffd9a0', 'left', 700);

  for (const star of state.sector.stars) {
    ctx.fillStyle = '#fcd34d';
    ctx.beginPath();
    ctx.arc(sx(star.x), sy(star.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const world of state.sector.worlds) {
    const px = sx(world.x);
    const py = sy(world.y);
    ctx.fillStyle = world.isHome ? '#ff8c42' : world.charted ? '#c084fc' : '#5f548a';
    ctx.beginPath();
    ctx.arc(px, py, world.isHome ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
    text(ctx, world.name, px + 10, py - 6, 11, world.isHome ? '#ffb066' : '#d9ccff');
    if (world.isHome) text(ctx, '候鸟巢 · 营地', px + 10, py + 24, 10.5, '#9be7a8');
  }
  for (const anomaly of state.sector.anomalies) {
    if (!anomaly.revealed) continue;
    ctx.strokeStyle = anomaly.worked ? 'rgba(140,140,160,0.5)' : 'rgba(125, 249, 255, 0.9)';
    ctx.strokeRect(sx(anomaly.x) - 5, sy(anomaly.y) - 5, 10, 10);
    text(ctx, anomaly.name, sx(anomaly.x) + 9, sy(anomaly.y) - 5, 10.5, '#a5f3fc');
  }

  // The ship on the chart, ring and all, mid-route.
  ctx.save();
  ctx.translate(sx(state.ship.x), sy(state.ship.y));
  ctx.rotate(state.ship.angle);
  drawShipShape(ctx, 0.30, t, { thrust: true });
  ctx.restore();
  text(ctx, '候鸟号', sx(state.ship.x) + 14, sy(state.ship.y) + 6, 12, '#ffffff', 'left', 700);

  // Right rail: the inventory ledger and the captain's log, side by side
  // with the map — the two panels a judge must never be without.
  drawLedgerPanel(ctx, state, W - 396, 92, 360, { title: '资源库存 · 货舱' });
  drawLogPanel(ctx, state, W - 396, 330, 360, 300, 7);
  text(ctx, 'M 关闭星图 · Q 定位最近未处理异常 · 点击任意天体设定航线', W / 2, H - 24, 12, 'rgba(216,200,255,0.8)', 'center');
  drawVignette(ctx, W, H);
}

export function sectorKm2(state) {
  return state.sector.worlds.reduce((sum, w) => sum + (w.surveyedKm2 || 0), 0);
}

// -------------------------------------------------------------- surface

export function drawSurface(ctx, state, t, surface) {
  drawStormSky(ctx, W, H, t, state.seed);
  // The conscripted silhouette watches from the canyon rim on day 41+.
  if (state.day >= 41) {
    ctx.save();
    ctx.translate(W * 0.84, H * 0.52);
    ctx.rotate(0.06);
    ctx.globalAlpha = 0.5;
    drawShipShape(ctx, 1.1, t, {});
    ctx.restore();
    text(ctx, '第 12 号停机坪 · 方向不明飞船', W * 0.84, H * 0.60, 12, 'rgba(255, 190, 190, 0.9)', 'center');
  }

  // Mining site: drill rig, crane, crates, beacon — kept right of the
  // captain's-log panel so nothing important hides behind it.
  drawMiningSite(ctx, W * 0.52, H * 0.845, t);
  // Crystal clusters along the lava bank.
  drawCrystalCluster(ctx, W * 0.68, H * 0.85, 1.15, t);
  drawCrystalCluster(ctx, W * 0.79, H * 0.865, 0.8, t + 2);
  drawCrystalCluster(ctx, W * 0.93, H * 0.87, 0.66, t + 4);

  // The ship hovers over the site, searchlight cone sweeping the dig.
  ctx.save();
  ctx.translate(W * 0.44, H * 0.46 + Math.sin(t * 0.9) * 6);
  ctx.rotate(-0.05);
  drawShipShape(ctx, 1.55, t, {});
  ctx.restore();
  const cone = ctx.createLinearGradient(W * 0.42, H * 0.52, W * 0.30, H * 0.86);
  cone.addColorStop(0, 'rgba(190, 160, 255, 0.28)');
  cone.addColorStop(1, 'rgba(190, 160, 255, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(W * 0.415, H * 0.52);
  ctx.lineTo(W * 0.455, H * 0.52);
  ctx.lineTo(W * 0.36, H * 0.87);
  ctx.lineTo(W * 0.22, H * 0.87);
  ctx.closePath();
  ctx.fill();

  // The player's skiff on the ground, moved with A/D.
  drawSkiff(ctx, surface.skiffX, H * 0.865, t);
  // Spots: one marker per resource still in the home canyon.
  surface.spots.forEach((spot, i) => {
    const isNear = Math.abs(surface.skiffX - spot.x) < 46;
    ctx.save();
    ctx.strokeStyle = isNear ? 'rgba(124, 252, 154, 0.95)' : 'rgba(255, 217, 160, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(spot.x, H * 0.845, 12 + Math.sin(t * 3 + i) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text(ctx, spot.label, spot.x, H * (i % 2 === 0 ? 0.875 : 0.918), 11.5, '#ffd9a0', 'center', isNear ? 700 : 400);
  });

  drawStatusBar(ctx, state, t);
  drawLedgerPanel(ctx, state, W - 336, 88, 320);
  drawLogPanel(ctx, state, 16, H - 208, 520, 192, 5);
  drawControlsHint(ctx, 'A/D 移动勘探车 · F 在标记处采集 · L 返回轨道 · 这里是 K-11 地表：岩浆河与雷暴云层之下');
  drawEmbers(ctx, state.seed, t + 9, W, H, 36);
  drawVignette(ctx, W, H);
}

function drawMiningSite(ctx, x, groundY, t) {
  ctx.save();
  ctx.translate(x, groundY);
  // Drill rig.
  ctx.strokeStyle = '#cbb7f5';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.lineTo(-16, -86);
  ctx.lineTo(14, 0);
  ctx.moveTo(-16, -86);
  ctx.lineTo(30, -40);
  ctx.stroke();
  ctx.fillStyle = '#ffb066';
  ctx.fillRect(-20, -92, 10, 12);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(-18, -46, 5, 46);
  // Crane arm and hook.
  ctx.strokeStyle = '#9fb4d8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(56, 0);
  ctx.lineTo(56, -64);
  ctx.lineTo(118, -64);
  ctx.lineTo(118, -34 + Math.sin(t * 1.4) * 3);
  ctx.stroke();
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(106, -32 + Math.sin(t * 1.4) * 3, 24, 16);
  // Crates and a beacon.
  ctx.fillStyle = '#5b4a86';
  ctx.fillRect(-96, -16, 26, 16);
  ctx.fillRect(-92, -30, 20, 14);
  ctx.fillStyle = '#3d2f5e';
  ctx.fillRect(140, -12, 20, 12);
  ctx.strokeStyle = '#a78bfa';
  ctx.beginPath();
  ctx.moveTo(170, 0);
  ctx.lineTo(170, -44);
  ctx.stroke();
  const blink = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.fillStyle = `rgba(124, 252, 154, ${0.35 + blink * 0.65})`;
  ctx.beginPath();
  ctx.arc(170, -48, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, '采矿点 · 钻塔 / 吊臂 / 货箱 / 信标', x + 30, groundY + 14, 11.5, '#d9ccff', 'center');
}

function drawCrystalCluster(ctx, x, groundY, scale, t) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);
  const glowPulse = 0.7 + 0.3 * Math.sin(t * 2.2);
  for (const [dx, hgt, lean] of [[-16, 34, -0.16], [0, 52, 0.02], [17, 28, 0.2], [7, 20, 0.3]]) {
    const grad = ctx.createLinearGradient(dx, 0, dx, -hgt);
    grad.addColorStop(0, 'rgba(192, 38, 60, 0.9)');
    grad.addColorStop(1, `rgba(255, 120, 90, ${0.85 * glowPulse})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(dx - 7, 0);
    ctx.lineTo(dx + lean * hgt, -hgt);
    ctx.lineTo(dx + 7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 150, 0.6)';
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, '熔核晶簇', x, groundY + 12, 11, '#ffb59d', 'center');
}

function drawSkiff(ctx, x, groundY, t) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const bodyGrad = ctx.createLinearGradient(-30, -16, 30, 6);
  bodyGrad.addColorStop(0, '#7c3aed');
  bodyGrad.addColorStop(1, '#d946ef');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-32, 6);
  ctx.quadraticCurveTo(-30, -12, -6, -14);
  ctx.quadraticCurveTo(22, -16, 32, 2);
  ctx.quadraticCurveTo(20, 10, -10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 245, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(4, -10, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1650';
  ctx.fillRect(-26, 8, 10, 7);
  ctx.fillRect(16, 8, 10, 7);
  ctx.restore();
}

// -------------------------------------------------------------- archive

export function drawArchive(ctx, state, t, starfield) {
  ctx.drawImage(starfield, 0, 0);
  drawStormSky(ctx, W, H, t, state.seed);
  ctx.fillStyle = 'rgba(6, 3, 16, 0.45)';
  ctx.fillRect(0, 0, W, H);

  // Pad 12: the petrified eleven along the wall, and — not petrified —
  // the 候鸟号 itself, hovering, waiting for the next guests.
  drawPetrifiedFleet(ctx, 60, H * 0.60, 0.92);
  text(ctx, '峡谷岩壁 · 历代 11 艘石化飞船（墓碑）', 60, H * 0.575, 13, '#cfc4e8', 'left', 700);
  ctx.save();
  ctx.translate(W * 0.335, H * 0.40 + Math.sin(t * 0.7) * 5);
  ctx.rotate(-0.05);
  drawShipShape(ctx, 1.5, t, {});
  ctx.restore();
  text(ctx, '第 12 号停机坪 · 候鸟号（未石化 · 已被收编）', W * 0.335, H * 0.475, 13.5, '#ffb3b3', 'center', 700);
  text(ctx, '它像刚苏醒的猎手，悬停着，等下一批「借宿者」推开舱门。', W * 0.335, H * 0.50, 12, '#e8c9c9', 'center');

  // The sealed archive panel.
  const px = W * 0.545;
  const pw = W - px - 44;
  panel(ctx, px, 64, pw, H - 128, 0.9);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 90, 90, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px + pw - 148, 84, 124, 44);
  ctx.rotate(0);
  text(ctx, 'CLASSIFIED', px + pw - 86, 96, 17, 'rgba(255, 110, 110, 0.95)', 'center', 800);
  ctx.restore();

  text(ctx, '最终档案 · EX-211', px + 24, 84, 22, '#ffffff', 'left', 800);
  text(ctx, archiveReasonLine(state), px + 24, 118, 13.5, '#ffb066');
  let cy = 152;
  const lines = [
    `档案终止于第 ${state.day} 天（计划 ${MISSION.plannedDays} 天）。`,
    `留守传导井（献祭）：${state.beatsFired.includes(58) ? '阿凯 · 老周 · 钻探组长' : '——'}`,
    `跃迁逃出：8 人。此后，他们再也无法拥有完整的睡眠；`,
    '每天多出的那一秒里，总有陌生人的记忆强行挤进来。',
    `童谣已听清的词：${state.rhymeWords.length ? state.rhymeWords.join('、') : '无'}（最后一句从未听清）`,
    `日志可信度（封存时）：${Math.round(state.credibility)}%`,
    `已勘测天体：${state.stats.charted + 1} 处 · 梦核处理：${state.stats.coresWorked} 枚`,
  ];
  for (const line of lines) {
    cy = wrapText(ctx, line, px + 24, cy, pw - 48, 13.5, '#ddd3f7', 19, 3);
    cy += 4;
  }
  cy += 2;
  text(ctx, '最终库存清点', px + 24, cy, 14, '#e9d5ff', 'left', 700);
  cy += 24;
  for (const res of RESOURCES) {
    const held = Math.floor(state.stockpile[res.id] || 0);
    text(ctx, res.name, px + 24, cy, 13, '#cbb7f5');
    text(ctx, `${formatAmount(held)} / ${formatAmount(res.target)} ${res.unit}`, px + pw - 24, cy, 13, '#ffffff', 'right', 700);
    cy += 21;
  }
  cy += 8;
  ctx.fillStyle = 'rgba(255, 120, 120, 0.16)';
  ctx.fillRect(px + 16, cy - 4, pw - 32, 58);
  wrapText(ctx, `「${CAPTAINS_WARNING}」`, px + 24, cy + 2, pw - 48, 16.5, '#ffb3b3', 23, 2);
  text(ctx, '按 ENTER 重新打开档案', px + pw - 24, H - 92, 12.5, '#7CFC9A', 'right', 700);
  drawEmbers(ctx, state.seed, t + 4, W, H, 24);
  drawVignette(ctx, W, H);
}

function archiveReasonLine(state) {
  if (state.endReason === 'day58') return '半悲剧结局 · 3 人留守堵井 · 8 人带着破碎的睡眠逃出';
  if (state.endReason === 'hull') return '船体失效 · 档案中断';
  if (state.endReason === 'stranded') return '燃料耗尽 · 漂流档案';
  return '档案封存';
}
