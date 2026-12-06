import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Page } from "@/components/Chrome";
import { PageHeading } from "@/ui/components/PageHeading";
import { pageTitle } from "@/content/head";
import { boardOf, memberOf } from "@/store/leaderboard";
import { leaveBoard, readBoard, readStanding, rejoinBoard } from "@/store/leaderboardSync";
import { useSaved } from "@/store/store";
import { t } from "@/strings";
import { Button } from "@/ui/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/components/ui/dialog";
import { Picture } from "@/ui/pictures/Picture";

const labels = t.leaderboard;
const periods = ["day", "week", "month"] as const;
const dates = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Place({ place }: { place: number }) {
  if (place > 3) return <span>{place}.</span>;
  return <svg className="board-medal" data-place={place} width="30" height="36" viewBox="0 0 30 36"
    role="img" aria-label={labels.place(place) + ", " + labels.medal[place - 1]}>
    <path d="M4 2h7l5 8-5 5zm15 0h7l-7 13-5-5z" fill="var(--primary)" />
    <circle cx="15" cy="21" r="12" fill="var(--medal-fill)" stroke="var(--medal-ink)" />
    <circle cx="15" cy="21" r="9" fill="none" stroke="var(--medal-ink)" opacity=".4" />
    <text x="15" y="26" textAnchor="middle" fill="var(--medal-ink)" fontSize="14" fontWeight="700">{place}</text>
  </svg>;
}

export default function LeaderboardScreen() {
  const saved = useSaved();
  const member = memberOf(saved);
  const left = boardOf(saved)?.left;
  const queued = boardOf(saved)?.pending.length;
  const token = member?.token;
  const nickname = member?.nickname;
  const [period, setPeriod] = useState<typeof periods[number]>("day");
  const [previous, setPrevious] = useState(false);
  const [board, setBoard] = useState<Awaited<ReturnType<typeof readBoard>>>();
  const [own, setOwn] = useState<{ xp: number; place: number }>();
  const [failed, setFailed] = useState(false);
  const [revision, refresh] = useState(0);
  const [changing, setChanging] = useState(false);
  const [membershipError, setMembershipError] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const membership = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const board = await readBoard(period, previous, controller.signal);
        // The board lists only its top rows: a member below them asks for their own.
        const standing = token && !board.entries.some((entry) => entry.nickname === nickname)
          ? await readStanding(period, previous, token, controller.signal).catch(() => undefined) : undefined;
        if (controller.signal.aborted) return;
        setBoard(board);
        setOwn(standing?.place ? { xp: standing.xp, place: standing.place } : undefined);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    setBoard(undefined);
    setOwn(undefined);
    setFailed(false);
    void load();
    const timer = setInterval(load, 60000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [period, previous, revision, token, nickname]);

  // Leaving cannot be undone, so it asks first; taking part again does not.
  async function setMembership(takePart: boolean) {
    setChanging(true);
    setMembershipError(false);
    try {
      if (takePart) await rejoinBoard();
      else await leaveBoard(member?.token ?? "");
      setConfirming(false);
    } catch { setMembershipError(true); }
    finally { setChanging(false); }
  }

  // A member below the listed rows closes the list with their own place.
  const rows = board && own && nickname ? [...board.entries, { ...saved.profile, ...own, nickname }] : board?.entries ?? [];

  return (
    <Page focusKey="leaderboard" title={pageTitle(labels.title)}>
      <section className="settings-page">
        <PageHeading>{labels.title}</PageHeading>
        <div className="board-toolbar">
          <div className="board-periods" role="group" aria-label={labels.period}>
            {periods.map((key) => <button key={key} type="button" aria-pressed={period === key}
              onClick={() => setPeriod(key)}>{labels[key]}</button>)}
          </div>
          <div className="board-calendar" role="group" aria-label={labels.results}>
            <button type="button" disabled={previous} aria-label={labels.previous[period]} title={labels.previous[period]}
              onClick={() => setPrevious(true)}><ChevronLeft aria-hidden="true" size={18} /></button>
            <div className="board-date" aria-live="polite" aria-atomic="true">
              <strong>{previous ? labels.previous[period] : labels.current[period]}</strong>
              <small>{board && dates.formatRange(new Date(board.start), new Date(board.day)) + " · UTC"}</small>
            </div>
            <button type="button" disabled={!previous} aria-label={labels.current[period]} title={labels.current[period]}
              onClick={() => setPrevious(false)}><ChevronRight aria-hidden="true" size={18} /></button>
          </div>
        </div>
        {failed ? <div role="status">{labels.unavailable} <Button variant="outline" onClick={() => refresh(revision + 1)}>{t.retry}</Button></div>
          : !board ? <p role="status">{t.loading}</p>
          : rows.length === 0 ? <p>{previous ? labels.noWinner : labels.empty}</p>
          : <ol className="settings-list board-rows">{rows.map((entry, index) =>
            <li key={entry.nickname} className={entry.nickname !== nickname ? undefined : index < board.entries.length ? "board-self" : "board-self board-own"}>
              <Place place={entry.place} />
              <Picture of={entry.nickname === nickname ? saved.profile : entry} size={36} />
              {/* The learner's own row carries their profile name: it is shown in this browser only, and the board never gets it. */}
              <div><span className="board-name">{entry.nickname === nickname ? (saved.profile.name || entry.nickname) + labels.you : entry.nickname}</span>
                {previous && entry.place === 1 && rows[1]?.place !== 1 && <small className="board-winner">{labels.winner}</small>}
              </div><strong>{entry.xp} XP</strong>
            </li>)}</ol>}
        <div className="settings-row">
          <p className="settings-row-text">
            <strong id="board-membership">{labels.takePart}</strong>
            <span id="board-membership-state">{left ? labels.left : member ? labels.joined(member.nickname) : labels.invite}</span>
          </p>
          <button ref={membership} type="button" role="switch" className="board-switch" aria-checked={!left}
            aria-labelledby="board-membership" aria-describedby="board-membership-state" disabled={changing}
            onClick={() => { setMembershipError(false); if (left) void setMembership(true); else setConfirming(true); }} />
          <Dialog open={confirming} onOpenChange={(open) => { if (!changing) { setMembershipError(false); setConfirming(open); } }}>
            <DialogContent className="reset-dialog" onCloseAutoFocus={() => membership.current?.focus()}>
              <DialogHeader>
                <DialogTitle>{member ? labels.leaveTitle : labels.declineTitle}</DialogTitle>
                <DialogDescription>{member ? labels.leaveText(member.nickname) : labels.declineText}</DialogDescription>
              </DialogHeader>
              {membershipError && <p className="inline-error" role="alert">{labels.changeFailed}</p>}
              <DialogFooter closeLabel={changing ? undefined : labels.stay}>
                <Button type="button" variant="destructive" disabled={changing} onClick={() => setMembership(false)}>
                  {member ? labels.leave : labels.decline}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
        {!!queued && <p className="field-hint" role="status">{labels.pending}</p>}
        {membershipError && !confirming && <p className="inline-error" role="alert">{labels.changeFailed}</p>}
      </section>
    </Page>
  );
}
