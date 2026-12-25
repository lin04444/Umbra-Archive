import { cookies } from "next/headers";
import { z } from "zod";
import { HttpError, route } from "@/lib/api";
import { editor } from "@/lib/admin";
import { sql } from "@/lib/db";
import { PREVIEW_COOKIE } from "@/lib/session";

const MAGIC: [string, (b: Buffer) => boolean][] = [
  ["image/png", (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["image/webp", (b) => b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP"],
  ["image/avif", (b) => b.toString("latin1", 4, 12) === "ftypavif"],
];
export const POST = route(z.discriminatedUnion("action", [
  z.object({ action: z.literal("preview"), chapter: z.number().int().min(1).max(10_000).nullable() }),
  z.object({ action: z.literal("place"), entity_id: z.string(), map: z.enum(["dream-realm", "waking-world"]), x: z.number().min(0).max(1000), y: z.number().min(0).max(1000),
    layer: z.enum(["region", "settlement", "landmark", "natural", "historical", "territory"]), precision: z.enum(["confirmed", "approximate", "schematic", "fan"]) }),
  z.object({ action: z.literal("event"), entity_id: z.string(), lane: z.enum(["story", "world", "nightmare", "faction"]), chapter_start: z.number().int().nullable(), chapter_end: z.number().int().nullable(),
    chrono_order: z.number().nullable(), chrono_label: z.string().max(80).nullable(), chrono_certainty: z.enum(["certain", "relative", "unknown"]) }),
  z.object({ action: z.literal("image"), entity_id: z.string(), data: z.string().max(6_000_000), alt: z.string().trim().min(3).max(300), credit: z.string().trim().min(2).max(200), license: z.string().trim().min(2).max(200), revealed_at: z.number().int().min(1).max(10_000) }),
]), async (b) => {
  await editor();
  if (b.action === "preview") {
    const jar = await cookies();
    if (b.chapter === null) jar.delete(PREVIEW_COOKIE);
    else jar.set(PREVIEW_COOKIE, String(b.chapter), { httpOnly: true, sameSite: "lax", path: "/" });
  } else if (b.action === "place") {
    const { action: _, ...rest } = b, row = { ...rest, edited: true }; // later imports leave a moved marker alone
    await sql`insert into map_placements ${sql(row)} on conflict (entity_id) do update set ${sql(row)}`;
  } else if (b.action === "event") {
    const { action: _, ...rest } = b, row = { ...rest, edited: true };
    await sql`insert into event_details ${sql(row)} on conflict (entity_id) do update set ${sql(row)}`;
  } else {
    const bytes = Buffer.from(b.data, "base64");
    const mime = MAGIC.find(([, t]) => t(bytes))?.[0];
    if (!mime) throw new HttpError(400, "Only PNG, JPEG, WebP and AVIF images are accepted.");
    await sql`insert into assets (id, entity_id, mime, bytes, alt, credit, license, revealed_at, editorial)
      values (${crypto.randomUUID()}, ${b.entity_id}, ${mime}, ${bytes}, ${b.alt}, ${b.credit}, ${b.license}, ${b.revealed_at}, 'published')`;
  }
});
