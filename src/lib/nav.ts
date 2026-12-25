export interface NavItem { href: string; label: string; icon: string; hint: string }
export const NAV: { group: string; items: NavItem[] }[] = [
  { group: "", items: [{ href: "/", label: "Overview", icon: "Moon", hint: "Your place in the story" }] },
  { group: "Explore", items: [
    { href: "/world", label: "World Explorer", icon: "Map", hint: "Places you have reached" },
    { href: "/timeline", label: "Timeline", icon: "GitCommitVertical", hint: "Events in order" },
    { href: "/graph", label: "Knowledge Graph", icon: "Waypoints", hint: "How everything connects" }] },
  { group: "Archive", items: [
    { href: "/characters", label: "Characters", icon: "UserRound", hint: "People and their paths" },
    { href: "/power", label: "Power System", icon: "Layers", hint: "Ranks, Aspects and the Spell" },
    { href: "/memories", label: "Memory Archive", icon: "Gem", hint: "Artifacts of the Spell" },
    { href: "/echoes", label: "Echo Archive", icon: "Copy", hint: "Creatures that serve" },
    { href: "/bestiary", label: "Bestiary", icon: "Skull", hint: "Nightmare Creatures" },
    { href: "/factions", label: "Factions", icon: "Shield", hint: "Clans and organisations" }] },
  { group: "Companion", items: [
    { href: "/journal", label: "Reading Journal", icon: "BookOpen", hint: "Progress, notes and goals" },
    { href: "/chapters", label: "Chapter Navigator", icon: "ListOrdered", hint: "Chapter by chapter" },
    { href: "/assistant", label: "Lore Assistant", icon: "Sparkle", hint: "Ask the archive" },
    { href: "/theories", label: "Theory Board", icon: "Lightbulb", hint: "Your private theories" },
    { href: "/quiz", label: "Lore Quiz", icon: "CircleHelp", hint: "Test what you know" }] },
  { group: "", items: [
    { href: "/community", label: "Community", icon: "MessagesSquare", hint: "Discuss at your chapter" },
    { href: "/settings", label: "Settings", icon: "SlidersHorizontal", hint: "Preferences and account" }] },
];
