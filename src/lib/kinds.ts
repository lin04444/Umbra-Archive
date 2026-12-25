export const KINDS = ["character", "location", "faction", "event", "memory", "echo", "creature", "ability", "concept"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_INFO: Record<Kind, { one: string; many: string; section: string; color: string }> = {
  character: { one: "Character", many: "Characters", section: "/characters", color: "#bcc4d4" },
  location: { one: "Location", many: "Locations", section: "/world", color: "#7f9c9a" },
  faction: { one: "Faction", many: "Factions", section: "/factions", color: "#b39a68" },
  event: { one: "Event", many: "Events", section: "/timeline", color: "#b07f76" },
  memory: { one: "Memory", many: "Memories", section: "/memories", color: "#8274b8" },
  echo: { one: "Echo", many: "Echoes", section: "/echoes", color: "#6f86b8" },
  creature: { one: "Creature", many: "Nightmare Creatures", section: "/bestiary", color: "#9a6a7c" },
  ability: { one: "Ability", many: "Abilities", section: "/power", color: "#a894c8" },
  concept: { one: "Concept", many: "Concepts", section: "/power", color: "#8d93a3" },
};
export const SECTION_LABEL: Record<string, string> = {
  overview: "Overview", biography: "Biography", appearance: "Appearance", aspect: "Aspect", flaw: "Flaw",
  attribute: "Attributes", ability: "Abilities", soul: "Soul", description: "Description", history: "History",
  capability: "Capabilities", habitat: "Habitat", origin: "Origin", encounter: "Encounters", leadership: "Leadership",
  influence: "Influence", mechanic: "Mechanics", significance: "Significance", ownership: "Ownership",
};
export const RANK_ORDER = ["Mundane", "Dormant", "Awakened", "Ascended", "Fallen", "Transcendent", "Corrupted", "Supreme", "Great", "Sacred", "Cursed", "Divine", "Unholy"];
