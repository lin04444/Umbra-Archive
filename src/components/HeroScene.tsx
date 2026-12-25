/** Original procedural landscape: an eclipsed disc above receding spires. Rendered once, on the server. */
function ridge(seed: number, base: number, amp: number, spires: number) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let d = `M0 700L0 ${base}`, y = base;
  for (let x = 0; x <= 1600; x += 16) {
    y += (r() - 0.5) * amp + (base - y) * 0.08;
    d += `L${x} ${y.toFixed(0)}`;
    if (r() < spires) { const h = 60 + r() * amp * 7, w = 5 + r() * 12; d += `L${x + 2} ${(y - h * 0.55).toFixed(0)}L${x + w / 2} ${(y - h).toFixed(0)}L${x + w} ${(y - h * 0.5).toFixed(0)}L${x + w + 1} ${y.toFixed(0)}`; }
  }
  return `${d}L1600 700Z`;
}
export function HeroScene() {
  return (
    <svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="hs-corona"><stop offset="0.3" stopColor="var(--silver)" stopOpacity="0.5" /><stop offset="0.42" stopColor="var(--violet)" stopOpacity="0.25" /><stop offset="1" stopColor="var(--violet)" stopOpacity="0" /></radialGradient>
        <linearGradient id="hs-fade" x2="0" y2="1"><stop stopColor="var(--abyss)" stopOpacity="0" /><stop offset="1" stopColor="var(--abyss)" /></linearGradient>
        <filter id="hs-blur" x="-20%" width="140%" y="-100%" height="300%"><feGaussianBlur stdDeviation="28" /></filter>
        <linearGradient id="hs-r1" x2="0" y2="1"><stop stopColor="#2c3042" /><stop offset="1" stopColor="#14161f" /></linearGradient>
        <linearGradient id="hs-r2" x2="0" y2="1"><stop stopColor="#1b1e2a" /><stop offset="1" stopColor="#0c0e14" /></linearGradient>
      </defs>
      <circle cx="1130" cy="235" r="330" fill="url(#hs-corona)" />
      <circle cx="1130" cy="235" r="103" fill="var(--silver)" fillOpacity="0.9" />
      <circle cx="1124" cy="232" r="102" fill="#07080b" />
      <path d={ridge(7, 470, 26, 0.09)} fill="url(#hs-r1)" opacity="0.6" />
      <g className="drift"><ellipse cx="700" cy="490" rx="900" ry="26" fill="var(--silver)" fillOpacity="0.12" filter="url(#hs-blur)" /></g>
      <path d={ridge(91, 535, 30, 0.07)} fill="url(#hs-r2)" />
      <g className="drift-slow"><ellipse cx="1000" cy="575" rx="1000" ry="24" fill="var(--violet)" fillOpacity="0.13" filter="url(#hs-blur)" /></g>
      <path d={ridge(3313, 618, 18, 0.03)} fill="var(--abyss)" />
      <rect y="420" width="1600" height="280" fill="url(#hs-fade)" />
    </svg>
  );
}
