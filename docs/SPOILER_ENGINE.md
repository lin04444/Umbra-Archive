# Spoiler engine

A reader at chapter *n* may see a record if it is published and `revealed_at <= n`. The rule is applied in the database, to each name, value, fact, relationship, event, marker, image and question by itself.

## Modes

| Mode | Later records |
|---|---|
| Strict | Absent. No count, no gap, no lock. An undiscovered entry gives the same 404 as one that never existed. |
| Click to reveal | Listed as "Sealed entry" with a chapter number. The text is sent only after a click. |
| Full access | Everything |

Moving back hides things again. "Keep what I have unlocked" uses the furthest chapter ever set instead.

## How it holds

1. `readerLimit()` in `src/lib/spoiler.ts` is the only place where preferences become a chapter.
2. `asReader()` passes that chapter to the transaction and switches to `umbra_reader`, which has no rights on the base tables.
3. The `reader.*` views filter by chapter. They are `security_barrier` views, so a condition in a query cannot peek at hidden rows.
4. An end that lies ahead is masked. A value that will change at chapter 900 looks permanent at chapter 500.
5. Quiz answers are not in the view. `reader.grade()` returns one only after an answer.
6. Without a session, the limit is chapter 1 in strict mode.

Administrators can preview the site as of any chapter without touching their own progress.

## Keeping thresholds honest

- Every record names the basis of its chapter. If only the volume is known, the threshold is the end of that volume.
- An entry's address comes from the first name readers learn, so a link gives nothing away.
- The import scans all text for names that a reader at that chapter has not met, and holds such records for review.

## Limits

- The engine is as good as its chapter numbers, which come from the wiki.
- The scan finds names, not hints. A sentence can foreshadow without naming anyone, or describe something learned later. A comparison of every description with the dates of its cited passages found about a dozen such cases, now corrected; some may remain.
- "Click to reveal" shows how many later records exist. Only strict mode hides that.
- Community posts carry the chapter their author chose. Readers can report a wrong one and moderators can raise it.
