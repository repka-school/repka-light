// Lesson events for the tag container. Each is pushed to `dataLayer` as
// `{ event, ...params, learner_id }`, where a Custom Event trigger can pick it
// up. `learner_id` is the profile's random id (main.tsx names its source); the
// container sends it both as GA4's user_id and as a parameter. Only the
// published build (ANALYTICS=1) pushes, so local runs are not counted.

/** How a lesson run began: a first opening, a return to an unfinished run, «Пройти ещё раз», or «Исправить ошибки». */
export type StartMode = "new" | "resume" | "again" | "mistakes";

export type LessonEvent =
  | { event: "lesson_start"; course: string; lesson: string; lesson_kind: "cards" | "drill"; mode: StartMode }
  | {
      event: "task_check";
      course: string;
      lesson: string;
      /** The task's number among the lesson's questions, as the card shows it. */
      task_number: number;
      task_id: string;
      /** `retry`: the first try was wrong and a second one is left. */
      result: "right_first" | "right_second" | "retry" | "wrong";
    }
  | { event: "lesson_finish"; course: string; lesson: string; lesson_kind: "cards"; tasks: number; right_first: number; right_second: number; wrong: number }
  | { event: "lesson_finish"; course: string; lesson: string; lesson_kind: "drill"; tasks: number; score: number };

type Layer = { dataLayer?: object[] };

let learner: () => string | undefined = () => undefined;
/** Where the learner's id comes from: the store's, given by main.tsx, so this file needs no storage. */
export function identifyWith(source: () => string | undefined): void {
  learner = source;
}

export function track(event: LessonEvent, target: Layer = window as Layer, enabled = __ANALYTICS__): void {
  if (!enabled) return;
  const id = learner();
  (target.dataLayer ??= []).push(id ? { ...event, learner_id: id } : event);
}
