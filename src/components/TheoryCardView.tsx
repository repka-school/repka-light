import { LessonText } from "@/ui/components/LessonText";
import { PracticeAudio } from "@/components/PracticeAudio";
import { BookOpen } from "lucide-react";
import { PageHeading } from "@/ui/components/PageHeading";
import { RichBody } from "@/ui/components/RichBody";
import { TheoryBlocks } from "@/components/TheoryBlocks";
import { Screen, TheoryScreens } from "@/components/TheoryScreens";
import { hasScreens, theoryScreens } from "@/lesson/theoryScreens";
import type { TheoryCard } from "@/content/types";
import { bodyLabels, t } from "@/strings";

import { useMemo, type ReactNode } from "react";

/**
 * `children` follow the card's text inside the card: the solved rows of a drill lesson.
 * `seen` says the learner has been through the card: its screens then open as the whole card.
 * `onRead` is told when the last screen of a card in screens has been reached.
 */
export function TheoryCardView({ card, seen = false, onRead, children }: { card: TheoryCard; seen?: boolean; onRead?: () => void; children?: ReactNode }) {
  const screens = useMemo(() => theoryScreens(card.body), [card.body]);
  return (
    <article className="question-card theory-card">
      <div className="theory-heading">
        {card.title && !card.speakingModel && (
          <p className="theory-label">
            <BookOpen aria-hidden="true" />
            {t.theory}
          </p>
        )}
        <PageHeading><LessonText>{card.title || t.theory}</LessonText></PageHeading>
      </div>
      {card.body && !hasScreens(screens) && <RichBody html={card.body} className="question-body" {...bodyLabels} />}
      {screens.length > 1 && <TheoryScreens key={card.id} screens={screens} whole={seen} onRead={onRead} />}
      {screens.length === 1 && screens[0].task && <div className="theory-screens"><Screen key={card.id} screen={screens[0]} /></div>}
      {card.blocks.length > 0 && <TheoryBlocks key={card.id} blocks={card.blocks} models={card.audioModels && <PracticeAudio models={card.audioModels} />} />}
      {card.speakingModel && <PracticeAudio key={card.id} cue={card.speakingModel} speaking />}
      {children}
    </article>
  );
}
