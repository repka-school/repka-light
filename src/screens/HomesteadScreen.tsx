import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { announce } from "@/ui/components/Announcer";
import { PageHeading } from "@/ui/components/PageHeading";
import { Button } from "@/ui/components/ui/button";
import { useFocusAfter } from "@/ui/hooks/useFocusAfter";
import { Page } from "@/components/Chrome";
import { pageNames, pageTitle } from "@/content/head";
import { CHOOSER_CHIP_ID, HarvestShelf, LAND_CHIP_ID, Tray } from "@/homestead/Panels";
import { apply, dayOf, harvestTotal, heldSeeds, levelOf, nextPlot, seedTotal, stockOf, targetOf, thingAt, type Action, type Homestead, type Quality, type Thing, type Tile } from "@/homestead/rules";
import type { Burst } from "@/homestead/IsoScene";
import { Scene, SCENE_ID } from "@/homestead/Scene";
import { BIG_GROW_ID, CARD_SEEDS_ID, GROW_ID, PLANT_ID, ThingCard } from "@/homestead/ThingCard";
import { afterOutcome, firstTile, fitsHere, intentAt, marksOf, modeLasts, startTile, type Mode } from "@/homestead/screen";
import { Paints } from "@/homestead/shapes";
import { modeLine, saidWords } from "@/homestead/words";
import { freeXpOf, getSaved, homesteadOf, saveHomestead, useSaved } from "@/store/store";
import { birdhouseOpen } from "@/store/storage";
import { totalXp } from "@/store/xp";
import { w } from "@/homestead/strings";
import "@/homestead/homestead.css";

const BirdhousePanel = lazy(() => import("@/homestead/BirdhousePanel"));
const Growth = lazy(() => import("@/homestead/Growth"));
const LandCard = lazy(() => import("@/homestead/LandCard"));
const SeedChooser = lazy(() => import("@/homestead/SeedChooser"));

/** «Выбрать семечко» on the line shown while there is nothing to plant; focus returns to it when the chooser closes, if it is still there. */
const PICK_ID = "homestead-pick";

/**
 * The homestead: a ground to arrange, a tray of tools under it, a card for
 * whatever is selected, what the next levels bring, and the harvest. The tray
 * says what is held; the card does everything its thing can have done to it.
 * The levels give the things one by one and put the next plot of land on
 * sale. Every change is saved as it is made.
 */
export default function HomesteadScreen() {
  const saved = useSaved();
  const { hash } = useLocation();
  return (
    <Page focusKey="homestead" title={pageTitle(pageNames.homestead)} focusSelector={hash === "#birdhouse" ? "#birdhouse-heading" : undefined} className="homestead-page">
      <section className="homestead-shell">
        <PageHeading>{w.title}</PageHeading>
        <Loaded home={homesteadOf(saved)} free={freeXpOf(saved)} level={levelOf(totalXp(saved.xp))} birdhouse={birdhouseOpen(saved)} />
        <Link to="/courses" className="homestead-back">
          {w.toCourses}
        </Link>
      </section>
    </Page>
  );
}

/** A first visit starts with the free seed. Later, a garden with nothing left to plant leads to the chooser. */
function PlantingPrompt({ home, sowing, onSow, onPick }: { home: Homestead; sowing: boolean; onSow: () => void; onPick: () => void }) {
  if (home.storedCrops?.length || home.things.some((thing) => thing.turnip)) return null;
  if (home.seeds.common && !harvestTotal(home) && home.things.some((thing) => thing.kind === "bed")) {
    return <Button type="button" className="homestead-first-seed" aria-pressed={sowing} onClick={onSow}>{w.firstSeed}</Button>;
  }
  if (seedTotal(home)) return null;
  return (
    <div className="homestead-line">
      <p>{w.empty.line}</p>
      <Button type="button" variant="outline" size="sm" id={PICK_ID} onClick={onPick}>
        {w.empty.pick}
      </Button>
    </div>
  );
}

function ModeLine({ mode, fits, onRotate, onCancel }: { mode: Mode; fits: boolean | null; onRotate: () => void; onCancel: () => void }) {
  return (
    <div className="homestead-mode">
      <p>
        {modeLine(mode)}
        {fits !== null && (
          <>
            {" "}
            <b>{w.modes.here(fits)}</b>
          </>
        )}
      </p>
      <div className="homestead-mode-actions">
        {mode.mode === "place" && mode.kind === "fence" && (
          <Button type="button" variant="outline" size="sm" id="homestead-mode-rotate" onClick={onRotate}>
            {w.modes.rotate}
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" id="homestead-mode-cancel" onClick={onCancel}>
          {w.modes.cancel}
        </Button>
      </div>
    </div>
  );
}

const sameTile = (a: Tile, b: Tile) => a[0] === b[0] && a[1] === b[1];

/** What opened the seed chooser. */
type Opener = "chip" | "pick" | "card";
/** Where focus goes when the chooser closes: to what opened it, or to the first of what stands in its place. */
const BACK_TO: Record<Opener, string[]> = { chip: [CHOOSER_CHIP_ID], pick: [PICK_ID, CHOOSER_CHIP_ID], card: [PLANT_ID, CARD_SEEDS_ID, CHOOSER_CHIP_ID] };

function Loaded({ home, free, level, birdhouse }: { home: Homestead; free: number; level: number; birdhouse: boolean }) {
  // The field notes sit below the scene. Fetch their artwork as the reader reaches them.
  const journal = useRef<HTMLDivElement>(null);
  const { hash } = useLocation();
  const [journalVisible, setJournalVisible] = useState(false);
  useEffect(() => {
    if (journalVisible || hash === "#birdhouse") return;
    if (!window.IntersectionObserver) {
      setJournalVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setJournalVisible(true);
    }, { rootMargin: "0px 0px 128px" });
    if (journal.current) observer.observe(journal.current);
    return () => observer.disconnect();
  }, [journalVisible, hash]);
  const [cursor, setCursor] = useState<Tile>(() => firstTile(home));
  const [selected, setSelected] = useState<Tile | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [chooser, setChooser] = useState(false);
  /** The card of the plot the ground can grow to is open. */
  const [land, setLand] = useState(false);
  const [feedback, setFeedback] = useState<Burst | null>(null);
  const presses = useRef(0);
  useEffect(() => {
    if (feedback?.kind !== "gather") return;
    const timer = window.setTimeout(() => setFeedback(null), 3000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  // What opened the chooser: the tray's button, the line's «Выбрать семечко», or the card of an empty bed there is no seed for.
  const opener = useRef<Opener>("chip");
  const focusAfter = useFocusAfter();
  const toScene = (tile?: Tile) => {
    if (tile) setCursor(tile);
    focusAfter(SCENE_ID);
  };

  /** Makes a change, then says what came of it and moves focus to where the next step is. */
  const run = (action: Action) => {
    // From what is saved now, not from what was last drawn.
    const saved = getSaved();
    const before = homesteadOf(saved);
    const tile = targetOf(action);
    const thing = tile ? thingAt(before, tile[0], tile[1]) : undefined;
    const bigGrowFocused = document.activeElement?.id === BIG_GROW_ID;
    const result = apply(before, action, totalXp(saved.xp), dayOf(new Date()));
    if (result.ok) saveHomestead(result.home);
    const left = freeXpOf(getSaved());
    const after = afterOutcome({ ...result, action, free: left, thing });
    if (result.ok && action.action === "grow") setFeedback({ kind: "grow", at: action.at, amount: result.given, n: ++presses.current });
    else if (result.ok && action.action === "gather") setFeedback({ kind: "gather", at: action.at, n: ++presses.current });
    else setFeedback(null);
    if (after.close) setSelected(null);
    if (result.ok && action.action === "expand") setLand(false);
    if (result.ok && mode && !modeLasts(result.home, mode, left, level)) {
      setMode(null);
      if (action.action === "plant" || action.action === "grow") setSelected(action.at);
    }
    announce(saidWords(after.said));
    if (after.focus.to === "scene") toScene(after.focus.tile);
    // The two grow buttons become one when both would give the same amount.
    else if (action.action === "grow" && bigGrowFocused) focusAfter(BIG_GROW_ID, GROW_ID);
  };

  const openChooser = (from: Opener) => {
    opener.current = from;
    setChooser(true);
    // A bed that asked for a seed stays selected: its card comes back when the chooser closes.
    if (from !== "card") setSelected(null);
    setMode(null);
    setLand(false);
  };
  const closeChooser = () => {
    setChooser(false);
    focusAfter(...BACK_TO[opener.current]);
  };
  const toggleChooser = () => (chooser ? closeChooser() : openChooser("chip"));
  // The tray's button opens and closes the plot's card; a tap on the wild plot opens it.
  const openLand = useCallback(() => {
    setLand(true);
    setChooser(false);
    setSelected(null);
    setMode(null);
  }, []);
  const closeLand = () => {
    setLand(false);
    focusAfter(LAND_CHIP_ID);
  };

  const startMode = (next: Mode | null) => {
    if (next?.mode === "grow" && free <= 0) return announce(w.reasons.no_xp);
    setMode(next);
    setSelected(null);
    if (next) {
      setChooser(false);
      setLand(false);
      setCursor(startTile(home, next, cursor));
    }
    announce(next ? modeLine(next) : w.modes.cancelled);
    toScene();
  };
  const activate = (tile: Tile) => {
    const intent = intentAt(home, mode, tile);
    if (intent.kind === "act") {
      // A thing is placed or moved once: the tool is put down, and a moved thing stays selected where it now stands.
      if (mode?.mode === "place" || mode?.mode === "move") setMode(null);
      if (intent.action.action === "move") setSelected(tile);
      run(intent.action);
    } else if (intent.kind === "select") {
      setMode(null);
      setSelected(tile);
      setChooser(false);
      setLand(false);
    } else if (intent.kind === "refuse") announce(w.reasons[intent.reason]);
    else setSelected(null);
  };
  const escape = () => {
    if (mode) startMode(null);
    else setSelected(null);
  };

  const thing: Thing | undefined = selected ? thingAt(home, selected[0], selected[1]) : undefined;
  const close = () => {
    setSelected(null);
    toScene(thing ? [thing.x, thing.y] : undefined);
  };
  const move = (target: Thing) => {
    setCursor([target.x, target.y]);
    startMode({ mode: "move", from: [target.x, target.y], kind: target.kind });
  };
  const buy = (seed: Quality) => run({ action: "buy", seed });
  /** Turns the fence in hand, or the selected one. */
  const rotate = () => {
    if (mode?.mode === "place" && mode.kind === "fence") setMode({ ...mode, rot: mode.rot ? 0 : 1 });
    else if (!mode && thing?.kind === "fence") run({ action: "rotate", at: [thing.x, thing.y] });
  };

  const fits = fitsHere(home, mode, cursor);
  const moved = mode?.mode === "move" ? thingAt(home, mode.from[0], mode.from[1]) : undefined;
  const placing = mode?.mode === "place" ? { kind: mode.kind, rot: mode.rot, turnip: mode.kind === "bed" ? home.storedCrops?.[0] : undefined } : mode?.mode === "move" ? { kind: mode.kind, rot: moved?.rot ?? 0, from: mode.from, turnip: moved?.turnip } : null;
  const sowing = mode?.mode === "seed" && mode.type === "common";
  const plot = nextPlot(home);
  return (
    <>
      <Paints />
      <PlantingPrompt home={home} sowing={sowing} onSow={() => startMode(sowing ? null : { mode: "seed", type: "common" })} onPick={() => openChooser("pick")} />
      <Scene
        home={home}
        level={level}
        // With a tool in hand a tap beside the ground is a miss, not a wish for land.
        onLand={mode ? () => {} : openLand}
        cursor={cursor}
        marks={marksOf(home, mode, cursor, selected)}
        ghost={placing && { ...placing, x: cursor[0], y: cursor[1], ok: !!fits }}
        fits={fits}
        selected={thing ? selected : null}
        burst={feedback}
        onCursor={setCursor}
        onActivate={activate}
        onCarry={move}
        onRotate={rotate}
        onEscape={escape}
        tray={<Tray home={home} level={level} free={free} mode={mode} onMode={startMode} chooser={chooser} onChooser={toggleChooser} land={land} onLand={land ? closeLand : openLand} />}
      >
        {mode && <ModeLine mode={mode} fits={fits} onRotate={rotate} onCancel={() => startMode(null)} />}
        {chooser && <Suspense fallback={null}><SeedChooser home={home} level={level} free={free} onBuy={buy} onClose={closeChooser} /></Suspense>}
        {land && plot && <Suspense fallback={null}><LandCard home={home} plot={plot} level={level} free={free} onExpand={() => run({ action: "expand" })} onClose={closeLand} /></Suspense>}
        {thing && !mode && !chooser && !land && (
          <ThingCard thing={thing} free={free} seeds={heldSeeds(home)} feedback={feedback && sameTile(feedback.at, [thing.x, thing.y]) ? feedback : null} onAct={run} onMove={move} onSeeds={() => openChooser("card")} onClose={close} />
        )}
      </Scene>
      <div className="homestead-growth-slot">
        <Suspense fallback={null}><Growth home={home} level={level} /></Suspense>
      </div>
      {birdhouse && (
        <div id="birdhouse" ref={journal} className="homestead-journal-slot">
          {(journalVisible || hash === "#birdhouse") ? (
            <Suspense fallback={null}>
              <BirdhousePanel
                toPlace={stockOf(home, level, "birdhouse") > 0}
                choosing={placing?.kind === "birdhouse"}
                onPlace={() => startMode(placing?.kind === "birdhouse" ? null : { mode: "place", kind: "birdhouse", rot: 0 })}
              />
            </Suspense>
          ) : <Link to="#birdhouse" className="homestead-back">{w.kinds.birdhouse}</Link>}
        </div>
      )}
      <HarvestShelf home={home} />
    </>
  );
}
