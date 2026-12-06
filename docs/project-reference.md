# Project reference

## Commands

| Command | What it does |
|---|---|
| `make start` | Dev server. |
| `make leaderboard` | Local leaderboard demo with a seeded D1 database. |
| `make local COURSE=<path> PROGRESS=<file>` | Opens one course, pack or bundle at `http://127.0.0.1:4174` and saves progress to a JSON backup file. Restart it to pick up content changes. Editorial notes are allowed here. |
| `make sync` | Replaces `courses/` with a fresh export of the authoring bundle (see [Content](#content)). |
| `make figures PACK=<pack>` | Draws `figures/` into `images/`. `CHECK=1` only checks. |
| `make share-pictures` | Draws the pictures of shared links that are missing or stale. `ALL=1` draws them all. |
| `npm test` | Unit tests. |
| `make test-e2e` | Playwright on desktop, phone and phone WebKit, against a build served like GitHub Pages under `/repka-light/`. Output is in `.e2e/`, and the report opens with `npx playwright show-report .e2e/report`. The first run needs `npx playwright install chromium webkit`. Run it by hand, not in CI. |
| `npm run build` / `npm run preview` | Production site in `dist/`. Use `BASE_PATH=/repka-light` to build for a sub-path. |

## Layout

| Path | What it holds |
|---|---|
| `courses/` | Packs and programs: an export, not edited by hand. |
| `scripts/build-content.mjs` | Builds `courses/` into `public/content/` (not committed). |
| `scripts/export-content.mjs` | Exports `courses/` from the authoring bundle. |
| `scripts/route-pages.mjs` | Writes a page copy for every address, each with its own title and description, plus `404.html` and the sitemap. |
| `scripts/share-pictures/` | Draws the pictures of shared links into `public/`. |
| `src/screens/` | Index, courses, course, lesson, programs, program, profile, events, homestead, and leaderboard screens. |
| `src/lesson/` | Lesson rules (two tries, progress, summary). No DOM. |
| `src/store/` | `localStorage` record, backups, XP and levels, practice days. |
| `src/homestead/` | The homestead game and the birdhouse. |
| `src/content/` | Types and loader for the built content. |
| `src/ui/` | Shared components and design tokens. |
| `src/strings.ts` | User-facing strings (Russian). Homestead strings are in `src/homestead/`. |
| `src/content/head.ts` | What each address is called in a tab, a search result and a link preview. |
| `e2e/` | Browser tests. |
| `docs/style-guide.md` | Type, colours, components, copy. |

Routes: `/`, `/courses`, `/course/<course>`, `/course/<course>/lesson/<lesson>`,
`/programs`, `/program/<program>`, `/profile`, `/events`, `/about`, `/homestead`, and `/leaderboard` when enabled. Each one is
written as a `.html` copy so it opens with status 200 on a static host. To add
a fixed route, add it to `scripts/route-pages.mjs` and name it in
`src/content/head.ts`.

## Titles, previews and the sitemap

A search engine or a messenger reads an address's file before any script
runs, so each copy carries its own head, written by `scripts/route-pages.mjs`:

- **Title and description.** The words are in `src/content/head.ts`. The
  screens set the tab's title from the same file (`title` on `Page`, or
  `useDocumentTitle`), so a file and its screen agree. A course's
  description is its own plus its grades and counts, a lesson's names its
  course and what it holds, and a program's lists its topics. That file
  imports nothing but the plural forms, because the build script loads it as
  it is.
- **Link preview.** Open Graph tags with a picture, 1200×630: a course and
  its lessons show the course's own, `public/share/<course>.png`, with its
  title, grades and cover; every other address shows the site's,
  `public/share.png`. A course with no picture in the build falls back to
  the site's.
- **Drawing the pictures.** `make share-pictures` opens the card page
  (`scripts/share-pictures/card.html`) for the site and for each course and
  saves what it shows. The pictures are committed, because their type
  depends on the fonts of the machine that draws them. Each one is noted in
  `scripts/share-pictures/drawn.json` with a print of what it shows: the
  course's title, grades and cover, and the card's own files. A unit test
  compares the prints, so after a course is added or renamed, or its cover
  or grades change, `npm test` fails until the pictures are drawn again.
- **Kept out of search.** The profile and `404.html` say `noindex` and have
  no preview.
- **The site's address.** With `SITE_ORIGIN` (the host, such as
  `https://example.org`) the build also writes each page's canonical address
  and the picture's, `sitemap.xml` with every address but the profile, and,
  for a site at the root of its host, `robots.txt` pointing to the sitemap.
  The deploy workflow sets it. A local build has none of these.

## Content

`courses/` is exported from a separate authoring bundle that lists the site's
packs, programs and sources under `light:`. Set `CONTENT=<bundle>` in the
gitignored `local.mk` and run `make sync`. The sync:

- leaves out each pack's `quality.yaml` and the tasks' editorial `note` fields;
- mirrors the result into `courses/`, deleting files that are gone;
- stops if `courses/` has uncommitted edits that aren't in the export.

```
courses/bundle.yaml          # packs, programs, sources (textbook citations)
courses/packs/<pack>/
  pack.yaml                  # id, title
  practice.yaml              # optional: question kinds for XP
  courses/<course>.yaml      # title, description, cover, tags; modules → lessons → task ids, or tasks, or drill
  tasks/<group>/<task>.yaml  # one theory card or question
  images/  figures/  audio/
courses/programs/<program>.yaml
```

The build fails on:

- a missing task or picture;
- a question without a right answer;
- an unknown theory block or drawing;
- a theory card's screens that do not hold: an empty screen, a rule inside a frame, a task frame that does not open its screen;
- MathML outside the supported subset;
- a remaining `note` field.

Answers are checked in the browser, so the published files contain them.

- **The course list** files a course under its subject, the first of its `tags.topic` (`math`, `english`), and by the youngest of its `tags.grade`. A course without a topic stands on a shelf «Другое» at the end. The courses of a pack with more than one course are folded under the pack's `title`, so that title is what a visitor reads. A new subject's name goes into `t.subject` in `src/strings.ts`. The layout is in `src/content/catalog.ts`. Each course in `content/index.json` carries `path`, its lessons in order with their share of the course's questions and games, so the list and the index page can lead straight into the next lesson (`nextLesson` in `src/content/progress.ts`).

- **Questions:** `single`/`multi` options marked `correct`, an optional hint and solution. Formatted answer lines go in `question.html` with bold labels; `answer.picture` is one image showing all the options. Every question image needs `alt` text that a learner could solve from.
- **Course members:** `other-pack:group:task` uses a question from another listed pack. Draft, voided and retired tasks are skipped.
- **Drills:** a lesson with `drill` instead of `tasks`. The settings, each lesson's seconds per question and the pool are in `scripts/drill-content.mjs`. A pool has at most 120 facts, sampled the same way on every build. A fact may carry `near`, the likely wrong answers the game picks from, and `trap`, a mistake that is always offered. Otherwise the wrong answers are the answers of nearby facts. A game has ten questions; 10/10 finishes the lesson. A new setting also goes into Repka's Light course schema.
- **Sequence drills:** `drill: { sequence: … }` is a row of numbers with one to find; the rules and their settings are in `scripts/sequence-drills.mjs`. A fact carries the row as `terms`, with `null` at the gap, and what the game draws on its tiles once it is answered: `hops`, `rows`, `marks` and `rule`. The builder publishes a row only when no other rule a learner may read in it gives another number (`continuations`). The game has no countdown and keeps no time. A right answer moves on in two seconds, and a wrong one waits for «Дальше». The lesson's first card shows solved rows from the same pool in place of a table.
- **Theory cards:** `kind: theory`, with `question` markup and/or `blocks` (`says`, `steps`, `facts`, `tiles`, `image`, `try`, `tip`). A new drawing has to be added both to `src/ui/pictures/TheoryPicture.tsx` and to `THEORY_PICTURES`. A test checks the two lists match.
- **Screens of a theory card:** a rule `<hr>` at the top level of `question.html` cuts the card into screens, shown one at a time and then whole (`src/lesson/theoryScreens.ts`); «Дальше» waits for the last of them the first time through. A frame is a `<blockquote>` whose first paragraph opens with a bold label: `Определение.`, `Правило.`, `Свойство.`, `Запомни:` or `Обрати внимание:`. A screen that opens with a `Задача.` or `Попробуй.` frame is a task: the rest of the screen is its solution, closed until asked for. A card without a rule and without a task frame is shown as one page. How an author cuts a card is in repka-content's `docs/style/math.md`, «Экраны и рамки».
- **Word order:** `answer.kind: order`, with the right sequence of option ids in `order`.
- **Audio:** `audio/words.json` holds recordings and their credits; `targets.json` and `phrases.json` set the playback after an answer, the example phrases and the speaking cards.
- A program lists the school year's topics in order. A published course named `<program-slug>-<topic-slug>` appears under its topic, with its lesson count. The program links directly to the first available lesson. Topics without a published course show their planned coverage.
- **Figures:** each module in `figures/` exports `figures`, mapping a name to `{ size, draw(f) }`, drawn with `scripts/figures/figure.mjs`. A figure is at most 640×320. One with text to read is about 480 wide at most. Labels are at least 22px. The PNG is at least 2× the figure size and 1000px wide. Keep objects at least 6 apart and 12 from the edges. Colour is never the only cue. A question's picture never shows the answer. The PNGs are committed, because the type depends on the fonts of the machine that draws them.

Built output is `content/index.json`, `content/courses/<course>.json` (outline)
and `content/lessons/<course>/<lesson>.json` (cards), plus the programs.

## Saved data

Progress is stored in the `localStorage` key `repka-light.v1`, with the format
in `src/store/storage.ts`. Per course it holds `results` (the best outcome:
`first`, `second` or `wrong`), `runs` (the latest pass through each lesson,
restored on reload), `drills` and `drillDays`, and `xp`. Outside the courses it
holds the profile, `homestead` and `practiceDays`. The profile also keeps
`grade`, the school grade chosen in the course list; it is never sent anywhere.

- «Сбросить прогресс» clears results, runs and drills, and keeps XP, homestead and practice days.
- «Начать огород заново», also in the profile, drops the saved homestead: the starter garden again, what the levels have given in stock, the spent XP free. It also brings a homestead saved before the levels under them.
- The backup file (`src/store/backup.ts`) has its own `version`. To change its shape, bump `BACKUP_VERSION` and add a step to `upgrades` so every older file still loads.

## Experience and levels

| Source | XP |
|---|---|
| Reasoning question, first try | 10 × points (1–5) |
| Applied question | 8 |
| Recognition question | 2 |
| Second try | half |
| Timed game | 1 per correct answer, at most 10 per game per day |

A pack's `practice.yaml` sets the question kind: a `default` plus a `tasks`
map by task key. Without one, every question is `reasoning`. Each task gives
its full amount at most once, and XP never goes down. The level thresholds are
in `src/store/xp.ts`.

The birdhouse moves forward one step on each local day with 50 XP. A new bird
visits every five steps.

## Homestead

The homestead grows with the learner's level. Its design is one file,
`src/homestead/homestead.yaml`: seed prices, the plots of land (side, the
level each is sold from, its price in XP), the level that gives each thing,
and the first garden. `src/homestead/design.test.ts` checks the file.

- A first garden is the first plot with the starter things. A level adds its
  things to the tray. «Что дальше» under the scene lists the next levels that
  give something, and a finished lesson that brought a level says what it gave.
- The next plot lies round the ground as wild land with a signpost. A tap on
  it, or «Новая земля» in the tray, opens its card; from the plot's level on
  it is bought with free XP, and nothing on the ground moves.
- The birdhouse, its daily goal and its notice after a lesson open at the
  level that gives the birdhouse. Practice days are counted from then on.
- A homestead saved before this has no `land` in its saved form. It keeps the
  whole ground and every thing (`legacy` in `src/homestead/rules.ts`), the
  birdhouse among them. Without such a homestead the birdhouse is hidden
  below its level; practice days counted earlier are kept for when it opens.
- `src/homestead/invariants.test.ts` plays random gardens (fast-check) and
  checks after every change what must always hold: every thing whole on the
  ground and no two on one tile, nothing held before its level, no more spent
  than earned, nothing paid for lost, the saved form and a backup reading back
  the same, the screen offering exactly what the rules accept, and the animals
  staying on the ground. The plays are the same on every run. For more of
  them, different each time: `SOAK=20 npx vitest run src/homestead/invariants`.
  A new rule or thing kind needs no new test there; a new kind of change needs
  a line in its `actionOf`.
- The browser tests' own code is not built by Vite, so it cannot import a
  module that reads the YAML file (`src/homestead/rules.ts` and whatever
  imports it).

## Deploy

### XP leaderboard

**События** in the header opens a page with illustrated links to **Огород** and, when the leaderboard is enabled, **Рейтинг**.
The leaderboard at `/leaderboard` shows the top 20 for today, the week starting Monday, and the
calendar month. Each tab also shows the previous completed UTC period and
captions its winner. Equal XP shares a place and medal, and a shared first
place has no caption. All tied winners appear even
when they exceed 20. A participant below the listed rows sees their own place
and XP as a last row. Both views use the daily totals of current participants.
Each row shows the learner's preset avatar
and frame. Every learner takes part unless they turn off the switch **Участвовать
в рейтинге** on the leaderboard page. Turning it off asks first and says what is
lost; turning it on again asks nothing. The choice is kept in the browser. When a learner's first award is ready to send, the Worker assigns a
nickname from a fixed list plus a number and issues a browser-only submission
token. The free-text profile name stays local: the learner's own row shows it
in place of the board nickname, in their browser only. Task and drill improvements enqueue their
positive XP delta together with the local progress write. The browser sends
awards on save and retries after reconnecting or reopening the site. D1 credits
each event once, on its receipt date. The Worker caps what a learner can be
credited for one card: a task's first-try XP in all, and for a timed game two
games' rounds in a UTC day, because two of the learner's calendar days can
overlap one. An award above the cap is cut to what is left of it. An award for a
card the Worker's build does not know is answered with 409: the browser keeps
it for 7 days and tries it again on each visit. Backup imports and historic XP
grants do not submit awards, and neither does XP earned while opted out. Leaving removes the learner and their scores; taking part again
starts under a new nickname.
Hosted boards can show cached scores for up to 60 seconds.

Use `make leaderboard` for the seeded local Worker and database. The test
site runs at `http://127.0.0.1:5175/leaderboard` and uses only port 8787 for its
API. Ordinary local runs omit the board. The published frontend requires both
a configured API and an exact match for the published site origin.

Run `npx playwright test -c leaderboard/playwright.config.ts` to exercise the
seeded local leaderboard, including a retry after a lost acknowledgement.

To enable the hosted board, run these steps once from the repository root
with a Cloudflare account that can deploy Workers and manage D1.

1. Run `npx wrangler d1 create repka-leaderboard`, set the returned
   `database_id` on the existing `DB` binding in `leaderboard/wrangler.jsonc`,
   and commit it.
2. Run `npx wrangler d1 migrations apply DB --remote --config leaderboard/wrangler.jsonc`.
3. Run `npx wrangler deploy --config leaderboard/wrangler.jsonc --var SITE_ORIGIN:https://YOUR-PAGES-HOST`.
   Use the exact site origin without a path or trailing slash.
4. Give the repository's GitHub Actions the secret `CLOUDFLARE_API_TOKEN` (a
   token that can edit Workers and D1) and the variable `CLOUDFLARE_ACCOUNT_ID`.
5. Set the GitHub Actions variable `LEADERBOARD_API_URL` to the Worker's HTTPS
   origin without a trailing slash and rerun the Pages deployment.

From then on every Pages deployment applies new migrations and deploys the
Worker before it publishes the site. The Worker build reads the course catalog
to generate the per-card XP limits (`leaderboard/limits.json`), so the board
knows each new card before the site can send it. Without
`LEADERBOARD_API_URL` the workflow skips the Worker and the site has no board.

### GitHub Pages

`.github/workflows/pages.yml` runs the unit tests and builds and publishes
`dist/` on every push to `main`. The build checks a 39 KiB gzip budget for
the homestead. Analytics (ids in `vite.config.ts`) are added only when
`ANALYTICS=1` is set, which the workflow does. Keep `about.analytics` in
`src/strings.ts` true to the services in use. The workflow also gives the
build the site's host as `SITE_ORIGIN` and checks that the pages name their
addresses and that the sitemap is there (see
[Titles, previews and the sitemap](#titles-previews-and-the-sitemap)).

The same build pushes lesson events to `dataLayer` (`src/analytics.ts`):
`lesson_start` (with `mode`: `new`, `resume`, `again`, `mistakes`),
`task_check` (with `task_number`, `task_id` and `result`) and
`lesson_finish` (with the counts, or a drill's `score`). Each event carries
`course`, `lesson`, `lesson_kind` and `learner_id`: a random UUIDv7 kept in
the profile, made with the first event, carried by backups and kept by a
reset. Tag Manager sends them on only if the container has a Custom Event
trigger and a GA4 event tag for them; the tag gives `learner_id` both as
GA4's `user_id` and as a parameter.

The footer of every screen, a lesson's included, is two links. «Сообщить об
ошибке» opens a new GitHub issue filled in with the page and, on a task, its
number and id (`src/report.ts`). «Данные и лицензии» (`/about`) says where
progress is kept, what goes to the leaderboard and the statistics, and the
licences. A running lesson scrolls as a whole page: its action bar sticks to
the bottom of the window, and the footer comes after it.
