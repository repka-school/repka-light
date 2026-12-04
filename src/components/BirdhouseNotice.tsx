import { useEffect, useState } from "react";
import { Link } from "react-router";
import { dayOf } from "@/homestead/rules";
import { BirdhouseArt } from "@/homestead/BirdhouseArt";
import { birdWords, dayReward } from "@/homestead/birdhouse";
import { completedDays, DAILY_XP_GOAL, goalXp } from "@/store/practiceDays";
import { useSaved } from "@/store/store";
import { birdhouseOpen } from "@/store/storage";

/** Keep an open lesson or garden on the learner's current local day. */
export function usePracticeDay() {
  const { practiceDays } = useSaved();
  const [day, setDay] = useState(() => dayOf(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const now = new Date();
      setDay(dayOf(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, +midnight - +now);
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  return { days: completedDays(practiceDays), today: goalXp(practiceDays?.[day]) };
}

/** The day's goal after a lesson or a game, once the birdhouse is open. */
export function BirdhouseNotice() {
  const { today, days } = usePracticeDay();
  const open = birdhouseOpen(useSaved());
  if (!open) return null;
  return (
    <Link className="birdhouse-notice" to="/homestead#birdhouse">
      <svg viewBox="-35 -102 70 138" aria-hidden="true"><BirdhouseArt days={days} /></svg>
      <span><strong>{birdWords.title}</strong><span>{birdWords.goal} · {birdWords.xp(today)}{today === DAILY_XP_GOAL && ` · ${dayReward(days)}`}</span></span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
