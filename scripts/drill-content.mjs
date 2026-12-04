import { algebraContent } from "./algebra-drills.mjs";

/** The most facts a lesson publishes; a game draws ten of them at random. */
const POOL = 120;
/** Seconds per question when a kind of drill does not need more. */
const QUICK = 5;

const range = (first, last) => last < first ? [] : Array.from({ length: last - first + 1 }, (_, index) => first + index);
const tableNumber = (value) => Number.isInteger(value) && value >= 2 && value <= 10;
const BOX = "□";

/** Pick examples across the range of the lesson for its table. */
function spread(facts, count) {
  if (facts.length <= count) return facts;
  return Array.from({ length: count }, (_, index) => facts[Math.round(index * (facts.length - 1) / (count - 1))]);
}

/** A reproducible sample in the pool's own order: every build of a lesson publishes the same facts. */
function sample(items, count, seedText) {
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

function mixedExamples(facts, alternateFacts, perPool) {
  const alternates = spread(alternateFacts, perPool);
  return spread(facts, perPool).flatMap((fact, index) => [fact, alternates[index]]);
}

/** Wrong answers a learner is likely to give, without the answer itself, repeats or values out of range. */
function near(answer, candidates, { min = 0, max = Infinity } = {}) {
  return [...new Set(candidates)].filter((n) => Number.isInteger(n) && n !== answer && n >= min && n <= max);
}

/** `near` holds likely wrong answers the game picks from; a `trap`, the mistake a lesson is about, is always offered. */
const fact = (prompt, answer, wrong = {}) => ({
  prompt,
  answer,
  ...(wrong.near?.length ? { near: wrong.near } : {}),
  ...(wrong.trap !== undefined && wrong.trap !== answer ? { trap: wrong.trap } : {}),
});

/* Addition and subtraction ------------------------------------------------ */

/**
 * Pairs `left + right = sum` for a lesson. Up to 10 and 20 have no zeros; up to 20 has every sum
 * from 11 on, with one-digit and teen addends. Up to 100 is two two-digit numbers that are not round,
 * round tens (`operand: tens`), or a two-digit number and a one-digit one (`operand: ones`).
 * `regroup` keeps only the pairs that cross ten, or only those that do not.
 */
function additionPairs({ limit, regroup, operand }) {
  const pairs = [];
  const add = (left, right) => {
    const carries = left % 10 + right % 10 >= 10;
    if (regroup === undefined || carries === regroup) pairs.push({ left, right, sum: left + right });
  };
  for (const left of range(1, limit)) {
    for (const right of range(1, limit - left)) {
      if (limit === 10) add(left, right);
      else if (limit === 20) { if (left + right > 10) add(left, right); }
      else if (operand === "tens") { if (left % 10 === 0 && right % 10 === 0) add(left, right); }
      else if (operand === "ones") { if (left > 10 && right < 10) add(left, right); }
      else if (left > 10 && right > 10 && left % 10 && right % 10) add(left, right);
    }
  }
  return pairs;
}

function additiveNear(answer, { limit, operand }) {
  if (operand === "tens") return near(answer, [answer - 20, answer - 10, answer + 10, answer + 20], { max: limit });
  // Up to 100 the units digit alone must not give the answer away: two candidates share it.
  if (limit === 100) return near(answer, [answer - 10, answer + 10, answer - 1, answer + 1], { max: limit });
  return undefined;
}

function additiveContent(id, drill) {
  const { operation, limit, form, operand } = drill;
  const pairs = sample(additionPairs(drill), POOL, id);
  const missing = form === "missing";
  const wrong = (answer) => ({ near: additiveNear(answer, drill) });
  const addition = () => pairs.map(({ left, right, sum }, index) => {
    if (!missing) return fact(`${left} + ${right}`, sum, wrong(sum));
    return index % 2 ? fact(`${BOX} + ${right} = ${sum}`, left, wrong(left)) : fact(`${left} + ${BOX} = ${sum}`, right, wrong(right));
  });
  const subtraction = () => pairs.map(({ left, right, sum }, index) => {
    if (!missing) return fact(`${sum} − ${right}`, left, wrong(left));
    return index % 2 ? fact(`${BOX} − ${right} = ${left}`, sum, wrong(sum)) : fact(`${sum} − ${BOX} = ${left}`, right, wrong(right));
  });
  const twoDigit = limit === 100 && operand !== "tens";
  const seconds = (twoDigit ? (operand === "ones" ? 7 : 10) : QUICK) + (missing ? 3 : 0);
  const common = { ...(missing ? { equation: true } : {}), seconds };
  if (operation === "mixed") {
    const facts = addition();
    const alternateFacts = subtraction();
    return { ...common, column: "Пример", facts, alternateFacts, examples: mixedExamples(facts, alternateFacts, 4) };
  }
  const facts = operation === "add" ? addition() : subtraction();
  return { ...common, column: missing ? "Пример" : operation === "add" ? "Сложение" : "Вычитание", facts, examples: spread(facts, 8) };
}

/* Multiplication and division --------------------------------------------- */

const product = (a, b) => fact(`${a} × ${b}`, a * b, { near: near(a * b, [a * (b - 1), a * (b + 1), (a - 1) * b, (a + 1) * b]) });

/** One table both ways: `7 × n` in its table, and `n × 7` in the game as well. */
function factorContent(factor) {
  const table = range(1, 10).map((n) => product(factor, n));
  const turned = range(2, 10).filter((n) => n !== factor).map((n) => product(n, factor));
  return { column: "Умножение", facts: [...table, ...turned], examples: table, seconds: QUICK };
}

/** Several tables mixed, each fact both ways; `form: missing` asks for a factor instead. */
function factorsContent(id, factors, form) {
  const facts = new Map();
  for (const a of factors) {
    for (const b of range(2, 10)) {
      for (const [x, y] of [[a, b], [b, a]]) {
        if (form !== "missing") facts.set(`${x} × ${y}`, product(x, y));
        else if (x === a) facts.set(`${x} × ${BOX} = ${x * y}`, fact(`${x} × ${BOX} = ${x * y}`, y));
        else facts.set(`${BOX} × ${y} = ${x * y}`, fact(`${BOX} × ${y} = ${x * y}`, x));
      }
    }
  }
  const pool = sample([...facts.values()], POOL, id);
  const examples = spread(pool, 10);
  if (form === "missing") return { column: "Пример", facts: pool, examples, equation: true, seconds: 7 };
  return { column: "Умножение", facts: pool, examples, seconds: QUICK };
}

const quotient = (divisor, n) => fact(`${divisor * n} ÷ ${divisor}`, n);

function divisorsContent(id, divisors) {
  const facts = sample(divisors.flatMap((divisor) => range(1, 10).map((n) => quotient(divisor, n))), POOL, id);
  return { column: "Деление", facts, examples: spread(facts, 10), seconds: QUICK };
}

/** An answer with a remainder is the number `quotient · 100 + remainder`, shown through its label. */
const withRemainder = (q, r) => q * 100 + r;
const remainderLabel = (code) => {
  const q = Math.floor(code / 100);
  const r = code % 100;
  return r ? `${q} (ост. ${r})` : String(q);
};

/** The trap keeps a remainder not smaller than the divisor, the mistake this lesson is about. */
function remainderContent(id, divisors) {
  const facts = divisors.flatMap((d) => range(1, 9).flatMap((q) => range(1, d - 1).map((r) => {
    const answer = withRemainder(q, r);
    const candidates = [withRemainder(q, r - 1), withRemainder(q + 1, r), withRemainder(q - 1, r)];
    if (r + 1 < d) candidates.push(withRemainder(q, r + 1));
    return fact(`${d * q + r} ÷ ${d}`, answer, {
      near: near(answer, candidates, { min: 100 }),
      trap: q > 1 ? withRemainder(q - 1, r + d) : undefined,
    });
  })));
  const pool = sample(facts, POOL, id);
  return { column: "Деление", facts: pool, examples: spread(pool, 8), answerLabel: remainderLabel, seconds: 10 };
}

/** A two-digit number times a one-digit one, the product at most 100, both ways round; or the division back. */
function beyondTableContent(id, operation) {
  const pairs = range(11, 49).filter((a) => a % 10).flatMap((a) => range(2, 9).filter((b) => a * b <= 100).map((b) => [a, b]));
  if (operation === "multiply") {
    const wrong = (a, b) => ({ near: near(a * b, [a * b - 10, a * b + 10, a * (b - 1), a * (b + 1)]) });
    const facts = sample(pairs.flatMap(([a, b]) => [fact(`${a} × ${b}`, a * b, wrong(a, b)), fact(`${b} × ${a}`, a * b, wrong(a, b))]), POOL, id);
    return { column: "Умножение", facts, examples: spread(facts, 8), seconds: 12 };
  }
  const facts = sample(pairs.map(([a, b]) => fact(`${a * b} ÷ ${b}`, a, { near: near(a, [a - 10, a + 10, a - 1, a + 1], { min: 1 }) })), POOL, id);
  return { column: "Деление", facts, examples: spread(facts, 8), seconds: 12 };
}

function squaresContent() {
  const facts = range(1, 20).map((n) => fact(`${n}²`, n * n, { near: near(n * n, [(n - 1) ** 2, (n + 1) ** 2, n * n - 10, n * n + 10], { min: 1 }) }));
  return { column: "Квадрат", facts, seconds: QUICK };
}

/* Order of operations ----------------------------------------------------- */

/** An expression whose answer is a whole number up to max; a wrong order that gives another whole number is its trap. */
function expression(prompt, answer, wrongOrder, max) {
  if (!Number.isInteger(answer) || answer < 0 || answer > max) return [];
  const trap = Number.isInteger(wrongOrder) && wrongOrder >= 0 ? wrongOrder : undefined;
  return [fact(prompt, answer, { trap, near: near(answer, [answer - 1, answer + 1, answer - 10, answer + 10]) })];
}

/**
 * Up to 20, three numbers added and subtracted from left to right; the trap does the second step
 * first. Up to 100, × and ÷ before + and − (the trap goes left to right), and in the other half
 * brackets first (the trap ignores them).
 */
function orderContent(id, limit) {
  if (limit === 20) {
    const facts = range(5, 20).flatMap((a) => range(2, 9).flatMap((b) => range(2, 9).flatMap((c) => a - b < 0 ? [] : [
      ...expression(`${a} − ${b} + ${c}`, a - b + c, a - (b + c), 20),
      ...expression(`${a} − ${b} − ${c}`, a - b - c, a - (b - c), 20),
    ])));
    const pool = sample(facts, POOL, id);
    return { column: "Пример", facts: pool, examples: spread(pool, 8), seconds: 10 };
  }
  const facts = [];
  const alternateFacts = [];
  for (const a of range(2, 30)) {
    for (const b of range(2, 9)) {
      for (const c of range(2, 9)) {
        facts.push(
          ...expression(`${a} + ${b} × ${c}`, a + b * c, (a + b) * c, 100),
          ...expression(`${a} − ${b} × ${c}`, a - b * c, (a - b) * c, 100),
          ...expression(`${a} + ${b * c} ÷ ${c}`, a + b, (a + b * c) / c, 100),
          ...expression(`${a} − ${b * c} ÷ ${c}`, a - b, (a - b * c) / c, 100),
        );
        const sum = a + b * c - a % c;
        alternateFacts.push(
          ...expression(`(${a} + ${b}) × ${c}`, (a + b) * c, a + b * c, 100),
          ...expression(`${c} × (${a} − ${b})`, c * (a - b), c * a - b, 100),
          ...expression(`(${a} + ${sum - a}) ÷ ${c}`, sum / c, a + (sum - a) / c, 100),
        );
      }
    }
  }
  const pool = sample(facts, POOL, id);
  const alternates = sample(alternateFacts, POOL, `${id}/brackets`);
  return { column: "Пример", facts: pool, alternateFacts: alternates, examples: mixedExamples(pool, alternates, 4), seconds: 15 };
}

/* Settings ---------------------------------------------------------------- */

const numberList = (value, min, max) => Array.isArray(value) && value.length >= 2 && new Set(value).size === value.length
  && value.every((n) => Number.isInteger(n) && n >= min && n <= max);
const only = (drill, allowed) => Object.keys(drill).every((key) => allowed.includes(key));

/**
 * The settings of a drill lesson:
 * - `factor` or `divisor` from 2 to 10: one table; `squares: true`: squares up to 20;
 * - `factors`: several tables mixed (0 and 1 allowed), with `form: missing` a factor to find;
 * - `divisors`: several division tables mixed, with `remainder: true` division with a remainder;
 * - `operation` add, subtract or mixed with `limit` 10, 20 or 100, and optionally `regroup`,
 *   `form: missing`, and up to 100 `operand: tens` or `ones`;
 * - `operation` multiply or divide with `limit: 100`: beyond the table;
 * - `operation: order` with `limit` 20 or 100: the order of operations;
 * - `algebra`: a skill from algebra-drills.mjs.
 */
function drillContent(id, drill) {
  const { factor, divisor, factors, divisors, squares, operation, limit, regroup, operand, form, remainder } = drill;
  const keys = Object.keys(drill);
  if (keys.length === 1) {
    if (drill.algebra !== undefined) {
      const content = algebraContent(id, drill.algebra);
      return { ...content, examples: mixedExamples(content.facts, content.alternateFacts, 3), seconds: QUICK };
    }
    if (tableNumber(factor)) return factorContent(factor);
    if (tableNumber(divisor)) return { column: "Деление", facts: range(1, 10).map((n) => quotient(divisor, n)), seconds: QUICK };
    if (squares === true) return squaresContent();
  }
  if (factors !== undefined && only(drill, ["factors", "form"]) && (form === undefined || form === "missing")
    && numberList(factors, form === "missing" ? 2 : 0, 10)) return factorsContent(id, factors, form);
  if (divisors !== undefined && only(drill, ["divisors", "remainder"]) && numberList(divisors, 2, 10)) {
    if (remainder === undefined) return divisorsContent(id, divisors);
    if (remainder === true && !divisors.includes(10)) return remainderContent(id, divisors);
  }
  if ((operation === "multiply" || operation === "divide") && limit === 100 && keys.length === 2) return beyondTableContent(id, operation);
  if (operation === "order" && (limit === 20 || limit === 100) && keys.length === 2) return orderContent(id, limit);
  const additive = ["add", "subtract", "mixed"].includes(operation) && only(drill, ["operation", "limit", "regroup", "operand", "form"])
    && (form === undefined || form === "missing") && (regroup === undefined || typeof regroup === "boolean");
  const shape = limit === 10 ? regroup === undefined && operand === undefined
    : limit === 20 ? operand === undefined
      : limit === 100 && (operand === undefined || operand === "ones" || (operand === "tens" && regroup === undefined));
  if (additive && shape) return additiveContent(id, drill);
  throw new Error(`${id}: unsupported drill ${JSON.stringify(drill)}; the settings are listed in scripts/drill-content.mjs`);
}

export function drillCards(id, title, drill, introHtml = "") {
  const { column, facts, alternateFacts, examples = facts, answerLabel, equation, seconds } = drillContent(id, drill);
  const all = [...facts, ...(alternateFacts ?? [])];
  const values = new Set(all.flatMap(({ answer, near = [], trap }) => [answer, ...near, ...(trap === undefined ? [] : [trap])]));
  const answerLabels = answerLabel && Object.fromEntries([...values].map((value) => [value, answerLabel(value)]));
  const rows = examples.map(({ prompt, promptHtml, answer }) => `<tr><th scope="row">${promptHtml ?? prompt}</th><td>${answerLabels?.[answer] ?? answer}</td></tr>`).join("");
  const body = `${introHtml}<table><thead><tr><th scope="col">${column}</th><th scope="col">Результат</th></tr></thead><tbody>${rows}</tbody></table>`;
  return [
    { kind: "theory", id: `${id}/table`, title, body, blocks: [] },
    { kind: "drill", id: `${id}/game`, facts, alternateFacts, answerLabels, equation, seconds },
  ];
}
