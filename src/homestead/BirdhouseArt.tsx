import { lazy, Suspense } from "react";
import { VISIT_INTERVAL } from "@/store/practiceDays";

// The workshop adds its construction drawings after the first practice day.
const BuiltBirdhouse = lazy(() => import("./BuiltBirdhouse"));

function BuildingSite() {
  return (
    <g stroke="#846449" strokeWidth="1.4">
      <path d="m-23 23 25-12 15 6-25 13Z" fill="#d9a270" /><path d="m-19 18 23-11 16 6-24 12Z" fill="#edc18b" />
      <path d="m-14 17 16-7m-9 10 16-7" fill="none" stroke="#b5855d" />
      <path d="M-8 23v-43l3-1v43Z" fill="#986e46" /><path d="m-5-21 18 4-6 5-12-2Z" fill="#478c84" />
    </g>
  );
}

/** Isometric drawing shared by the garden, the field notes and the lesson reward. */
export function BirdhouseArt({ days }: { days: number }) {
  const stage = Math.min(days, VISIT_INTERVAL);
  return (
    <g strokeLinejoin="round" strokeLinecap="round" data-birdhouse-stage={stage}>
      <ellipse cx="0" cy="24" rx="22" ry="7" fill="#71845b" opacity=".23" />
      <path d="M-21 25q8-11 3-15 8 4 7 11 4-7 9-8l-4 12m14-1q1-7 6-11l-1 8 9-5-6 10" fill="#78905c" />
      {stage ? <Suspense fallback={<BuildingSite />}><BuiltBirdhouse days={days} /></Suspense> : <BuildingSite />}
    </g>
  );
}
