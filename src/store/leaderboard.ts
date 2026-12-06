import type { Saved } from "./storage";

export const boardApi = __LEADERBOARD_API__ && !__PROGRESS_URL__ &&
  typeof window !== "undefined" && window.location.origin === __LEADERBOARD_ORIGIN__ ? __LEADERBOARD_API__ : "";

/** `held` is the UTC day the board first answered that it does not know the card yet. */
export type Award = { event: string; card: string; xp: number; held?: string };
/**
 * A learner takes part unless they said no (`left`). The token and the
 * nickname are empty until the board has given them: it is asked for them
 * when the first award is ready to go.
 */
export type Membership = {
  api: string; token: string; nickname: string; pending: Award[];
  pictureVersion: number; picturePending: boolean; left?: true;
};
const unnamed = (): Membership => ({ api: boardApi, token: "", nickname: "", pending: [], pictureVersion: 1, picturePending: true });
/** What this browser keeps for the board of this site, whatever its state. */
export const boardOf = (saved: Saved) => boardApi && saved.board?.api === boardApi ? saved.board : undefined;
/** The learner as the board names them: absent before the first XP and after leaving. */
export const memberOf = (saved: Saved) => { const board = boardOf(saved); return board?.token && !board.left ? board : undefined; };
/** The record of a learner who does not take part: no identity and nothing to send. */
export const leftBoard = (): Membership => ({ ...unnamed(), picturePending: false, left: true });

export function readMembership(value: unknown): Membership | undefined {
  if (!value || typeof value !== "object") return;
  const member = value as Partial<Membership>;
  if (typeof member.api !== "string" || typeof member.token !== "string" || typeof member.nickname !== "string" ||
      !Array.isArray(member.pending)) return;
  if (member.left === true) return { api: member.api, token: "", nickname: "", pending: [], pictureVersion: 1, picturePending: false, left: true };
  const pending = member.pending.filter((a) => a && typeof a.event === "string" && typeof a.card === "string" && Number.isSafeInteger(a.xp) && a.xp > 0)
    .map(({ event, card, xp, held }): Award => (typeof held === "string" ? { event, card, xp, held } : { event, card, xp }));
  const pictureVersion = member.pictureVersion;
  const version = typeof pictureVersion === "number" && Number.isSafeInteger(pictureVersion) && pictureVersion > 0 ? pictureVersion : 1;
  return { api: member.api, token: member.token, nickname: member.nickname, pending, pictureVersion: version, picturePending: member.picturePending !== false };
}

export function withPictureChange(before: Saved, after: Saved): Saved {
  const board = boardOf(after);
  if (!board || board.left || (before.profile.avatar === after.profile.avatar && before.profile.frame === after.profile.frame)) return after;
  return { ...after, board: { ...board, pictureVersion: board.pictureVersion + 1, picturePending: true } };
}

// Runs inside the same locked progress write that grants the local XP.
export function queueGain(before: Saved, after: Saved, card: string, event: string): Saved {
  const xp = (after.xp[card] ?? 0) - (before.xp[card] ?? 0);
  if (!boardApi || xp <= 0 || !event) return after;
  const board = boardOf(before) ?? unnamed();
  if (board.left) return after;
  return { ...after, board: { ...board, pending: [...board.pending, { event, card, xp }] } };
}
