// The homestead's invariants, checked over random play instead of chosen
// examples. Whatever a learner earns and does, in whatever order:
// the garden stays one the rules could have made, nothing paid for is lost,
// the saved form reads back the same, the screen offers only what the rules
// accept, and no animal leaves the ground. A failure prints the shortest play
// that breaks the invariant.
import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { DAILY_XP_GOAL } from "@/store/practiceDays";
import { fromBackup, toBackup } from "@/store/backup";
import { birdhouseOpen, empty, parse, toStored, withDailyXp, type Saved } from "@/store/storage";
import { levelStart } from "@/store/xp";
import { held, landBox, tileBox } from "./iso";
import { advanceWalkers, blockedTiles, residents } from "./pets";
import { apply, cells, footprint, freeXp, GIVEN_AT, giftsAfter, GROUND_MAX, groundOf, growthOf, GROW_STEPS, heldSeeds, isRipe, KINDS, LAND, levelOf, nextPlot, occupancy, ownedOf, placeRefusal, QUALITIES, SEEDS, starter, stockOf, thingAt, tileKey, type Action, type Homestead, type Kind, type Quality, type Thing, type Tile, type Turnip } from "./rules";
import { pack, unpack } from "./saved";
import { firstTile, fitsHere, growAmounts, intentAt, marksOf, modeLasts, moveCursor, startTile, type Mode } from "./screen";
import { settled } from "./settled";

// The plays are the same on every run, so a run fails for what the code does
// and never by the draw. `SOAK=20 npx vitest run src/homestead/invariants`
// plays twenty times as many, differently each time.
const soak = Number(process.env.SOAK) || 0;
if (!soak) fc.configureGlobal({ seed: 20261204 });
const runs = (n = 100) => ({ numRuns: n * (soak || 1) });
if (soak) vi.setConfig({ testTimeout: 60_000 * soak });

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
const countOf = (home: Homestead, kind: Kind) => home.things.filter((thing) => thing.kind === kind).length;
/** Every turnip a homestead holds: those in the beds on the ground, then those of the beds in stock. */
const cropsOf = (home: Homestead): Turnip[] => [...home.things.flatMap((thing) => thing.turnip ?? []), ...(home.storedCrops ?? [])];

function turnipFaults(turnip: Turnip, where: string): string[] {
  if (!QUALITIES.includes(turnip.type)) return [`${where}: a turnip of no quality`];
  const out: string[] = [];
  if (!whole(turnip.given) || turnip.given > SEEDS[turnip.type].total) out.push(`${where}: given ${turnip.given}`);
  if (turnip.ripened !== undefined && !(isRipe(turnip) && DAY.test(turnip.ripened))) out.push(`${where}: ripened on ${turnip.ripened}`);
  return out;
}

/**
 * What is wrong with a homestead at any level: nothing, for one the rules or
 * the saved form made. Every thing is whole on the ground, no two share a
 * tile, and there is no more of anything than the design has.
 */
function faults(home: Homestead): string[] {
  const out: string[] = [];
  if (!whole(home.spent)) out.push(`spent ${home.spent}`);
  if (!whole(home.land) || home.land >= LAND.length) return [...out, `plot ${home.land}`];
  if (home.legacy && home.land !== LAND.length - 1) out.push("an old homestead on less than the whole ground");
  const ground = groundOf(home);
  let covered = 0;
  for (const thing of home.things) {
    const name = `${thing.kind} at ${thing.x}, ${thing.y}`;
    const n = footprint(thing.kind);
    if (!whole(thing.x) || !whole(thing.y) || thing.x + n > ground || thing.y + n > ground) out.push(`${name}: off the ground`);
    if (thing.rot !== 0 && !(thing.rot === 1 && thing.kind === "fence")) out.push(`${name}: turned`);
    if (thing.turnip) out.push(...(thing.kind === "bed" ? turnipFaults(thing.turnip, name) : [`${name}: holds a turnip`]));
    covered += n * n;
  }
  if (occupancy(home.things).size !== covered) out.push("two things share a tile");
  for (const kind of KINDS) if (countOf(home, kind) > GIVEN_AT[kind].length) out.push(`${kind}: more than there are`);
  for (const [type, n] of Object.entries(home.seeds)) if (!QUALITIES.includes(type as Quality) || !whole(n) || n === 0) out.push(`seeds of ${type}: ${n}`);
  for (const [type, gathered] of Object.entries(home.harvest)) if (!QUALITIES.includes(type as Quality) || !whole(gathered.count) || gathered.count === 0) out.push(`harvest of ${type}: ${gathered.count}`);
  if (home.storedCrops) {
    if (!home.storedCrops.length) out.push("an empty list of stored crops");
    if (home.storedCrops.length > GIVEN_AT.bed.length - countOf(home, "bed")) out.push("more stored crops than beds off the ground");
    home.storedCrops.forEach((turnip, i) => out.push(...turnipFaults(turnip, `stored crop ${i}`)));
  }
  return out;
}

/**
 * What a homestead has that the experience earned has not given it: nothing,
 * for one that was played from the start.
 */
function unearned(home: Homestead, earned: number): string[] {
  const out: string[] = [];
  const level = levelOf(earned);
  if (home.spent > earned) out.push(`spent ${home.spent} of ${earned}`);
  for (const kind of KINDS) if (countOf(home, kind) > ownedOf(home, level, kind)) out.push(`${kind}: on the ground before level ${level} gives it`);
  if ((home.storedCrops?.length ?? 0) > stockOf(home, level, "bed")) out.push("more stored crops than beds in stock");
  if (!home.legacy && LAND[home.land].level > level) out.push(`plot ${home.land} before its level`);
  for (const turnip of cropsOf(home)) if (isRipe(turnip) !== (turnip.ripened !== undefined)) out.push(`a ${turnip.type} turnip with ${turnip.given} given and ripened ${turnip.ripened}`);
  for (const gathered of Object.values(home.harvest)) if (!DAY.test(gathered.latest)) out.push(`harvest dated ${gathered.latest}`);
  return out;
}

/**
 * The experience a homestead's possessions cost: its land, its seeds, its
 * turnips with what they were given, and its harvest. It differs from `spent`
 * only by what came free, so the difference never changes.
 */
const worth = (home: Homestead) =>
  LAND.slice(0, home.land + 1).reduce((sum, plot) => sum + plot.price, 0) +
  QUALITIES.reduce((sum, type) => sum + (home.seeds[type] ?? 0) * SEEDS[type].price + (home.harvest[type]?.count ?? 0) * (SEEDS[type].price + SEEDS[type].total), 0) +
  cropsOf(home).reduce((sum, turnip) => sum + SEEDS[turnip.type].price + turnip.given, 0);

function frozen<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(frozen);
  }
  return value;
}

/** How a step chooses what it names: something the change can work on, any thing, or any tile, on the ground or just off it. */
type Aim = "right" | "thing" | "tile";
type Step = { do: "earn" | Action["action"]; xp: number; seed: Quality; pick: number; x: number; y: number; rot: 0 | 1; amount: number; aim: Aim };

const step: fc.Arbitrary<Step> = fc.record({
  do: fc.constantFrom<Step["do"][]>("earn", "earn", "earn", "buy", "buy", "expand", "place", "place", "place", "plant", "plant", "grow", "grow", "grow", "gather", "gather", "move", "rotate", "stock"),
  xp: fc.oneof(fc.integer({ min: 0, max: 150 }), fc.integer({ min: 0, max: 1200 })),
  seed: fc.constantFrom(...QUALITIES),
  pick: fc.nat(999),
  x: fc.nat(999),
  y: fc.nat(999),
  rot: fc.constantFrom<(0 | 1)[]>(0, 0, 0, 1),
  amount: fc.oneof(fc.constantFrom(...GROW_STEPS), fc.integer({ min: -5, max: 500 }), fc.constantFrom(0, 0.5, 1.9, NaN, Infinity, -Infinity)),
  aim: fc.constantFrom<Aim[]>("right", "right", "right", "thing", "tile"),
});
/** Long plays: a short one seldom gets as far as a harvest or the last plot. */
const steps = fc.array(step, { maxLength: 150, size: "max" });

const anyTile = (home: Homestead, s: Step): Tile => [(s.x % (groundOf(home) + 2)) - 1, (s.y % (groundOf(home) + 2)) - 1];
const chosen = <T>(list: T[], n: number): T | undefined => list[n % list.length];

/** A tile where a kind fits when the step aims at one and there is one, else any tile. */
function roomFor(home: Homestead, kind: Kind, s: Step, ignore?: Thing): Tile {
  if (s.aim !== "tile") {
    const free: Tile[] = [];
    for (let y = 0; y < groundOf(home); y++) for (let x = 0; x < groundOf(home); x++) if (!placeRefusal(home, kind, x, y, ignore)) free.push([x, y]);
    if (free.length) return chosen(free, s.x * 31 + s.y)!;
  }
  return anyTile(home, s);
}

/** A tile of a thing the change can work on, of any thing, or any tile, as the step aims. */
function tileOf(home: Homestead, s: Step, right: (thing: Thing) => boolean): Tile {
  const things = s.aim === "right" && home.things.some(right) ? home.things.filter(right) : home.things;
  const thing = s.aim === "tile" ? undefined : chosen(things, s.pick);
  return thing ? chosen(cells(thing.kind, thing.x, thing.y), s.x)! : anyTile(home, s);
}

const emptyBed = (thing: Thing) => thing.kind === "bed" && !thing.turnip;
const growing = (thing: Thing) => !!thing.turnip && !isRipe(thing.turnip);
const ripe = (thing: Thing) => !!thing.turnip && isRipe(thing.turnip);

/** The kind a step would place: one in stock when it aims right and there is one, else any. */
function kindOf(home: Homestead, level: number, s: Step): Kind {
  const stocked = KINDS.filter((kind) => stockOf(home, level, kind) > 0);
  return (s.aim === "right" && chosen(stocked, s.pick)) || chosen([...KINDS], s.pick)!;
}

/** The change a step asks of a homestead; an "earn" step asks for none. */
function actionOf(home: Homestead, level: number, s: Step): Action | null {
  switch (s.do) {
    case "earn":
      return null;
    case "buy":
      return { action: "buy", seed: s.seed };
    case "expand":
      return { action: "expand" };
    case "place": {
      const kind = kindOf(home, level, s);
      const [x, y] = roomFor(home, kind, s);
      return { action: "place", kind, x, y, rot: s.aim === "right" && kind !== "fence" ? 0 : s.rot };
    }
    case "plant":
      return { action: "plant", at: tileOf(home, s, emptyBed), seed: (s.aim === "right" && chosen(heldSeeds(home), s.pick)) || s.seed };
    case "grow":
      return { action: "grow", at: tileOf(home, s, growing), amount: s.amount };
    case "gather":
      return { action: "gather", at: tileOf(home, s, ripe) };
    case "rotate":
      return { action: "rotate", at: tileOf(home, s, (thing) => thing.kind === "fence") };
    case "stock":
      return { action: "stock", at: tileOf(home, s, () => true) };
    case "move": {
      const from = tileOf(home, s, () => true);
      const thing = thingAt(home, from[0], from[1]);
      const [x, y] = thing ? roomFor(home, thing.kind, s, thing) : anyTile(home, s);
      return { action: "move", from, x, y };
    }
  }
}

type Garden = { home: Homestead; earned: number };
const dayAt = (n: number) => `2026-03-${String(1 + (n % 28)).padStart(2, "0")}`;

/**
 * Plays the steps and checks every change on the way: that it was allowed or
 * refused as the rules say, what it cost, and that the homestead it leaves is
 * a sound one. `fromStart` adds what holds only for a homestead that the
 * experience earned accounts for.
 */
function play(start: Garden, moves: Step[], fromStart = true): Garden {
  let home = frozen(start.home);
  let earned = start.earned;
  moves.forEach((s, n) => {
    const level = levelOf(earned);
    const action = actionOf(home, level, s);
    if (!action) {
      earned += s.xp;
      return;
    }
    const free = freeXp(home, earned);
    const plot = nextPlot(home);
    // A frozen homestead also proves the change leaves the one it was given untouched.
    const result = apply(home, action, earned, dayAt(n));
    if (action.action === "buy") expect(result.ok).toBe(free >= SEEDS[action.seed].price);
    if (action.action === "expand") expect(result.ok ? null : result.reason).toBe(!plot ? "no_more_land" : level < plot.level ? "level_low" : free < plot.price ? "not_enough_xp" : null);
    if (action.action === "place") expect(result.ok).toBe(!(action.rot && action.kind !== "fence") && stockOf(home, level, action.kind) > 0 && !placeRefusal(home, action.kind, action.x, action.y));
    if (!result.ok) return;
    const next = result.home;
    const paid = next.spent - home.spent;
    expect(paid).toBe(action.action === "buy" ? SEEDS[action.seed].price : action.action === "expand" ? plot!.price : result.given);
    expect(paid).toBeLessThanOrEqual(free);
    if (action.action === "grow") expect(whole(result.given) && result.given > 0 && result.given <= action.amount).toBe(true);
    else expect(result.given).toBe(0);
    // Exact while the sums are: a tampered save may hold seeds beyond counting.
    if (Number.isSafeInteger(worth(home)) && Number.isSafeInteger(worth(next))) expect(worth(next) - next.spent).toBe(worth(home) - home.spent);
    expect(next.land).toBe(home.land + (action.action === "expand" ? 1 : 0));
    if (action.action === "expand" || action.action === "buy") expect(next.things).toEqual(home.things);
    expect(faults(next)).toEqual([]);
    if (fromStart) expect(unearned(next, earned)).toEqual([]);
    expect(unpack(JSON.parse(JSON.stringify(pack(next))))).toEqual(next);
    home = frozen(next);
  });
  return { home, earned };
}

/** A homestead somewhere in its life: the first garden, or one saved before the levels, played for a while. */
const garden = fc.record({ old: fc.boolean(), earned: fc.integer({ min: 0, max: 4500 }), moves: steps }).map(({ old, earned, moves }) => play({ home: old ? settled() : starter(), earned }, moves));

describe("whatever is earned and done, in whatever order", () => {
  it("a first garden stays sound, pays for all it has and reads back from its saved form", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 4500 }), steps, (earned, moves) => void play({ home: starter(), earned }, moves)), runs(300));
  });

  it("so does a homestead saved before the levels, which no level holds back", { timeout: soak ? undefined : 15_000 }, () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 4500 }), steps, (earned, moves) => void play({ home: settled(), earned }, moves)), runs(150));
  });

  it("everything a level has given is on the ground or in the tray, and the birdhouse's panel is open exactly when the birdhouse is", () => {
    fc.assert(
      fc.property(garden, ({ home, earned }) => {
        const level = levelOf(earned);
        for (const kind of KINDS) expect(countOf(home, kind) + stockOf(home, level, kind)).toBe(ownedOf(home, level, kind));
        const saved: Saved = { ...empty(), xp: { task: earned }, homestead: home, practiceDays: { "2026-01-01": true } };
        expect(birdhouseOpen(saved)).toBe(countOf(home, "birdhouse") + stockOf(home, level, "birdhouse") > 0);
      }),
      runs(),
    );
  });

  it("the browser's record and a backup file carry the garden as it is", () => {
    fc.assert(
      fc.property(garden, ({ home, earned }) => {
        // A task that gave nothing has no entry, so a garden with nothing earned has none.
        const saved: Saved = { ...empty(), xp: earned ? { "course:group:task": earned } : {}, homestead: home, practiceDays: { "2026-01-01": true, "2026-01-02": 20 } };
        const stored = parse(JSON.stringify(toStored(saved)));
        expect(stored).toEqual(saved);
        const file = fromBackup(JSON.stringify(toBackup(saved)));
        expect(file.ok && file.saved).toEqual(saved);
      }),
      runs(),
    );
  });
});

/** Anything at all, with what a homestead's fields usually hold mixed in. */
const junk = fc.oneof(fc.anything(), fc.constantFrom(-1, 0, 1, 2, 3, 1.5, 1e20, NaN, Infinity, "1", "", null, undefined, true, [], {}));
const or = <T>(arbitrary: fc.Arbitrary<T>) => fc.oneof({ weight: 5, arbitrary }, { weight: 1, arbitrary: junk });
const tile = fc.integer({ min: -2, max: GROUND_MAX + 1 });
const savedDay = or(fc.constantFrom("2026-03-01", "2026-12-31", "2026-3-1", "yesterday"));
const savedThing = fc.oneof(
  fc.tuple(or(fc.constantFrom(...KINDS)), or(tile), or(tile)),
  fc.tuple(fc.constantFrom<Kind[]>("bed", "bed", "fence", "house"), tile, tile, or(fc.constantFrom<(Quality | number)[]>(...QUALITIES, 1)), or(fc.integer({ min: -10, max: 500 })), savedDay),
  junk,
);
const byQuality = <T>(value: fc.Arbitrary<T>) => or(fc.dictionary(or(fc.constantFrom(...QUALITIES)).map(String), value, { maxKeys: 5 }));
const savedForm = fc.record(
  {
    spent: or(fc.nat(5000)),
    land: or(fc.integer({ min: -1, max: LAND.length + 1 })),
    seeds: byQuality(or(fc.integer({ min: -2, max: 9 }))),
    things: or(fc.array(savedThing, { maxLength: 60 })),
    harvest: byQuality(or(fc.tuple(or(fc.integer({ min: -2, max: 9 })), savedDay))),
    storedCrops: or(fc.array(or(fc.record({ type: or(fc.constantFrom(...QUALITIES)), given: or(fc.integer({ min: -10, max: 500 })), ripened: savedDay }, { requiredKeys: [] })), { maxLength: 8 })),
  },
  { requiredKeys: [] },
);

describe("whatever the browser holds as a saved homestead", () => {
  it("reads as nothing or as a sound homestead, which saves and reads back the same", () => {
    fc.assert(
      fc.property(fc.oneof(savedForm, junk), (raw) => {
        const home = unpack(raw);
        if (!home) return void expect(raw && typeof raw === "object" && !Array.isArray(raw)).toBeFalsy();
        expect(faults(home)).toEqual([]);
        expect(home.legacy === true).toBe((raw as { land?: unknown }).land === undefined);
        expect(unpack(JSON.parse(JSON.stringify(pack(home))))).toEqual(home);
      }),
      runs(500),
    );
  });

  it("can be played on at any level without breaking, even when it holds more than the level has given", () => {
    fc.assert(
      fc.property(savedForm, fc.integer({ min: 0, max: 4500 }), steps, (raw, earned, moves) => {
        const home = unpack(raw);
        if (home) play({ home, earned }, moves, false);
      }),
      runs(200),
    );
  });
});

describe("the levels", () => {
  it("never take a thing back, and give exactly what their gifts list", () => {
    const fresh = starter();
    for (let level = 1; level <= 40; level++) {
      const given = giftsAfter(fresh, 0, level);
      for (const kind of KINDS) {
        expect(ownedOf(fresh, level, kind)).toBe(given.reduce((sum, gift) => sum + (gift.kinds[kind] ?? 0), 0));
        expect(ownedOf(fresh, level, kind)).toBeGreaterThanOrEqual(ownedOf(fresh, level - 1, kind));
        expect(ownedOf(settled(), level, kind)).toBe(GIVEN_AT[kind].length);
      }
      expect(given.flatMap((gift) => gift.land ?? [])).toEqual(LAND.slice(1).filter((plot) => plot.level <= level).map((plot) => plot.size));
    }
  });

  it("split their gifts the same way wherever the count is taken up", () => {
    const level = fc.integer({ min: 0, max: 40 });
    fc.assert(
      fc.property(level, level, level, (a, b, c) => {
        const [low, mid, high] = [a, b, c].sort((x, y) => x - y);
        expect([...giftsAfter({}, low, mid), ...giftsAfter({}, mid, high)]).toEqual(giftsAfter({}, low, high));
      }),
      runs(),
    );
  });

  it("only rise with the experience earned, each from its own threshold", () => {
    const xp = fc.integer({ min: 0, max: 60000 });
    fc.assert(
      fc.property(xp, xp, (a, b) => {
        const level = levelOf(a);
        expect(levelStart(level) <= a && a < levelStart(level + 1)).toBe(true);
        expect(levelOf(Math.max(a, b))).toBeGreaterThanOrEqual(level);
      }),
      runs(),
    );
  });
});

type Look = { tool: Mode["mode"] | "none"; step: Step };
const look: fc.Arbitrary<Look> = fc.record({ tool: fc.constantFrom<Look["tool"][]>("none", "grow", "seed", "place", "place", "move", "move"), step });

/** The tool a look takes in hand; null without one, or when there is nothing to move. */
function modeOf(home: Homestead, level: number, { tool, step: s }: Look): Mode | null {
  if (tool === "grow") return { mode: "grow" };
  if (tool === "seed") return { mode: "seed", type: s.seed };
  if (tool === "place") {
    const kind = kindOf(home, level, s);
    return { mode: "place", kind, rot: kind === "fence" ? s.rot : 0 };
  }
  const thing = tool === "move" ? chosen(home.things, s.pick) : undefined;
  return thing ? { mode: "move", from: chosen(cells(thing.kind, thing.x, thing.y), s.y)!, kind: thing.kind } : null;
}

describe("the screen", () => {
  it("offers a change exactly where the rules accept it, and marks the tiles to match", () => {
    fc.assert(
      fc.property(garden, look, ({ home, earned }, seen) => {
        const level = levelOf(earned);
        const free = freeXp(home, earned);
        const mode = modeOf(home, level, seen);
        // Looked at: a tile of some thing (the one in hand, when one is moved), or any tile.
        const at = seen.step.aim === "tile" ? anyTile(home, seen.step) : tileOf(home, { ...seen.step, aim: "thing" }, () => true);
        const intent = intentAt(home, mode, at);
        if (!mode) {
          const here = thingAt(home, at[0], at[1]);
          expect(intent.kind).toBe(here ? "select" : "none");
          expect([...marksOf(home, null, at, at).keys()].sort()).toEqual(here ? cells(here.kind, here.x, here.y).map(([x, y]) => tileKey(x, y)).sort() : []);
          return;
        }
        const lasts = modeLasts(home, mode, free, level);
        // A tool in hand that still has something to use is never refused where the screen offers it.
        if (intent.kind === "act") expect(apply(home, intent.action, earned, dayAt(0)).ok).toBe(lasts);
        const marks = marksOf(home, mode, at, null);
        if (mode.mode === "place" || mode.mode === "move") {
          expect(intent.kind).not.toBe("select");
          expect(fitsHere(home, mode, at)).toBe(intent.kind === "act");
          expect([...marks.values()]).toEqual(Array(footprint(mode.kind) ** 2).fill(intent.kind === "act" ? "fits" : "blocked"));
          if (intent.kind === "refuse" && lasts) {
            const action: Action = mode.mode === "place" ? { action: "place", kind: mode.kind, x: at[0], y: at[1], rot: mode.rot } : { action: "move", from: mode.from, x: at[0], y: at[1] };
            expect(apply(home, action, earned, dayAt(0))).toEqual({ ok: false, reason: intent.reason });
          }
        } else {
          expect(fitsHere(home, mode, at)).toBeNull();
          // Each amount a growing turnip's card offers is given whole, and none is offered that would not be.
          for (const thing of home.things) {
            if (!thing.turnip || isRipe(thing.turnip)) continue;
            const amounts = growAmounts(free, growthOf(thing.turnip).left);
            expect(amounts.length > 0).toBe(free > 0);
            for (const amount of amounts) expect(apply(home, { action: "grow", at: [thing.x, thing.y], amount }, earned, dayAt(0))).toMatchObject({ ok: true, given: amount });
          }
          // Every bed the tool is offered on, and no other, is one the rules let it work on.
          for (const thing of home.things) {
            const spot: Tile = [thing.x, thing.y];
            const offered = intentAt(home, mode, spot).kind === "act";
            expect(marks.has(tileKey(...spot))).toBe(offered);
            const wanted: Action = mode.mode === "grow" ? { action: "grow", at: spot, amount: GROW_STEPS[0] } : { action: "plant", at: spot, seed: mode.type };
            expect(apply(home, wanted, earned, dayAt(0)).ok).toBe(offered && lasts);
          }
        }
      }),
      runs(300),
    );
  });

  it("keeps the cursor on the ground, wherever it starts and whatever is pressed", () => {
    const key = fc.constantFrom("ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp");
    fc.assert(
      fc.property(garden, look, fc.array(key, { maxLength: 40 }), ({ home, earned }, seen, keys) => {
        const ground = groundOf(home);
        const onGround = ([x, y]: Tile) => x >= 0 && y >= 0 && x < ground && y < ground;
        const mode = modeOf(home, levelOf(earned), seen);
        let cursor = firstTile(home);
        expect(onGround(cursor)).toBe(true);
        if (mode) cursor = startTile(home, mode, cursor);
        for (const pressed of keys) {
          expect(onGround(cursor)).toBe(true);
          cursor = moveCursor(cursor, pressed, ground)!;
        }
        expect(onGround(cursor)).toBe(true);
        expect(moveCursor(cursor, "Enter", ground)).toBeNull();
      }),
      runs(),
    );
  });
});

/** The same numbers every time for one seed, between 0 and 1. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("the animals", () => {
  it("never step off the ground or onto a tile something stands on, in any weather", () => {
    fc.assert(
      fc.property(garden, fc.integer(), fc.array(fc.boolean(), { minLength: 1, maxLength: 4 }), ({ home }, seed, skies) => {
        const ground = groundOf(home);
        const blocked = blockedTiles(home.things, ground);
        const random = dice(seed);
        const walkers = residents(home.things, skies[0], [], false, ground);
        expect(walkers).toHaveLength(home.things.filter((thing) => ["cat", "dog", "chicken", "cow"].includes(thing.kind)).length);
        for (const rain of skies) {
          for (let tick = 0; tick < 60; tick++) {
            advanceWalkers(walkers, 0.5, rain, blocked, random);
            for (const walker of walkers) {
              for (const stop of [walker.at, ...(walker.step ? [walker.step.to] : [])]) {
                if (stop.inside) continue;
                const [x, y] = stop.tile;
                const atHome = x === walker.home[0] && y === walker.home[1];
                expect(x >= 0 && y >= 0 && x < ground && y < ground).toBe(true);
                expect(atHome || !blocked.has(tileKey(x, y))).toBe(true);
              }
            }
          }
        }
      }),
      runs(60),
    );
  });
});

describe("the scene", () => {
  it("frames every tile of a square of land, and holds the view's middle over it", () => {
    const view = fc.record({ z: fc.double({ min: 0.2, max: 1.6, noNaN: true }), x: fc.integer({ min: -4000, max: 4000 }), y: fc.integer({ min: -4000, max: 4000 }) });
    const size = fc.integer({ min: 200, max: 2000 });
    fc.assert(
      fc.property(fc.constantFrom(...LAND), view, size, size, ({ size: side }, start, w, h) => {
        const box = landBox(side);
        for (const [x, y] of [[0, 0], [side - 1, 0], [0, side - 1], [side - 1, side - 1]]) {
          const corner = tileBox(x, y);
          expect(corner.left >= box.left && corner.left + corner.width <= box.left + box.width).toBe(true);
          expect(corner.top >= box.top && corner.top + corner.height <= box.top + box.height).toBe(true);
        }
        const over = held(start, w, h, side);
        expect(held(over, w, h, side)).toEqual(over);
        const middle = { x: (w / 2 - over.x) / over.z, y: (h / 2 - over.y) / over.z };
        expect(middle.x).toBeGreaterThanOrEqual(box.left - 1e-6);
        expect(middle.x).toBeLessThanOrEqual(box.left + box.width + 1e-6);
        expect(middle.y).toBeGreaterThanOrEqual(box.top - 1e-6);
        expect(middle.y).toBeLessThanOrEqual(box.top + box.height + 1e-6);
      }),
      runs(),
    );
  });
});

describe("the birdhouse's days", () => {
  const earnings = fc.array(fc.record({ day: fc.integer({ min: 1, max: 6 }), gained: fc.integer({ min: -5, max: 70 }) }), { maxLength: 30 });

  it("count nothing while the birdhouse is closed, and never go back once it is open", () => {
    const closed = levelStart(GIVEN_AT.birdhouse[0]) - 1;
    fc.assert(
      fc.property(fc.boolean(), fc.boolean(), fc.boolean(), earnings, (open, old, before, list) => {
        // A day counted before the birdhouse had a level opens nothing, and is kept.
        const earlier = "2026-01-01";
        let saved: Saved = { ...empty(), xp: { task: open ? closed + 1 : closed }, ...(old && { homestead: settled() }), ...(before && { practiceDays: { [earlier]: true } }) };
        expect(birdhouseOpen(saved)).toBe(open || old);
        const sums: Record<string, number> = before ? { [earlier]: DAILY_XP_GOAL } : {};
        for (const { day, gained } of list) {
          const name = dayAt(day);
          const next = withDailyXp(saved, name, gained);
          if (!(open || old)) expect(next).toBe(saved);
          else if (gained > 0) sums[name] = (sums[name] ?? 0) + gained;
          for (const [earlier, entry] of Object.entries(saved.practiceDays ?? {})) {
            const now = next.practiceDays![earlier];
            expect(now === true || (entry !== true && now >= entry)).toBe(true);
          }
          saved = next;
        }
        expect(Object.keys(saved.practiceDays ?? {}).sort()).toEqual(Object.keys(sums).sort());
        for (const [name, entry] of Object.entries(saved.practiceDays ?? {})) expect(entry === true).toBe(sums[name] >= DAILY_XP_GOAL);
      }),
      runs(),
    );
  });
});

describe("the design", () => {
  it("is never out of reach: a turnip's growth always ends ripe, in whole steps", () => {
    fc.assert(
      fc.property(fc.constantFrom(...QUALITIES), fc.array(fc.constantFrom(...GROW_STEPS), { minLength: 1, maxLength: 60 }), (type, presses) => {
        let turnip: Turnip = { type, given: 0 };
        let stage = growthOf(turnip).stage;
        for (const amount of presses) {
          const growth = growthOf(turnip);
          if (growth.ripe) break;
          turnip = { type, given: turnip.given + Math.min(amount, growth.left) };
          const now = growthOf(turnip);
          expect(now.stage).toBeGreaterThanOrEqual(stage);
          expect(now.left).toBe(SEEDS[type].total - turnip.given);
          expect(now.since >= 0 && (now.ripe || now.since < now.span)).toBe(true);
          stage = now.stage;
        }
        expect(turnip.given).toBeLessThanOrEqual(SEEDS[type].total);
      }),
      runs(),
    );
  });
});
