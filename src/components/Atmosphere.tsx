"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

/** Drifting motes, the optional synthesised drone, and toasts. */
export function Atmosphere({ particles, ambient }: { particles: boolean; ambient: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: string }[]>([]);

  useEffect(() => {
    const el = canvas.current;
    if (!particles || !el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const g = el.getContext("2d")!;
    let raf = 0, last = 0;
    const size = () => { el.width = innerWidth; el.height = innerHeight; };
    size();
    const motes = Array.from({ length: Math.min(46, innerWidth / 30) }, () => ({ x: Math.random(), y: Math.random(), r: 0.4 + Math.random() * 1.3, s: 0.2 + Math.random() * 0.7, p: Math.random() * 6 }));
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden || t - last < 40) return; // 25 fps is enough for dust
      last = t;
      g.clearRect(0, 0, el.width, el.height);
      for (const m of motes) {
        m.y -= m.s * 0.0005; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
        g.globalAlpha = 0.12 + 0.16 * (1 + Math.sin(t / 1700 + m.p)) / 2; g.fillStyle = "#bcc4d4";
        g.beginPath(); g.arc((m.x + Math.sin(t / 9000 + m.p) * 0.012) * el.width, m.y * el.height, m.r, 0, 7); g.fill();
      }
    };
    raf = requestAnimationFrame(frame); addEventListener("resize", size);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); g.clearRect(0, 0, el.width, el.height); };
  }, [particles]);

  useEffect(() => {
    if (!ambient) return;
    // Original sound, generated in the browser: detuned low oscillators through a slowly moving filter.
    const ac = new AudioContext(), out = ac.createGain(), low = ac.createBiquadFilter(), lfo = ac.createOscillator(), depth = ac.createGain();
    out.gain.value = 0; out.gain.linearRampToValueAtTime(0.05, ac.currentTime + 4);
    low.type = "lowpass"; low.frequency.value = 260; lfo.frequency.value = 0.045; depth.gain.value = 130;
    lfo.connect(depth).connect(low.frequency); lfo.start(); low.connect(out).connect(ac.destination);
    for (const hz of [55, 55.4, 82.4, 110.7, 164.6]) { const o = ac.createOscillator(); o.type = hz < 80 ? "sawtooth" : "sine"; o.frequency.value = hz; const v = ac.createGain(); v.gain.value = hz < 80 ? 0.5 : 0.35; o.connect(v).connect(low); o.start(); }
    const wake = () => void ac.resume();
    addEventListener("pointerdown", wake, { once: true });
    return () => { removeEventListener("pointerdown", wake); void ac.close(); };
  }, [ambient]);

  useEffect(() => {
    const on = (e: Event) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, ...(e as CustomEvent).detail }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
    };
    addEventListener("umbra:toast", on);
    return () => removeEventListener("umbra:toast", on);
  }, []);

  return (
    <>
      <canvas ref={canvas} className="pointer-events-none fixed inset-0 z-0" aria-hidden />
      <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-5 left-1/2 z-[80] flex w-[min(92vw,26rem)] -translate-x-1/2 flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => <motion.p key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`rounded-xl border bg-raised px-4 py-3 text-sm shadow-2xl ${t.tone === "error" ? "border-[#b07f76]/60" : "border-line"}`}>{t.message}</motion.p>)}
        </AnimatePresence>
      </div>
    </>
  );
}
