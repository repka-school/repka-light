import type { CSSProperties } from "react";
import type { DrillFact } from "@/content/types";
import { t } from "@/strings";

export type SequenceFact = DrillFact & { terms: (number | null)[] };
export const isSequence = (fact: DrillFact): fact is SequenceFact => fact.terms !== undefined;

/** The row as it is read aloud: the gap by name, or filled once the row is solved. */
export const sequenceText = ({ terms, answer }: SequenceFact, solved: boolean) =>
  terms.map((term) => term ?? (solved ? answer : t.drill.gap)).join(", ");

/**
 * A row of numbers as tiles, the one asked for dashed. Solved, it shows the answer in the gap and
 * the rule on the tiles: an arc with its step from each tile to the next of its row, the second of
 * two rows under the tiles, and an outline on the tiles the rule names. A screen reader gets the
 * row from `sequenceText` and the rule from the words beside it.
 */
export function SequenceRow({ fact, solved }: { fact: SequenceFact; solved: boolean }) {
  const { terms, answer, hops = [], rows = 1, marks = [] } = fact;
  const digits = String(Math.max(answer, ...terms.map((term) => term ?? 0))).length;
  const room = terms.length * digits;
  // Two steps in turn are told apart by their arcs as well as their labels.
  const inTurn = rows === 1 && hops.length > 2 && hops[0] !== hops[1] && hops.every((hop, index) => hop === hops[index % 2]);
  return (
    <div className="sequence" aria-hidden="true" data-solved={solved || undefined} data-rows={rows} data-room={room > 15 ? "tight" : room > 10 ? "close" : undefined} style={{ "--terms": terms.length } as CSSProperties}>
      {terms.map((term, index) => {
        const hop = solved ? hops[index - rows] : undefined;
        const second = rows === 2 ? index % 2 === 1 : inTurn && index % 2 === 0;
        return (
          <span key={index} className="sequence-tile" data-gap={term === null || undefined} data-second={(rows === 2 && second) || undefined} data-mark={(solved && marks.includes(index)) || undefined}>
            {hop !== undefined && <span className="sequence-hop" data-span={rows} data-second={second || undefined} data-under={(rows === 2 && second) || undefined}><span>{hop}</span></span>}
            {term ?? (solved ? answer : "?")}
          </span>
        );
      })}
    </div>
  );
}
