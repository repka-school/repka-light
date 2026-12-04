import { expect, it, vi } from "vitest";
import { drillQuestions } from "./drill";

const facts = Array.from({ length: 10 }, (_, index) => ({ prompt: `2 + ${index + 1}`, answer: index + 3 }));
const subtraction = facts.map(({ answer }) => ({ prompt: `${answer} − 2`, answer: answer - 2 }));

it.each([
  { name: "single-operation", facts },
  { name: "mixed", facts, alternateFacts: subtraction },
])("balances answer keys and prevents triples in a $name game", (drill) => {
  // Independent shuffles with this random source used to give every answer the same key.
  const random = vi.spyOn(Math, "random").mockReturnValue(0);
  try {
    const positions = drillQuestions(drill).map(({ answer, options }) => options.indexOf(answer));
    const counts = [0, 1, 2].map((key) => positions.filter((position) => position === key).length);
    expect(counts.sort()).toEqual([3, 3, 4]);
    expect(positions.some((key, index) => key === positions[index - 1] && key === positions[index - 2])).toBe(false);
  } finally {
    random.mockRestore();
  }
});

it("offers a fact's trap every time and fills the other wrong answer from its likely mistakes", () => {
  const trapped = Array.from({ length: 10 }, (_, index) => ({ prompt: `${index + 10} + 5 × 2`, answer: index + 20, trap: (index + 15) * 2, near: [index + 19, index + 21] }));
  for (let round = 0; round < 20; round++) {
    for (const { answer, options, trap, near } of drillQuestions({ facts: trapped }) as (ReturnType<typeof drillQuestions>[number] & { trap?: number; near?: number[] })[]) {
      expect(trap).toBeUndefined();
      expect(near).toBeUndefined();
      expect(options).toContain(answer);
      expect(options).toContain((answer + 15 - 20) * 2);
      expect(options.filter((value) => value === answer - 1 || value === answer + 1)).toHaveLength(1);
    }
  }
});
