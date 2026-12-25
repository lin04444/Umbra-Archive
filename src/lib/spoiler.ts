import type { ReaderContext, SpoilerMode } from "./db";

export const EVERYTHING = 100_000;

/** The single place where preferences become a chapter limit. */
export function readerLimit(p: { current_chapter: number; furthest_chapter: number; spoiler_mode: SpoilerMode; keep_unlocked: boolean }) {
  if (p.spoiler_mode === "full") return EVERYTHING;
  return p.keep_unlocked ? Math.max(p.current_chapter, p.furthest_chapter) : p.current_chapter;
}

export function contextFor(
  userId: string | null,
  p: Parameters<typeof readerLimit>[0] | null,
  previewChapter: number | null = null,
): ReaderContext {
  if (previewChapter !== null) return { userId, limit: previewChapter, mode: "strict" };
  if (!p) return { userId, limit: 1, mode: "strict" };
  return { userId, limit: readerLimit(p), mode: p.spoiler_mode };
}
