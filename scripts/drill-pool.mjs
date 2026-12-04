/** What every kind of drill builds its pool with. */

/** The most facts a lesson publishes; a game draws ten of them at random. */
export const POOL = 120;

export const range = (first, last) => last < first ? [] : Array.from({ length: last - first + 1 }, (_, index) => first + index);

/** Pick examples across the range of the lesson for its table. */
export function spread(facts, count) {
  if (facts.length <= count) return facts;
  return Array.from({ length: count }, (_, index) => facts[Math.round(index * (facts.length - 1) / (count - 1))]);
}

/** A reproducible sample in the pool's own order: every build of a lesson publishes the same facts. */
export function sample(items, count, seedText) {
  if (items.length <= count) return items;
  let seed = [...seedText].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const indexes = items.map((_, index) => index);
  for (let i = indexes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
  }
  return indexes.slice(0, count).sort((a, b) => a - b).map((index) => items[index]);
}

