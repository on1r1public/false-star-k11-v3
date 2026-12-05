// shots.js — staged states for the four screenshots, and the surface
// spot layout shared with the live game.  A staged state is an ordinary
// expedition driven through the real simulation functions (survey,
// collect, work, advance) and then framed: the screenshots are renders of
// this game's own code, never composites.

import {
  createExpedition,
  advanceTime,
  surveyAt,
  collectAt,
  workAnomaly,
} from './world.js';
import { RESOURCES } from './story.js';

export const SHOT_SEED = 20261204;

export const SHOT_NAMES = ['cover', 'surface', 'chart', 'archive'];

/** Surface mining spots for K-11's canyon, one per resource still held. */
export function buildSurfaceSpots(state) {
  const home = state.sector.worlds[0];
  const spots = [];
  const labels = {
    core: '熔核晶簇',
    silver: '雷暴银脉',
    iron: '星骸铁层',
    ice: '等离子冰窖',
    dust: '梦尘沉积',
  };
  let i = 0;
  for (const res of RESOURCES) {
    if (res.id === 'sand') continue;
    if ((home.deposits[res.id] || 0) <= 0) continue;
    spots.push({
      resourceId: res.id,
      label: labels[res.id] || res.name,
      x: 625 + i * 148,
    });
    i += 1;
  }
  return spots;
}

function stageProgress(state, { chartCount, collectRounds, cores }) {
  const worlds = state.sector.worlds;
  for (let i = 1; i <= chartCount && i < worlds.length; i += 1) {
    const world = worlds[i];
    state.ship.x = world.x + world.radius + 90;
    state.ship.y = world.y;
    surveyAt(state);
  }
  for (let round = 0; round < collectRounds; round += 1) {
    for (let i = 0; i < worlds.length; i += 1) {
      const world = worlds[i];
      if (!world.charted) continue;
      state.ship.x = world.x + world.radius + 80;
      state.ship.y = world.y;
      collectAt(state);
    }
    advanceTime(state, 1);
  }
  let worked = 0;
  for (const anomaly of state.sector.anomalies) {
    if (worked >= cores) break;
    if (anomaly.type !== 'core') continue;
    state.ship.x = anomaly.x + 40;
    state.ship.y = anomaly.y;
    workAnomaly(state);
    worked += 1;
  }
}

export function buildShotState(name) {
  const state = createExpedition(SHOT_SEED);
  if (name === 'cover') {
    state.mode = 'cover';
    return { state };
  }
  if (name === 'surface') {
    stageProgress(state, { chartCount: 3, collectRounds: 2, cores: 0 });
    advanceTime(state, Math.max(0, 11 - state.dayFloat));
    state.mode = 'surface';
    const surface = { skiffX: 745, spots: buildSurfaceSpots(state) };
    return { state, surface };
  }
  if (name === 'chart') {
    stageProgress(state, { chartCount: 6, collectRounds: 4, cores: 1 });
    advanceTime(state, Math.max(0, 32 - state.dayFloat));
    // Frame the ship mid-sector, en route, with a course set to a core.
    const core = state.sector.anomalies.find((a) => a.type === 'core' && !a.worked);
    const home = state.sector.worlds[0];
    state.ship.x = home.x + 900;
    state.ship.y = home.y - 700;
    state.ship.angle = -0.5;
    if (core) state.course = { x: core.x, y: core.y };
    state.mode = 'chart';
    return { state };
  }
  // archive: fly the whole arc across the day-58 line so the finale
  // beat fires and seals the archive itself.
  stageProgress(state, { chartCount: 9, collectRounds: 8, cores: 3 });
  advanceTime(state, Math.max(0, 58.05 - state.dayFloat));
  state.mode = 'archive';
  return { state };
}
