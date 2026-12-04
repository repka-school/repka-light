import { POOL, range, sample, spread } from "./drill-pool.mjs";

/**
 * Rows of numbers with one of them to find. A lesson's `drill` names the rule with `sequence`:
 * - `step`: the same number added or subtracted, with `steps` and `limit` 20, 100 or 1000;
 * - `ratio`: the same number multiplied by, or divided by with `down: true`, with `ratios` and `limit`;
 * - `growing`: a step that changes `by` one of the numbers given each time, or with `by: double` doubles;
 * - `alternate`: two steps in turn, the `pair` add-add, add-subtract or multiply-add;
 * - `twin`: two rows in turn;
 * - `sum`: each number the sum of the two before it;
 * - `linear`: multiply by one of `ratios`, then add one of `shifts`;
 * - `list`: the `rows` written in the lesson, each with its `terms`, its `rule` and, to show the steps
 *   between them, `steps: true`;
 * - `mixed`: the rows `of` other lessons of the course, in equal shares.
 * `step`, `ratio` and `list` take `gap`: `end` (the next number, the default), `first`, `inside` or `any`.
 *
 * A game shows the row as tiles. Once it is answered it draws `hops`, the step between neighbours (with
 * `rows: 2`, between the neighbours of each of the two rows), outlines the tiles in `marks` and tells the `rule`.
 */

const BOX = "□";
/** A row is at most seven tiles, and its tile count times the digits of its largest number is at most this, so it reads at 320px. */
const ROOM = 18;
/** A lesson needs more rows than a game asks, or every game is the same ten. */
const FEWEST = 12;

const signed = (n) => (n < 0 ? `−${-n}` : `+${n}`);
const fold = (ratio) => `в ${ratio} ${ratio >= 2 && ratio <= 4 ? "раза" : "раз"}`;
const differences = (a) => a.slice(1).map((value, index) => value - a[index]);
const fits = (terms, limit = Infinity) => terms.length <= 7 && terms.every((term) => Number.isInteger(term) && term >= 0 && term <= limit)
  && terms.length * String(Math.max(...terms)).length <= ROOM;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
/** A line of arithmetic inside a rule, kept on one line of the screen. */
const sum = (text) => text.replaceAll(" ", "\u00a0");

/* One answer ---------------------------------------------------------------- */

const constant = (values) => values.every((value) => value === values[0]);
/** The same whole ratio from 2 up, read forwards or backwards. */
function geometric(values) {
  const grows = (a) => Number.isInteger(a[1] / a[0]) && a[1] / a[0] >= 2 && a.every((value, index) => index === 0 || value === a[index - 1] * (a[1] / a[0]));
  return grows(values) || grows(values.toReversed());
}

/**
 * The rules a learner may read in a row, each a test of the whole row. A rule counts only when the
 * known terms fix its numbers and confirm them once more, so each asks for enough terms besides the gap.
 */
const readings = [
  // The same step.
  (a) => a.length >= 4 && a[1] !== a[0] && constant(differences(a)),
  // The same ratio.
  (a) => a.length >= 4 && geometric(a),
  // A step that changes by the same number. Three known terms are enough to see a small change: 1, 2, 4 and then 7.
  (a) => {
    const changes = differences(differences(a));
    return changes[0] !== 0 && constant(changes) && (a.length >= 5 || (a.length === 4 && Math.abs(changes[0]) <= 3));
  },
  // A step that is multiplied each time, which is also how «×2 + 1» reads.
  (a) => a.length >= 5 && !differences(a).includes(0) && geometric(differences(a)),
  // The sum of the two before.
  (a) => a.length >= 4 && a.every((value, index) => index < 2 || value === a[index - 1] + a[index - 2]),
  // Two steps in turn, each an addition or a multiplication seen twice among the known terms.
  (a, gap) => [0, 1].every((turn) => {
    const steps = range(0, a.length - 2).filter((index) => index % 2 === turn);
    if (steps.filter((index) => index !== gap && index + 1 !== gap).length < 2) return false;
    const added = steps.map((index) => a[index + 1] - a[index]);
    const multiplied = steps.map((index) => a[index + 1] / a[index]);
    return (added[0] !== 0 && constant(added)) || (Number.isInteger(multiplied[0]) && multiplied[0] >= 2 && constant(multiplied));
  }),
  // Two rows in turn, each with three known terms.
  (a, gap) => [0, 1].every((turn) => {
    const row = a.filter((_, index) => index % 2 === turn);
    return row.length - (gap % 2 === turn ? 1 : 0) >= 3 && (constant(differences(row)) || geometric(row));
  }),
];

/** Every number that some reading puts in the gap of a row, `null` in `shown`. A row is fit for a game when this is its answer alone. */
export function continuations(shown) {
  const gap = shown.indexOf(null);
  const at = (index) => (index >= 0 && index < shown.length && index !== gap ? shown[index] : undefined);
  const has = (...values) => !values.includes(undefined);
  const candidates = new Set();
  const propose = (...values) => {
    for (const value of values) if (Number.isInteger(value) && value >= 0) candidates.add(value);
  };
  const [l3, l2, l1, r1, r2, r3] = [-3, -2, -1, 1, 2, 3].map((distance) => at(gap + distance));
  // One row: the same step or ratio, the sum of two, a step that changes by a number or by a factor.
  if (has(l1, l2)) propose(2 * l1 - l2, l1 * l1 / l2, l1 + l2);
  if (has(r1, r2)) propose(2 * r1 - r2, r1 * r1 / r2, r2 - r1);
  if (has(l1, r1)) propose((l1 + r1) / 2, Math.sqrt(l1 * r1), r1 - l1);
  if (has(l1, l2, l3)) propose(3 * l1 - 3 * l2 + l3);
  if (has(r1, r2, r3)) propose(3 * r1 - 3 * r2 + r3);
  if (has(l1, r1, r2)) propose((l1 - r2 + 3 * r1) / 3);
  if (has(l2, l1, r1)) propose((r1 + 3 * l1 - l2) / 3);
  for (const factor of range(2, 10).flatMap((n) => [n, 1 / n])) {
    if (has(l1, l2)) propose(Math.round(l1 + (l1 - l2) * factor));
    if (has(r1, r2)) propose(Math.round(r1 - (r2 - r1) / factor));
  }
  // Two steps in turn: the known steps that stand where the gap's own two steps do.
  for (const index of range(0, shown.length - 2)) {
    const [from, to] = [at(index), at(index + 1)];
    if (!has(from, to)) continue;
    if (has(l1) && (index - gap + 1) % 2 === 0) propose(l1 + to - from, l1 * to / from);
    if (has(r1) && (index - gap) % 2 === 0) propose(r1 - (to - from), r1 * from / to);
  }
  // Two rows in turn: the gap's own row.
  const [p2, p1, n1, n2] = [-4, -2, 2, 4].map((distance) => at(gap + distance));
  if (has(p1, p2)) propose(2 * p1 - p2, p1 * p1 / p2);
  if (has(n1, n2)) propose(2 * n1 - n2, n1 * n1 / n2);
  if (has(p1, n1)) propose((p1 + n1) / 2, Math.sqrt(p1 * n1));
  return new Set([...candidates].filter((value) => {
    const row = shown.with(gap, value);
    return readings.some((reading) => reading(row, gap));
  }));
}

/* Rows by rule -------------------------------------------------------------- */

/**
 * Each rule returns its rows whole: the terms, the `hops` and `rule` shown after the answer, and for
 * the last term asked the wrong answers a learner is likely to give: `trap`, the mistake the lesson
 * is about, and `near`.
 */

/** The step that was taken last, taken once more: the mistake of a row whose step changes. */
const lastStepAgain = (terms) => 2 * terms.at(-2) - terms.at(-3);

function stepRows({ steps, limit }) {
  const rows = [];
  for (const step of steps) {
    const size = Math.abs(step);
    for (const start of range(0, limit)) {
      const terms = range(0, 4).map((index) => start + index * step);
      if (!fits(terms, limit)) continue;
      const [low, high] = [Math.min(...terms), Math.max(...terms)];
      // Up to 1000 a step of tens starts on a round number and passes 100; a small step crosses a hundred.
      if (limit === 1000 && (size >= 10 ? start % gcd(size, 10) !== 0 || high <= 100 : Math.floor(low / 100) === Math.floor(high / 100))) continue;
      rows.push({ terms, hops: terms.slice(1).map(() => signed(step)), rule: `Каждое число на ${size} ${step > 0 ? "больше" : "меньше"} предыдущего.`, near: [terms.at(-1) + step] });
    }
  }
  return rows;
}

function ratioRows({ ratios, limit, down }) {
  const rows = [];
  for (const ratio of ratios) {
    // Starts a learner can multiply in the head: doubling goes further than the other tables.
    for (const start of range(1, ratio === 2 ? 25 : 12)) {
      const up = [5, 4].map((count) => range(0, count - 1).map((index) => start * ratio ** index)).find((terms) => fits(terms, limit));
      if (!up) continue;
      const terms = down ? up.toReversed() : up;
      const last = terms.at(-2);
      rows.push({
        terms,
        hops: terms.slice(1).map(() => `${down ? "÷" : "×"}${ratio}`),
        rule: `Каждое число ${fold(ratio)} ${down ? "меньше" : "больше"} предыдущего.`,
        trap: lastStepAgain(terms),
        near: down ? [] : [last * (ratio + 1), last * (ratio - 1)],
      });
    }
  }
  return rows;
}

function growingRows({ by }) {
  const rows = [];
  const add = (start, steps, rule) => {
    const terms = steps.reduce((row, step) => [...row, row.at(-1) + step], [start]);
    if (fits(terms, 99)) rows.push({ terms, hops: steps.map(signed), rule, trap: lastStepAgain(terms), near: by === "double" ? [2 * terms.at(-2)] : [] });
  };
  for (const start of range(1, 12)) {
    if (by === "double") {
      for (const first of range(1, 3)) add(start, range(0, 4).map((index) => first * 2 ** index), "Шаг каждый раз удваивается.");
      continue;
    }
    for (const change of by) {
      // A shrinking step starts large enough to stay a step forward to the end of the row.
      const least = change > 0 ? 1 : 1 - 4 * change;
      for (const first of range(least, least + 4)) {
        add(start, range(0, 4).map((index) => first + index * change), `Шаг каждый раз на ${Math.abs(change)} ${change > 0 ? "больше" : "меньше"}.`);
      }
    }
  }
  return rows;
}

function alternateRows({ pair }) {
  const plus = (n) => ({ label: signed(n), apply: (value) => value + n });
  const times = (n) => ({ label: `×${n}`, apply: (value) => value * n });
  const turns = [];
  if (pair === "add-add") {
    for (const a of range(1, 5)) for (const b of range(1, 5)) if (a !== b) turns.push([plus(a), plus(b)]);
  } else if (pair === "add-subtract") {
    for (const a of range(1, 6)) for (const b of range(1, 6)) if (a !== b) turns.push([plus(a), plus(-b)], [plus(-b), plus(a)]);
  } else {
    for (const factor of [2, 3]) for (const shift of [-2, -1, 1, 2, 3]) turns.push([times(factor), plus(shift)], [plus(shift), times(factor)]);
  }
  const rows = [];
  for (const [first, second] of turns) {
    for (const start of range(1, pair === "add-subtract" ? 30 : 10)) {
      const terms = range(0, 5).reduce((row, index) => [...row, (index % 2 ? second : first).apply(row.at(-1))], [start]);
      if (!fits(terms, 99)) continue;
      // A product row neither stands still nor comes back to a number it has left.
      if (pair === "multiply-add" && (terms.includes(0) || new Set(terms).size < terms.length)) continue;
      rows.push({
        terms,
        hops: terms.slice(1).map((_, index) => (index % 2 ? second : first).label),
        rule: `Два шага по очереди: ${first.label}, потом ${second.label}.`,
        trap: first.apply(terms.at(-2)),
      });
    }
  }
  return rows;
}

/** A row of small numbers and a row of tens, far enough apart to be told at a glance; either may come first. */
function twinRows() {
  const rows = [];
  for (const smallStart of range(1, 9)) {
    for (const smallStep of [1, 2, 3]) {
      for (const bigStart of [10, 20, 30, 40, 50, 60]) {
        for (const bigStep of [10, 5, -5, -10, -2, -1]) {
          for (const smallFirst of [true, false]) {
            const row = (start, step, count) => range(0, count - 1).map((index) => start + index * step);
            const small = row(smallStart, smallStep, smallFirst ? 4 : 3);
            const big = row(bigStart, bigStep, smallFirst ? 3 : 4);
            if (Math.min(...big) - Math.max(...small) < 5) continue;
            const [own, other] = smallFirst ? [small, big] : [big, small];
            const [ownStep, otherStep] = smallFirst ? [smallStep, bigStep] : [bigStep, smallStep];
            const terms = own.flatMap((term, index) => (index < other.length ? [term, other[index]] : [term]));
            if (!fits(terms, 99)) continue;
            rows.push({
              terms,
              rows: 2,
              hops: terms.slice(2).map((_, index) => signed(index % 2 ? otherStep : ownStep)),
              rule: `Два ряда по очереди: ${own.join(", ")} и ${other.join(", ")}.`,
              trap: other.at(-1) + otherStep,
              near: [other.at(-1) + ownStep],
            });
          }
        }
      }
    }
  }
  return rows;
}

function sumRows() {
  const rows = [];
  for (const first of range(1, 9)) {
    for (const second of range(1, 12)) {
      const terms = range(0, 3).reduce((row) => [...row, row.at(-1) + row.at(-2)], [first, second]);
      if (!fits(terms, 99)) continue;
      const [a, b, answer] = terms.slice(-3);
      rows.push({ terms, marks: [terms.length - 3, terms.length - 2], rule: `Каждое число — сумма двух предыдущих: ${sum(`${a} + ${b} = ${answer}`)}.`, trap: lastStepAgain(terms), near: [2 * b] });
    }
  }
  return rows;
}

function linearRows({ ratios, shifts }) {
  const rows = [];
  for (const ratio of ratios) {
    for (const shift of shifts) {
      for (const start of range(1, 9)) {
        if (start * ratio + shift <= start) continue;
        const terms = [6, 5].map((count) => range(0, count - 2).reduce((row) => [...row, row.at(-1) * ratio + shift], [start])).find((row) => fits(row, 999));
        if (!terms) continue;
        const last = terms.at(-2);
        const worked = sum(`${last} × ${ratio} ${shift > 0 ? "+" : "−"} ${Math.abs(shift)} = ${last * ratio + shift}`);
        rows.push({
          terms,
          hops: terms.slice(1).map(() => `×${ratio}${signed(shift)}`),
          rule: `Умножь на ${ratio} и ${shift > 0 ? "прибавь" : "вычти"} ${Math.abs(shift)}: ${worked}.`,
          trap: last * ratio,
          near: [last * ratio - shift],
        });
      }
    }
  }
  return rows;
}

/** Every five neighbours of each row written in the lesson. */
function listRows({ rows: lists }) {
  return lists.flatMap(({ terms: list, rule, steps }) => range(0, list.length - 5).map((start) => list.slice(start, start + 5)).filter((terms) => fits(terms))
    .map((terms) => ({ terms, ...(steps ? { hops: differences(terms).map(signed) } : {}), rule, trap: lastStepAgain(terms) })));
}

/* Facts --------------------------------------------------------------------- */

/** The row as the game gets it. The wrong answers are numbers that are not in the row; they belong to a row asked for its last term. */
function fact({ terms, hops, rows, marks, rule, trap, near = [] }, gap) {
  const answer = terms[gap];
  const atEnd = gap === terms.length - 1;
  const wrong = (value) => Number.isInteger(value) && value >= 0 && !terms.includes(value);
  // Past 20 two of the usual slips keep the answer's last digit, so the digit alone does not give it away.
  const slips = answer >= 20 ? [answer - 1, answer + 1, answer - 10, answer + 10] : [answer - 1, answer + 1, answer - 2, answer + 2];
  const likely = [...new Set([...(atEnd ? near : []), ...slips])].filter((value) => wrong(value) && value !== trap);
  // A row that holds its answer's neighbours still offers three wrong answers of its own: the nearest numbers left.
  for (let distance = 2; likely.length < 3; distance++) {
    for (const value of [answer + distance, answer - distance]) if (wrong(value) && value !== trap && !likely.includes(value)) likely.push(value);
  }
  const shown = terms.with(gap, null);
  return {
    prompt: shown.map((term) => term ?? BOX).join(", "),
    answer,
    near: likely.slice(0, 5),
    ...(atEnd && wrong(trap) ? { trap } : {}),
    terms: shown,
    ...(hops ? { hops } : {}),
    ...(rows ? { rows } : {}),
    ...(marks && atEnd ? { marks } : {}),
    rule,
  };
}

const gapAt = { end: (size) => size - 1, first: () => 0, inside: (size, index) => 1 + index % (size - 2), any: (size, index) => index % size };

const rulesOf = { step: stepRows, ratio: ratioRows, growing: growingRows, alternate: alternateRows, twin: twinRows, sum: sumRows, linear: linearRows, list: listRows };

/** A lesson's rows with one answer each, at most the pool's size, the same on every build. */
function sequenceFacts(id, drill, lessonDrill) {
  const unique = (facts) => [...new Map(facts.map((item) => [item.prompt, item])).values()];
  if (drill.sequence === "mixed") {
    const course = id.slice(0, id.lastIndexOf("/"));
    const share = Math.floor(POOL / drill.of.length);
    return unique(drill.of.flatMap((slug) => {
      const other = lessonDrill(slug);
      if (!other?.sequence || other.sequence === "mixed") throw new Error(`${id}: ${slug} is not a sequence lesson of this course to mix`);
      check(`${course}/${slug}`, other);
      return sample(sequenceFacts(`${course}/${slug}`, other), share, `${id}/${slug}`);
    }));
  }
  const gap = gapAt[drill.gap ?? "end"];
  const facts = rulesOf[drill.sequence](drill).map((row, index) => fact(row, gap(row.terms.length, index)))
    .filter((item) => continuations(item.terms).isSubsetOf(new Set([item.answer])));
  return sample(unique(facts), POOL, id);
}

/* Settings ------------------------------------------------------------------ */

const whole = (min, max) => (value) => Number.isInteger(value) && value >= min && value <= max;
const listOf = (item) => (value) => Array.isArray(value) && value.length > 0 && new Set(value).size === value.length && value.every(item);
const step = (value) => whole(-100, 100)(value) && value !== 0;
const slug = (value) => typeof value === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
const listed = (value) => value !== null && typeof value === "object" && Object.keys(value).every((key) => ["terms", "rule", "steps"].includes(key))
  && Array.isArray(value.terms) && value.terms.length >= 6 && value.terms.every(whole(0, 9999))
  && typeof value.rule === "string" && value.rule.trim() !== "" && (value.steps === undefined || value.steps === true);
const gaps = (value) => value === undefined || Object.hasOwn(gapAt, value);

/** What each rule takes besides `sequence`; a key that is not here is refused. */
const settings = {
  step: { steps: listOf(step), limit: (value) => [20, 100, 1000].includes(value), gap: gaps },
  ratio: { ratios: listOf(whole(2, 10)), limit: whole(100, 10000), down: (value) => value === undefined || value === true, gap: gaps },
  growing: { by: (value) => value === "double" || listOf((n) => whole(-3, 5)(n) && n !== 0)(value) },
  alternate: { pair: (value) => ["add-add", "add-subtract", "multiply-add"].includes(value) },
  twin: {},
  sum: {},
  linear: { ratios: listOf(whole(2, 5)), shifts: listOf((n) => whole(-5, 5)(n) && n !== 0) },
  list: { rows: (value) => Array.isArray(value) && value.length > 0 && value.every(listed), gap: gaps },
  mixed: { of: (value) => listOf(slug)(value) && value.length >= 2 },
};

function check(id, drill) {
  const keys = Object.hasOwn(settings, drill.sequence) ? settings[drill.sequence] : undefined;
  const valid = keys && Object.keys(drill).every((key) => key === "sequence" || Object.hasOwn(keys, key))
    && Object.entries(keys).every(([key, accepts]) => accepts(drill[key]));
  if (!valid) throw new Error(`${id}: unsupported sequence drill ${JSON.stringify(drill)}; the settings are listed in scripts/sequence-drills.mjs`);
}

/** The pool of a sequence lesson and the rows its first card shows solved. `lessonDrill` gives the drill of another lesson of the course, for `mixed`. */
export function sequenceContent(id, drill, lessonDrill = () => undefined) {
  check(id, drill);
  const facts = sequenceFacts(id, drill, lessonDrill);
  if (facts.length < FEWEST) throw new Error(`${id}: ${facts.length} rows with one answer, fewer than ${FEWEST}, for ${JSON.stringify(drill)}`);
  return { facts, examples: spread(facts, 4), untimed: true };
}
