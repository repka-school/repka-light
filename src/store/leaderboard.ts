import type { Saved } from "./storage";

export const boardApi = __LEADERBOARD_API__ && !__PROGRESS_URL__ &&
  typeof window !== "undefined" && window.location.origin === __LEADERBOARD_ORIGIN__ ? __LEADERBOARD_API__ : "";

/** `held` is the UTC day the board first answered that it does not know the card yet. */
export type Award = { event: string; card: string; xp: number; held?: string };
export type Membership = {
  api: string; token: string; nickname: string; pending: Award[];
  pictureVersion: number; picturePending: boolean;
};
export const memberOf = (saved: Saved) => boardApi && saved.board?.api === boardApi ? saved.board : undefined;

export function readMembership(value: unknown): Membership | undefined {
  if (!value || typeof value !== "object") return;
  const member = value as Partial<Membership>;
  if (typeof member.api !== "string" || typeof member.token !== "string" || typeof member.nickname !== "string" ||
      !Array.isArray(member.pending)) return;
  const pending = member.pending.filter((a) => a && typeof a.event === "string" && typeof a.card === "string" && Number.isSafeInteger(a.xp) && a.xp > 0)
    .map(({ event, card, xp, held }): Award => (typeof held === "string" ? { event, card, xp, held } : { event, card, xp }));
  const pictureVersion = member.pictureVersion;
  const version = typeof pictureVersion === "number" && Number.isSafeInteger(pictureVersion) && pictureVersion > 0 ? pictureVersion : 1;
  return { api: member.api, token: member.token, nickname: member.nickname, pending, pictureVersion: version, picturePending: member.picturePending !== false };
}

export function withPictureChange(before: Saved, after: Saved): Saved {
  const member = memberOf(after);
  if (!member || (before.profile.avatar === after.profile.avatar && before.profile.frame === after.profile.frame)) return after;
  return { ...after, board: { ...member, pictureVersion: member.pictureVersion + 1, picturePending: true } };
}

// Runs inside the same locked progress write that grants the local XP.
export function queueGain(before: Saved, after: Saved, card: string, event: string): Saved {
  const member = memberOf(before);
  const xp = (after.xp[card] ?? 0) - (before.xp[card] ?? 0);
  if (!member || xp <= 0 || !event) return after;
  return { ...after, board: { ...member, pending: [...member.pending, { event, card, xp }] } };
}
