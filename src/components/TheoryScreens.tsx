import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { RichBody } from "@/ui/components/RichBody";
import { Button } from "@/ui/components/ui/button";
import type { TheoryScreen, TheoryTask } from "@/lesson/theoryScreens";
import { bodyLabels, t } from "@/strings";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A theory card one screen at a time: swiped by a finger or moved by the
 * arrows under it, the bar over it and the arrow keys. A mouse does not drag
 * it: a drag selects the text. The screens are met in order, the bar opens
 * none further than the one after the furthest seen, and `onRead` is told
 * once the last of them is in view. The move after it opens the whole card
 * on one page. `whole` opens it there at once: a card the learner has
 * already been through is one to look something up in.
 */
export function TheoryScreens({ screens, whole = false, onRead }: { screens: TheoryScreen[]; whole?: boolean; onRead?: () => void }) {
  const last = screens.length;
  const [index, setIndex] = useState(whole ? last : 0);
  const [reached, setReached] = useState(index);
  if (index > reached) setReached(index);
  const read = reached >= last - 1;
  useEffect(() => {
    if (read) onRead?.();
    // Told once: `onRead` only records the card.
  }, [read]);
  const deck = useRef<HTMLDivElement>(null);
  const shown = useRef(index);
  /** The deck's width the screens are aligned to; while it differs, a resize is being settled. */
  const width = useRef(0);

  const go = (to: number) => {
    const box = deck.current;
    if (!box) return;
    const target = Math.max(0, Math.min(last, to));
    box.scrollTo({ left: target * box.clientWidth, behavior: calm() ? "auto" : "smooth" });
    const card = box.closest(".theory-card");
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
  };

  // The deck is as tall as the screen it shows, and stays on that screen when its width changes.
  useLayoutEffect(() => {
    const box = deck.current;
    if (!box) return;
    const fit = () => {
      if (box.clientWidth && box.clientWidth !== width.current) {
        width.current = box.clientWidth;
        box.scrollTo({ left: shown.current * width.current, behavior: "auto" });
      }
      const height = (box.children[shown.current] as HTMLElement | undefined)?.offsetHeight;
      if (height) box.style.height = `${height}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    for (const slide of box.children) observer.observe(slide);
    return () => observer.disconnect();
  }, [last]);
  useLayoutEffect(() => {
    shown.current = index;
    const box = deck.current;
    const height = (box?.children[index] as HTMLElement | undefined)?.offsetHeight;
    if (box && height) box.style.height = `${height}px`;
  }, [index]);

  const sync = () => {
    const box = deck.current;
    // A scroll while the width is changing says nothing about the screen: the deck is realigned after it.
    if (box?.clientWidth && box.clientWidth === width.current) setIndex(Math.round(box.scrollLeft / box.clientWidth));
  };

  const keys = (event: KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    // A formula or a table that scrolls sideways keeps the arrows for itself.
    if ((event.target as Element).closest(".formula[tabindex], .scroll-frame[tabindex]")) return;
    event.preventDefault();
    go(index + (event.key === "ArrowRight" ? 1 : -1));
  };

  const name = (i: number) => (i === last ? t.theoryWhole : t.theoryScreen(i + 1, last));
  return (
    <div className="theory-screens" onKeyDown={keys}>
      <div className="theory-progress">
        {Array.from({ length: last + 1 }, (_, i) => (
          <button key={i} type="button" className="theory-segment" data-whole={i === last || undefined} data-done={i < index || undefined} aria-current={i === index ? "step" : undefined} aria-label={name(i)} disabled={i > reached + 1} onClick={() => go(i)} />
        ))}
      </div>
      <div ref={deck} className="theory-deck" tabIndex={0} role="group" aria-label={t.theoryScreens} onScroll={sync}>
        {screens.map((screen, i) => (
          <section key={i} className="theory-slide" inert={i !== index}>
            <Screen screen={screen} />
          </section>
        ))}
        <section className="theory-slide theory-whole" inert={index !== last}>
          {screens.map((screen, i) => <Screen key={i} screen={screen} open />)}
        </section>
      </div>
      <div className="theory-pager">
        <button type="button" className="theory-arrow" id="theory-previous" aria-label={t.theoryPreviousScreen} disabled={index === 0} onClick={() => go(index - 1)}>
          <ChevronLeft aria-hidden="true" size={22} />
        </button>
        <p className="theory-count" aria-live="polite">{name(index)}</p>
        <button type="button" className="theory-arrow" id="theory-following" aria-label={t.theoryFollowingScreen} disabled={index === last} onClick={() => go(index + 1)}>
          <ChevronRight aria-hidden="true" size={22} />
        </button>
      </div>
    </div>
  );
}

/** One screen: its text, or a task with its solution. `open` shows the solution at once, as the whole card does. */
export function Screen({ screen, open = false }: { screen: TheoryScreen; open?: boolean }) {
  if (screen.task) return <Task task={screen.task} open={open} />;
  return <RichBody html={screen.html} className="theory-screen" {...bodyLabels} />;
}

function Task({ task, open }: { task: TheoryTask; open: boolean }) {
  const [shown, setShown] = useState(false);
  const solutionId = useId();
  return (
    <section className="theory-try theory-task">
      <h2>{task.title}</h2>
      <RichBody html={task.question} className="theory-try-text" {...bodyLabels} />
      {task.solution && open && (
        <div className="theory-answer theory-solution">
          <p className="theory-solution-label">{t.theorySolution}</p>
          <RichBody html={task.solution} {...bodyLabels} />
        </div>
      )}
      {task.solution && !open && (
        <>
          <Button type="button" variant="outline" className="secondary theory-reveal" aria-expanded={shown} aria-controls={solutionId} onClick={() => setShown(!shown)}>
            {shown ? t.theoryHideSolution : t.theoryShowSolution}
          </Button>
          {/* Always in the page, empty while closed, so that the opened solution is read out. */}
          <div id={solutionId} className="theory-answer theory-solution" role="status">
            {shown && <RichBody html={task.solution} {...bodyLabels} />}
          </div>
        </>
      )}
    </section>
  );
}
