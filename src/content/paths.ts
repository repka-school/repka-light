export const coursePath = (course: string) => `/course/${encodeURIComponent(course)}`;
export const lessonPath = (course: string, lesson: string) => `${coursePath(course)}/lesson/${encodeURIComponent(lesson)}`;
