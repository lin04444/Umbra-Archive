# UMBRA — The Nightmare Archive

*Every shadow holds a story.*

An unofficial encyclopedia and reading companion for the novel *Shadow Slave*. It shows what a reader knows at their chapter, and nothing later. The archive ships filled: 620 entries, more than a thousand original descriptions and 670 dated relationships.

UMBRA is a fan project. *Shadow Slave* belongs to its author, Guiltythree, and its publishers, who are not affiliated with it. No chapter text is stored here.

## Start

You need Node.js 20.9+ and PostgreSQL 14+.

If you have no PostgreSQL yet, this starts one with Docker:

```
docker run -d --name umbra-db -p 5432:5432 -e POSTGRES_USER=umbra -e POSTGRES_PASSWORD=umbra postgres:16
```

Then run these one at a time in the project folder. They work in PowerShell as well as in bash.

```
npm install
cp .env.example .env
npm run setup
npm run build
npm start
```

Open http://localhost:3000. If your database has another user, password or port, change `DATABASE_URL` in `.env` before `npm run setup`, which creates the database, migrates it and imports the archive.

`npm run setup` can be repeated at any time. It applies new migrations and imports only what changed. The database user must be allowed to create roles, and databases if the database does not exist yet.

For the admin area, register in the app and then run `npm run db:admin -- you@example.com`.

## What is inside

| Section | |
|---|---|
| Overview, Return to the Story | Where you are, what is newest to you, and a recap up to your chapter |
| World Explorer | Diagram map of both worlds, with layers, history slider and a stated precision for every marker |
| Characters, Power System, Memories, Echoes, Bestiary, Factions | Filterable archives; profiles that change with your chapter |
| Timeline, Knowledge Graph | Events as told or as they happened; explorable relationships and shortest paths |
| Lore Assistant | Finds matching records; writes answers with citations if you connect a model |
| Theory Board, Reading Journal, Chapter Navigator, Quiz, Compare | Private canvases, notes, bookmarks, statistics, graded questions |
| Community | Posts that name the chapter they cover, with blocking, reports and moderation |
| Admin | Records, review queue, imports, map, preview as of any chapter, moderation |

Search and commands open with Ctrl K. You can read as a guest; registering keeps everything you saved.

## Optional services

Each of these is off until you set its variables in `.env`, and the interface says so.

| Feature | Variables | Without it |
|---|---|---|
| Written assistant answers | `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` | You get the matching records, no generated text |
| Search by meaning | `EMBEDDING_*`, then `npm run data:embed` | Names, aliases, full text and typo tolerance |
| Password recovery | `SMTP_URL`, `MAIL_FROM` | The recovery page says it is unavailable |
| GitHub, Google, Discord sign-in | `*_CLIENT_ID`, `*_CLIENT_SECRET` | E-mail and password |

## Commands

| Command | |
|---|---|
| `npm run dev` | Development server |
| `npm run setup` | Database, migrations, import |
| `npm run data:acquire` | Fetch changed source pages into a local cache |
| `npm run data:build` | Rebuild `data/production` from the cache and `data/curated` |
| `npm run data:validate` | Check the dataset without touching the database |
| `npm run data:import` | Import changes (`-- --prune` retires records that left the dataset) |
| `npm run data:report` | Write `docs/COVERAGE.md` |
| `npm test`, `npm run test:e2e` | See [TESTING](docs/TESTING.md) |

## What the archive does not have

- **Chapter references come from the community wiki.** Nobody has checked them against the novel, so a wrong chapter there is a wrong chapter here.
- **Descriptions were not all checked line by line.** Each was compared with its cited passages by a script, and the doubtful ones were read against the source. Expect a few mistakes; administrators can correct them in the app.
- **525 records wait for review.** The source gives them without a chapter, or contradicts itself. They are not shown to readers.
- **17 source pages are left out** because they state no first appearance.
- **There are no chapter summaries, and 467 chapters have no title.** The source has none.
- **There are no illustrations.** Every entry has a generated emblem; an administrator can add images with a credit and licence.
- **The map is a diagram.** The novel gives few directions; markers that follow one say so.
- **There are no notifications.**

Exact numbers are in [COVERAGE](docs/COVERAGE.md).

## Documents

[Architecture](docs/ARCHITECTURE.md) · [Data model](docs/DATA_MODEL.md) · [Spoiler engine](docs/SPOILER_ENGINE.md) · [Content guidelines and import formats](docs/CONTENT_GUIDELINES.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Testing](docs/TESTING.md) · [Roadmap](docs/ROADMAP.md) · [Coverage](docs/COVERAGE.md)

## Sources and licence of the data

Names, values, relationships and chapter references are drawn from the [Shadow Slave Wiki](https://shadowslave.fandom.com) and its contributors, under CC BY-SA 3.0. The descriptions were written for UMBRA. The dataset in `data/` is therefore offered under CC BY-SA 3.0 as well.
