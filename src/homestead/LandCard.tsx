// The card of the plot the ground can grow to, shown in the place of a
// thing's card: how large the ground is and will be, then either the level
// the plot is sold from or the free experience and one button, «Расширить за
// N опыта». Experience is never earned twice, so the button ignores taps for
// a moment after the card appears: the second tap of a double tap on the
// tray's button, which the card may lie over, buys nothing. A plot that costs
// too much keeps its button in the Tab order: it is described by what is
// missing and says so when tapped.
import { useRef, type KeyboardEvent } from "react";
import { Link } from "react-router";
import { announce } from "@/ui/components/Announcer";
import { Button } from "@/ui/components/ui/button";
import { useFocusHeading } from "@/ui/hooks/useFocusHeading";
import "./growth.css";
import { growthWords } from "./growth";
import { w } from "./strings";
import { Sign } from "./IsoScene";
import { groundOf, type Homestead, type Plot } from "./rules";

const TITLE_ID = "homestead-land-title";
const SHORT_ID = "homestead-land-short";
/** How long «Расширить» ignores taps after the card appears: longer than the slowest usual double click. */
const GUARD_MS = 500;

type Props = { home: Homestead; plot: Plot; level: number; free: number; onExpand: () => void; onClose: () => void };

export default function LandCard({ home, plot, level, free, onExpand, onClose }: Props) {
  useFocusHeading(TITLE_ID, { selector: "#" + TITLE_ID, preventScroll: false });
  const shownAt = useRef(performance.now());
  const locked = level < plot.level;
  const lack = plot.price - free;
  const expand = () => {
    if (lack > 0) return announce(w.chooser.short(lack));
    if (performance.now() - shownAt.current >= GUARD_MS) onExpand();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose();
  };
  return (
    <section className="homestead-card homestead-land-card" aria-labelledby={TITLE_ID} onKeyDown={escape}>
      <div className="homestead-card-head">
        <span className="homestead-card-art" aria-hidden="true">
          <Sign plot={plot} level={level} />
        </span>
        <h2 id={TITLE_ID} tabIndex={-1}>
          {w.land.title}
        </h2>
        <Button type="button" variant="outline" size="sm" className="homestead-close" id="homestead-land-close" aria-label={growthWords.land.close} onClick={onClose}>
          ×
        </Button>
      </div>
      <p>{growthWords.land.grows(groundOf(home), plot.size)}</p>
      {locked ? <p className="homestead-note">{growthWords.land.locked(plot.level, level)}</p> : <p>{w.chooser.balance(free)}</p>}
      {!locked && lack > 0 && (
        <p className="homestead-note" id={SHORT_ID}>
          {w.chooser.short(lack)}
        </p>
      )}
      <div className="homestead-card-actions">
        {!locked && (
          <Button type="button" id="homestead-expand" aria-disabled={lack > 0 || undefined} aria-describedby={lack > 0 ? SHORT_ID : undefined} onClick={expand}>
            {growthWords.land.action(plot.price)}
          </Button>
        )}
        {(locked || lack > 0) && (
          <Button asChild variant="outline">
            <Link to="/courses">{w.toTasks}</Link>
          </Button>
        )}
      </div>
    </section>
  );
}
