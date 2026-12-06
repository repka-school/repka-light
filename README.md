# Репка

Репка is a Russian-language site for practicing math and English. You can start lessons without an account, and your browser saves your progress.

## Run locally

Use Node.js 26.14 or newer in the 26 LTS series, npm, and Make. If you use nvm, run `nvm install` in the repository root. Then start the site there.

```sh
make start
```

Open the URL printed in the terminal (usually http://localhost:5173). Press Ctrl+C to stop the server.

## Run one course with a progress file

```sh
make local COURSE=courses/packs/graph-theory PROGRESS="$HOME/repka/graphs-progress.json"
```

The launcher opens the course in your browser. Use the same progress file next time to resume.

[Project reference](docs/project-reference.md) · [Code licence (MIT)](LICENSE) · [Course content licence (CC BY-NC-SA 4.0)](courses/LICENSE.md)

## Try the XP leaderboard locally

Run `make leaderboard` and open [События](http://127.0.0.1:5175/events), then select **Рейтинг**.
Finish a task or drill, then open **События → Рейтинг** to
see your XP alongside three fictional learners. The switch **Участвовать в рейтинге** on that page
opts out after a confirmation. **День**, **Неделя**, and
**Месяц** each open live standings. Use the left arrow beside the date to see
who won the last completed UTC period. The demo uses a
local Cloudflare Worker and D1 database and requires no Cloudflare account.
`make start` and `make local` keep leaderboard participation disabled.

Run `make leaderboard LEVEL=5` to try the leaderboard demo with a level 5 profile
and 412 starting XP. Use `make start LEVEL=5` for the same preview on the
ordinary site. Each level has its own browser save. Starting XP unlocks
homestead items but is not sent to the leaderboard: only XP from tasks and
drills you finish counts there.
Restart without `LEVEL` to return to your usual profile.
