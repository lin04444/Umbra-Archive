"use client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Eye, Menu, PanelLeftClose, PanelLeftOpen, PenLine, Search, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, attempt } from "@/lib/client";
import { NAV } from "@/lib/nav";
import type { Preferences } from "@/lib/session";
import { Icon } from "./Icon";
import { Palette } from "./Palette";
import { Atmosphere } from "./Atmosphere";
import { ProgressControl } from "./ProgressControl";

interface Props { prefs: Preferences; name: string | null; editor: boolean; preview: number | null; community: boolean; children: React.ReactNode }

function Nav({ slim, editor, community, onGo }: { slim?: boolean; editor: boolean; community: boolean; onGo?: () => void }) {
  const path = usePathname();
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => community || i.href !== "/community") }));
  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
      {groups.map((g, i) => (
        <div key={i} className="mt-4 first:mt-1">
          {g.group && !slim && <p className="mb-1 px-3 text-xs text-mute">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const on = it.href === "/" ? path === "/" : path.startsWith(it.href);
              return (
                <li key={it.href}>
                  <Link href={it.href} onClick={onGo} aria-current={on ? "page" : undefined} title={slim ? it.label : undefined}
                    className={`relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${on ? "bg-white/[0.07] text-ink" : "text-mute hover:text-ink"} ${slim ? "justify-center" : ""}`}>
                    <Icon name={it.icon} />{slim ? <span className="sr-only">{it.label}</span> : it.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {editor && <Link href="/admin" onClick={onGo} title="Archive desk" className={`mt-4 flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-gold ${slim ? "justify-center" : ""}`}><PenLine size={18} strokeWidth={1.6} />{!slim && "Archive desk"}</Link>}
    </nav>
  );
}

export function Shell({ prefs, name, editor, preview, community, children }: Props) {
  const [slim, setSlim] = useState(false), [drawer, setDrawer] = useState(false), [palette, setPalette] = useState(false);
  const path = usePathname(), router = useRouter();
  useEffect(() => { setSlim(localStorage.getItem("umbra:slim") === "1"); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      if (e.key === "Escape") setDrawer(false);
    };
    // One listener drives the light on every card.
    const light = (e: PointerEvent) => {
      const el = (e.target as Element).closest?.<HTMLElement>(".lit");
      if (!el) return;
      const b = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - b.left}px`); el.style.setProperty("--my", `${e.clientY - b.top}px`);
    };
    window.addEventListener("keydown", key); window.addEventListener("pointermove", light, { passive: true });
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointermove", light); };
  }, []);
  const here = NAV.flatMap((g) => g.items).filter((i) => (i.href === "/" ? path === "/" : path.startsWith(i.href))).at(-1);
  const toggle = () => { setSlim(!slim); localStorage.setItem("umbra:slim", slim ? "0" : "1"); };

  return (
    <MotionConfig reducedMotion={prefs.motion === "full" ? "user" : "always"}>
      <Atmosphere particles={prefs.particles && prefs.motion === "full"} ambient={prefs.ambient} />
      <a href="#main" className="btn btn-main fixed left-4 top-3 z-[90] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <aside className={`glass fixed inset-y-3 left-3 z-40 hidden flex-col rounded-2xl transition-[width] duration-300 lg:flex ${slim ? "w-[4.5rem]" : "w-60"}`}>
        <div className={`flex items-center px-4 pb-3 pt-4 ${slim ? "justify-center" : "justify-between"}`}>
          {!slim && <Link href="/" className="font-serif text-2xl tracking-[0.18em]">UMBRA</Link>}
          <button className="icon-btn" onClick={toggle} aria-label={slim ? "Expand navigation" : "Collapse navigation"}>{slim ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>
        </div>
        <Nav slim={slim} editor={editor} community={community} />
      </aside>
      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 bg-black/70 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)}>
            <motion.div role="dialog" aria-label="Navigation" className="flex h-full w-72 flex-col border-r border-line bg-ground pt-4" initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ type: "spring", bounce: 0, duration: 0.4 }} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between px-5 pb-2"><span className="font-serif text-2xl tracking-[0.18em]">UMBRA</span><button autoFocus className="icon-btn" aria-label="Close navigation" onClick={() => setDrawer(false)}><X size={18} /></button></div>
              <Nav editor={editor} community={community} onGo={() => setDrawer(false)} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className={`transition-[padding] duration-300 ${slim ? "lg:pl-[5.75rem]" : "lg:pl-[16.5rem]"}`}>
        <header className="sticky top-0 z-30 px-3 pt-3">
          <div className="glass flex h-14 items-center gap-2 rounded-2xl px-2 sm:px-3">
            <button className="icon-btn lg:hidden" aria-label="Open navigation" onClick={() => setDrawer(true)}><Menu size={19} /></button>
            <p className="hidden min-w-0 truncate pl-2 text-sm sm:block"><span className="text-ink">{here?.label ?? "UMBRA"}</span>{here && <span className="ml-3 hidden text-mute xl:inline">{here.hint}</span>}</p>
            <button onClick={() => setPalette(true)} className="ml-auto flex h-9 min-w-9 items-center gap-2 rounded-xl border border-line px-2.5 text-sm text-mute hover:text-ink md:w-60" aria-label="Search the archive">
              <Search size={16} /><span className="hidden md:inline">Search the archive</span><kbd className="ml-auto hidden font-sans text-xs md:inline">Ctrl K</kbd>
            </button>
            <ProgressControl prefs={prefs} preview={preview} />
            <Link href={name ? "/settings" : "/login"} className="btn btn-ghost !min-h-9 !px-2.5"><span className="max-w-28 truncate">{name ?? "Sign in"}</span></Link>
          </div>
          {preview !== null && (
            <div className="mx-auto mt-2 flex w-fit items-center gap-3 rounded-full border border-gold/40 bg-ground px-4 py-1.5 text-sm text-gold">
              <Eye size={15} />Viewing as a strict reader at chapter {preview}
              <button className="underline underline-offset-2" onClick={() => attempt(async () => { await api("admin/tools", "POST", { action: "preview", chapter: null }); router.refresh(); })}>End preview</button>
            </div>
          )}
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1500px] px-4 pb-16 pt-6 outline-none sm:px-6">{children}</main>
        <footer className="mx-auto max-w-[1500px] px-6 pb-8 text-xs leading-relaxed text-mute">
          UMBRA is an unofficial fan project. Shadow Slave belongs to its author, Guiltythree, and its publishers, who are not affiliated with this site. <Link href="/about" className="link">Sources and guidelines</Link>
        </footer>
      </div>
      <Palette open={palette} setOpen={setPalette} community={community} />
    </MotionConfig>
  );
}
