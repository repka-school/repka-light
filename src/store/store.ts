import { useSyncExternalStore } from "react";
import { dayOf, freeXp, starter, type Homestead } from "@/homestead/rules";
import { drillPaidOn, parse, STORAGE_KEY, toStored, withoutResults, withDailyXp, withDrillResult, withPractice, withProfile, withResult, withXp, type Outcome, type Profile, type Saved, type Scored } from "./storage";
import { levelStart, standingOf, totalXp } from "./xp";
import { withWriteLock } from "./writeLock";
import { readProgressFile, writeProgressFile } from "./progressFile";
import { boardApi, boardOf, queueGain, withPictureChange, type Membership } from "./leaderboard";
import { uuidv7 } from "./uuid";

// One copy of the saved state for the page, written through to its storage.
// If storage fails, ordinary practice lasts until the page is closed.

function readRaw(): string | null | undefined {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return undefined;
  }
}

function readBrowserSave(raw: string | null) {
  const saved = parse(raw);
  if (__PREVIEW_LEVEL__ && raw === null) saved.xp["preview/starting-xp"] = levelStart(__PREVIEW_LEVEL__);
  return saved;
}

let raw = __PROGRESS_URL__ ? undefined : readRaw();
let state = readBrowserSave(raw ?? null);
let visible = state;
let memoryOnly = raw === undefined;
const listeners = new Set<() => void>();
type Change = (saved: Saved) => Saved;
type Action = { change: Change; immediate: boolean; durableOnly: boolean };
const pending = new Set<Action>();
// Reapply unsaved practice to a newer snapshot if another tab writes before
// this one recovers. Clear the changes only after a successful durable write.
const unsaved: Change[] = [];

function reconcile(stored: string | null | undefined, decode = readBrowserSave) {
  if (stored === undefined || stored === raw) return state;
  raw = stored;
  state = unsaved.reduce((saved, change) => change(saved), decode(stored));
  return state;
}

function notify(statusChanged = false) {
  let next = state;
  for (const action of pending) if (action.immediate) next = action.change(next);
  if (next === visible && !statusChanged) return;
  visible = next;
  listeners.forEach((listener) => listener());
}

const needsWrite = (action: Action, before: Saved, after: Saved) => after !== before || unsaved.length > 0 || (action.durableOnly && memoryOnly);

function settle(action: Action, before: Saved, after: Saved, persisted: boolean, written?: string) {
  pending.delete(action);
  const previousStatus = memoryOnly;
  if (written !== undefined) {
    raw = written;
    unsaved.length = 0;
    memoryOnly = false;
  }
  if (!persisted) {
    memoryOnly = true;
    if (!action.durableOnly && after !== before) unsaved.push(action.change);
  }
  state = persisted || !action.durableOnly ? after : before;
  notify(previousStatus !== memoryOnly);
  return { before, after: state, persisted };
}

function writeToBrowser(action: Action) {
  return withWriteLock((persistent) => {
    pending.delete(action);
    const stored = persistent ? readRaw() : undefined;
    const before = reconcile(stored);
    const after = action.change(before);
    if (stored === undefined) return settle(action, before, after, false);
    if (!needsWrite(action, before, after)) return settle(action, before, after, true);
    let text: string;
    try {
      text = JSON.stringify({ ...toStored(after), board: after.board });
      window.localStorage.setItem(STORAGE_KEY, text);
    } catch {
      return settle(action, before, after, false);
    }
    return settle(action, before, after, true, text);
  });
}

const fileUpdates = __PROGRESS_URL__ && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(__PROGRESS_URL__) : undefined;
let fileQueue = Promise.resolve();
function queueFile<T>(operation: () => Promise<T>) {
  const result = fileQueue.then(operation);
  fileQueue = result.then(() => undefined, () => undefined);
  return result;
}

function writeToFile(action: Action) {
  return queueFile(async () => {
    let before = state;
    let after: Saved | undefined;
    for (let attempt = 0; attempt < 4; attempt++) {
      const file = await readProgressFile().catch(() => undefined);
      if (!file) break;
      before = reconcile(file.text, () => file.saved);
      after = action.change(before);
      if (!needsWrite(action, before, after) && !memoryOnly) return settle(action, before, after, true);
      const text = await writeProgressFile(after, file.revision).catch(() => undefined);
      if (text === undefined) break;
      if (text === null) continue;
      fileUpdates?.postMessage(null);
      return settle(action, before, after, true, text);
    }
    return settle(action, before, after ?? action.change(before), false);
  });
}

export function loadProgressFile() {
  return queueFile(async () => {
    const file = await readProgressFile().catch(() => undefined);
    const previousStatus = memoryOnly;
    if (file) reconcile(file.text, () => file.saved);
    memoryOnly = !file || unsaved.length > 0;
    notify(previousStatus !== memoryOnly);
  });
}

function commit(change: Change, { immediate = false, durableOnly = false } = {}) {
  const action = { change, immediate, durableOnly };
  pending.add(action);
  const write = __PROGRESS_URL__ ? writeToFile(action) : writeToBrowser(action);
  if (immediate) notify();
  return write;
}

// Another tab of the site changed the saved state.
if (__PROGRESS_URL__) {
  fileUpdates?.addEventListener("message", () => void loadProgressFile());
} else {
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== STORAGE_KEY) return;
    reconcile(readRaw());
    notify();
  });
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// An event handler can read its own queued changes before the lock is granted.
export const getSaved = () => {
  let snapshot = state;
  for (const { change, durableOnly } of pending) if (!durableOnly) snapshot = change(snapshot);
  return snapshot;
};
export const useSaved = () => useSyncExternalStore(subscribe, () => visible);
export const isMemoryOnly = () => memoryOnly;
export const useMemoryOnly = () => useSyncExternalStore(subscribe, isMemoryOnly);

/** Settle the answer, update the pass, and award its XP in the same write. */
export async function saveResult(task: Scored, outcome: Outcome, choices: number[], step?: Change) {
  const now = new Date();
  const at = now.toISOString();
  const day = dayOf(now);
  const event = boardApi ? crypto.randomUUID() : "";
  const { before, after } = await commit((saved) => {
    const pass = step ? step(saved) : saved;
    const result = withResult(pass, task.id, { outcome, choices });
    const awarded = withXp(withPractice(result, task.id, at), [task]);
    const practiced = withDailyXp(awarded, day, (awarded.xp[task.id] ?? 0) - (saved.xp[task.id] ?? 0));
    return queueGain(saved, practiced, task.id, event);
  });
  const gained = (after.xp[task.id] ?? 0) - (before.xp[task.id] ?? 0);
  const total = totalXp(after.xp);
  const level = standingOf(total).level;
  return { gained, level: level > standingOf(total - gained).level ? level : null };
}
/** Gives the experience of results saved earlier that have none yet: from before experience was counted, or from an older backup file. */
export async function grantXp(tasks: Scored[]) {
  await commit((saved) => withXp(saved, tasks));
}
/** What saving a timed game changed: the best result before it, what the game had already given today, and the experience this game added. */
export type DrillSaved = { previous?: { score: number; tenths?: number }; paidToday: number; gained: number };

export async function saveDrillResult(id: string, score: number, tenths?: number): Promise<DrillSaved> {
  const now = new Date();
  const day = dayOf(now);
  const event = boardApi ? crypto.randomUUID() : "";
  const { before, after } = await commit((saved) => queueGain(saved, withDrillResult(saved, id, score, tenths, now.toISOString(), day), id, event));
  const previousScore = before.drills?.[id];
  return {
    previous: previousScore === undefined ? undefined : { score: previousScore, tenths: before.bestAnswerTimeTenths?.[id] },
    paidToday: drillPaidOn(before, id, day),
    gained: (after.xp[id] ?? 0) - (before.xp[id] ?? 0),
  };
}
/** Only a durable write may release its awards to the network. A learner who left has nothing to release. */
export function committedBoard() {
  const member = boardOf(state);
  if (!memoryOnly && member && !member.left) return { member, profile: state.profile };
}

export async function updateMembership(change: (member?: Membership) => Membership | undefined) {
  if (!boardApi) return false;
  return (await commit((saved) => {
    const current = boardOf(saved);
    const board = change(current);
    return board === current ? saved : { ...saved, board };
  }, { durableOnly: true })).persisted;
}
export async function saveProfile(patch: Partial<Profile>) {
  await commit((saved) => withPictureChange(saved, withProfile(saved, patch)));
}
export async function saveRun(step: Change) {
  await commit(step);
}
export async function resetProgress() {
  return (await commit(withoutResults, { durableOnly: true })).persisted;
}
/**
 * The homestead started over: the first plot with the starter things, what
 * the levels have given in stock, and all the experience free again. Its
 * crops and its harvest go; the level and the practice days stay.
 */
export async function resetHomestead() {
  return (await commit(({ homestead: _gone, ...saved }) => saved, { durableOnly: true })).persisted;
}
/** An imported backup: it takes the place of everything saved in this browser. A backup made before profiles had an id keeps this browser's. */
export async function replaceSaved(next: Saved) {
  const keepId = (saved: Saved) => (next.profile.id || !saved.profile.id ? next : withProfile(next, { id: saved.profile.id }));
  return (await commit((saved) => {
    const imported = keepId(saved);
    return withPictureChange(saved, imported.board === saved.board ? imported : { ...imported, board: saved.board });
  }, { durableOnly: true })).persisted;
}
/** The learner's random id, made and saved the first time it is asked for. If another tab saved one first, that one is kept. */
export function learnerId(): string {
  const id = getSaved().profile.id;
  if (id) return id;
  const fresh = uuidv7();
  void commit((saved) => (saved.profile.id ? saved : withProfile(saved, { id: fresh })));
  return fresh;
}

const STARTER = starter();
/** The homestead as saved, or the starter one while nothing in it has been changed. */
export const homesteadOf = (saved: Saved): Homestead => saved.homestead ?? STARTER;
/** The experience free to spend in the homestead: what was earned less what was spent there. */
export const freeXpOf = (saved: Saved): number => freeXp(homesteadOf(saved), totalXp(saved.xp));
export async function saveHomestead(homestead: Homestead) {
  // The scene uses its updated inventory during the same input event.
  await commit((saved) => ({ ...saved, homestead }), { immediate: true });
}
