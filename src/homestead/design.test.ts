// homestead.yaml is trusted where it is read; these checks are what makes
// that safe. A design that breaks one of them fails here, not in the garden.
import { describe, expect, it } from "vitest";
import { levelStart } from "@/store/xp";
import { apply, footprint, GIVEN_AT, GROW_STEPS, KINDS, LAND, placeRefusal, QUALITIES, SEEDS, starter, stockOf, type Homestead } from "./rules";

const whole = (n: unknown) => Number.isSafeInteger(n) && (n as number) > 0;

describe("homestead.yaml", () => {
  it("prices every quality of seed, and no other", () => {
    expect(Object.keys(SEEDS).sort()).toEqual([...QUALITIES].sort());
    for (const type of QUALITIES) expect([SEEDS[type].price, SEEDS[type].total].every(whole)).toBe(true);
    expect(GROW_STEPS).toHaveLength(2);
    expect(GROW_STEPS.every(whole) && GROW_STEPS[0] < GROW_STEPS[1]).toBe(true);
  });

  it("grows the land plot by plot: each larger, sold no earlier and bought with experience", () => {
    expect(LAND[0]).toMatchObject({ level: 1, price: 0 });
    for (const [i, plot] of LAND.entries()) {
      expect([plot.size, plot.level].every(whole)).toBe(true);
      if (i === 0) continue;
      expect(plot.size).toBeGreaterThan(LAND[i - 1].size);
      expect(plot.level).toBeGreaterThanOrEqual(LAND[i - 1].level);
      expect(whole(plot.price)).toBe(true);
    }
  });

  it("gives every kind of thing, and no other, at levels that only rise", () => {
    expect(Object.keys(GIVEN_AT).sort()).toEqual([...KINDS].sort());
    for (const kind of KINDS) {
      expect(GIVEN_AT[kind].length).toBeGreaterThan(0);
      expect(GIVEN_AT[kind].every(whole)).toBe(true);
      expect(GIVEN_AT[kind]).toEqual([...GIVEN_AT[kind]].sort((a, b) => a - b));
    }
  });

  it("starts with things of level 1 that fit the first plot, a bed among them, and a seed to plant", () => {
    const home = starter();
    for (const thing of home.things) expect(placeRefusal(home, thing.kind, thing.x, thing.y, thing)).toBeNull();
    for (const kind of KINDS) expect(home.things.filter((thing) => thing.kind === kind).length).toBeLessThanOrEqual(GIVEN_AT[kind].filter((level) => level === 1).length);
    expect(home.things.some((thing) => thing.kind === "bed")).toBe(true);
    expect(Object.keys(home.seeds).every((type) => QUALITIES.includes(type as never))).toBe(true);
    expect(home.seeds.common).toBeGreaterThan(0);
  });

  it("leaves room on each plot for everything the levels give before the next plot is sold", () => {
    for (const [i, plot] of LAND.entries()) {
      const until = LAND[i + 1]?.level ?? Infinity;
      const tiles = KINDS.reduce((sum, kind) => sum + GIVEN_AT[kind].filter((level) => level <= until).length * footprint(kind) ** 2, 0);
      expect(tiles).toBeLessThan(plot.size ** 2);
    }
  });

  it("has a place on each plot for every thing of that time, set down one by one", () => {
    const top = Math.max(...KINDS.flatMap((kind) => GIVEN_AT[kind]));
    const largestFirst = [...KINDS].sort((a, b) => footprint(b) - footprint(a));
    for (const [land, plot] of LAND.entries()) {
      const earned = levelStart(LAND[land + 1]?.level ?? top);
      let home: Homestead = { ...starter(), land, things: [] };
      for (const kind of largestFirst) {
        while (stockOf(home, LAND[land + 1]?.level ?? top, kind) > 0) {
          const tiles = Array.from({ length: plot.size ** 2 }, (_, i) => [i % plot.size, Math.floor(i / plot.size)]);
          const free = tiles.find(([x, y]) => !placeRefusal(home, kind, x, y));
          expect(free, `${kind} on the ${plot.size}×${plot.size} plot`).toBeDefined();
          const placed = apply(home, { action: "place", kind, x: free![0], y: free![1] }, earned, "2026-03-04");
          if (!placed.ok) throw new Error(placed.reason);
          home = placed.home;
        }
      }
    }
  });

  it("sells each plot for no more than a learner who saved for land has earned by its level", () => {
    let paid = 0;
    for (const plot of LAND) {
      paid += plot.price;
      expect(paid).toBeLessThanOrEqual(levelStart(plot.level));
    }
  });

  it("holds nothing back at the last level that gives something", () => {
    const top = Math.max(...KINDS.flatMap((kind) => GIVEN_AT[kind]));
    const empty = { ...starter(), things: [] };
    for (const kind of KINDS) expect(stockOf(empty, top, kind)).toBe(GIVEN_AT[kind].length);
  });
});
