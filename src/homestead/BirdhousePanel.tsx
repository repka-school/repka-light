import "./birdhouse.css";
import { lazy, Suspense, useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { Button } from "@/ui/components/ui/button";
import { Progress } from "@/ui/components/ui/progress";
import { usePracticeDay } from "@/components/BirdhouseNotice";
import { DAILY_XP_GOAL, VISIT_INTERVAL } from "@/store/practiceDays";
import { BirdhouseArt } from "./BirdhouseArt";
import { birdWords, birds, visitorAt } from "./birdhouse";

const Songbird = lazy(() => import("./BuiltBirdhouse").then(({ Songbird }) => ({ default: Songbird })));

function Meadow({ days }: { days: number }) {
  return (
    <svg className="bird-meadow" viewBox="0 0 220 145" aria-hidden="true" focusable="false">
      <circle cx="106" cy="68" r="56" fill="#f3d9a1" opacity=".65" />
      <circle cx="141" cy="41" r="15" fill="#fff3cb" />
      <path d="M5 111q26-24 47-18 25-35 56-13 30-22 60-7 23-5 42 21l-1 20-203 8Z" fill="#c6d1a9" />
      <path d="M2 118q48-28 97-13t116-7q-20 27-102 32-64 4-111-12Z" fill="#a5b993" />
      <path d="M19 122q66-12 104-9 37 2 72-7-25 16-75 21-63 7-101-5Z" fill="#d7cd99" />
      <g fill="#79957b" stroke="#79957b" strokeWidth="1.5">
        <path d="M38 116q-3-24-16-38m15 31q9-8 9-17" fill="none" />
        <path d="M30 96Q13 95 14 84q12 0 16 12Zm-6-13q-12-5-9-13 10 2 9 13Zm9 19q8-10 5-18-8 4-5 18Zm7 1q-2-12 9-16 0 9-9 16Z" />
      </g>
      <g fill="none" stroke="#799367" strokeWidth="1.7"><path d="m171 119 2-17m5 17 6-13m-29 17 3-10m-95 10-3-9" /></g>
      <g fill="#f9dda0"><circle cx="174" cy="100" r="3" /><circle cx="185" cy="105" r="2" /><circle cx="158" cy="113" r="2.5" /></g>
      {days < 4 && <g transform="translate(106 92) scale(.96)" fill="#fff8de" fillOpacity=".42" stroke="#718a7b" strokeWidth="1.5" strokeDasharray="3 3">
        <path d="M-25-64l14-19 25-11 16 20-6 3v34L2-26l-24-10v-26Z" />
        <path d="m-11-83 15 21 25-12M3-61v34m-12-34a6 7 0 1 1-1 0" fill="none" />
      </g>}
      <g transform="translate(106 92) scale(.96)"><BirdhouseArt days={days} /></g>
    </svg>
  );
}

/** `toPlace`: the birdhouse is in stock, so the panel offers to choose its place. */
export default function BirdhousePanel({ toPlace, choosing, onPlace }: { toPlace: boolean; choosing: boolean; onPlace: () => void }) {
  const { today, days } = usePracticeDay();
  const heading = useRef<HTMLHeadingElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== "#birdhouse") return;
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest("section")?.scrollIntoView({ block: "start" });
  }, [hash]);
  const visits = Math.floor(days / VISIT_INTERVAL);
  const part = days % VISIT_INTERVAL;
  // On the day a visitor arrives, show the completed strip until the next day.
  const done = today === DAILY_XP_GOAL;
  const arrivedToday = visits > 0 && part === 0 && done;
  const steps = arrivedToday ? VISIT_INTERVAL : part;
  return (
    <section className="birdhouse-panel" aria-labelledby="birdhouse-heading">
      <Meadow days={days} />
      <div className="birdhouse-journal">
        <h2 ref={heading} tabIndex={-1} id="birdhouse-heading">{birdWords.title}</h2>
        <p className="birdhouse-today">{done ? birdWords.done : birdWords.rule}</p>
        <Progress className="birdhouse-xp" value={today} max={DAILY_XP_GOAL} label={birdWords.goal} text={birdWords.xp(today)} />
        <p>{visits ? birdWords.guest(visitorAt(visits - 1).name) : birdWords.first}</p>
        <div className="birdhouse-days" aria-label={visits ? birdWords.towardVisitor(steps) : birdWords.progress(steps)} role="img">
          {Array.from({ length: VISIT_INTERVAL }, (_, index) => <span key={index} data-earned={index < steps || undefined}>{index < steps ? "✓" : index + 1}</span>)}
        </div>
        {visits > 0 && <p>{birdWords.next(visitorAt(visits).name, VISIT_INTERVAL - part)} {birdWords.total(days)}.</p>}
        {toPlace && <Button type="button" variant="outline" aria-pressed={choosing} onClick={onPlace}>{birdWords.choose}</Button>}
      </div>
      {visits > 0 && <div className="birdhouse-visitors">
        <h3>{birdWords.visitors}</h3>
        <ul>{birds.slice(0, visits).map((bird) => <li key={bird.name}><svg viewBox="-30 -36 58 42" aria-hidden="true"><Suspense fallback={null}><Songbird bird={bird} /></Suspense></svg>{bird.name}</li>)}</ul>
      </div>}
    </section>
  );
}
