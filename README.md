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
