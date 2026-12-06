/**
 * A theory card's body cut into the screens a learner swipes through. The
 * author puts a rule (<hr>) between screens. A screen that opens with a
 * «Задача.» or «Попробуй.» frame is a task: its statement shows, and the rest
 * of the screen, the solution, waits for the learner to ask.
 */
export type TheoryTask = { title: string; question: string; solution: string };
export type TheoryScreen = { html: string; task?: TheoryTask };

const rule = /<hr\s*\/?>/;
const taskFrame = /^<blockquote>\s*<p>\s*<strong>(Задача|Попробуй)\.<\/strong>\s*/;
const frameEnd = "</blockquote>";

export function theoryScreens(body: string): TheoryScreen[] {
  return body.split(rule).map((part) => part.trim()).filter(Boolean).map((html) => {
    const opening = taskFrame.exec(html);
    const end = html.indexOf(frameEnd);
    if (!opening || end < 0) return { html };
    return { html, task: { title: opening[1], question: `<p>${html.slice(opening[0].length, end)}`, solution: html.slice(end + frameEnd.length).trim() } };
  });
}

/** Whether the card is shown screen by screen: it has more than one, or its one screen is a task. */
/** Whether the card is read screen by screen: the lesson waits for the last of them. */
export const inScreens = (body: string) => theoryScreens(body).length > 1;

export const hasScreens = (screens: TheoryScreen[]) => screens.length > 1 || !!screens[0]?.task;
