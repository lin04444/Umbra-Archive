import { HttpError, route } from "@/lib/api";
import { asReader } from "@/lib/db";
import { getSession } from "@/lib/session";
import { entityHead, entityProfile } from "@/lib/archive";

export const GET = route(null, async (_, { params }) => {
  const { ctx } = await getSession();
  return asReader(ctx, async (tx) => {
    const e = await entityHead(tx, params.slug);
    // The same answer for unknown and undiscovered entries.
    if (!e) throw new HttpError(404, "There is no such entry in your archive.");
    const { facts, connections, states } = await entityProfile(tx, e);
    return { entity: e, facts, connections, states };
  });
});
