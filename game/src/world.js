// world.js — the EX-211 simulation: sector generation, flight, survey,
// mining under the planet's ration, the stolen second, log corruption and
// the day-by-day story beats.  This module is pure: no DOM, no canvas, no
// clock of its own.  The renderer only reads it; the tests drive it
// directly, exactly as the player does through main.js.

import { createRng, deriveSeed, clamp, distance } from './random.js';
import {
  MISSION,
  RESOURCES,
  resourceById,
  beatForDay,
  CREDIBILITY_STEPS,
  CREW_STAYING,
  CREW_ESCAPING,
} from './story.js';

export const SECTOR = { width: 6400, height: 4800 };
export const DAY_SECONDS = 22; // one mission day of open flight
export const CHART_COST_DAYS = 0.5; // surveying a world eats half a day
export const SURVEY_RANGE = 260;
export const COLLECT_RANGE = 240;
export const REFUEL_RANGE = 300;

// The planet hands out a fixed ration per resource per day, however many
// crew go down the shaft.  From day 40 it halves: it is in pain.
export const RATION = { core: 300, silver: 90, iron: 600, ice: 1400, dust: 20 };
export const SAND_PER_CORE = 13; // a worked dream-core seals 13 loose seconds

const WORLD_KINDS = [
  { kind: 'lava', label: '熔岩行星' },
  { kind: 'storm', label: '雷暴行星' },
  { kind: 'ice', label: '等离子冰原' },
  { kind: 'ruin', label: '残骸带' },
  { kind: 'gas', label: '气态巨行星' },
  { kind: 'barren', label: '荒漠行星' },
  { kind: 'crystal', label: '晶体行星' },
];

// ---------------------------------------------------------------- sector

function splitIntoParts(rng, total, parts) {
  // Split an integer total into `parts` positive integer chunks whose sum
  // is exactly the total: draw weights, scale, then repair the rounding
  // drift on the largest chunk.
  const weights = [];
  let weightSum = 0;
  for (let i = 0; i < parts; i += 1) {
    const w = 0.45 + rng.nextFloat();
    weights.push(w);
    weightSum += w;
  }
  const chunks = weights.map((w) => Math.max(1, Math.round((w / weightSum) * total)));
  let drift = total - chunks.reduce((a, b) => a + b, 0);
  let largest = 0;
  for (let i = 1; i < chunks.length; i += 1) if (chunks[i] > chunks[largest]) largest = i;
  chunks[largest] += drift;
  return chunks;
}

export function generateSector(seed) {
  const rng = createRng(deriveSeed(seed, 'sector'));
  const worlds = [];
  const stars = [];

  // Eight suns to skim for fuel, spread on a jittered grid.
  for (let gx = 0; gx < 4; gx += 1) {
    for (let gy = 0; gy < 2; gy += 1) {
      stars.push({
        id: `star-${gx}-${gy}`,
        x: 500 + gx * 1750 + rng.range(-260, 260),
        y: 520 + gy * 2600 + rng.range(-320, 320),
        radius: rng.range(46, 74),
        heat: rng.range(0.7, 1.3),
      });
    }
  }

  // K-11 sits near the camp end of the sector: home, and the whole story.
  const home = {
    id: 'k11',
    name: 'K-11',
    kind: 'lava',
    label: '伪星 · 远古方舟',
    x: 780,
    y: 3560,
    radius: 64,
    isHome: true,
    deposits: {},
    charted: true,
    surveyedKm2: 0,
  };
  worlds.push(home);

  // Thirteen survey worlds on a loose ring so routes are real decisions.
  const depositPlan = buildDepositPlan(rng);
  for (let i = 0; i < 13; i += 1) {
    const angle = (i / 13) * Math.PI * 2 + rng.range(-0.14, 0.14);
    const ring = rng.range(1500, 2650);
    const kindInfo = WORLD_KINDS[i % WORLD_KINDS.length];
    const world = {
      id: `world-${i + 1}`,
      name: `${kindInfo.label} ${i + 1}`,
      kind: kindInfo.kind,
      label: kindInfo.label,
      x: clamp(3200 + Math.cos(angle) * ring, 240, SECTOR.width - 240),
      y: clamp(2400 + Math.sin(angle) * ring * 0.78, 240, SECTOR.height - 240),
      radius: rng.range(30, 58),
      isHome: false,
      deposits: depositPlan[i] || {},
      charted: false,
      surveyedKm2: 0,
    };
    worlds.push(world);
  }
  // The home world's canyon holds the first rich veins, as the log intends.
  Object.assign(home.deposits, depositPlan[13]);

  const anomalies = [];
  const anomalyRng = createRng(deriveSeed(seed, 'anomalies'));
  const anomalyKinds = [
    { type: 'core', name: '梦核', count: 3 },
    { type: 'wreck', name: '停机坪残骸', count: 2 },
    { type: 'echo', name: '回声点', count: 2 },
    { type: 'projection', name: '白色投影', count: 1 },
  ];
  for (const spec of anomalyKinds) {
    for (let i = 0; i < spec.count; i += 1) {
      anomalies.push({
        id: `${spec.type}-${i + 1}`,
        type: spec.type,
        name: `${spec.name} ${i + 1}`,
        x: anomalyRng.range(500, SECTOR.width - 500),
        y: anomalyRng.range(420, SECTOR.height - 420),
        worked: false,
        revealed: true,
      });
    }
  }
  // The ark core sleeps under the canyon until day 47.
  anomalies.push({
    id: 'ark-core',
    type: 'ark',
    name: '方舟中枢',
    x: home.x + 420,
    y: home.y - 260,
    worked: false,
    revealed: false,
  });

  return { worlds, stars, anomalies, seed };
}

function buildDepositPlan(rng) {
  // Fourteen mining worlds (13 survey + home) share the five mined
  // resources; every target total is handed out exactly, no rounding loss.
  const plan = Array.from({ length: 14 }, () => ({}));
  for (const resource of RESOURCES) {
    if (resource.id === 'sand') continue; // sand is never mined
    const parts = resource.id === 'dust' ? 8 : 14;
    const chunks = splitIntoParts(rng, resource.target, parts);
    chunks.forEach((amount, i) => {
      const slot = plan[i % plan.length];
      slot[resource.id] = (slot[resource.id] || 0) + amount;
    });
  }
  return plan;
}

export function sectorTotals(sector) {
  const totals = {};
  for (const resource of RESOURCES) totals[resource.id] = 0;
  for (const world of sector.worlds) {
    for (const [id, amount] of Object.entries(world.deposits)) {
      totals[id] = (totals[id] || 0) + amount;
    }
  }
  totals.sand = SAND_PER_CORE * 3 + (MISSION.finalDay - 1); // cores + daily seconds
  return totals;
}

// ---------------------------------------------------------------- state

export function createExpedition(seed) {
  const sector = generateSector(seed);
  const home = sector.worlds[0];
  const state = {
    seed,
    sector,
    mode: 'cover', // cover | space | surface | archive
    ship: {
      x: home.x + 190,
      y: home.y - 120,
      vx: 0,
      vy: 0,
      angle: -0.6,
      fuel: 100,
      hull: 100,
      thrusting: false,
    },
    camp: { x: home.x, y: home.y },
    dayFloat: 1,
    day: 1,
    clockGlitch: false,
    stockpile: { core: 0, silver: 0, iron: 0, ice: 0, dust: 0, sand: 0 },
    collectedToday: {},
    pendingReplenish: {},
    rationHalved: false,
    stoppage: false,
    arkOpen: false,
    footprintsSeen: false,
    visitorRegistered: false,
    rhymeWords: [],
    credibility: 100,
    credibilityStep: 0,
    log: [],
    beatsFired: [],
    course: null,
    nearestAnomalyId: null,
    ending: null,
    endReason: '',
    fuelDrySeconds: 0,
    stats: { charted: 0, coresWorked: 0, distanceFlown: 0, sitesWorked: 0 },
  };
  pushLog(state, 1, `任务 ${MISSION.code} 开始：${MISSION.shipName} 携 ${MISSION.crewSize} 名队员勘探 ${MISSION.planetName}，计划 ${MISSION.plannedDays} 天。`);
  applyBeat(state, 1);
  return state;
}

export function pushLog(state, day, text) {
  state.log.push({ day, text, corrupted: false });
  if (state.log.length > 220) state.log.splice(0, state.log.length - 220);
}

function applyBeat(state, day) {
  const beat = beatForDay(day);
  if (!beat || state.beatsFired.includes(day)) return;
  state.beatsFired.push(day);
  for (const line of beat.log) pushLog(state, day, line);
  switch (beat.effect) {
    case 'rhymeFirstWord':
      if (!state.rhymeWords.includes('醒')) state.rhymeWords.push('醒');
      break;
    case 'extraSecond':
      state.clockGlitch = true;
      break;
    case 'rhymeSecondLine':
      break;
    case 'sharedDream':
      damageCredibility(state, 6, '同梦之后，日志里多了十一份笔迹相同的梦境记录。');
      break;
    case 'footprints':
      state.footprintsSeen = true;
      state.visitorRegistered = true;
      break;
    case 'truthOfDreams':
      state.rationHalved = true;
      break;
    case 'stoppage':
      state.stoppage = true;
      break;
    case 'arkCore': {
      state.arkOpen = true;
      const ark = state.sector.anomalies.find((a) => a.type === 'ark');
      if (ark) ark.revealed = true;
      break;
    }
    case 'ownVoices':
      if (!state.rhymeWords.includes('走')) state.rhymeWords.push('走');
      damageCredibility(state, 8, '通讯记录里出现了十一段以我们自己的声音录下的「一切顺利」。');
      break;
    case 'finale':
      finishArchive(state, 'day58');
      break;
    default:
      break;
  }
}

// ---------------------------------------------------------------- time

export function advanceTime(state, days) {
  if (state.ending) return;
  const before = Math.floor(state.dayFloat);
  state.dayFloat += days;
  const after = Math.floor(state.dayFloat);
  for (let d = before + 1; d <= after; d += 1) {
    state.day = d;
    startDay(state, d);
    if (state.ending) return;
  }
  state.day = Math.min(after, MISSION.finalDay);
}

function startDay(state, day) {
  // The planet quietly returns whatever was thrown into the lava river.
  for (const [id, amount] of Object.entries(state.pendingReplenish)) {
    if (amount > 0) {
      state.stockpile[id] = (state.stockpile[id] || 0) + amount;
      const res = resourceById(id);
      pushLog(state, day, `清点：${res ? res.name : id} 恢复了 ${amount}${res ? res.unit : ''}。总量一克不少——它在强制补齐。`);
    }
  }
  state.pendingReplenish = {};
  state.collectedToday = {};
  // Each midnight seals one stolen second into a grain of retro-sand.
  if (day > 1 && day <= MISSION.finalDay) {
    state.stockpile.sand += 1;
  }
  applyBeat(state, day);
  refreshCredibility(state);
}

// ---------------------------------------------------------------- flight

export function tickFlight(state, input, dt) {
  if (state.ending || state.mode === 'archive') return;
  const ship = state.ship;
  const turn = 2.4 * dt;
  if (input.left) ship.angle -= turn;
  if (input.right) ship.angle += turn;
  ship.thrusting = Boolean(input.up && ship.fuel > 0);
  if (ship.thrusting) {
    const accel = 210;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - dt * 2.1);
  }
  if (input.down && ship.fuel > 0) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
    ship.fuel = Math.max(0, ship.fuel - dt * 0.7);
  }
  // Gentle drag so the ship is flyable without constant correction.
  ship.vx *= Math.max(0, 1 - 0.12 * dt);
  ship.vy *= Math.max(0, 1 - 0.12 * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 340;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 30, SECTOR.width - 30);
  ship.y = clamp(ship.y + ship.vy * dt, 30, SECTOR.height - 30);
  state.stats.distanceFlown += speed * dt;

  // Star-skimming and gas giants top the tanks up; camp repairs the hull.
  for (const star of state.sector.stars) {
    if (distance(ship, star) < star.radius + REFUEL_RANGE * 0.45) {
      ship.fuel = Math.min(100, ship.fuel + dt * 9 * star.heat);
    }
  }
  for (const world of state.sector.worlds) {
    if (world.kind === 'gas' && distance(ship, world) < world.radius + 90) {
      ship.fuel = Math.min(100, ship.fuel + dt * 6);
    }
    if (distance(ship, world) < world.radius + 26 && speed > 150) {
      ship.hull = Math.max(0, ship.hull - dt * 9);
      if (ship.hull <= 0) {
        finishArchive(state, 'hull');
        return;
      }
    }
  }
  if (distance(ship, state.camp) < 190) {
    ship.hull = Math.min(100, ship.hull + dt * 5);
    ship.fuel = Math.min(100, ship.fuel + dt * 4);
  }

  if (ship.fuel <= 0) {
    state.fuelDrySeconds += dt;
    if (state.fuelDrySeconds > 12) {
      finishArchive(state, 'stranded');
      return;
    }
  } else {
    state.fuelDrySeconds = 0;
  }

  advanceTime(state, dt / DAY_SECONDS);
}

// ---------------------------------------------------------------- actions

export function nearestWorld(state, maxRange = SURVEY_RANGE) {
  let best = null;
  let bestDist = Infinity;
  for (const world of state.sector.worlds) {
    const d = distance(state.ship, world);
    if (d < bestDist) {
      best = world;
      bestDist = d;
    }
  }
  return bestDist <= maxRange + (best ? best.radius : 0) ? best : null;
}

export function surveyAt(state) {
  const world = nearestWorld(state);
  if (!world) return { ok: false, reason: '附近没有可勘测的天体。' };
  if (world.charted) return { ok: false, reason: `${world.name} 已经测绘过了。` };
  world.charted = true;
  world.surveyedKm2 = Math.round((world.radius * world.radius) / 2.2);
  state.stats.charted += 1;
  advanceTime(state, CHART_COST_DAYS);
  pushLog(state, state.day, `勘测完成：${world.name}，已登记矿点与地貌。测绘面积 ${world.surveyedKm2} km²。`);
  return { ok: true, world };
}

export function rationLeft(state, resourceId) {
  const base = RATION[resourceId];
  if (!base) return Infinity;
  const cap = state.rationHalved ? Math.floor(base / 2) : base;
  const used = state.collectedToday[resourceId] || 0;
  return Math.max(0, cap - used);
}

export function collectAt(state) {
  if (state.stoppage && state.day < MISSION.finalDay) {
    pushLog(state, state.day, '停工令生效：所有采集被拒绝。峡谷里的石化舰队看着我们。');
    return { ok: false, reason: '全面停工中——第 41 天起，采集被拒绝。' };
  }
  const world = nearestWorld(state, COLLECT_RANGE);
  if (!world) return { ok: false, reason: '附近没有矿点。' };
  if (!world.charted) return { ok: false, reason: '先测绘（E），再采集。' };
  const haul = {};
  for (const [id, amount] of Object.entries(world.deposits)) {
    if (amount <= 0) continue;
    const take = Math.min(amount, rationLeft(state, id));
    if (take > 0) {
      haul[id] = take;
      world.deposits[id] = amount - take;
      state.stockpile[id] = (state.stockpile[id] || 0) + take;
      state.collectedToday[id] = (state.collectedToday[id] || 0) + take;
    }
  }
  const kinds = Object.keys(haul);
  if (kinds.length === 0) {
    return { ok: false, reason: '今日配给已领满——无论派多少人下井，分量都不会变。' };
  }
  state.stats.sitesWorked += 1;
  const summary = kinds
    .map((id) => `${resourceById(id).name} ${haul[id]}${resourceById(id).unit}`)
    .join(' · ');
  pushLog(state, state.day, `回收（${world.name}）：${summary}。配给分毫不差。`);
  refreshCredibility(state);
  return { ok: true, haul, world };
}

export function nearestAnomaly(state, maxRange = COLLECT_RANGE) {
  let best = null;
  let bestDist = Infinity;
  for (const anomaly of state.sector.anomalies) {
    if (anomaly.worked || !anomaly.revealed) continue;
    const d = distance(state.ship, anomaly);
    if (d < bestDist) {
      best = anomaly;
      bestDist = d;
    }
  }
  state.nearestAnomalyId = best && bestDist <= maxRange ? best.id : null;
  return state.nearestAnomalyId ? best : null;
}

export function workAnomaly(state) {
  const anomaly = nearestAnomaly(state);
  if (!anomaly) return { ok: false, reason: '附近没有可处理的异常点。按 Q 定位最近的一个。' };
  anomaly.worked = true;
  state.stats.sitesWorked += 1;
  if (anomaly.type === 'core') {
    state.stats.coresWorked += 1;
    state.stockpile.sand += SAND_PER_CORE;
    pushLog(state, state.day, `梦核处理完毕：封存逆时砂 ${SAND_PER_CORE} 粒。梦里那间白房间，又清楚了一面墙。`);
    damageCredibility(state, 4, '处理梦核后，日志的页码自己重排了一次。');
  } else if (anomaly.type === 'wreck') {
    pushLog(state, state.day, '停机坪残骸：船体与岩壁长在了一起。它的日志同样止于第 58 天，最后一页只有一句话。');
  } else if (anomaly.type === 'echo') {
    pushLog(state, state.day, '回声点：监听阵列录下我们自己的引擎声——时间戳在三天之后。');
  } else if (anomaly.type === 'projection') {
    pushLog(state, state.day, '白色投影：无窗城市的街景在峡谷雾里立了整整一分钟，然后像退潮一样收回地底。');
  } else if (anomaly.type === 'ark') {
    pushLog(state, state.day, '方舟中枢：十一位历代船长的档案都在这里。我们读到了自己的第 58 天——和他们的一模一样。');
    damageCredibility(state, 5, '中枢档案证实：这本日志的后半本，早在我们着陆之前就写好了。');
  }
  refreshCredibility(state);
  return { ok: true, anomaly };
}

/** Throw cargo into the lava river.  Tomorrow it will all be back. */
export function discardStock(state, resourceId, amount) {
  const held = state.stockpile[resourceId] || 0;
  const thrown = Math.min(held, Math.max(0, Math.floor(amount)));
  if (thrown <= 0) return { ok: false, reason: '货舱里没有可丢弃的存量。' };
  state.stockpile[resourceId] = held - thrown;
  state.pendingReplenish[resourceId] = (state.pendingReplenish[resourceId] || 0) + thrown;
  const res = resourceById(resourceId);
  pushLog(state, state.day, `将 ${res.name} ${thrown}${res.unit} 丢进岩浆河。河面连个漩涡都没有。`);
  return { ok: true, thrown };
}

// ---------------------------------------------------------------- the log

export function stockpileRatio(state) {
  let got = 0;
  let total = 0;
  for (const resource of RESOURCES) {
    if (resource.id === 'sand') continue;
    got += Math.min(state.stockpile[resource.id] || 0, resource.target);
    total += resource.target;
  }
  return total === 0 ? 0 : got / total;
}

function refreshCredibility(state) {
  const ratio = stockpileRatio(state);
  let step = 0;
  for (let i = 0; i < CREDIBILITY_STEPS.length; i += 1) {
    if (ratio >= CREDIBILITY_STEPS[i].ratio) step = i;
  }
  if (step > state.credibilityStep) {
    state.credibilityStep = step;
    state.credibility = CREDIBILITY_STEPS[step].value;
    corruptOnePage(state);
    pushLog(state, state.day, CREDIBILITY_STEPS[step].note);
  }
}

function damageCredibility(state, amount, note) {
  state.credibility = Math.max(5, state.credibility - amount);
  if (note) pushLog(state, state.day, note);
}

const GARBLE_CHARS = ['▓', '▒', '—', '…', '它', '梦', '醒'];

export function garbleText(text, seed) {
  const rng = createRng(deriveSeed(seed, text.length));
  const chars = [...text];
  for (let i = 0; i < chars.length; i += 1) {
    if (rng.nextFloat() < 0.16 && chars[i] !== '。' && chars[i] !== '：') {
      chars[i] = GARBLE_CHARS[rng.int(0, GARBLE_CHARS.length - 1)];
    }
  }
  return chars.join('');
}

function corruptOnePage(state) {
  const candidates = state.log.filter((entry) => !entry.corrupted && entry.day < state.day);
  if (candidates.length === 0) return;
  const victim = candidates[Math.floor(candidates.length / 2)];
  victim.text = garbleText(victim.text, state.seed + victim.day * 131);
  victim.corrupted = true;
}

// ---------------------------------------------------------------- ending

export function finishArchive(state, reason) {
  if (state.ending) return;
  state.ending = reason;
  state.endReason = reason;
  state.mode = 'archive';
  if (reason === 'day58') {
    pushLog(state, MISSION.finalDay, '—— 本档案封存于第 58 天。后来的人：不要相信这本日志。它是我写的，但不是我。');
  } else if (reason === 'hull') {
    pushLog(state, state.day, '船体结构失效。档案在此中断——峡谷的岩壁上，会多出一艘船的轮廓。');
  } else if (reason === 'stranded') {
    pushLog(state, state.day, '燃料耗尽，漂流开始。监听阵列里，童谣还在唱。我们大概会成为下一本日志的背景。');
  }
}

export function archiveSummary(state) {
  return {
    reason: state.endReason,
    day: state.day,
    stockpile: { ...state.stockpile },
    credibility: state.credibility,
    charted: state.stats.charted,
    coresWorked: state.stats.coresWorked,
    staying: CREW_STAYING,
    escaping: CREW_ESCAPING,
    rhymeWords: [...state.rhymeWords],
  };
}
