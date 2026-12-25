import Link from "next/link";
import type { EntityCard } from "@/lib/archive";
import { KIND_INFO, type Kind } from "@/lib/kinds";
import { Sigil } from "./Sigil";

export function PageHead({ title, children, aside }: { title: string; children?: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4 pt-4">
      <div><h1 className="display text-[clamp(2.4rem,5vw,4rem)]">{title}</h1>{children && <p className="mt-3 max-w-[62ch] text-mute">{children}</p>}</div>
      {aside}
    </header>
  );
}
export function Portrait({ e, className }: { e: Pick<EntityCard, "slug" | "kind" | "image_id" | "name">; className?: string }) {
  // A plain <img>: spoiler-checked bytes must not enter the shared image cache.
  return e.image_id
    ? <img src={`/api/assets/${e.image_id}`} alt={e.name} loading="lazy" className={`object-cover ${className}`} />
    : <Sigil seed={e.slug} kind={e.kind} className={className} />;
}
export function EntityLink({ slug, name, kind, label }: { slug: string; name: string; kind: Kind; label?: string }) {
  return <Link href={`/archive/${slug}`} className="group inline-flex min-h-8 items-center gap-2 text-sm"><span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: KIND_INFO[kind].color }} /><span className="group-hover:underline underline-offset-4">{name}</span>{label && <span className="text-xs text-mute">{label}</span>}</Link>;
}
export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="panel px-6 py-14 text-center"><p className="font-serif text-2xl">{title}</p><div className="mx-auto mt-2 max-w-md text-sm text-mute">{children}</div></div>;
}
export const Info = ({ info }: { info: string }) => info === "confirmed" ? null : <span className={`chip ${info === "speculative" ? "!border-gold/50 !text-gold" : ""}`}>{info === "speculative" ? "Speculative" : "Incomplete"}</span>;
