# Style guide

How the site looks and how its copy is written. The tokens live in
`src/ui/theme.css`; the screens' styles are in `src/app.css`. When a page needs
something this guide does not cover, add it here in the same change.

## Type

One system font stack (`ui-sans-serif, -apple-system, …`), set in `theme.css`.

### Scale

Every `font-size` is a token. There are no raw sizes in the stylesheets, with
two exceptions, both drawings rather than text: the `.brand` wordmark and the
`→` arrow in primary buttons.

| Token | Size | For |
|---|---|---|
| `--type-xs` | 12px | Meta lines, tags, captions, the footer, eyebrows |
| `--type-label` | 13px | Form labels and legends, chips |
| `--type-sm` | 14px | Secondary text, buttons, list rows |
| `--type-base` | 16px | Body text |
| `--type-lg` | 18px | Task markup by default (`.rich-body`): a plain theory card, a task in the lesson review |
| `--type-xl` | 22px | — (used through the roles below) |
| `--type-2xl` | 28px | — (used through the roles below) |
| `--type-3xl` | 36px | Reserved |

Tailwind's `text-xs`, `text-sm` and `text-lg` in `src/ui/components/ui/` give
the same 12, 14 and 18px.

### Roles

Headings and leads use a role, not a size. A role says what the text is, so
the same kind of heading is the same size on every page.

| Role | Size | Where |
|---|---|---|
| `--type-page-title` | 32–44px, fluid | The one `h1` of every page: index, course list, course, lesson summary, profile, «Такой страницы нет» |
| `--type-task-title` | 28px, 22px on a phone | A theory card's title on the lesson screen |
| `--type-task-text` | 20px, 18px on a phone | The text of the task being solved, in `--foreground`. It is the largest thing on its card: «Задание N» above it is the `h1`, drawn as an eyebrow |
| `--type-section-title` | 22px | An `h2` that heads a section: a module, «Разберём задания», «Прогресс», «Как проходит урок»; also a course's title on its card in the course list |
| `--type-card-title` | 18px | The title inside a card or row: a lesson, a step of «Как проходит урок», the feedback's verdict, the lesson's name above a task, a step or a block's heading in a theory card |
| `--type-lead` | 18px, 16px on a phone | The paragraph under a page title |
| `--type-stat` | 28px | A number that is the point of a block: «3 из 8» in the score ring |

Phone sizes switch at 700px, in `theme.css`, not in each rule.

### Weight, spacing, line height

- Weights are 400 (text), 500 (quiet emphasis: chips, snippets), 600
  (headings, titles, buttons) and 700 (eyebrows, numbers, step marks). No
  550, 650 or 750; the wordmark is the one exception.
- Headings are tracked tighter: `h1` −0.03em, `h2` −0.02em, set once in
  `app.css`. Do not override it per heading. The one exception is «Задание N»
  on the lesson screen, which is an eyebrow.
- Eyebrows (`.eyebrow`) are 12px, 700, uppercase or as written, tracked
  +0.13em.
- Body paragraphs have a line height of 1.65, leads 1.75, task text 1.8.

## Colour

The palette is a warm off-white page with a deep green brand. Use the tokens;
never write a hex value in `app.css`.

| Token | For |
|---|---|
| `--background`, `--card` | The page; anything raised from it |
| `--foreground`, `--card-foreground` | Text |
| `--muted-foreground` | Secondary text: leads, meta, hints |
| `--primary` | Links, the filled button, the active step |
| `--accent` | Soft green panels: «Твой прогресс», a perfect lesson's result |
| `--accent-warm` | Focus outlines, warm highlights in cover backgrounds |
| `--muted` | Chips and quiet fills |
| `--warm-soft` | The riddle panel of a theory card; its heading is `--note-text` |
| `--border` | Card and row borders |

### Results

A task ends in one of three ways, and each has its own colour family. Use the
same family wherever that result shows: the score ring, the legend, the review
list, the task numbers and the progress bars.

| Result | Mark | Strong | Soft fill | Text on fill |
|---|---|---|---|---|
| Right on the first try | ✓ | `--success` | `--success-soft` | `--success-text` |
| Right on the second | 2 | `--second-mark` | `--second-soft` | `--second-text` |
| Wrong on both | ✗ | `--danger` | `--danger-soft` | `--danger-text` |

Progress bars and rings draw answered tasks in a light green and first-try
solves over them in `--progress-fill`.

Timed games use `--progress-fill` for the countdown. Each answer button
shows its number key above the answer. Choosing an answer freezes the countdown
and reveals the solution in the prompt. The card outline turns green for a
correct choice or red for a wrong one. The buttons highlight the correct answer
and any wrong choice, and the written verdict also flags late answers.

A row of numbers in a drill is tiles of one width, the one asked for dashed
in `--accent-warm`. Once it is answered, arcs in `--primary` carry the step
from tile to tile, and the verdict names the rule. Two steps in turn take
`--primary` and `--note-text`. Two rows in turn put the second row's arcs
under the tiles in `--sequence-second` and tint its tiles
`--sequence-second-soft`, so position tells the rows apart as well as colour.

### Difficulty

A task's difficulty, 1 to 5, colours its experience tag: `--difficulty-N` is
the fill and `--difficulty-N-text` the text on it. The scale runs blue, violet,
magenta as soft fills, then magenta and plum as solid ones. It keeps clear of
the result colours, so a hard task never looks like a wrong answer. The amount
on the tag says the same as the colour.

## Components

- **Cards** have a 1px `--border`, a 14–22px radius (bigger for bigger cards)
  and a soft two-layer shadow from `--shadow-card`. A card that leads
  somewhere is one big target: its title link's `::after` covers it, and it
  lifts 1–2px on hover.
- **Chips** (`.catalog-card-item`) are `--type-label` on `--muted`, fully
  rounded, with a 15px icon in `--primary`.
- **Buttons**: one filled (`primary`) per view, for the next step; the rest are
  outlined (`secondary`). Text is a verb: «Начать урок», «Продолжить»,
  «Решить ошибки заново».
- **The level badge** in the header is the level's number in a 44px ring that
  fills in `--progress-fill` toward the next level. It opens a panel with the
  experience and how it is earned. Experience just earned is written as
  «+20 опыта», in weight 700 and the colour of the text around it.
- **Experience in motion**: when experience arrives, the ring fills from where
  it stood, the badge swells once and the amount shows under it in a small
  bubble for a moment. A new level sends a ripple in `--accent-warm` from the
  badge, refills the ring from empty and names the level in a `--primary`
  bubble for about three seconds. The amount under a checked answer and a new
  level on the lesson's summary pop in. The bubbles only decorate: the lesson's
  live region says the same. With reduced motion the bubbles show without
  moving and nothing else animates.
- **The experience tag** on a task's card says what the task gives, «+20
  опыта», and its fill says how hard the task is (see Difficulty).
- **Covers** are 192px squares. Never draw one larger than 192px; give it room
  with a tinted panel or blob behind it instead.

## The course list

- **The order of the page**: the filters, the learner's started courses, the
  finished ones folded, then the shelves.
- **The filters** (`.catalog-filters`) stand above everything. Subject chips
  are links; the grade is one select drawn as a chip, «Все классы» first. The
  chosen subject sets the grades on offer, and a filter appears only when
  there is more than one choice. The address keeps both, for example
  `?subject=math&grade=8`; a shared `?grade=7-9` shows as a choice of its own.
  The grade chosen in the select is remembered as the learner's own and
  narrows the list on the next visit; «Все классы» forgets it. The subject
  narrows the started courses too; the grade narrows only the shelves, so a
  started course never drops out of sight.
- **Started courses** (`.started-row`) are rows, not cards: a 64px cover, the
  title, the progress bar and «Продолжить», which leads into the next lesson
  not finished. The latest row carries the page's one filled button. Three
  rows show; «Показать все начатые · N» opens the rest. Finished courses are
  folded under them as «Пройденные курсы». On a phone the cover and title
  share the first line and the progress and a smaller button the second.
- **Shelves.** Every course stands on a shelf per subject, started or not,
  each headed by an `h2` with the subject's name. The heading is left out
  when there is one shelf and no started course above it. A started course's
  card shows its progress and «Продолжить» as an outlined button.
- **A group** (`.catalog-group`) is a card that opens into the course cards
  of one pack: the covers of up to four of them as a 2×2 mosaic (left out on
  a phone), the pack's title in the course-title size, the count and grades
  as a meta chip, «Начато 2 из 6» as a second one once some are started, and
  the courses' titles in `--muted-foreground`. Opened, its cards stand on
  `--muted`. A group is open by itself under a chosen grade. What the learner
  opens or closes is kept with the page's place in history, so Back from a
  course shows the list as it was left.
- **The index page** names the subjects under the counts, each a link to
  the list narrowed to it, when there is more than one.

## Events

The permanent events share one row of illustrated links. Keep each picture
and its caption inside the same link. The homestead and leaderboard pictures use
transparent backgrounds so their silhouettes stay clear at phone sizes.

The [rating illustration](../src/ui/assets/rating-preview.webp) was made with
built-in ImageGen using this prompt.

> A transparent storybook game event tile for a friendly Russian educational garden game leaderboard. Three oversized round prize medals form one compact arrangement, a central gold medal raised above a silver medal to the left and a bronze medal to the right. Small folded muted green and terracotta ribbons, a simple embossed leaf on each medallion. Warm brown hand-drawn outlines, soft painted highlights, simple chunky shapes, gentle isometric depth, instantly readable at 100 pixels. Wide 3:2 composition, centered with tight consistent padding. No letters, numbers, stage, arena, landscape or background.

The [arena illustration](../src/ui/assets/arena-preview.webp) is saved for a
future event. It was made with
built-in ImageGen using this prompt.

> A friendly isometric village arena on a grass tile, with a gold trophy on a small stepped podium and two pennants. Match the homestead icon’s simple storybook shapes, muted greens, terracotta, and warm outlines. Wide 3:2 composition, centered and fully visible, legible at 120 pixels. Transparent background, no lettering or numerals.

## Programs

A program is a plan of topics, so its pages reuse the course's pieces and
change what stands for progress.

- **The switch** (`.list-switch`) sits above the title of the course list and
  of the program list: two links on a `--muted` strip, the current one raised
  on `--card`. It is the only way between the two lists; the header has no
  link to the programs.
- **The ring of topics** (`.topic-ring`) stands where a course has its cover:
  one arc for each topic, with the number of topics in the middle, 136px on a
  card and 176px on the program's page. A planned topic, one without lessons,
  is a hollow arc outlined in `--control-border`. A topic with lessons has a solid arc in `--primary`.
- **A topic** is a step of the numbered path, like a lesson. A planned one is
  dashed, step and row, on the page's own ground. Its section, «Алгебра» or
  «Геометрия», is told by a 40px drawing before the title (32px on a phone)
  and named under the title in `--type-xs` and `--muted-foreground`: the
  drawing only decorates, the word says the same. Its row opens to
  the points it covers: `--type-sm`, in two columns where two fit.
- Programs with lessons show their lesson count on the card and beside the first lesson link on the program page. A topic with lessons opens to a course link above its covered points. A program with no lessons shows «Уроков пока нет» on its card and in the quiet panel above its topics.

## Theory cards

A theory card is the first thing a lesson shows, often to a seven-year-old.
Build it from the blocks listed in the [project reference](project-reference.md#content).

- **Title**: the card's own, as the `h1`, under a small «ТЕОРИЯ» label. Make it
  a hook («Читай как сыщик»), not the lesson's title again: that one is already
  in view.
- **The guide** is the owlet, 64px (52px on a phone), with what it says in an
  `--accent` bubble. One to three short sentences.
- **Steps** are rows on `--tile` with a 64px drawing, a number on its corner,
  a title and one line. Two columns from 860px, one below. Keep to four or
  fewer. Use them for things done in order.
- **Facts** are the same rows without numbers, for rules and definitions.
- **Tiles** sit side by side and wrap, a drawing over a few words: tools and
  choices, five at most.
- **A picture of the pack** is shown whole and opens full-size, like one in a
  task.
- **A riddle** sits on a `--warm-soft` panel. Its answer stays closed until
  «Показать ответ» and opens on `--card` under the button.
- **Tips** are a 48px drawing and one line, with no frame.
- **Drawings** are flat inline SVG on a tinted rounded square, in the avatars'
  manner, and only decorate: the words beside them say the same.
- **Words**: a title of two or three, a line of one sentence. No past-tense
  verbs about the learner («нашёл», «устал»): they pick a gender.
- Blocks arrive one after another and the guide hops once; with reduced motion
  everything is simply there.

### A card in screens

A long card of an older course (Grade 8 mathematics) is read one idea at a
time: all of it at once is a wall of text before the first task.

- **One screen at a time**, as tall as what it holds. A finger swipes it, and
  the round arrows under it, the bar over it and the arrow keys move it. A
  mouse does not drag it: a drag selects the text, as anywhere else.
- **In order, the first time.** The bar opens the screen after the furthest
  one seen and nothing beyond it. «Дальше» stays the lesson's own button and
  is disabled until the last screen has been in view, with «Сначала пролистай
  все экраны» beside it (over it on a phone). The lesson's numbers still lead
  to any card.
- **The bar** has a segment per screen and a dashed one for the whole card:
  filled in `--primary` up to the screen in view. The count between the arrows
  says «Экран 2 из 5», then «Вся карточка».
- **The whole card** is the last move: every screen on one page, a hairline
  between them, every solution open. A card the learner has been through
  opens there, as a page to look something up in.
- **A task** opens its screen on the `--warm-soft` panel. Its solution stays
  closed until «Показать решение» and opens on `--card` under the button.
- **A frame** has a bar on its left and a word over it in `--type-xs` capitals:
  «ОПРЕДЕЛЕНИЕ», «ПРАВИЛО», «СВОЙСТВО» on `--accent`, «ЗАПОМНИ» and «ОБРАТИ
  ВНИМАНИЕ» in the rule and note colours. A definition's example is its second
  paragraph, under a hairline.
- **Steps to follow** are a numbered list with the number in a `--primary`
  disc, under a bold line that says what they are for.
- A formula or a table wider than the screen scrolls inside the screen and
  keeps the arrow keys for itself.

## Copy

The interface is in Russian, and all of it is in `src/strings.ts`. What an
address is called outside its screen (the tab's title, the description in a
search result and a link preview) is in `src/content/head.ts`, and follows
the same rules.

- **Address the learner as «ты»**: «Выбери ответ», «Твой прогресс», «Обнови
  страницу». The index page may speak impersonally («Начать можно сразу»), but
  never «вы».
- **Say it once.** A screen does not repeat what is already in view: no
  section labels over obvious groups, no captions that restate the picture.
- **Course-neutral.** Site-wide text is true of every course; a course's own
  words belong in its pack.
- **Typography:**
  - Dash: an em dash with spaces, and a no-break space before it, so it never
    starts a line: `Репка — тренажёр` (`&nbsp;—` in HTML).
  - Quotes: «ёлочки»; „лапки“ inside them.
  - Always write ё: «ещё», «решённых».
  - Numbers and their nouns agree through `count()` in `strings.ts`: «1
    урок», «2 урока», «5 уроков».
  - Ranges and scores: «3 из 8».
  - Lists in a line are joined with « · ».

## Homestead

The homestead is a drawn scene, so it has a palette of its own: the
`--homestead-*` tokens for the sky, the ground and its slab of earth,
buildings, trees, fences, beds and animals, and `--turnip-<quality>-*` for a
turnip of each quality. Its styles are in `src/homestead/homestead.css`, which
loads with the page.

- **Light** comes from the left. A face turned to the light takes the lighter
  of a pair of tokens (`--homestead-wall`), the one turned away the darker
  (`--homestead-wall-side`). Soft light and shade are laid over a face with
  `--homestead-lit` and `--homestead-dim`, never with a new colour. Fixed
  scenery casts shadows to the right on one sheet in `--homestead-shadow`.
  A walking animal carries a small shadow under its feet.
- **Terrain** leaves open grass around the beds, with a worn soil rim under
  each bed and patches of flowers and grass near trees and the pond. Moving
  these objects moves their accents. The grid becomes stronger during placement.
- **Motion** is small and slow: smoke, a swaying crown, drifting clouds, the
  animals, a thing settling where it is put, the view gliding after a button
  or a key. All of it stops under `prefers-reduced-motion`, and nothing that
  moves by itself carries information.
- **Animals** keep a saved place in the layout. Hens take short walks, the cat
  rests between outings, and the cow grazes where it was placed. When it rains,
  hens and the cow use a reachable barn door. Moving an occupied barn carries
  the animals inside it. When the rain stops, they leave through an open door
  and the cow returns to its grazing spot. Reduced motion shows the
  corresponding resting positions.
- **Quality** is never told by colour alone: a rare turnip or seed carries a
  diamond on a tag, an epic one a star, a legendary one a crown, a common one
  nothing.
- **Marks on the ground** reuse the result colours: a tile a thing fits on, or
  a bed the tool in hand can be used on, is `--success-soft` with a diagonal
  hatch; a tile it does not fit on is `--danger-soft` with a cross hatch and an
  outline over the drawings. The selected thing and a bed to act on are ringed
  along their own outline, and the selected thing's tiles are tinted with
  `--primary`. A thing being moved is faint where it stood.
- **Growth** is a strip in `--homestead-strip`, a warm colour that stands off
  the grass: a small one over a growing turnip, and two on its card, toward the
  next stage and toward ripeness. A ripe turnip has an `--accent-warm` arrow
  over it.
- **The buttons over the scene** are one strip (closer, farther, the whole
  ground) and one pad of arrows, on a translucent `--card`. The pad shows only
  while part of the scene is out of view.
- **The panels** (the tool's line, a thing's card, the seed chooser, the tray,
  the harvest) are cards on `--card` with a 1px `--border`. Their text is
  `--type-sm`; a card's title is `--type-card-title`. Every button is at least
  44px high.
- **Nothing under the scene moves** when a panel shows. The tool's line lies
  over the scene's bottom edge. A card or the chooser floats over the scene's
  bottom left on a wide page; on a narrow one it is a sheet along the bottom
  of the screen, over the tray, so its buttons are in reach without scrolling.
- **A thing's card** does everything its thing can have done to it: an empty
  bed is planted from its card, a turnip grown and gathered from it.
- **The first seed** leads straight to a choice of empty beds. A planted bed
  links to the courses when the learner needs experience. Growth buttons show
  the XP the crop will receive, and a harvest is confirmed at the bed.
- **The tray** says what is held: the free experience, the seeds, what is in
  stock. A tool is pressed (`--selected`) while it is in hand. A kind there is
  none of in stock is not shown: every one of it stands on the ground. The
  experience, when there is none, stays as a tool, dashed on `--muted` and
  focusable. The tray scrolls sideways on a narrow page and wraps on a wide
  one.
- **Copy** speaks of «опыт» and «свободный опыт», never of money. Prices read
  «Купить за 25 опыта»; the growing buttons read «Растить +10».
