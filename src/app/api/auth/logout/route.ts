import { route } from "@/lib/api";
import { endSession } from "@/lib/session";
export const POST = route(null, async () => { await endSession(); });
