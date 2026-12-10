// Seeded random numbers for When the Mountain Calls.
//
// One tiny generator, mulberry32, so a seed always builds the same mountain.
// Everything that needs chance in the game (map, quest, spawns) draws from the
// single stream created here, in a fixed order, which is what makes a seed
// deterministic: the same seed, the same pass, every run.

/**
 * A seeded generator. `seed` is any integer; it is folded to an unsigned
 * 32-bit value, so seed 7 and seed 4294967303 build the same world.
 */
export function createRandom(seed) {
  let a = (Number.isInteger(seed) ? seed : 0) >>> 0;

  /** Next float in [0, 1). */
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    seed: a,
    next,
    /** Integer in [0, n). */
    int(n) {
      return Math.floor(next() * n);
    },
    /** Integer in [min, max] inclusive. */
    range(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** True with probability p (0..1). */
    chance(p) {
      return next() < p;
    },
    /** One element of `items`, uniformly. */
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    /** A new array with `items` shuffled (Fisher-Yates, seeded). */
    shuffle(items) {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },
  };
}
