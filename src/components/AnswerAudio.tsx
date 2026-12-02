import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { Volume2 } from "lucide-react";
import type { Lesson, QuestionCard } from "@/content/types";
import { RichBody } from "@/ui/components/RichBody";
import { Button } from "@/ui/components/ui/button";
import { bodyLabels, t } from "@/strings";

type Recordings = NonNullable<Lesson["audio"]>;
type Props = {
  card: QuestionCard;
  recordings: Recordings;
  settled: boolean;
  correct: boolean;
  playWord?: Ref<() => void>;
};

// Preserve the builder's sanitized markup. Only replace recorded words in text nodes.
function playableWords(html: string, words: Map<string, string>) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    if (node.parentElement?.closest("a, button, math")) continue;
    const value = node.data;
    const replacement = document.createDocumentFragment();
    let offset = 0;
    for (const match of value.matchAll(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)) {
      const word = match[0].toLowerCase().replaceAll("’", "'");
      if (!words.has(word)) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "spoken-word";
      button.dataset.word = word;
      button.lang = "en";
      button.textContent = match[0];
      button.setAttribute("aria-label", t.listen + " " + match[0]);
      replacement.append(value.slice(offset, match.index), button);
      offset = match.index + match[0].length;
    }
    if (offset) {
      replacement.append(value.slice(offset));
      node.replaceWith(replacement);
    }
  }
  return template.innerHTML;
}

export function AnswerAudio({ card, recordings, settled, correct, playWord }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [failed, setFailed] = useState(false);
  const words = useMemo(() => new Map(recordings.map(({ word, src }) => [word.toLowerCase(), src])), [recordings]);
  const word = recordings.find(({ word }) => word.toLowerCase() === card.focusWord);
  const targetSrc = card.answerAudio?.src ?? word?.src;
  const targetText = card.answerAudio?.text ?? word?.word;
  const explanation = useMemo(() => correct && card.explanation ? playableWords(card.explanation, words) : card.explanation, [correct, card.explanation, words]);
  useEffect(() => {
    const player = audio.current;
    return () => player?.pause();
  }, []);
  function play(src: string) {
    const player = audio.current;
    if (!player) return;
    setFailed(false);
    player.src = src;
    void player.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === "AbortError") return;
      if (player === audio.current) setFailed(true);
    });
  }
  useImperativeHandle(playWord, () => () => { if (targetSrc) play(targetSrc); }, [targetSrc]);
  return <>
    <audio ref={audio} preload="none" />
    {settled && <div className="explanation">
      {correct && targetSrc && <Button className="answer-replay" type="button" variant="outline" onClick={() => play(targetSrc)}>
        <Volume2 size={18} aria-hidden="true" /> {t.replay} <span lang="en">{targetText}</span>
      </Button>}
      {correct && failed && <p role="status">{t.audioError}</p>}
      <h3>{t.solution}</h3>
      {explanation ? <RichBody html={explanation} {...bodyLabels} onClick={(event) => {
        const word = event.target instanceof Element && event.target.closest<HTMLElement>("button[data-word]")?.dataset.word;
        const src = word && words.get(word);
        if (src) play(src);
      }} /> : <p className="muted">{t.noExplanation}</p>}
    </div>}
  </>;
}
