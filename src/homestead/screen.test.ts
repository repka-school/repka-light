import { describe, expect, it } from "vitest";
import { apply, GROUND_MAX, LAND, starter, type Action, type Homestead, type Tile } from "./rules";
import { afterOutcome, firstTile, fitsHere, growAmounts, intentAt, marksOf, modeLasts, moveCursor, startTile, type Mode, type Outcome } from "./screen";
import { settled } from "./settled";

const GROUND = GROUND_MAX;

function after(home: Homestead, ...actions: Action[]): Homestead {
  return actions.reduce((current, action) => {
    const result = apply(current, action, 5000, "2026-03-04");
    if (!result.ok) throw new Error(`${action.action} refused: ${result.reason}`);
    return result.home;
  }, home);
}
const growing = () => after(settled(), { action: "plant", at: [2, 5], seed: "common" });
const ripe = () => after(growing(), { action: "grow", at: [2, 5], amount: 100 });

describe("intentAt", () => {
  it("selects a thing and does nothing on empty ground without a tool", () => {
    expect(intentAt(settled(), null, [2, 2])).toEqual({ kind: "select" });
    expect(intentAt(settled(), null, [5, 8])).toEqual({ kind: "none" });
  });

  it("grows a growing turnip by the small step, and only that", () => {
    expect(intentAt(growing(), { mode: "grow" }, [2, 5])).toEqual({ kind: "act", action: { action: "grow", at: [2, 5], amount: 10 } });
    expect(intentAt(ripe(), { mode: "grow" }, [2, 5])).toEqual({ kind: "select" });
    expect(intentAt(growing(), { mode: "grow" }, [3, 5])).toEqual({ kind: "select" });
  });

  it("plants in an empty bed", () => {
    expect(intentAt(settled(), { mode: "seed", type: "common" }, [3, 5])).toEqual({ kind: "act", action: { action: "plant", at: [3, 5], seed: "common" } });
    expect(intentAt(growing(), { mode: "seed", type: "common" }, [2, 5])).toEqual({ kind: "select" });
  });

  it("places where the thing fits and says why where it does not", () => {
    expect(intentAt(settled(), { mode: "place", kind: "bed", rot: 0 }, [5, 8])).toEqual({ kind: "act", action: { action: "place", kind: "bed", x: 5, y: 8, rot: 0 } });
    expect(intentAt(settled(), { mode: "place", kind: "bed", rot: 0 }, [2, 5])).toEqual({ kind: "refuse", reason: "tile_taken" });
  });

  it("moves a thing over its own tiles but not off the ground", () => {
    const move = { mode: "move", from: [6, 1] as Tile, kind: "barn" } as const;
    expect(intentAt(settled(), move, [7, 2])).toEqual({ kind: "act", action: { action: "move", from: [6, 1], x: 7, y: 2 } });
    expect(intentAt(settled(), move, [GROUND - 1, GROUND - 1])).toEqual({ kind: "refuse", reason: "outside_ground" });
    expect(fitsHere(settled(), move, [7, 2])).toBe(true);
    expect(fitsHere(settled(), move, [1, 1])).toBe(false);
    expect(fitsHere(settled(), { mode: "grow" }, [2, 2])).toBeNull();
  });
});

describe("modeLasts", () => {
  it("ends a tool that has nothing left to use", () => {
    expect(modeLasts(growing(), { mode: "grow" }, 0, 1)).toBe(false);
    expect(modeLasts(growing(), { mode: "grow" }, 5, 1)).toBe(true);
    expect(modeLasts(settled(), { mode: "seed", type: "common" }, 0, 1)).toBe(true);
    expect(modeLasts(growing(), { mode: "seed", type: "common" }, 0, 1)).toBe(false);
    expect(modeLasts(settled(), { mode: "place", kind: "bed", rot: 0 }, 0, 1)).toBe(true);
    expect(modeLasts(settled(), { mode: "place", kind: "tree", rot: 0 }, 0, 1)).toBe(false);
    expect(modeLasts(settled(), { mode: "move", from: [5, 8], kind: "bush" }, 0, 1)).toBe(false);
  });

  it("ends Grow after the last crop ripens and Seed after the last empty bed is planted", () => {
    expect(modeLasts(ripe(), { mode: "grow" }, 50, 1)).toBe(false);
    const two = after(growing(), { action: "buy", seed: "common" }, { action: "plant", at: [3, 5], seed: "common" });
    expect(modeLasts(after(two, { action: "grow", at: [2, 5], amount: 100 }), { mode: "grow" }, 50, 1)).toBe(true);
    const full = after(two, { action: "buy", seed: "common" }, { action: "buy", seed: "common" }, { action: "plant", at: [4, 5], seed: "common" });
    expect(full.seeds.common).toBe(1);
    expect(modeLasts(full, { mode: "seed", type: "common" }, 0, 1)).toBe(false);
  });
});

describe("growAmounts", () => {
  it("offers each amount once, capped by the balance and the crop's remaining growth", () => {
    expect(growAmounts(100, 100)).toEqual([10, 50]);
    expect(growAmounts(100, 23)).toEqual([10, 23]);
    expect(growAmounts(100, 3)).toEqual([3]);
    expect(growAmounts(7, 100)).toEqual([7]);
    expect(growAmounts(0, 100)).toEqual([]);
    expect(growAmounts(100, 0)).toEqual([]);
  });
});

describe("marksOf", () => {
  it("marks the beds a tool can be used on", () => {
    expect([...marksOf(growing(), { mode: "seed", type: "rare" }, [0, 0], null)]).toEqual([["3,5", "target"], ["4,5", "target"]]);
    expect([...marksOf(growing(), { mode: "grow" }, [0, 0], null)]).toEqual([["2,5", "target"]]);
  });

  it("marks a footprint at the cursor as fitting or not", () => {
    const stocked = after(settled(), { action: "stock", at: [6, 1] });
    expect([...marksOf(stocked, { mode: "place", kind: "barn", rot: 0 }, [6, 1], null).values()]).toEqual(["fits", "fits", "fits", "fits"]);
    expect([...marksOf(stocked, { mode: "place", kind: "barn", rot: 0 }, [2, 2], null).values()]).toEqual(["blocked", "blocked", "blocked", "blocked"]);
  });

  it("marks every tile of the selected thing", () => {
    expect([...marksOf(settled(), null, [0, 0], [2, 2]).keys()]).toEqual(["1,1", "2,1", "1,2", "2,2"]);
    expect(marksOf(settled(), null, [0, 0], [5, 8]).size).toBe(0);
  });
});

describe("a small ground", () => {
  const edge = LAND[0].size;

  it("takes a thing only on its own tiles", () => {
    const move: Mode = { mode: "move", from: [3, 4], kind: "bed" };
    expect(intentAt(starter(), move, [edge - 1, 0])).toMatchObject({ kind: "act" });
    expect(intentAt(starter(), move, [edge, 0])).toEqual({ kind: "refuse", reason: "outside_ground" });
    expect(fitsHere(starter(), move, [edge, 0])).toBe(false);
  });

  it("holds a thing in hand only while the level has given one more", () => {
    expect(modeLasts(starter(), { mode: "place", kind: "tree", rot: 0 }, 0, 1)).toBe(false);
    expect(modeLasts(starter(), { mode: "place", kind: "tree", rot: 0 }, 0, 2)).toBe(true);
  });

  it("says how large it has grown", () => {
    const grown = after(starter(), { action: "expand" });
    expect(afterOutcome({ ok: true, action: { action: "expand" }, home: grown, given: 0, free: 0 })).toEqual({ said: { key: "expanded", size: LAND[1].size }, focus: { to: "scene", tile: undefined }, close: false });
  });
});

describe("the cursor", () => {
  it("starts on the first bed and stays on the ground", () => {
    expect(firstTile(settled())).toEqual([2, 5]);
    expect(moveCursor([0, 0], "ArrowLeft", GROUND)).toEqual([0, 0]);
    expect(moveCursor([GROUND - 1, GROUND - 1], "ArrowDown", GROUND)).toEqual([GROUND - 1, GROUND - 1]);
    expect(moveCursor([4, 4], "ArrowRight", GROUND)).toEqual([5, 4]);
    expect(moveCursor([5, 4], "ArrowRight", 6)).toEqual([5, 4]);
    expect(moveCursor([4, 4], "Enter", GROUND)).toBeNull();
  });

  it("goes to the first bed a tool can be used on", () => {
    expect(startTile(growing(), { mode: "seed", type: "rare" }, [0, 0])).toEqual([3, 5]);
    expect(startTile(growing(), { mode: "grow" }, [0, 0])).toEqual([2, 5]);
    expect(startTile(settled(), { mode: "grow" }, [7, 7])).toEqual([7, 7]);
  });
});

describe("afterOutcome", () => {
  const bed = { kind: "bed", x: 2, y: 5, rot: 0 } as const;
  const done = (home: Homestead, action: Action, extra: Partial<Extract<Outcome, { ok: true }>> = {}): Outcome => ({ ok: true, action, home, given: 0, free: 100, thing: bed, ...extra });

  it("keeps focus on the grow button while the turnip can take more", () => {
    const home = after(growing(), { action: "grow", at: [2, 5], amount: 10 });
    expect(afterOutcome(done(home, { action: "grow", at: [2, 5], amount: 10 }, { given: 10 }))).toEqual({ said: { key: "grown", given: 10, stage: 1, ripe: false }, focus: { to: "stay" }, close: false });
  });

  it("moves focus to the scene when the turnip ripens or the experience runs out", () => {
    expect(afterOutcome(done(ripe(), { action: "grow", at: [2, 5], amount: 50 }, { given: 50 }))).toMatchObject({ said: { key: "grown", stage: 10, ripe: true }, focus: { to: "scene", tile: [2, 5] } });
    const home = after(growing(), { action: "grow", at: [2, 5], amount: 10 });
    expect(afterOutcome(done(home, { action: "grow", at: [2, 5], amount: 10 }, { given: 10, free: 0 })).focus).toEqual({ to: "scene", tile: [2, 5] });
  });

  it("closes the card of a thing put in stock", () => {
    expect(afterOutcome(done(settled(), { action: "stock", at: [2, 5] }))).toEqual({ said: { key: "stocked", kind: "bed" }, focus: { to: "scene", tile: [2, 5] }, close: true });
  });

  it("puts the cursor where a thing was placed or moved to", () => {
    expect(afterOutcome(done(settled(), { action: "place", kind: "bed", x: 5, y: 8 })).focus).toEqual({ to: "scene", tile: [5, 8] });
    expect(afterOutcome(done(settled(), { action: "move", from: [2, 5], x: 7, y: 7 }))).toMatchObject({ said: { key: "placed", kind: "bed" }, focus: { to: "scene", tile: [7, 7] } });
  });

  it("says what a purchase left, and what one that was refused lacks", () => {
    expect(afterOutcome(done(settled(), { action: "buy", seed: "epic" }, { free: 50, thing: undefined })).said).toEqual({ key: "bought", seed: "epic", left: 50 });
    expect(afterOutcome({ ok: false, action: { action: "buy", seed: "epic" }, reason: "not_enough_xp", free: 70 })).toEqual({ said: { key: "short", lack: 30 }, focus: { to: "stay" }, close: false });
  });

  it("returns to the scene after a refused placement", () => {
    expect(afterOutcome({ ok: false, action: { action: "place", kind: "bed", x: 2, y: 5 }, reason: "tile_taken", free: 0 })).toEqual({ said: { key: "refused", reason: "tile_taken" }, focus: { to: "scene", tile: undefined }, close: false });
    expect(afterOutcome({ ok: false, action: { action: "gather", at: [2, 5] }, reason: "not_ripe", free: 0 }).focus).toEqual({ to: "stay" });
  });
});
