# Data model

Every piece of lore is a small record with its own chapter. An entry is a thin row, and what is known about it hangs off it.

| Table | Holds |
|---|---|
| `entities` | One row per character, location, faction, event, memory, echo, creature, ability or concept |
| `entity_names` | Primary name, aliases, True Names, titles; each with its chapter |
| `entity_states` | Values that change, such as rank or status, with start and end |
| `facts` | Prose by section |
| `connections` | Typed, directed relationships |
| `event_details`, `map_placements` | Timeline and map data |
| `narrative_arcs`, `chapters` | Volumes and chapter titles |
| `quiz_questions`, `assets`, `fact_embeddings` | Questions, images, vectors |
| `attribute_definitions`, `connection_types` | The allowed vocabulary |

## Columns shared by lore records

| Column | Meaning |
|---|---|
| `revealed_at` | First chapter at which the record is true for a reader. Required. |
| `superseded_at` | Chapter at which something newer replaces it |
| `basis` | How the chapter was found: `cited`, `arc_start`, `arc_end` (conservative) or `editorial` |
| `source_id`, `source_locator` | Where it comes from |
| `info` | `confirmed`, `incomplete` or `speculative` |
| `editorial` | `draft`, `unverified`, `verified`, `published`, `rejected`. Readers see only `published`. |
| `content_hash` | Lets an import skip unchanged records; empty once a person edited the record |

Triggers refuse a record that would be visible before its subject, move children along when an entry's chapter rises, and store the old version of every changed record in `record_revisions`.

## Imports

`dataset_versions`, `import_runs`, `import_messages` and `review_items` keep the version, counts, messages and open questions of each import.

## Accounts and community

`users`, `sessions`, `preferences`, `reading_sessions`, `chapter_marks`, `notes`, `favorites`, `recent_views`, `theories` (with nodes, edges and revisions), `quiz_attempts`, `conversations`, `messages`, `posts`, `comments`, `reactions`, `post_bookmarks`, `user_blocks`, `reports`. Private tables have row-level security: a reader can reach only their own rows.
