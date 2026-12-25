import { BookOpen, CircleHelp, Copy, Gem, GitCommitVertical, Layers, Lightbulb, ListOrdered, Map, MessagesSquare, Moon, Shield, Skull, SlidersHorizontal, Sparkle, UserRound, Waypoints } from "lucide-react";
const ICONS = { BookOpen, CircleHelp, Copy, Gem, GitCommitVertical, Layers, Lightbulb, ListOrdered, Map, MessagesSquare, Moon, Shield, Skull, SlidersHorizontal, Sparkle, UserRound, Waypoints };
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const I = ICONS[name as keyof typeof ICONS] ?? Moon;
  return <I size={size} strokeWidth={1.6} aria-hidden />;
}
