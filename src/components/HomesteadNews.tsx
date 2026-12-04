import { Link } from "react-router";
import { growthWords } from "@/homestead/growth";
import { giftsAfter, levelOf } from "@/homestead/rules";
import { homesteadOf, useSaved } from "@/store/store";
import { totalXp } from "@/store/xp";

/**
 * After a lesson that brought a level: what the levels it passed gave the
 * homestead, and the way there. `gained` is the experience the lesson added.
 * Nothing is shown when those levels gave nothing, or to a homestead that has
 * everything open.
 */
export function HomesteadNews({ level, gained }: { level: number; gained: number }) {
  const saved = useSaved();
  const gifts = giftsAfter(homesteadOf(saved), levelOf(totalXp(saved.xp) - gained), level);
  if (!gifts.length) return null;
  return (
    <Link className="birdhouse-notice homestead-news" to="/homestead">
      <span>
        <strong>{growthWords.news}</strong>
        <span>{gifts.map(growthWords.gift).join(", ")}</span>
      </span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
