import { HttpError, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { getSession } from "@/lib/session";

export const GET = route(null, async (_, { params }) => {
  const { ctx } = await getSession();
  const [a] = await asReader(ctx, (tx) => tx`select mime, bytes from reader.assets where id = ${params.id}`);
  if (!a) throw new HttpError(404, "Image not found.");
  return new Response(new Uint8Array(a.bytes), { headers: { "Content-Type": a.mime, "Cache-Control": "private, no-store" } });
});
