// The homestead's rules: a square ground that grows plot by plot, things to
// arrange on it that the levels give one by one, seeds of four qualities
// bought with experience, turnips that grow by the experience given to them,
// and the harvest. Experience spent here is counted apart from the experience
// earned, so a level never goes down. The numbers (prices, plots, the level
// that gives each thing, the first garden) are homestead.yaml's.
// Pure: no storage, no DOM, no words.
import { standingOf } from "@/store/xp";
import data from "./homestead.yaml";

export const QUALITIES = ["common", "rare", "epic", "legendary"] as const;
/** A seed's quality, and the quality of the turnip it grows into. */
export type Quality = (typeof QUALITIES)[number];

/** Every kind of thing, in the order the tray lists them. */
export const KINDS = ["bed", "fence", "bush", "tree", "barn", "house", "cat", "dog", "chicken", "cow", "pond", "birdhouse"] as const;
export type Kind = (typeof KINDS)[number];

/** A plot of land: the ground's side in tiles once it is bought, the level it is sold from and its price in experience. */
export type Plot = { size: number; level: number; price: number };

/** homestead.yaml as it is written. */
type Design = {
  seeds: Record<Quality, { price: number; total: number }>;
  growSteps: [small: number, big: number];
  land: (Pick<Plot, "size"> & Partial<Plot>)[];
  things: Record<Kind, number[]>;
  starter: { seeds: Partial<Record<Quality, number>>; things: [Kind, number, number][] };
};
const design = data as Design;

/** What a seed costs and what its turnip takes to ripen, in experience. */
export const SEEDS = design.seeds;
/** The experience one press gives a turnip: a small step and a big one. */
export const GROW_STEPS = design.growSteps;
/** The plots the ground grows through, from the first, which is free. */
export const LAND: Plot[] = design.land.map(({ size, level = 1, price = 0 }) => ({ size, level, price }));
/** The side of the largest ground, in tiles: the scene is laid out for it. */
export const GROUND_MAX = LAND[LAND.length - 1].size;
/** For each kind, the level that gives each one of it, from the first. */
export const GIVEN_AT = design.things;
/** Growth stages: 1 with nothing given, STAGES when ripe. */
export const STAGES = 10;

/** The level a total of earned experience has reached. */
export const levelOf = (earned: number) => standingOf(earned).level;

export type Tile = [x: number, y: number];

/** A turnip in its bed. `ripened` is the day it became ripe, YYYY-MM-DD. */
export type Turnip = { type: Quality; given: number; ripened?: string };

/** A thing on the ground, at the top tile of its footprint. Only a fence is turned (`rot` 1); only a bed holds a turnip. */
export type Thing = { kind: Kind; x: number; y: number; rot: 0 | 1; turnip?: Turnip };

/** The gathered turnips of one quality: how many, and the latest day one of them ripened. */
export type Gathered = { count: number; latest: string };

export type Homestead = {
  /** Experience spent on seeds, on growing turnips and on land. */
  spent: number;
  /** Which plot of LAND the ground has grown to, from 0. */
  land: number;
  /** Saved before the levels gave things one by one: it keeps the whole ground and every thing. */
  legacy?: true;
  /** Seeds held and not yet planted. */
  seeds: Partial<Record<Quality, number>>;
  /** The things on the ground. Whatever is owned and not here is in stock. */
  things: Thing[];
  harvest: Partial<Record<Quality, Gathered>>;
  /** Crops in stored beds, in the order the beds will be placed again. */
  storedCrops?: Turnip[];
};

const at = (kind: Kind, x: number, y: number): Thing => ({ kind, x, y, rot: 0 });

/** The homestead everyone starts with: the first plot, the few things of level 1 and the seed that is free. */
export const starter = (): Homestead => ({ spent: 0, land: 0, seeds: { ...design.starter.seeds }, things: design.starter.things.map(([kind, x, y]) => at(kind, x, y)), harvest: {} });

/** The ground's side, in tiles. */
export const groundOf = (home: Pick<Homestead, "land">) => LAND[home.land].size;
/** The plot the ground can grow to next, if it is not yet the largest. */
export const nextPlot = (home: Pick<Homestead, "land">): Plot | undefined => LAND[home.land + 1];
/** The side of the land in sight: the ground and, round it, the plot it can grow to. */
export const reachOf = (home: Pick<Homestead, "land">) => (nextPlot(home) ?? LAND[home.land]).size;

/**
 * How many of a kind there are at a level, on the ground and in stock
 * together. This and `giftsAfter` are the only readers of `legacy`: whatever
 * opens with a thing asks here, so it opens with the thing for every
 * homestead.
 */
export const ownedOf = (home: Pick<Homestead, "legacy">, level: number, kind: Kind) => (home.legacy ? GIVEN_AT[kind].length : GIVEN_AT[kind].filter((given) => given <= level).length);

/** What a level gives: how many more of each kind, and the side of the plot it puts on sale. */
export type Gift = { level: number; kinds: Partial<Record<Kind, number>>; land?: number };

const GIFTS: Gift[] = (() => {
  const gifts = new Map<number, Gift>();
  const of = (level: number) => gifts.get(level) ?? gifts.set(level, { level, kinds: {} }).get(level)!;
  for (const kind of KINDS) for (const level of GIVEN_AT[kind]) of(level).kinds[kind] = (of(level).kinds[kind] ?? 0) + 1;
  for (const plot of LAND.slice(1)) of(plot.level).land = plot.size;
  return [...gifts.values()].sort((a, b) => a.level - b.level);
})();

/** What the levels after `after` give a homestead, up to `upTo`, level by level: nothing to one that has everything already. */
export const giftsAfter = (home: Pick<Homestead, "legacy">, after: number, upTo = Infinity) => (home.legacy ? [] : GIFTS.filter((gift) => gift.level > after && gift.level <= upTo));

/** The experience free to spend: what was earned less what was spent here. */
export const freeXp = (home: Homestead, earned: number) => Math.max(0, earned - home.spent);

/** The side of the square a thing covers, in tiles. */
export const footprint = (kind: Kind) => (kind === "pond" ? 3 : kind === "house" || kind === "barn" ? 2 : 1);

/** The tiles a thing of a kind covers at (x, y). */
export function cells(kind: Kind, x: number, y: number): Tile[] {
  const n = footprint(kind);
  const out: Tile[] = [];
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) out.push([x + dx, y + dy]);
  return out;
}

export const tileKey = (x: number, y: number) => `${x},${y}`;

/** Which thing covers each tile, leaving one thing out. */
export function occupancy(things: Thing[], ignore?: Thing): Map<string, Thing> {
  const taken = new Map<string, Thing>();
  for (const thing of things) if (thing !== ignore) for (const [x, y] of cells(thing.kind, thing.x, thing.y)) taken.set(tileKey(x, y), thing);
  return taken;
}

/** The thing covering tile (x, y), if any. */
export const thingAt = (home: Homestead, x: number, y: number) => occupancy(home.things).get(tileKey(x, y));

/** Why a refused change was refused. */
export type Reason =
  | "no_xp"
  | "not_enough_xp"
  | "no_seed"
  | "not_in_stock"
  | "outside_ground"
  | "tile_taken"
  | "bed_planted"
  | "bed_empty"
  | "turnip_ripe"
  | "not_ripe"
  | "not_rotatable"
  | "unknown_thing"
  | "level_low"
  | "no_more_land";

/** Why a thing of a kind cannot stand at (x, y) of a homestead's ground, or null when it can. `ignore` is the thing being moved. */
export function placeRefusal({ things, land }: Pick<Homestead, "things" | "land">, kind: Kind, x: number, y: number, ignore?: Thing): Extract<Reason, "outside_ground" | "tile_taken"> | null {
  const n = footprint(kind);
  const ground = groundOf({ land });
  if (x < 0 || y < 0 || x + n > ground || y + n > ground) return "outside_ground";
  const taken = occupancy(things, ignore);
  return cells(kind, x, y).some(([cx, cy]) => taken.has(tileKey(cx, cy))) ? "tile_taken" : null;
}

/** A turnip's stage, 1 to STAGES: stage k + 1 once it has been given k / (STAGES − 1) of its total. */
export const stageOf = (total: number, given: number) => 1 + Math.min(STAGES - 1, Math.floor((given * (STAGES - 1)) / total));

/** The experience given at which a stage begins. */
const stageStart = (total: number, stage: number) => Math.ceil(((stage - 1) * total) / (STAGES - 1));

export type Growth = {
  total: number;
  stage: number;
  ripe: boolean;
  /** Experience still to give until it is ripe. */
  left: number;
  /** Experience given since the stage began, and the stage's whole span. */
  since: number;
  span: number;
};

/** Where a turnip stands: its stage, whether it is ripe, and how far it is through the stage. */
export function growthOf(turnip: Pick<Turnip, "type" | "given">): Growth {
  const { total } = SEEDS[turnip.type];
  const stage = stageOf(total, turnip.given);
  const ripe = turnip.given >= total;
  const since = turnip.given - stageStart(total, stage);
  const span = ripe ? since : stageStart(total, stage + 1) - stageStart(total, stage);
  return { total, stage, ripe, left: Math.max(0, total - turnip.given), since, span };
}

export const isRipe = (turnip: Pick<Turnip, "type" | "given">) => turnip.given >= SEEDS[turnip.type].total;

/** How many of a kind are in stock at a level: those owned and not on the ground. */
export const stockOf = (home: Homestead, level: number, kind: Kind) => Math.max(0, ownedOf(home, level, kind) - home.things.filter((thing) => thing.kind === kind).length);

export const bedCount = (home: Homestead) => home.things.filter((thing) => thing.kind === "bed").length;

/** The qualities of seed held, from the commonest. */
export const heldSeeds = (home: Homestead) => QUALITIES.filter((type) => (home.seeds[type] ?? 0) > 0);

/** All the seeds held, of every quality. */
export const seedTotal = (home: Homestead) => QUALITIES.reduce((sum, type) => sum + (home.seeds[type] ?? 0), 0);

/** All the gathered turnips. */
export const harvestTotal = (home: Homestead) => QUALITIES.reduce((sum, type) => sum + (home.harvest[type]?.count ?? 0), 0);

/** Whether every bed owned at a level already holds a crop, including the beds in stock. */
export function bedsFull(home: Homestead, level: number) {
  return home.things.filter((thing) => thing.turnip).length + (home.storedCrops?.length ?? 0) >= ownedOf(home, level, "bed");
}

/** One change to the homestead. A thing is named by a tile it covers. */
export type Action =
  | { action: "buy"; seed: Quality }
  | { action: "plant"; at: Tile; seed: Quality }
  | { action: "grow"; at: Tile; amount: number }
  | { action: "gather"; at: Tile }
  | { action: "place"; kind: Kind; x: number; y: number; rot?: 0 | 1 }
  | { action: "move"; from: Tile; x: number; y: number }
  | { action: "rotate"; at: Tile }
  | { action: "stock"; at: Tile }
  | { action: "expand" };

/** A change's result: the homestead after it and the experience it gave a turnip, or why it was refused. */
export type Applied = { ok: true; home: Homestead; given: number } | { ok: false; reason: Reason };

const refuse = (reason: Reason): Applied => ({ ok: false, reason });
const done = (home: Homestead, given = 0): Applied => ({ ok: true, home, given });

/** The things with one of them replaced, or taken away. */
const swap = (home: Homestead, thing: Thing, next?: Thing): Thing[] => home.things.flatMap((t) => (t === thing ? (next ? [next] : []) : [t]));

/** The tile a change names: where its thing stands. */
export const targetOf = (action: Action): Tile | null => ("at" in action ? action.at : "from" in action ? action.from : null);

function buy(home: Homestead, seed: Quality, free: number): Applied {
  const { price } = SEEDS[seed];
  if (free < price) return refuse("not_enough_xp");
  return done({ ...home, spent: home.spent + price, seeds: { ...home.seeds, [seed]: (home.seeds[seed] ?? 0) + 1 } });
}

function plant(home: Homestead, bed: Thing, seed: Quality): Applied {
  if (bed.turnip) return refuse("bed_planted");
  const held = home.seeds[seed] ?? 0;
  if (held <= 0) return refuse("no_seed");
  const seeds = { ...home.seeds, [seed]: held - 1 };
  if (held === 1) delete seeds[seed];
  return done({ ...home, seeds, things: swap(home, bed, { ...bed, turnip: { type: seed, given: 0 } }) });
}

/** A turnip grows by what was asked, by the free experience or by what it still needs, whichever is least. */
function grow(home: Homestead, bed: Thing, amount: number, free: number, today: string): Applied {
  const turnip = bed.turnip;
  if (!turnip) return refuse("bed_empty");
  const { ripe, left } = growthOf(turnip);
  if (ripe) return refuse("turnip_ripe");
  const given = Math.min(Math.floor(amount), free, left);
  if (!(given > 0)) return refuse("no_xp");
  const grown: Turnip = { type: turnip.type, given: turnip.given + given };
  if (isRipe(grown)) grown.ripened = today;
  return done({ ...home, spent: home.spent + given, things: swap(home, bed, { ...bed, turnip: grown }) }, given);
}

function gather(home: Homestead, bed: Thing, today: string): Applied {
  const turnip = bed.turnip;
  if (!turnip) return refuse("bed_empty");
  if (!isRipe(turnip)) return refuse("not_ripe");
  const before = home.harvest[turnip.type];
  const day = turnip.ripened ?? today;
  const gathered: Gathered = { count: (before?.count ?? 0) + 1, latest: before && before.latest > day ? before.latest : day };
  const { turnip: _gone, ...empty } = bed;
  return done({ ...home, harvest: { ...home.harvest, [turnip.type]: gathered }, things: swap(home, bed, empty) });
}

function place(home: Homestead, level: number, kind: Kind, x: number, y: number, rot: 0 | 1): Applied {
  if (rot && kind !== "fence") return refuse("not_rotatable");
  if (stockOf(home, level, kind) <= 0) return refuse("not_in_stock");
  const refusal = placeRefusal(home, kind, x, y);
  if (refusal) return refuse(refusal);
  const thing: Thing = { kind, x, y, rot };
  if (kind === "bed" && home.storedCrops?.length) {
    const { storedCrops: [turnip, ...remaining], ...rest } = home;
    return done({ ...rest, ...(remaining.length && { storedCrops: remaining }), things: [...home.things, { ...thing, turnip }] });
  }
  return done({ ...home, things: [...home.things, thing] });
}

function move(home: Homestead, thing: Thing, x: number, y: number): Applied {
  const refusal = placeRefusal(home, thing.kind, x, y, thing);
  return refusal ? refuse(refusal) : done({ ...home, things: swap(home, thing, { ...thing, x, y }) });
}

/** The ground grows to its next plot: from the plot's level on, for its price. Nothing on the ground moves. */
function expand(home: Homestead, level: number, free: number): Applied {
  const plot = nextPlot(home);
  if (!plot) return refuse("no_more_land");
  if (level < plot.level) return refuse("level_low");
  if (free < plot.price) return refuse("not_enough_xp");
  return done({ ...home, land: home.land + 1, spent: home.spent + plot.price });
}

/**
 * One change applied to a homestead, or the rule that refuses it. `earned` is
 * all the experience earned so far, which also gives the level; `today` dates
 * a turnip that ripens.
 */
export function apply(home: Homestead, action: Action, earned: number, today: string): Applied {
  if (action.action === "buy") return buy(home, action.seed, freeXp(home, earned));
  if (action.action === "expand") return expand(home, levelOf(earned), freeXp(home, earned));
  if (action.action === "place") return place(home, levelOf(earned), action.kind, action.x, action.y, action.rot ?? 0);
  const tile = targetOf(action)!;
  const thing = thingAt(home, tile[0], tile[1]);
  if (!thing) return refuse("unknown_thing");
  switch (action.action) {
    case "move":
      return move(home, thing, action.x, action.y);
    case "rotate":
      return thing.kind === "fence" ? done({ ...home, things: swap(home, thing, { ...thing, rot: thing.rot ? 0 : 1 }) }) : refuse("not_rotatable");
    case "stock":
      return done({
        ...home,
        things: swap(home, thing),
        ...(thing.turnip && { storedCrops: [...(home.storedCrops ?? []), thing.turnip] }),
      });
  }
  if (thing.kind !== "bed") return refuse("unknown_thing");
  switch (action.action) {
    case "plant":
      return plant(home, thing, action.seed);
    case "grow":
      return grow(home, thing, action.amount, freeXp(home, earned), today);
    case "gather":
      return gather(home, thing, today);
  }
}

/** A date's calendar day where the learner is, YYYY-MM-DD. */
export function dayOf(date: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
