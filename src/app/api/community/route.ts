import { z } from "zod";
import { HttpError, rateLimit, route } from "@/lib/api";
import { member } from "@/lib/community";
import { asReader, sql } from "@/lib/db";
import { isModerator } from "@/lib/session";

const chapter = z.number().int().min(1).max(10_000);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("post"), kind: z.enum(["lore", "theory", "chapter"]), title: z.string().trim().min(3).max(160), body: z.string().trim().min(1).max(10_000), chapter }),
  z.object({ action: z.literal("comment"), post_id: z.uuid(), body: z.string().trim().min(1).max(4000), chapter }),
  z.object({ action: z.literal("react"), post_id: z.uuid(), kind: z.enum(["insight", "agree", "doubt"]), on: z.boolean() }),
  z.object({ action: z.literal("bookmark"), post_id: z.uuid(), on: z.boolean() }),
  z.object({ action: z.literal("relate"), target_id: z.uuid(), kind: z.enum(["block", "mute", "none"]) }),
  z.object({ action: z.literal("report"), target_type: z.enum(["post", "comment"]), target_id: z.uuid(), reason: z.enum(["spoiler", "abuse", "spam", "copyright", "other"]), detail: z.string().max(1000).default("") }),
  z.object({ action: z.literal("delete"), target_type: z.enum(["post", "comment"]), target_id: z.uuid() }),
  z.object({ action: z.literal("moderate"), target_type: z.enum(["post", "comment"]), target_id: z.uuid(), verdict: z.enum(["hide", "raise", "dismiss", "suspend"]), chapter: chapter.optional() }),
]);

export const POST = route(Body, async (b) => {
  const { user, ctx } = await member();
  if (b.action === "moderate") {
    if (!isModerator(user)) throw new HttpError(403, "Moderators only.");
    const table = sql(b.target_type === "post" ? "posts" : "comments");
    if (b.verdict === "hide" || b.verdict === "suspend") await sql`update ${table} set hidden = true where id = ${b.target_id}`;
    if (b.verdict === "suspend") await sql`update users set suspended = true where role = 'reader' and id = (select user_id from ${table} where id = ${b.target_id})`;
    if (b.verdict === "raise") {
      if (!b.chapter) throw new HttpError(400, "Give the chapter the text really belongs to.");
      await sql`update ${table} set chapter = ${b.chapter} where id = ${b.target_id}`;
    }
    await sql`update reports set status = ${b.verdict === "dismiss" ? "dismissed" : "actioned"} where target_type = ${b.target_type} and target_id = ${b.target_id}`;
    return;
  }
  if (b.action === "post") await rateLimit("post", 6, 3600);
  if (b.action === "comment") await rateLimit("comment", 40, 3600);
  if (b.action === "report") await rateLimit("report", 20, 3600);
  return asReader(ctx, async (tx) => {
    switch (b.action) {
      case "post": {
        if (b.chapter > ctx.limit) throw new HttpError(400, "A discussion cannot cover chapters beyond your own progress.");
        const [p] = await tx`insert into posts (user_id, kind, title, body, chapter) values (${user.id}, ${b.kind}, ${b.title}, ${b.body}, ${b.chapter}) returning id`;
        return p;
      }
      case "comment": {
        const [p] = await tx`select chapter from posts where id = ${b.post_id}`;
        if (!p) throw new HttpError(404, "Discussion not found.");
        if (b.chapter > ctx.limit) throw new HttpError(400, "A comment cannot cover chapters beyond your own progress.");
        await tx`insert into comments (post_id, user_id, body, chapter) values (${b.post_id}, ${user.id}, ${b.body}, ${Math.max(b.chapter, p.chapter)})`;
        return;
      }
      case "react":
        if (b.on) await tx`insert into reactions values (${b.post_id}, ${user.id}, ${b.kind}) on conflict do nothing`;
        else await tx`delete from reactions where post_id = ${b.post_id} and kind = ${b.kind}`;
        return;
      case "bookmark":
        if (b.on) await tx`insert into post_bookmarks values (${b.post_id}, ${user.id}) on conflict do nothing`;
        else await tx`delete from post_bookmarks where post_id = ${b.post_id}`;
        return;
      case "relate":
        await tx`delete from user_blocks where target_id = ${b.target_id}`;
        if (b.kind !== "none") await tx`insert into user_blocks values (${user.id}, ${b.target_id}, ${b.kind})`;
        return;
      case "report":
        await tx`insert into reports (reporter_id, target_type, target_id, reason, detail) values (${user.id}, ${b.target_type}, ${b.target_id}, ${b.reason}, ${b.detail}) on conflict do nothing`;
        return;
      case "delete":
        await tx`delete from ${tx(b.target_type === "post" ? "posts" : "comments")} where id = ${b.target_id}`;
    }
  });
});
