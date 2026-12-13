// Seeded randomness for BANNERFALL. Every combat roll, AI tie-break and
// staged screenshot draws from one mulberry32 stream, so a battle with the
// same seed always unfolds the same way. No Date.now, no Math.random.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(n) {
      return Math.floor(this.next() * n);
    },
    chance(pct) {
      return this.next() * 100 < pct;
    },
  };
}
