import { LessonText } from "@/ui/components/LessonText";
import { PracticeAudio } from "@/components/PracticeAudio";
import { BookOpen } from "lucide-react";
import { PageHeading } from "@/ui/components/PageHeading";
import { RichBody } from "@/ui/components/RichBody";
import { TheoryBlocks } from "@/components/TheoryBlocks";
import type { TheoryCard } from "@/content/types";
import { bodyLabels, t } from "@/strings";

import type { ReactNode } from "react";

/** `children` follow the card's text inside the card: the solved rows of a drill lesson. */
export function TheoryCardView({ card, children }: { card: TheoryCard; children?: ReactNode }) {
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
      {card.body && <RichBody html={card.body} className="question-body" {...bodyLabels} />}
      {card.blocks.length > 0 && <TheoryBlocks key={card.id} blocks={card.blocks} models={card.audioModels && <PracticeAudio models={card.audioModels} />} />}
      {card.speakingModel && <PracticeAudio key={card.id} cue={card.speakingModel} speaking />}
      {children}
    </article>
  );
}
