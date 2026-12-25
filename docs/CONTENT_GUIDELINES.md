# Content guidelines

## Rules

- Write descriptions in your own words. Never paste text from the novel or a wiki.
- Record only what a source states. If the source gives no chapter, leave the record in review.
- Date a statement by the chapter in which readers learn it, not by when it happens in the story.
- Do not mention anything a reader at that chapter has not met.
- Do not derive places on the map. Use `schematic` unless the text gives a direction.
- Add images only with permission, a credit and a licence.
- Invented test records belong in `data/demo`, which setup never imports.

## Sources

| Source | Use |
|---|---|
| Shadow Slave Wiki | Names, values, relationships and chapter references, through its public API, under CC BY-SA 3.0. Its web pages answer automated clients with a browser check, which UMBRA does not try to pass. |
| Webnovel | Linked as the place to read. Not fetched. |
| NovelUpdates | Refuses automated access. Not used. |
| Wikipedia, Wikidata | Refused the requests during collection. Not used. |

## From source to archive

1. `data:acquire` fetches pages that changed into `.cache/`, which is never committed.
2. `data:build` extracts values, merges `data/curated` over them and writes `data/production`. What it leaves out is listed with a reason in `omitted.json`.
3. `data:validate` checks the result.
4. `data:import` writes changes and opens review items.
5. `data:report` writes the coverage report.

An **error** stops an import completely: a missing entry or source, a chapter before its subject, an unknown value, an address that reveals a later name. A **review** finding holds back only its record: no chapter in the source, a contradiction, a possible duplicate, a later name in the text.

Records edited in the admin area are never overwritten by an import. The same is true for markers and timeline details changed there.

## Curated files

`*.lore` describes whole entries. `*.notes` holds one overview per line (`id chapter text`); a later line for the same entry replaces the earlier one from its chapter on. `relations.rel` holds dated relationships (`from type to chapter`). A `?` after a chapter marks a conservative threshold. The full syntax is at the top of `pipeline/lib/lore.ts`.

## Upload formats

Templates: [`template.json`](../data/templates/template.json) and [`template.csv`](../data/templates/template.csv). Upload them under Admin → Data. An upload may use any source that the archive already knows.

**CSV** has one row per record:

| Column | |
|---|---|
| `record` | `entity`, `name`, `state`, `fact` or `link` |
| `entity` | Address of the entry: lower case, words joined by hyphens |
| `key` | Kind of entry, type of name, attribute, section or relationship |
| `value` | Name, value, text, or the address of the other entry |
| `chapter`, `until` | First chapter, and the chapter that replaces it |
| `basis`, `source`, `locator` | `cited`, `arc_start`, `arc_end` or `editorial`; source id; for example "Chapter 40" |

**JSON** nests the same records in their entry, and can also carry sources, volumes, chapters, events, map positions and quiz questions. Records inherit `ch`, `basis`, `src` and `loc` from their entry. The exact schema is `pipeline/lib/format.ts`.

Admin → Data also exports published records in both formats.
