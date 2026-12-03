import { birds, visitorAt, type GardenBird } from "./birdhouse";
import { VISIT_INTERVAL } from "@/store/practiceDays";

/** A bird facing right, with its feet at the origin. The markings follow the species. */
export function Songbird({ bird }: { bird: GardenBird }) {
  const [tit, robin, bullfinch, nuthatch, goldfinch, waxwing] = birds;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="m-4-6-1 6-4 1m11-7L1 0l4 1" fill="none" stroke="#674b37" strokeWidth="1.5" />
      <path d={bird === nuthatch ? "m-9-13-14-2 9 8 10-1Z" : "m-8-13-19-4 13 12 12-4Z"} fill={bird.wing} />
      <path d="M-17-10q4-10 15-12 5-11 13-7 7 3 6 11-2 12-13 15-12 3-21-7Z" fill={bird.belly} />
      <path d="M-17-10q4-10 15-12 4-10 13-7 4 1 6 6-7-2-12 5-8 9-22 8Z" fill={bird.back} />
      <path d="M-2-20q1-12 12-10 8 1 8 11l-5 5-11-2Z" fill={bird.cap} />
      {bird === waxwing && <path d="m1-24-9-11 15 7 6 3Z" fill={bird.cap} />}
      <path d={bird === robin ? "M4-24q8-3 13 3 0 11-12 12-7-1-4-8Z" : "M4-21q7-4 13 1-1 7-10 7-5-3-3-8Z"} fill={bird.cheek} />
      {bird === tit && <path d="m11-15-5 11-5 1 4-12Z" fill={bird.cap} />}
      {(bird === nuthatch || bird === waxwing) && <path d="m-1-22 18-3-1 3-16 4Z" fill="#303941" />}
      <path d="M-17-9q3-10 13-12 8 1 3 7-8 7-16 5Z" fill={bird.wing} />
      <path d="m-12-11 10-6" fill="none" stroke={bird === goldfinch || bird === waxwing ? "#f7cc55" : "#c2bab0"} strokeWidth={bird === goldfinch ? 3.5 : 1.4} />
      <path d={bird === bullfinch ? "m16-24 7 3-7 3Z" : "m16-23 9 1-8 3Z"} fill="#524332" />
      <circle cx="12" cy="-24" r="1.9" fill="#252c28" /><circle cx="12.5" cy="-24.5" r=".65" fill="#fffbed" />
    </g>
  );
}

export default function BuiltBirdhouse({ days }: { days: number }) {
  const stage = Math.min(days, VISIT_INTERVAL);
  const visits = Math.floor(days / VISIT_INTERVAL);
  return <>
      {stage >= 1 && <g stroke="#775638" strokeWidth="1.5">
        <path d="M-4 23v-61l8-3v63l-4 3Z" fill="#ce9d66" /><path d="M0 25v-63l4-3v63Z" fill="#a87b50" />
        <path d="M-2 18V4m1-4v-14" stroke="#9e744d" fill="none" />
      </g>}
      {stage >= 2 && <g stroke="#78583e" strokeWidth="1.4">
        <path d="m-25-37 25-11 26 10L0-26Z" fill="#f3ce91" />
        <path d="m-25-37 25 11v4l-25-11Z" fill="#cf9b63" /><path d="m0-26 26-12v5L0-22Z" fill="#a87b50" />
      </g>}
      {stage >= 3 && <g stroke="#896040" strokeWidth="1.4">
        <path d="m-21-37 23 9v-29l-12-21-11 12Z" fill="#efc68b" /><path d="m2-28 20-10v-29L2-57Z" fill="#c99560" />
        <path d="m-19-42 19 8m-19-15 19 8m5 5 15-7m-15-1 15-7m-15-1 15-7" fill="none" stroke="#aa7d52" opacity=".65" />
        <ellipse cx="-8" cy="-54" rx="6.8" ry="8" fill="#785238" transform="rotate(-16 -8 -54)" />
        <ellipse cx="-8" cy="-53" rx="5.1" ry="6.5" fill="#403a30" transform="rotate(-16 -8 -53)" />
      </g>}
      {stage >= 4 && <g stroke="#365e57" strokeWidth="1.5">
        <path d="m-27-64 16-19 25-11 16 20-26 13-15-16-13 17Z" fill="#83b5a3" />
        <path d="m-11-83 25-11 16 20L4-62Z" fill="#518a80" /><path d="m4-62 26-12v4L4-57l-15-20-13 17-3-4 16-19Z" fill="#bbd3ac" />
        <path d="m0-81 17-8m-12 12 17-8m-12 13 16-8" fill="none" stroke="#90b4a1" />
      </g>}
      {stage >= 5 && <g>
        <path d="m-6-43-13 6" fill="none" stroke="#855c3e" strokeWidth="4.3" /><circle cx="-19" cy="-37" r="2" fill="#e1b080" />
        <g transform="translate(-16 -38) scale(.72)"><g className="garden-songbird"><Songbird bird={visitorAt(visits - 1)} /></g></g>
      </g>}
  </>;
}
