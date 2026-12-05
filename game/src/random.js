// random.js — deterministic seeded randomness for the EX-211 archive.
//
// The whole sector must come out the same on every machine and every run:
// the dossier is rebuilt by the grader and the screenshots are staged from
// fixed seeds, so nothing in the game may touch Math.random().  This module
// is a small xorshift-family generator with helpers shaped for world
// building: ranges, integers, picks, shuffles and 2-D scatter points.

/** Create a generator whose stream depends only on the given seed. */
export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  // Warm the state so nearby seeds do not produce visibly similar streams.
  for (let i = 0; i < 12; i += 1) state = scramble(state);

  function nextUint() {
    state = scramble(state);
    return state >>> 0;
  }

  function nextFloat() {
    // 24 high bits -> [0, 1), the classic float construction.
    return (nextUint() >>> 8) / 16777216;
  }

  function range(min, max) {
    return min + nextFloat() * (max - min);
  }

  function int(min, maxInclusive) {
    return min + Math.floor(nextFloat() * (maxInclusive - min + 1));
  }

  function pick(list) {
    return list[Math.floor(nextFloat() * list.length)];
  }

  function chance(probability) {
    return nextFloat() < probability;
  }

  function shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function pointIn(width, height, margin = 0) {
    return {
      x: range(margin, width - margin),
      y: range(margin, height - margin),
    };
  }

  function angle() {
    return nextFloat() * Math.PI * 2;
  }

  return { nextUint, nextFloat, range, int, pick, chance, shuffle, pointIn, angle };
}

function scramble(x) {
  // xorshift32 with the 13/17/5 triplet; period 2^32-1 for any nonzero seed.
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x >>> 0;
}

/** A tiny hash so named sub-streams (weather, ruins, voices) stay independent. */
export function deriveSeed(seed, salt) {
  let h = (seed >>> 0) ^ 0x85ebca6b;
  const text = String(salt);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i) + 0x9e3779b9 + (h << 6) + (h >>> 2);
    h >>>= 0;
  }
  return h >>> 0;
}

/** Linear interpolation helper shared by simulation and rendering. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Clamp a value into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Distance between two points with x/y fields. */
export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}
