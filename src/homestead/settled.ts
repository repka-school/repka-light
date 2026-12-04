// A homestead with everything open, for the tests: the whole ground and every
// thing, as one saved before the levels gave things one by one. A spare bed,
// two bushes, a hen and the birdhouse are in stock.
import { LAND, type Homestead, type Kind, type Thing } from "./rules";

const at = (kind: Kind, x: number, y: number): Thing => ({ kind, x, y, rot: 0 });

export const settled = (): Homestead => ({
  spent: 0,
  land: LAND.length - 1,
  legacy: true,
  seeds: { common: 1 },
  things: [
    at("house", 1, 1),
    at("barn", 6, 1),
    ...Array.from({ length: 10 }, (_, x) => at("fence", x, 0)),
    at("tree", 9, 3),
    at("tree", 1, 8),
    at("bush", 3, 3),
    at("bush", 4, 3),
    at("bush", 8, 8),
    at("bush", 6, 10),
    at("cat", 4, 7),
    at("dog", 7, 5),
    at("cow", 10, 3),
    at("chicken", 6, 4),
    at("chicken", 8, 5),
    at("pond", 8, 9),
    at("bed", 2, 5),
    at("bed", 3, 5),
    at("bed", 4, 5),
  ],
  harvest: {},
});
