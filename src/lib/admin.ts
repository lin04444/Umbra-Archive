import { HttpError } from "./api";
import { getSession, isEditor } from "./session";

export async function editor() {
  const s = await getSession();
  // Same answer as for a page that does not exist.
  if (!isEditor(s.user)) throw new HttpError(404, "Not found.");
  return { ...s, user: s.user! };
}
/** Editable columns per record type. Anything else in a request is ignored. */
export const EDITABLE = {
  entities: ["slug", "kind", "revealed_at", "basis", "info", "featured", "source_id", "source_locator"],
  entity_names: ["entity_id", "name", "name_type", "revealed_at", "basis", "source_id", "source_locator"],
  entity_states: ["entity_id", "kind", "key", "value", "revealed_at", "superseded_at", "basis", "info", "source_id", "source_locator"],
  facts: ["entity_id", "section", "title", "body", "position", "revealed_at", "superseded_at", "basis", "info", "source_id", "source_locator"],
  connections: ["from_id", "to_id", "type", "note", "revealed_at", "superseded_at", "basis", "info", "source_id", "source_locator"],
  quiz_questions: ["category", "difficulty", "prompt", "choices", "answer", "explanation", "revealed_at", "entity_id", "source_id", "source_locator"],
} as const;
export type AdminTable = keyof typeof EDITABLE;
export const isAdminTable = (t: string): t is AdminTable => t in EDITABLE;
export const LABEL_COLUMN: Record<AdminTable, string> = {
  entities: "slug", entity_names: "name", entity_states: "value", facts: "body", connections: "type", quiz_questions: "prompt",
};
