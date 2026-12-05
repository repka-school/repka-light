// Draws one picture of a shared link: the site's, or a course's when the
// address names one (?course=<slug>). It uses the site's own colours, mark
// and drawings, so a card looks like the course's entry in the course list.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import homesteadPreview from "@/ui/assets/homestead-preview.webp";
import { TheoryPicture } from "@/ui/pictures/TheoryPicture";
import { SHARE_PICTURE } from "@/content/head";
import { loadIndex } from "@/content/load";
import type { CourseSummary } from "@/content/types";
import { t } from "@/strings";
import "@/ui/theme.css";
import "./card.css";

/** The largest and the smallest size of a course's title, and the height it may take. */
const TITLE = { from: 84, to: 44, height: 300 };

/** A number stays on the line of the word after it: «2 класс» is never broken. */
const unbroken = (title: string) => title.replace(/(\d) (?=\p{L})/gu, "$1\u00A0");

function Brand() {
  return (
    <div className="share-brand">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 15C8 10 6 22 12 28l8 8 8-8c6-6 4-18-8-13Z" fill="currentColor" />
        <path d="M20 16C10 14 11 4 11 4s10-1 9 12ZM21 14C19 3 29 2 29 2s4 10-8 12Z" fill="currentColor" />
      </svg>
      <span>
        {t.brand}
        <i>.</i>
      </span>
    </div>
  );
}

function SiteCard() {
  return (
    <div className="share-card is-site">
      <div className="share-text">
        <Brand />
        <h1>{SHARE_PICTURE.heading}</h1>
        <p>{SHARE_PICTURE.line}</p>
      </div>
      <img className="share-scene" src={homesteadPreview} alt="" />
    </div>
  );
}

function CourseCard({ course }: { course: CourseSummary }) {
  const title = useRef<HTMLHeadingElement>(null);
  // A long title takes a smaller size, so every title fits in its place whole.
  useLayoutEffect(() => {
    const heading = title.current;
    if (!heading) return;
    let size = TITLE.from;
    heading.style.fontSize = `${size}px`;
    while (size > TITLE.to && heading.offsetHeight > TITLE.height) {
      size -= 2;
      heading.style.fontSize = `${size}px`;
    }
  }, [course.title]);
  const grades = t.grades(course.grades);
  // A course of games has no cover of its own: the course list shows it by a drawing, and so does its card.
  const drawing = course.coverPicture ?? (!course.questions.length && course.drills?.length ? "table" : null);
  return (
    <div className="share-card is-course">
      <div className="share-text">
        <Brand />
        <p className="share-eyebrow">{[t.courseEyebrow, grades.toUpperCase()].filter(Boolean).join(" · ")}</p>
        <h1 ref={title}>{unbroken(course.title)}</h1>
      </div>
      <div className="share-art">{course.cover ? <img className="share-cover" src={course.cover} alt="" /> : drawing && <TheoryPicture name={drawing} size={330} />}</div>
    </div>
  );
}

function Card() {
  const slug = new URLSearchParams(window.location.search).get("course");
  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!slug) return;
    loadIndex().then(
      (index) => {
        const found = index.courses.find((item) => item.slug === slug);
        if (found) setCourse(found);
        else setProblem(`no course «${slug}»`);
      },
      (error: unknown) => setProblem(String(error)),
    );
  }, [slug]);
  const shown = !slug || !!course;
  // The script saves the picture once its fonts and pictures are in place.
  useEffect(() => {
    if (problem) document.documentElement.dataset.problem = problem;
    if (!shown) return;
    const pictures = Array.from(document.images, (image) => image.decode());
    void Promise.all([document.fonts.ready, ...pictures]).then(
      () => void (document.documentElement.dataset.ready = "true"),
      (error: unknown) => void (document.documentElement.dataset.problem = String(error)),
    );
  }, [shown, problem]);
  if (!slug) return <SiteCard />;
  return course ? <CourseCard course={course} /> : null;
}

createRoot(document.getElementById("card")!).render(<Card />);
