// Turns the course packs under courses/ into the JSON and pictures the site
// loads: public/content/index.json, course outlines, individual lessons,
// programs and media/.
// Fails on anything a lesson could not show: a missing task or picture, a
// question without a right answer, or MathML outside the supported subset.
// Published builds also reject tasks that still carry editorial notes.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { Transformer } from "@napi-rs/image";
import { escapeHtml, parseMarkup, renderMarkup } from "./content-markup.mjs";
import { readPronunciations } from "./pronunciation.mjs";
import { presentOptions } from "./content-options.mjs";
import { drillCards } from "./drill-content.mjs";
import { lessonPictureFile } from "./lesson-thumbnails.mjs";

const courseSlug = (slug) => typeof slug === "string" && /^[a-z0-9][a-z0-9-]*$/i.test(slug);
const LETTERS = ["А", "Б", "В", "Г", "Д", "Е"];
const IMAGE_ALT = "Иллюстрация к заданию";
/** The drawings a theory block may name; the site draws each one (src/ui/pictures/TheoryPicture.tsx). */
export const THEORY_PICTURES = [
  "book", "reread", "question", "magnifier", "check", "pencil", "list", "counters", "cup", "corner", "plus", "minus", "plusminus", "brackets", "letter", "variable", "triangle",
  "zero", "two", "four", "roman", "arrow", "swap", "rewind", "table", "shield", "mask", "bulb", "venn-left", "venn-both", "venn-right", "venn-out",
  "pattern", "cells", "pairs", "odd", "tree", "pair", "bag", "chicken", "rabbit", "grid-small", "grid-big", "scissors", "equal", "shapes", "sticks",
  "medal", "talk", "posts", "log", "bell", "cake", "people", "boat", "jug-full", "jug-empty", "jug-pour", "scales", "clock", "calendar", "stones",
  "sudoku", "domino", "coords", "key", "graph", "cube", "net", "blocks", "rook", "bishop", "knight", "tangram", "pentomino", "mirror",
];

const readYaml = (file) => parse(fs.readFileSync(file, "utf8"));
const hasBody = (part) => part?.text?.trim() || part?.html?.trim() || part?.images?.length;

/** Plain text as one paragraph, its line breaks kept. */
export const textToHtml = (text) => `<p>${escapeHtml(text.trim()).replace(/\n/g, "<br>")}</p>`;

/**
 * A theory card's blocks, checked: what the guide says, numbered steps, facts,
 * a row of tiles, a picture of the pack, a riddle with a hidden answer, a tip.
 * Their text is plain. `image` turns a picture's file into its address.
 */
/**
 * A theory body is cut into screens at its rules (<hr>), and a screen that
 * opens with a «Задача.» or «Попробуй.» frame hides the rest of itself as the
 * solution (src/lesson/theoryScreens.ts). So no screen is empty, a rule never
 * stands inside a frame, and such a frame only opens a screen.
 */
export function checkTheoryScreens(html, where) {
  html.split(/<hr\s*\/?>/).forEach((part, i, parts) => {
    const screen = part.trim();
    const at = parts.length > 1 ? `${where}: screen ${i + 1}` : where;
    if (!screen && parts.length > 1) throw new Error(`${at} is empty: a rule (<hr>) stands between two screens`);
    if (screen.split("<blockquote>").length !== screen.split("</blockquote>").length) throw new Error(`${at}: a rule (<hr>) inside a frame`);
    const task = screen.search(/<blockquote>\s*<p>\s*<strong>(Задача|Попробуй)\.<\/strong>/);
    if (task > 0) throw new Error(`${at}: a task frame must open its screen; put a rule (<hr>) before it`);
  });
}

export function theoryBlocks(blocks, where, image) {
  if (blocks === undefined) return [];
  if (!Array.isArray(blocks) || blocks.length === 0) throw new Error(`${where}: blocks is not a list of blocks`);
  const text = (value, what) => {
    if (typeof value !== "string" || !value.trim()) throw new Error(`${where}: ${what} is empty`);
    return value.trim();
  };
  const optional = (value, what) => (value === undefined ? "" : text(value, what));
  const picture = (name, what) => {
    if (!THEORY_PICTURES.includes(name)) throw new Error(`${where}: ${what} names an unknown picture ${name}`);
    return name;
  };
  const items = (list, what) => {
    if (!Array.isArray(list) || list.length === 0) throw new Error(`${where}: ${what} has no items`);
    return list.map((item, i) => ({
      picture: picture(item?.picture, `${what} item ${i + 1}`),
      title: text(item?.title, `the title of ${what} item ${i + 1}`),
      text: optional(item?.text, `the text of ${what} item ${i + 1}`),
    }));
  };
  return blocks.map((block, i) => {
    const what = `block ${i + 1} (${block?.kind})`;
    switch (block?.kind) {
      case "says":
        return { kind: "says", text: text(block.text, what) };
      case "steps":
      case "facts":
      case "tiles":
        return { kind: block.kind, title: optional(block.title, `the title of ${what}`), items: items(block.items, what) };
      case "image":
        return { kind: "image", html: `<img src="${image(text(block.file, `the file of ${what}`), where)}" alt="${escapeHtml(block.alt ?? IMAGE_ALT)}" loading="lazy">` };
      case "try":
        return {
          kind: "try",
          title: optional(block.title, `the title of ${what}`),
          text: text(block.text, what),
          answer: text(block.answer, `the answer of ${what}`),
          picture: block.picture === undefined ? null : picture(block.picture, what),
        };
      case "tip":
        return { kind: "tip", picture: picture(block.picture, what), text: text(block.text, what) };
      default:
        throw new Error(`${where}: block ${i + 1} has an unknown kind ${block?.kind}`);
    }
  });
}

/**
 * Writes into the output directory in place and remembers what it wrote. A
 * file whose bytes are unchanged is left alone, and nothing is deleted until
 * `sweep`, which removes only what this build no longer produces. The
 * directory is never emptied first: a dev server watching it would lose
 * track of files that vanish and reappear.
 */
function writer(out) {
  const written = new Set();
  const put = (relative, data) => {
    const target = path.join(out, relative);
    written.add(path.resolve(target));
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
    if (fs.existsSync(target) && fs.readFileSync(target).equals(bytes)) return;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, bytes);
  };
  const sweep = (dir = out) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        sweep(full);
        if (fs.readdirSync(full).length === 0) fs.rmdirSync(full);
      } else if (!written.has(path.resolve(full))) {
        fs.rmSync(full);
      }
    }
  };
  return { put, sweep };
}

const pictureFormats = new Map([[".png", "png"], [".jpg", "jpeg"], [".jpeg", "jpeg"], [".webp", "webp"]]);

function readPicture(local, where) {
  const expected = pictureFormats.get(path.extname(local).toLowerCase());
  if (!expected) throw new Error(`${where}: unsupported picture format ${path.basename(local)}`);
  const bytes = fs.readFileSync(local);
  try {
    const image = new Transformer(bytes);
    if (image.metadataSync().format !== expected) throw new Error("file type differs from its extension");
    image.rawPixelsSync();
  } catch (cause) {
    throw new Error(`${where}: invalid ${expected} picture ${path.basename(local)}`, { cause });
  }
  return bytes;
}

/** Light practice weights are separate from the source question's contest points. */
function readPractice(packDir) {
  const file = path.join(packDir, "practice.yaml");
  if (!fs.existsSync(file)) return;
  const plan = readYaml(file);
  const kinds = ["reasoning", "applied", "recognition"];
  if (!kinds.includes(plan?.default) || Object.keys(plan).some((key) => key !== "default" && key !== "tasks") || !plan.tasks || typeof plan.tasks !== "object" || Array.isArray(plan.tasks)) {
    throw new Error(`${file}: expected a default practice kind and a tasks map`);
  }
  for (const [key, kind] of Object.entries(plan.tasks)) {
    if (!key.split("/").every((part) => PLAIN_SLUG.test(part)) || !kinds.includes(kind) || !fs.existsSync(path.join(packDir, "tasks", key + ".yaml"))) {
      throw new Error(`${file}: unknown task or practice kind for ${key}`);
    }
  }
  return plan;
}

function readPack(packDir, packId, base, allowEditorialNotes) {
  if (typeof packId !== "string" || !PLAIN_SLUG.test(packId)) throw new Error(`invalid pack name ${packId}`);
  const pack = readYaml(path.join(packDir, "pack.yaml"));
  if (pack.id !== packId) throw new Error(`${packId}: pack.yaml names the pack ${pack.id}`);
  const imported = pack.origin === "scraped";
  const practice = readPractice(packDir);
  const media = new Map();

  const image = (file, where) => {
    if (typeof file !== "string" || file.split("/").some((part) => !part || part === "." || part === ".." || part.includes("\\"))) {
      throw new Error(`${where}: invalid picture file ${file}`);
    }
    const local = path.join(packDir, file);
    if (!fs.statSync(local, { throwIfNoEntry: false })?.isFile()) throw new Error(`${where}: missing picture ${file}`);
    if (!fs.realpathSync(local).startsWith(fs.realpathSync(packDir) + path.sep)) throw new Error(`${where}: picture is outside the pack ${file}`);
    if (!media.has(file)) media.set(file, readPicture(local, where));
    return `${base}content/media/${packId}/${file.split("/").map(encodeURIComponent).join("/")}`;
  };
  const readMarkup = (part, where) => part?.html?.trim() ? parseMarkup(part.html, where, imported) : null;
  const body = (part, where, { nodes = readMarkup(part, where), sourceURL, answerPicture, requireAlt = false, role = IMAGE_ALT } = {}) => {
    if (!hasBody(part)) throw new Error(`${where}: nothing to show`);
    const refs = part.images ?? [];
    const candidates = answerPicture ? [...refs, answerPicture] : refs;
    const placed = new Set();
    const resolved = (src) => {
      try {
        return new URL(src, sourceURL || "https://pack.invalid/").href;
      } catch {
        return null;
      }
    };
    const picture = (ref, alt) => {
      const { file } = ref;
      if (placed.has(file)) return "";
      placed.add(file);
      const src = image(file, where);
      // The pack's editor can override an imported caption in the image list.
      const descriptions = imported ? [ref.alt, alt] : [alt, ref.alt];
      if (file === answerPicture?.file) descriptions.unshift(answerPicture.alt);
      const description = descriptions.find((value) => typeof value === "string" && value.trim())?.trim().replace(/\s+/g, " ");
      if (requireAlt && (!description || description === IMAGE_ALT || /^Изображение вариантов ответа \S+–\S+$/u.test(description))) {
        throw new Error(`${where}: picture ${file} needs alt text describing its contents`);
      }
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(description || role)}" loading="lazy">`;
    };
    const inlineImage = (src, alt) => {
      const url = resolved(src);
      const ref = candidates.find((ref) => ref.file === src || (url && url === resolved(ref.original_url ?? ref.file)));
      if (!ref) {
        if (imported) return "";
        throw new Error(`${where}: inline picture ${src} is missing from images`);
      }
      return picture(ref, requireAlt || !imported ? alt : undefined);
    };
    let html = nodes ? renderMarkup(nodes, { where, renderImage: inlineImage }).html : part.text?.trim() ? textToHtml(part.text) : "";
    for (const ref of candidates) html += picture(ref);
    return html;
  };

  const card = (taskId) => {
    const file = path.join(packDir, "tasks", `${taskId}.yaml`);
    if (!fs.existsSync(file)) throw new Error(`${packId}: missing task ${taskId}`);
    const task = readYaml(file);
    const where = `${packId}/${taskId}`;
    if (!allowEditorialNotes && task.note !== undefined) throw new Error(`${where}: an editorial note; remove the note field before publishing the task`);
    if (["draft", "voided", "retired"].includes(task.status)) return null;
    if (task.status !== "active") throw new Error(`${where}: status is ${task.status}, not active`);
    const id = where;
    const sourceURL = task.source?.url;
    if (task.kind === "theory") {
      // A theory card shows a body, blocks, or both.
      const blocks = theoryBlocks(task.blocks, where, image);
      const text = blocks.length && !task.question ? "" : body(task.question, where, { sourceURL, role: "Иллюстрация к теории" });
      checkTheoryScreens(text, where);
      return { id, kind: "theory", title: task.learning?.title ?? "", body: text, blocks };
    }

    const answer = task.answer;
    if (!answer || !["single", "multi", "order"].includes(answer.kind)) throw new Error(`${where}: unknown answer kind ${answer?.kind}`);
    const options = answer.options ?? [];
    if (options.length < 2 || (answer.kind !== "order" && options.length > LETTERS.length)) throw new Error(`${where}: ${options.length} options`);
    // Saved answers are kept as whole numbers; any other id would not come back after a reload.
    if (options.some((o) => !Number.isInteger(o.id))) throw new Error(`${where}: an option id that is not a whole number`);
    if (options.some((o) => o.id < 1 || !Number.isSafeInteger(o.id))) throw new Error(`${where}: an option id outside the supported range`);
    if (new Set(options.map((o) => o.id)).size !== options.length) throw new Error(`${where}: repeated option id`);
    const answerPicture = answer.picture;
    const labels = options.map((o) => o.label ?? "");
    if (labels.some(Boolean) && (labels.some((label) => typeof label !== "string" || !label.trim()) || new Set(labels).size !== labels.length)) {
      throw new Error(`${where}: option labels must all be present and unique when written`);
    }
    if (answerPicture) {
      if (options.some((o) => String(o.text ?? "") !== "")) throw new Error(`${where}: an option with text beside an answer picture`);
    } else if (options.some((o) => !String(o.text ?? "").trim())) {
      throw new Error(`${where}: an option without text`);
    }
    const ordered = answer.kind === "order";
    if (ordered) {
      const ids = new Set(options.map((option) => option.id));
      if (!Array.isArray(answer.order) || answer.order.length !== ids.size ||
          new Set(answer.order).size !== ids.size || answer.order.some((id) => !ids.has(id))) {
        throw new Error(`${where}: order must use every option id exactly once`);
      }
      if (answerPicture || answer.hide || options.some((option) => option.correct !== undefined || typeof option.text !== "string")) {
        throw new Error(`${where}: order needs visible text tiles and one ordered key`);
      }
    } else if (answer.order !== undefined) {
      throw new Error(`${where}: only an order answer has an ordered key`);
    }
    const correct = ordered ? answer.order : options.filter((o) => o.correct).map((o) => o.id);
    if (correct.length === 0 || (answer.kind === "single" && correct.length !== 1)) throw new Error(`${where}: ${correct.length} right options for a ${answer.kind} answer`);
    const nodes = readMarkup(task.question, where);
    const choices = presentOptions(ordered ? null : nodes, options.map((o, i) => ({ id: o.id, label: ordered ? String(o.id) : labels[i] || LETTERS[i], text: String(o.text ?? "") })), { where, picture: answerPicture });
    const hideOptions = answer.hide === true;
    if (hideOptions && choices.some(({ html }) => !html)) throw new Error(`${where}: options cannot be hidden when shown in the question`);
    const hint = task.learning?.hint;
    return {
      id,
      kind: "question",
      answerKind: answer.kind,
      body: body(task.question, where, { nodes, sourceURL, answerPicture, requireAlt: true }),
      hideOptions,
      points: task.points ?? null,
      ...(practice && { practice: Object.hasOwn(practice.tasks, taskId) ? practice.tasks[taskId] : practice.default }),
      choices,
      correct,
      hint: hasBody(hint) ? body(hint, `${where} hint`, { sourceURL, role: "Иллюстрация к подсказке" }) : null,
      explanation: hasBody(task.explanation) ? body(task.explanation, `${where} explanation`, { sourceURL, role: "Иллюстрация к решению" }) : null,
    };
  };

  const writeMedia = (put) => {
    for (const [file, bytes] of media) put(path.join("media", packId, file), bytes);
  };
  const lessonThumbnail = (course, lesson) => {
    const file = lessonPictureFile(packId, course, lesson);
    if (!file) return;
    image(file, `${course}/${lesson}`);
    const thumbnail = `thumbnails/${lesson}.webp`;
    media.set(thumbnail, new Transformer(media.get(file)).resize(208, 156).webpSync(82));
    return `${base}content/media/${packId}/${thumbnail}`;
  };
  return { packDir, title: String(pack.title ?? packId), card, image, body, writeMedia, lessonThumbnail, pronunciations: readPronunciations(packDir, packId, base, media) };
}

function coursesOf(packId, { packDir, title: packTitle, image, body, pronunciations, lessonThumbnail }, cardFor, courseFile) {
  const coursesDir = path.join(packDir, "courses");
  const packFiles = fs.existsSync(coursesDir) ? fs.readdirSync(coursesDir).filter((f) => f.endsWith(".yaml")) : [];
  const courseFiles = courseFile ? [courseFile] : packFiles;
  // A pack of several courses is one group in the course list, under the pack's title.
  const group = packFiles.length > 1 ? packTitle : undefined;
  return courseFiles.filter((f) => f.endsWith(".yaml")).sort().map((name) => {
    const slug = name.replace(/\.yaml$/, "");
    if (!courseSlug(slug)) throw new Error(`${slug}: invalid course slug`);
    const source = readYaml(path.join(coursesDir, name));
    // The subject the course list files it under: the first of its topic tags. Without one it goes on a shelf of its own.
    const subject = source.tags?.topic?.[0];
    if (subject !== undefined && (typeof subject !== "string" || !PLAIN_SLUG.test(subject))) throw new Error(`${slug}: the subject ${subject} is not a plain name`);
    const coverPicture = source.cover?.picture;
    if (coverPicture !== undefined && (source.cover.file || !THEORY_PICTURES.includes(coverPicture))) {
      throw new Error(`${slug}: invalid course cover picture ${coverPicture}`);
    }
    const lessonSlugs = new Set();
    // What a drill that mixes other lessons of the course reads their settings with.
    const lessonDrill = (lessonSlug) => (source.modules ?? [source]).flatMap((part) => part.lessons ?? []).find((lesson) => lesson.slug === lessonSlug)?.drill;
    const lessons = source.lessons ?? (source.tasks ? [{ slug, title: source.title, tasks: source.tasks }] : []);
    const modules = (source.modules ?? [{ slug, title: "", lessons }]).map((module) => ({
      slug: module.slug,
      title: module.title ?? "",
      lessons: (module.lessons ?? []).map((lesson) => {
        if (!courseSlug(lesson.slug)) throw new Error(`${slug}: invalid lesson slug ${lesson.slug}`);
        if (lessonSlugs.has(lesson.slug)) throw new Error(`${slug}: repeated lesson ${lesson.slug}`);
        lessonSlugs.add(lesson.slug);
        if (lesson.drill !== undefined) {
          const id = `${slug}/${lesson.slug}`;
          if (!lesson.drill || typeof lesson.drill !== "object" || Array.isArray(lesson.drill) || lesson.tasks !== undefined) {
            throw new Error(`${id}: invalid drill lesson`);
          }
          const introPart = typeof lesson.intro === "string" ? { text: lesson.intro } : lesson.intro;
          const intro = introPart ? body(introPart, `${id} intro`) : "";
          return { slug: lesson.slug, title: lesson.title, cards: drillCards(id, lesson.title, lesson.drill, intro, lessonDrill) };
        }
        const cards = (lesson.tasks ?? []).map((taskId) => cardFor(packId, taskId)).filter(Boolean);
        if (!cards.some((c) => c.kind === "question")) throw new Error(`${slug}/${lesson.slug}: a lesson without questions`);
        return { slug: lesson.slug, title: lesson.title, thumbnail: lessonThumbnail(slug, lesson.slug), cards, ...(pronunciations && { audio: pronunciations.lessonAudio(cards) }) };
      }),
    }));
    if (lessonSlugs.size === 0) throw new Error(`${slug}: a course without lessons`);
    return {
      slug,
      title: source.title,
      description: source.description ?? "",
      cover: source.cover?.file ? image(source.cover.file, slug) : null,
      ...(coverPicture ? { coverPicture } : {}),
      ...(pronunciations?.voice && { audioVoice: pronunciations.voice }),
      grades: (source.tags?.grade ?? []).map(String),
      ...(subject ? { subject } : {}),
      ...(group ? { group } : {}),
      modules,
    };
  });
}

/** A name that is safe as a file name and as a part of an address. */
const PLAIN_SLUG = /^[a-z0-9][a-z0-9-]*$/;

/**
 * A program: the main topics of a school year, in order, each with the
 * section it belongs to and the points it covers. Published topic courses
 * follow the authoring bundle's <program>-<topic> naming convention.
 */
function readProgram(root, slug, courses) {
  if (typeof slug !== "string" || !PLAIN_SLUG.test(slug)) throw new Error(`program ${slug}: the slug is not a plain name`);
  const file = path.join(root, "programs", `${slug}.yaml`);
  if (!fs.existsSync(file)) throw new Error(`${slug}: missing program file`);
  const source = readYaml(file);
  const text = (value, where, what) => {
    if (typeof value !== "string" || !value.trim()) throw new Error(`${where}: ${what} is empty`);
    return value.trim();
  };
  const known = (object, fields, where) => {
    if (!object || typeof object !== "object" || Array.isArray(object)) throw new Error(`${where}: not a set of fields`);
    for (const field of Object.keys(object)) if (!fields.includes(field)) throw new Error(`${where}: unknown field ${field}`);
  };
  known(source, ["title", "description", "tags", "sections", "topics"], slug);
  if (source.sections !== undefined && !Array.isArray(source.sections)) throw new Error(`${slug}: sections is not a list`);
  // The parts of the subject its topics belong to, each with its name and a built-in drawing to tell it by.
  const sections = (source.sections ?? []).map((section, i) => {
    const where = `${slug}/section ${section?.slug ?? i + 1}`;
    known(section, ["slug", "title", "picture"], where);
    if (typeof section.slug !== "string" || !PLAIN_SLUG.test(section.slug)) throw new Error(`${where}: the slug is not a plain name`);
    if (section.picture !== undefined && !THEORY_PICTURES.includes(section.picture)) throw new Error(`${where}: an unknown picture ${section.picture}`);
    return { slug: section.slug, title: text(section.title, where, "the title"), ...(section.picture ? { picture: section.picture } : {}) };
  });
  if (new Set(sections.map((s) => s.slug)).size !== sections.length) throw new Error(`${slug}: a repeated section`);
  if (!Array.isArray(source.topics) || source.topics.length === 0) throw new Error(`${slug}: a program without topics`);
  const topicSlugs = new Set();
  const topics = source.topics.map((topic, i) => {
    const where = `${slug}/${topic?.slug ?? `topic ${i + 1}`}`;
    known(topic, ["slug", "title", "section", "covers"], where);
    if (typeof topic.slug !== "string" || !PLAIN_SLUG.test(topic.slug)) throw new Error(`${where}: the slug is not a plain name`);
    if (topicSlugs.has(topic.slug)) throw new Error(`${slug}: repeated topic ${topic.slug}`);
    topicSlugs.add(topic.slug);
    if (topic.covers !== undefined && !Array.isArray(topic.covers)) throw new Error(`${where}: covers is not a list`);
    const covers = (topic.covers ?? []).map((point, n) => text(point, where, `point ${n + 1} of covers`));
    if (new Set(covers).size !== covers.length) throw new Error(`${where}: a point of covers is repeated`);
    if (topic.section !== undefined && !sections.some((s) => s.slug === topic.section)) throw new Error(`${where}: an unknown section ${topic.section}`);
    const course = courses.find((c) => c.slug === `${slug}-${topic.slug}`);
    const lessons = course?.modules.flatMap((m) => m.lessons);
    return {
      slug: topic.slug, title: text(topic.title, where, "the title"), ...(topic.section ? { section: topic.section } : {}), covers,
      ...(course && { course: { slug: course.slug, lessons: lessons.length, firstLesson: lessons[0].slug, firstLessonTitle: lessons[0].title } }),
    };
  });
  return {
    slug,
    title: text(source.title, slug, "the title"),
    description: source.description === undefined ? "" : text(source.description, slug, "the description"),
    grades: (source.tags?.grade ?? []).map(String),
    sections,
    topics,
  };
}

/** The path the site is served from, with a slash at each end: "/" or "/name/". */
export const basePath = (value) => `/${(value ?? "").replace(/^\/+|\/+$/g, "")}/`.replace("//", "/");

/**
 * Builds every pack and program the bundle lists from `root` into `out`; returns the index.
 * Picture addresses start with `base`, so they hold on a page at any depth.
 */
export function buildContent({ root, out, base = "/", selection, allowEditorialNotes = false }) {
  const bundle = root ? readYaml(path.join(root, "bundle.yaml")) : {};
  fs.mkdirSync(out, { recursive: true });
  const { put, sweep } = writer(out);
  const packPaths = new Map((bundle.packs ?? []).map((packId) => {
    if (typeof packId !== "string" || !PLAIN_SLUG.test(packId)) throw new Error(`invalid pack name ${packId}`);
    return [packId, path.join(root, "packs", packId)];
  }));
  if (selection) packPaths.set(selection.packId, selection.packDir);
  const packs = new Map();
  const packFor = (id) => {
    if (!packs.has(id) && packPaths.has(id)) packs.set(id, readPack(packPaths.get(id), id, base, allowEditorialNotes));
    return packs.get(id);
  };
  const cardFor = (coursePack, member) => {
    const [target, ...parts] = member.split(":");
    const packId = parts.length ? target : coursePack;
    const taskId = parts.length ? parts.join("/") : member;
    const pack = packFor(packId);
    if (!pack) throw new Error(`${coursePack}: unknown pack ${packId} in course member ${member}`);
    const card = pack.card(taskId);
    if (packId !== coursePack && card?.kind === "theory") throw new Error(`${coursePack}: cannot include another pack's theory card ${member}`);
    return card;
  };
  const courses = selection
    ? coursesOf(selection.packId, packFor(selection.packId), cardFor, selection.courseFile)
    : [...packPaths.keys()].flatMap((packId) => coursesOf(packId, packFor(packId), cardFor));
  if (courses.length === 0) throw new Error("no courses to build");
  if (new Set(courses.map((c) => c.slug)).size !== courses.length) throw new Error("two courses share a slug");
  const programs = selection ? [] : (bundle.programs ?? []).map((slug) => readProgram(root, slug, courses));
  if (new Set(programs.map((p) => p.slug)).size !== programs.length) throw new Error("two programs share a slug");

  const index = {
    courses: courses.map((course) => {
      const lessons = course.modules.flatMap((m) => m.lessons);
      const cards = lessons.flatMap((l) => l.cards);
      const drills = cards.filter((c) => c.kind === "drill").map((c) => c.id);
      return {
        slug: course.slug,
        title: course.title,
        description: course.description,
        cover: course.cover,
        ...(course.coverPicture ? { coverPicture: course.coverPicture } : {}),
        grades: course.grades,
        ...(course.subject ? { subject: course.subject } : {}),
        ...(course.group ? { group: course.group } : {}),
        lessons: lessons.length,
        questions: cards.filter((c) => c.kind === "question").map((c) => c.id),
        ...(drills.length ? { drills } : {}),
        // Each lesson's share of the two lists above, in order: the course list finds the next lesson with it.
        path: lessons.map((lesson) => {
          const games = lesson.cards.filter((c) => c.kind === "drill").length;
          return { lesson: lesson.slug, questions: lesson.cards.filter((c) => c.kind === "question").length, ...(games ? { drills: games } : {}) };
        }),
      };
    }),
    programs: programs.map(({ slug, title, description, grades, topics }) => ({
      slug, title, description, grades, topics: topics.length,
      ...(topics.some((t) => t.course) && { topicLessons: topics.map((t) => t.course?.lessons ?? 0) }),
    })),
  };
  const sources = new Map();
  for (const { book, courses: sectionsByCourse } of bundle.sources ?? []) {
    for (const [slug, sections] of Object.entries(sectionsByCourse)) {
      if (sources.has(slug)) throw new Error(`${slug}: more than one source book`);
      sources.set(slug, { book, sections });
    }
  }
  for (const course of courses) {
    const source = sources.get(course.slug);
    const credits = new Map();
    const modules = course.modules.map((module) => ({
      ...module,
      lessons: module.lessons.map(({ thumbnail, ...lesson }) => {
        if (!course.audioVoice) {
          for (const recording of lesson.audio ?? []) credits.set(recording.src, recording);
        }
        const audio = lesson.audio?.map(({ word, src }) => ({ word, src }));
        put(path.join("lessons", course.slug, `${lesson.slug}.json`), JSON.stringify({ ...lesson, audio }));
        const questions = lesson.cards.filter((card) => card.kind === "question").map(({ id, points, practice }) => ({ id, points, ...(practice && { practice }) }));
        const drill = lesson.cards.find((card) => card.kind === "drill");
        const theoryCount = lesson.cards.filter((card) => card.kind === "theory" && !card.speakingModel).length;
        const speakingCount = lesson.cards.filter((card) => card.speakingModel).length;
        return { slug: lesson.slug, title: lesson.title, thumbnail, questions, theoryCount, ...(speakingCount && { speakingCount }), ...(drill ? { drill: drill.id } : {}), ...(drill?.untimed && { untimed: true }) };
      }),
    }));
    put(path.join("courses", `${course.slug}.json`), JSON.stringify({ ...course, modules, ...(source ? { source } : {}), ...(credits.size && { audioCredits: [...credits.values()].sort((a, b) => a.word.localeCompare(b.word, "en")) }) }));
  }
  // In a folder of their own, so a program and a course may share a slug.
  for (const program of programs) put(path.join("programs", `${program.slug}.json`), JSON.stringify(program));
  for (const pack of packs.values()) pack.writeMedia(put);
  put("index.json", JSON.stringify(index));
  sweep();
  return index;
}

/** Load the same course sources as the site build, starting at a bundle, pack, or course. */
export function buildLocalContent(input, out) {
  const options = { out, allowEditorialNotes: true };
  const source = fs.realpathSync(input);
  const isDir = fs.statSync(source).isDirectory();
  const name = path.basename(source);
  const dir = isDir ? source : path.dirname(source);
  const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile();
  if ((isDir && isFile(path.join(dir, "bundle.yaml"))) || (!isDir && name === "bundle.yaml")) {
    return buildContent({ ...options, root: dir });
  }

  const courseFile = !isDir && name.endsWith(".yaml") && path.basename(dir) === "courses" ? name : undefined;
  const packDir = courseFile ? path.dirname(dir) : dir;
  const manifest = path.join(packDir, "pack.yaml");
  if ((!isDir && name !== "pack.yaml" && !courseFile) || !isFile(manifest)) {
    throw new Error(`Expected a bundle, pack, or course YAML inside a pack's courses directory: ${input}`);
  }
  const packId = readYaml(manifest)?.id;
  const parent = path.dirname(packDir);
  const root = path.basename(parent) === "packs" && isFile(path.join(parent, "..", "bundle.yaml")) ? path.dirname(parent) : undefined;
  return buildContent({ ...options, root, selection: { packId, packDir, courseFile } });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const index = buildContent({ root: path.join(project, "courses"), out: path.join(project, "public", "content"), base: basePath(process.env.BASE_PATH) });
  for (const course of index.courses) {
    const content = course.drills ? `${course.drills.length} games` : `${course.questions.length} questions`;
    console.log(`${course.slug}: ${course.lessons} lessons, ${content}`);
  }
  for (const program of index.programs) console.log(`program ${program.slug}: ${program.topics} topics`);
}
