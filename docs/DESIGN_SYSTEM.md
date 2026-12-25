# Design system

Obsidian glass: near-black ground, thin silver lines, one eclipse. Light marks what matters, and colour is rare.

## Tokens

Defined in `src/app/globals.css`, one set per theme.

| Token | Obsidian | Use |
|---|---|---|
| `--abyss` | `#08090c` | Page |
| `--ground` | `#101218` | Panels |
| `--raised` | `#181b23` | Menus, inputs |
| `--ink`, `--mute` | `#f1f1f4`, `#9699a5` | Text |
| `--silver` | `#bcc4d4` | Primary actions, lines |
| `--violet` | `#8274b8` | Selection |
| `--gold` | `#b39a68` | Sealed and speculative records |

Themes: Obsidian, Eclipse (black and white, high contrast), Forgotten Archive (warm), Nightmare (blue-violet).

Cormorant Garamond is used for names and headings, Inter for everything else. Both are served by the application.

## Surfaces

- `.glass` floats above content: navigation, bars, map controls. Its transparency follows the reader's setting, and the fill never drops below 55%.
- `.panel` holds content and does not blur.
- `.lit` adds a light that follows the pointer.

## Emblems

`Sigil` draws an emblem from an entry's address and kind: eclipses for characters, stars for factions, split shapes for echoes. It is decoration, not a picture of the character, and an uploaded image replaces it.

## Motion and access

- Motion follows the system setting and can be reduced or switched off, as can particles.
- Text size, density and transparency are settings.
- Everything works from the keyboard, and focus is always visible. The graph and map have list alternatives in their side panels and search.
- Pages are checked against WCAG 2.1 A and AA rules with axe, on desktop and mobile.
- Layouts are checked for sideways scrolling on mobile.
