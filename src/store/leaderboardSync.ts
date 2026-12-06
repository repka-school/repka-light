import { boardApi, leftBoard } from "./leaderboard";
import { committedBoard, subscribe, updateMembership } from "./store";
import type { Pictured } from "@/ui/pictures/Picture";

const options = { credentials: "omit", redirect: "error", referrerPolicy: "no-referrer" } as const;

const forget = (token: string) => fetch(boardApi + "/leave", { ...options, method: "POST", headers: { Authorization: "Bearer " + token } });

/** Stops taking part: the board forgets the learner, and this browser sends it nothing more. */
export async function leaveBoard(token: string) {
  if (token) {
    const response = await forget(token);
    if (!response.ok && response.status !== 401) throw new Error("leave");
  }
  if (!await updateMembership(leftBoard)) throw new Error("storage");
}

/** Takes part again: the board gives a new name with the next XP. */
export async function rejoinBoard() {
  if (!await updateMembership((current) => (current?.left ? undefined : current))) throw new Error("storage");
}

export async function readBoard(period: string, previous: boolean, signal: AbortSignal): Promise<{ entries: (Pictured & { nickname: string; xp: number; place: number })[]; start: string; day: string }> {
  const response = await fetch(boardApi + "/board?period=" + period + "&view=" + (previous ? "previous" : "current"), { ...options, signal });
  if (!response.ok) throw new Error("board");
  return response.json();
}

export async function readStanding(period: string, previous: boolean, token: string, signal: AbortSignal): Promise<{ xp: number; place: number | null }> {
  const response = await fetch(boardApi + "/standing?period=" + period + "&view=" + (previous ? "previous" : "current"), { ...options, headers: { Authorization: "Bearer " + token }, signal });
  if (!response.ok) throw new Error("standing");
  return response.json();
}

/** How long an award waits for a board that does not know its card: a retired card never gets one. */
const HELD_DAYS = 7;
const utcDay = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86400000).toISOString().slice(0, 10);

export function startBoardSync() {
  let sending = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  // What the board did not know during this visit: tried again on the next one.
  const unknown = new Set<string>();
  let unknownPicture = 0;
  async function flush() {
    if (sending || retry || !navigator.onLine) return;
    sending = true;
    try {
      while (true) {
        const board = committedBoard();
        if (!board) break;
        const { member, profile } = board;
        const award = member.pending.find((a) => !unknown.has(a.event));
        if (!member.token) {
          // The board names a learner when their first XP is ready to go.
          if (!award) break;
          const joined = await fetch(boardApi + "/join", { ...options, method: "POST", signal: AbortSignal.timeout(15000) });
          if (!joined.ok) throw new Error("retry");
          const { token, nickname } = await joined.json();
          if (typeof token !== "string" || !token || typeof nickname !== "string") throw new Error("retry");
          const saved = await updateMembership((current) => (current && !current.left && !current.token ? { ...current, token, nickname } : current));
          // Another tab was named first, or the learner left meanwhile: this name is not needed.
          if (committedBoard()?.member.token !== token) void forget(token).catch(() => undefined);
          if (!saved) break;
          continue;
        }
        if (!award && (!member.picturePending || unknownPicture === member.pictureVersion)) break;
        const body = award ? { event: award.event, card: award.card, xp: award.xp }
          : { avatar: profile.avatar, frame: profile.frame, version: member.pictureVersion };
        const response = await fetch(boardApi + (award ? "/award" : "/picture"), {
          ...options, method: "POST", headers: { Authorization: "Bearer " + member.token, "Content-Type": "application/json" },
          body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
        });
        // A removed local database can invalidate a demo membership (401). A
        // malformed award is dropped (400). One for a card or a picture newer
        // than the board's own build (409) waits without blocking later ones.
        const behind = response.status === 409;
        if (!response.ok && !behind && response.status !== 400 && response.status !== 401) throw new Error("retry");
        if (behind && !award) unknownPicture = member.pictureVersion;
        if (behind && award) unknown.add(award.event);
        const saved = await updateMembership((current) => {
          if (current?.token !== member.token) return current;
          if (response.status === 401) return undefined;
          if (!award) return !behind && current.pictureVersion === member.pictureVersion ? { ...current, picturePending: false } : current;
          if (behind && !award.held) return { ...current, pending: current.pending.map((a) => (a.event === award.event ? { ...a, held: utcDay() } : a)) };
          if (behind && award.held && award.held > utcDay(HELD_DAYS)) return current;
          return { ...current, pending: current.pending.filter((a) => a.event !== award.event) };
        });
        if (!saved) break;
      }
    } catch {
      retry = setTimeout(() => { retry = undefined; void flush(); }, 60000);
    } finally {
      sending = false;
    }
  }
  subscribe(flush);
  window.addEventListener("online", () => { clearTimeout(retry); retry = undefined; void flush(); });
  void flush();
}
