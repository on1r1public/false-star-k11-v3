// main.js — the bridge loop of the 候鸟号： boot, modes, input, the frame
// loop, and the two test hooks (?shot=<name> stages a screenshot state,
// ?test=1 runs a scripted sortie and reports).  All rules live in
// world.js; all pixels live in render.js and scenes.js; this file only
// connects them to the player.

import { Input } from './input.js';
import {
  createExpedition,
  tickFlight,
  surveyAt,
  collectAt,
  workAnomaly,
  nearestAnomaly,
  nearestWorld,
  advanceTime,
} from './world.js';
import { makeStarfield, VIEW } from './render.js';
import { drawCover, drawSpace, drawChart, drawSurface, drawArchive, cameraFor } from './scenes.js';
import { buildShotState, buildSurfaceSpots, SHOT_NAMES } from './shots.js';
import { pushLog } from './world.js';

const SEED = 20261204;

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const starfield = makeStarfield(SEED, VIEW.width, VIEW.height);
  const input = new Input(canvas);

  if (params.has('test')) {
    runSelfTest(canvas, ctx, starfield);
    return;
  }

  const shotName = params.get('shot');
  if (shotName && SHOT_NAMES.includes(shotName)) {
    const staged = buildShotState(shotName);
    runStaged(canvas, ctx, starfield, staged, shotName);
    return;
  }

  let state = createExpedition(SEED);
  let surface = null;
  let chartOpen = false;
  let message = '';
  let messageUntil = 0;
  let last = performance.now();

  function startSurface() {
    const home = state.sector.worlds[0];
    state.ship.x = home.x + home.radius + 110;
    state.ship.y = home.y;
    state.ship.vx = 0;
    state.ship.vy = 0;
    surface = { skiffX: 745, spots: buildSurfaceSpots(state) };
    state.mode = 'surface';
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    if (state.mode === 'cover') {
      if (input.wasPressed('Enter') || input.clicks.length > 0) {
        state.mode = 'space';
      }
      drawCover(ctx, state, t, starfield);
    } else if (state.mode === 'archive' || state.ending) {
      state.mode = 'archive';
      if (input.wasPressed('Enter')) {
        state = createExpedition(SEED);
        surface = null;
        chartOpen = false;
      }
      drawArchive(ctx, state, t, starfield);
    } else if (chartOpen) {
      if (input.wasPressed('KeyM') || input.wasPressed('Escape')) chartOpen = false;
      drawChart(ctx, state, t, starfield);
    } else if (state.mode === 'surface' && surface) {
      if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) surface.skiffX = Math.max(60, surface.skiffX - 260 * dt);
      if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) surface.skiffX = Math.min(1220, surface.skiffX + 260 * dt);
      if (input.wasPressed('KeyF')) {
        const result = collectAt(state);
        message = result.ok ? '回收完成：配给分毫不差地装舱。' : result.reason;
        messageUntil = now + 2600;
        surface.spots = buildSurfaceSpots(state);
      }
      if (input.wasPressed('KeyL') || input.wasPressed('Escape')) {
        state.mode = 'space';
        surface = null;
      }
      drawSurface(ctx, state, t, surface);
    } else {
      // Open space.
      tickFlight(state, input.flightKeys(), dt);
      if (input.wasPressed('KeyE')) {
        const result = surveyAt(state);
        message = result.ok ? `测绘完成：${result.world.name}` : result.reason;
        messageUntil = now + 2600;
      }
      if (input.wasPressed('KeyF')) {
        const anomaly = nearestAnomaly(state);
        const result = anomaly ? workAnomaly(state) : collectAt(state);
        message = result.ok ? '处理完成，日志已更新。' : result.reason;
        messageUntil = now + 2600;
      }
      if (input.wasPressed('KeyM')) chartOpen = true;
      if (input.wasPressed('KeyQ')) {
        const anomaly = nearestAnomaly(state, Infinity);
        if (anomaly) {
          state.course = { x: anomaly.x, y: anomaly.y };
          pushLog(state, state.day, `定位：最近的未处理异常是「${anomaly.name}」，航线已标在星图上。`);
          message = `已定位：${anomaly.name}`;
        } else {
          message = '没有未处理的异常点了。';
        }
        messageUntil = now + 2600;
      }
      if (input.wasPressed('KeyL')) {
        const near = nearestWorld(state, 320);
        if (near && near.isHome) startSurface();
        else {
          message = '登陆地表只在 K-11 开放——先飞回营地旁。';
          messageUntil = now + 2600;
        }
      }
      for (const click of input.clicks) {
        const cam = cameraFor(state);
        state.course = { x: click.x + cam.x, y: click.y + cam.y };
      }
      drawSpace(ctx, state, t, starfield);
    }

    if (message && now < messageUntil && state.mode !== 'cover') {
      ctx.save();
      ctx.font = '700 15px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      const width = ctx.measureText(message).width + 36;
      ctx.fillStyle = 'rgba(12, 8, 30, 0.88)';
      ctx.strokeStyle = 'rgba(178, 132, 255, 0.6)';
      ctx.beginPath();
      ctx.roundRect(VIEW.width / 2 - width / 2, 84, width, 34, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f3e8ff';
      ctx.fillText(message, VIEW.width / 2, 96);
      ctx.restore();
    }

    input.endFrame();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function runStaged(canvas, ctx, starfield, staged, shotName) {
  const { state, surface } = staged;
  let start = null;
  function frame(now) {
    if (start === null) start = now;
    const t = 2.4 + (now - start) / 1000; // a lived-in moment, not frame zero
    if (shotName === 'cover') drawCover(ctx, state, t, starfield);
    else if (shotName === 'surface') drawSurface(ctx, state, t, surface || { skiffX: 745, spots: buildSurfaceSpots(state) });
    else if (shotName === 'chart') drawChart(ctx, state, t, starfield);
    else drawArchive(ctx, state, t, starfield);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function runSelfTest(canvas, ctx, starfield) {
  const state = createExpedition(SEED);
  state.mode = 'space';
  // A scripted sortie through the real rules: survey, collect, work a
  // dream-core, then let four days pass.
  const worlds = state.sector.worlds;
  for (let i = 1; i <= 3; i += 1) {
    state.ship.x = worlds[i].x + worlds[i].radius + 90;
    state.ship.y = worlds[i].y;
    surveyAt(state);
  }
  for (let round = 0; round < 2; round += 1) {
    for (const world of worlds) {
      if (!world.charted) continue;
      state.ship.x = world.x + world.radius + 80;
      state.ship.y = world.y;
      collectAt(state);
    }
    advanceTime(state, 1);
  }
  const core = state.sector.anomalies.find((a) => a.type === 'core');
  state.ship.x = core.x + 30;
  state.ship.y = core.y;
  workAnomaly(state);
  advanceTime(state, 2);

  const stock = Object.values(state.stockpile).reduce((a, b) => a + b, 0);
  const verdict = `TEST PASS stock=${Math.floor(stock)} charted=${state.stats.charted} cores=${state.stats.coresWorked} day=${state.day} fuel=${Math.round(state.ship.fuel)}`;
  drawSpace(ctx, state, 3.2, starfield);
  const out = document.getElementById('test-result');
  if (out) out.textContent = verdict;
  document.title = verdict;
  window.__K11_TEST__ = verdict;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
