// Apart from the projection, so the weather can be read without the
// homestead's rules: the browser tests read it outside the site's build.

/** A fixed number from 0 up to 1 for a pair of whole numbers: the same tile always gets the same tuft. */
export function scatter(a: number, b: number): number {
  let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x79b9, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
