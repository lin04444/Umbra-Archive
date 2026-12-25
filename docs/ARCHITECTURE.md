# Architecture

One Next.js application (App Router, React 19, TypeScript) and one PostgreSQL database. There is no other service.

```
src/app          pages (server components) and API routes
src/components   client components
src/lib          sessions, database access, archive queries, AI and mail adapters
db/migrations    schema, the reader schema, roles and policies
pipeline         acquire, build, validate, import, report, embed
data/curated     hand-written descriptions, relationships, map, quiz
data/production  the built dataset that setup imports
```

## Two ways into the database

`src/lib/db.ts` offers two:

- `asReader(ctx, fn)` opens a transaction, sets the reader's chapter, mode and id, and drops to the role `umbra_reader`. That role can read only the views in the `reader` schema and its own private rows. All reader pages and APIs use it.
- `sql` is the owner connection. It is used for authentication, administration, imports and bookkeeping.

The chapter filter lives in the database, so a query with a mistake returns too little, not a spoiler. See [SPOILER_ENGINE](SPOILER_ENGINE.md).

## Accounts

A visitor who saves something gets a guest row in `users`. Registering upgrades that row, which is why notes and progress survive. Session tokens and reset tokens are stored as hashes, and cookies are `httpOnly` and `SameSite=Lax`. Roles are reader, moderator, editor and admin.

## API routes

`route(schema, handler)` in `src/lib/api.ts` wraps every route: it refuses cross-origin writes, validates input with zod, and turns errors into short messages. Rate limits are counted in the database. Pages send a content security policy without third-party origins, and nothing is loaded from other hosts.

If you run UMBRA behind a proxy, have the proxy set `X-Forwarded-For` itself. Rate limits for visitors without a session rely on it.

## Search and assistant

Search combines names and aliases, trigram similarity, full text and, if configured, embeddings. Vectors are stored as `real[]` and compared exactly, which suits a few thousand records and needs no database extension. The cost is that it grows linearly with the archive.

The assistant retrieves through `asReader`, so the model never receives a later record. It is told to answer from those passages and cite them. A conversation started at a later chapter cannot be continued after moving back.

## Assumptions

- "Current chapter" means the last chapter the reader has finished.
- A volume's title is known from its first chapter.
- One server region and one database are enough; nothing is cached between readers.
