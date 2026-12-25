import { z } from "zod";
import { route } from "@/lib/api";
import { sql } from "@/lib/db";
import { writerContext } from "@/lib/session";

const Body = z.object({
  current_chapter: z.number().int().min(1).max(10_000), spoiler_mode: z.enum(["strict", "reveal", "full"]), keep_unlocked: z.boolean(),
  onboarded: z.boolean(), interests: z.array(z.string().max(30)).max(20), tracking: z.boolean(), weekly_goal: z.number().int().min(0).max(1000),
  theme: z.enum(["obsidian", "eclipse", "forgotten", "nightmare"]), glass: z.number().int().min(0).max(100),
  motion: z.enum(["full", "reduced", "off"]), density: z.enum(["comfortable", "compact"]), font_scale: z.number().int().min(85).max(130),
  particles: z.boolean(), ambient: z.boolean(), community_visible: z.boolean(), minutes: z.number().int().min(0).max(1440),
}).partial();

export const PATCH = route(Body, async ({ minutes, ...patch }) => {
  const { user } = await writerContext();
  if (!Object.keys(patch).length) return;
  await sql.begin(async (tx) => {
    const [old] = await tx`select current_chapter, onboarded, tracking from preferences where user_id = ${user.id} for update`;
    await tx`update preferences set ${tx(patch)} where user_id = ${user.id}`;
    const next = patch.current_chapter;
    if (next === undefined) return;
    await tx`update preferences set furthest_chapter = greatest(furthest_chapter, ${next}) where user_id = ${user.id}`;
    // The first value set during onboarding is a starting point, not reading.
    if (old.onboarded && old.tracking && next > old.current_chapter)
      await tx`insert into reading_sessions (user_id, chapter_from, chapter_to, minutes) values (${user.id}, ${old.current_chapter}, ${next}, ${minutes ?? null})`;
  });
});
