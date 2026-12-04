// What the next levels bring, under the scene: a line for each of the next
// few levels that give something, with its things and land drawn and named
// (the birdhouse as it stands once built, not as the bare place it starts as).
// A homestead with everything open says so.
import { VISIT_INTERVAL } from "@/store/practiceDays";
import { BirdhouseArt } from "./BirdhouseArt";
import "./growth.css";
import { growthWords as g } from "./growth";
import { Art, Sign } from "./IsoScene";
import { giftsAfter, KINDS, LAND, type Homestead } from "./rules";

/** How many of the coming levels are shown. */
const AHEAD = 3;

export default function Growth({ home, level }: { home: Homestead; level: number }) {
  const gifts = giftsAfter(home, level).slice(0, AHEAD);
  return (
    <section className="homestead-growth" aria-labelledby="homestead-growth-title">
      <h2 id="homestead-growth-title">{g.title}</h2>
      {gifts.length === 0 ? (
        <p>{g.all}</p>
      ) : (
        <>
          <ul>
            {gifts.map((gift) => (
              <li key={gift.level}>
                <b>{g.level(gift.level)}</b>
                <span className="homestead-growth-art" aria-hidden="true">
                  {KINDS.map((kind) => gift.kinds[kind] && (kind === "birdhouse" ? <svg key={kind} viewBox="-35 -102 70 138"><BirdhouseArt days={VISIT_INTERVAL} /></svg> : <Art key={kind} thing={{ kind, rot: 0 }} />))}
                  {gift.land && <Sign plot={LAND.find((plot) => plot.size === gift.land)!} level={gift.level} />}
                </span>
                <span>{g.gift(gift)}</span>
              </li>
            ))}
          </ul>
          <small>{g.hint}</small>
        </>
      )}
    </section>
  );
}
