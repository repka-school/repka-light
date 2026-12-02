import { LessonText } from "@/ui/components/LessonText";
import type { Choice } from "@/content/types";
import { t } from "@/strings";
import { Button } from "@/ui/components/ui/button";

type Props = {
  choices: Choice[];
  selected: number[];
  settled: boolean;
  onSelect: (id: number) => void;
};

export function WordBank({ choices, selected, settled, onSelect }: Props) {
  const phrase = selected.map((id) => choices.find((word) => word.id === id)?.text).join(" ");
  return (
    <section className="word-bank" aria-label={t.wordBank}>
      <p className="word-bank-sentence" aria-live="polite" aria-atomic="true">
        <span className="sr-only">{t.sentence}. </span>
        <LessonText>{phrase || t.emptySentence}</LessonText>
      </p>
      {!settled && <>
        <p>{t.pickWords}</p>
        <div className="word-bank-tiles">
          {choices.map((word) => (
            <Button key={word.id} type="button" variant="outline" aria-pressed={selected.includes(word.id)} onClick={() => onSelect(word.id)}>
              <LessonText>{word.text}</LessonText>
            </Button>
          ))}
        </div>
      </>}
    </section>
  );
}
