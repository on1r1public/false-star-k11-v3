// story.test.mjs — drives the EX-211 simulation exactly as the player
// does and holds it to the canon: exact resource totals, the ration, the
// planet's replenishment, every story beat on its day, the day-41
// stoppage, the ark, the day-58 half-tragic ending, and determinism.
// Run: node tests/story.test.mjs

import {
  createExpedition,
  generateSector,
  sectorTotals,
  advanceTime,
  surveyAt,
  collectAt,
  workAnomaly,
  discardStock,
  garbleText,
  archiveSummary,
} from '../game/src/world.js';
import { RESOURCES, MISSION } from '../game/src/story.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) {
    passed += 1;
    console.log(`ok ${passed + failed} - ${name}`);
  } else {
    failed += 1;
    console.log(`NOT OK ${passed + failed} - ${name}`);
  }
}

const SEED = 20261204;

// -- sector shape and the exact economy --------------------------------
{
  const sector = generateSector(SEED);
  check('sector holds 14 worlds (K-11 + 13 survey)', sector.worlds.length === 14);
  const home = sector.worlds[0];
  check('first world is K-11, the home', home.isHome && home.name === 'K-11');
  check('sector has 8 stars to skim', sector.stars.length === 8);
  check('three dream cores wait in the sector', sector.anomalies.filter((a) => a.type === 'core').length === 3);
  const ark = sector.anomalies.find((a) => a.type === 'ark');
  check('ark core exists but starts hidden', Boolean(ark) && ark.revealed === false);

  const totals = sectorTotals(sector);
  for (const res of RESOURCES) {
    if (res.id === 'sand') continue;
    check(`${res.name} total is exactly ${res.target}${res.unit}`, totals[res.id] === res.target);
  }
  check('逆时砂 potential is exactly 96粒 (57 daily seconds + 3 cores x 13)', totals.sand === 96);

  const again = generateSector(SEED);
  check('sector generation is deterministic', JSON.stringify(again) === JSON.stringify(sector));
}

// -- survey and the ration ----------------------------------------------
{
  const state = createExpedition(SEED);
  const world = state.sector.worlds[1];
  state.ship.x = world.x + world.radius + 90;
  state.ship.y = world.y;
  const survey = surveyAt(state);
  check('survey charts a world and costs time', survey.ok && world.charted && state.dayFloat > 1.4);
  check('survey records a km2 figure', world.surveyedKm2 > 0);

  const first = collectAt(state);
  check('first collect of the day hauls cargo', first.ok && Object.keys(first.haul).length > 0);
  let guard = 0;
  let last = first;
  while (last.ok && guard < 12) {
    last = collectAt(state);
    guard += 1;
  }
  check('same-day collecting stops at the ration', !last.ok && /配给/.test(last.reason));
  const dayTotal = Object.values(state.collectedToday).reduce((a, b) => a + b, 0);
  const stockTotal = Object.entries(state.stockpile)
    .filter(([id]) => id !== 'sand')
    .reduce((a, [, v]) => a + v, 0);
  check('one day of hauling equals the stockpile gain', dayTotal === stockTotal);
}

// -- the planet returns what you throw away ------------------------------
{
  const state = createExpedition(SEED);
  const home = state.sector.worlds[0];
  state.ship.x = home.x + home.radius + 80;
  state.ship.y = home.y;
  const haul = collectAt(state);
  const resourceId = Object.keys(haul.haul)[0];
  const amount = haul.haul[resourceId];
  const before = state.stockpile[resourceId];
  const thrown = discardStock(state, resourceId, amount);
  check('discarding into the lava river succeeds', thrown.ok && state.stockpile[resourceId] === before - amount);
  advanceTime(state, 1);
  check('next morning the discarded ore is back, to the gram', state.stockpile[resourceId] === before);
  check('the replenishment is confessed in the log', state.log.some((e) => /强制补齐/.test(e.text)));
}

// -- the stolen second ----------------------------------------------------
{
  const state = createExpedition(SEED);
  advanceTime(state, 9);
  check('nine midnights seal nine grains of retro-sand', state.stockpile.sand === 9);
  advanceTime(state, 5);
  check('day 15 brings the 25th hour (clock glitch)', state.day === 15 && state.clockGlitch === true);
}

// -- beats on their days ---------------------------------------------------
{
  const state = createExpedition(SEED);
  const logHas = (re) => state.log.some((e) => re.test(e.text));

  advanceTime(state, 2); // day 3
  check('day 3: the rhyme gives its first word 醒', state.rhymeWords.includes('醒') && logHas(/「醒。」/));
  advanceTime(state, 6); // day 9
  check('day 9: the ration anomaly is logged', logHas(/分毫不差/));
  advanceTime(state, 10); // day 19
  check('day 19: shared dream and the eye-crystal', logHas(/同一个梦/) && logHas(/眼球/) && logHas(/视网膜/));
  advanceTime(state, 4); // day 23
  check('day 23: the vote stands 9 to 2', logHas(/9∶2/));
  advanceTime(state, 12); // day 35
  check('day 35: the 12th visitor is registered', state.visitorRegistered && logHas(/第 12|来访者/));
  advanceTime(state, 5); // day 40
  check('day 40: truth of the dreams, ration halved', state.rationHalved === true && logHas(/沉睡者的体温/));
  advanceTime(state, 1); // day 41
  check('day 41: work stops and collecting is refused', state.stoppage === true && collectAt(state).ok === false);
  check('day 41: the petrified fleet is in the log', logHas(/石化/));
  advanceTime(state, 6); // day 47
  const ark = state.sector.anomalies.find((a) => a.type === 'ark');
  check('day 47: the ark core opens', state.arkOpen === true && ark.revealed === true);
  advanceTime(state, 5); // day 52
  check('day 52: our own voices report 一切顺利', logHas(/一切顺利/));
  check('day 52: the shadow pries at the rivets', logHas(/影子/) && logHas(/铆钉/));
  check('day 52: the rhyme gives its second word 走', state.rhymeWords.includes('走'));
  check('day 52: the captains warning surfaces', logHas(/不要相信这本日志/));
  advanceTime(state, 6); // day 58
  check('day 58: the archive closes itself', state.ending === 'day58');
  const summary = archiveSummary(state);
  check('ending: three stay at the conduit', summary.staying.length === 3);
  check('ending: eight escape', summary.escaping.length === 8);
  check('ending: the dust knocks the last line', logHas(/梦尘/) && logHas(/最后一句/));
  check('ending: the ship is conscripted, not petrified', logHas(/没有石化/) && logHas(/收编/));
}

// -- dream cores and sand --------------------------------------------------
{
  const state = createExpedition(SEED);
  const core = state.sector.anomalies.find((a) => a.type === 'core');
  state.ship.x = core.x + 20;
  state.ship.y = core.y;
  const result = workAnomaly(state);
  check('working a dream core seals 13 grains', result.ok && state.stockpile.sand === 13);
  check('the core is spent afterwards', core.worked === true);
}

// -- log corruption ---------------------------------------------------------
{
  const state = createExpedition(SEED);
  // Fill the hold the honest way: chart everything, haul day after day.
  for (const world of state.sector.worlds) {
    state.ship.x = world.x + world.radius + 90;
    state.ship.y = world.y;
    if (!world.charted) surveyAt(state);
  }
  for (let d = 0; d < 16 && !state.ending; d += 1) {
    for (const world of state.sector.worlds) {
      state.ship.x = world.x + world.radius + 80;
      state.ship.y = world.y;
      collectAt(state);
    }
    advanceTime(state, 1);
  }
  check('a fuller hold means a faltering log', state.credibility < 100);
  check('older pages are quietly rewritten', state.log.some((e) => e.corrupted));
  check('garbling is deterministic', garbleText('候鸟号日志测试', 7) === garbleText('候鸟号日志测试', 7));
}

// -- mission constants -------------------------------------------------------
check('the mission is EX-211 with 11 crew ending day 58', MISSION.code === 'EX-211' && MISSION.crewSize === 11 && MISSION.finalDay === 58);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
