import { notFound } from "next/navigation";
import { getSession, isEditor } from "./session";
/** Pages check on their own: a layout does not run again on client navigation. */
export async function editorPage() { const s = await getSession(); if (!isEditor(s.user)) notFound(); return s; }
