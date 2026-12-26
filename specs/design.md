# Design

**A reviewer's desk.** Grey paper, one blue pencil and a yellow marker. The source is `web/css/app.css`.

- **Character:** exact, candid, quick to read.
- **The one rich object** is the code. It is the only dark thing on a page, in colour, and large. Everything around it is quiet.
- **The signature** is the marker. It shows the line that you marked, where you are in a menu, what you earned and the rule to keep. Never use it as decoration, for buttons or for backgrounds.

## Layout
- Light side menu, 248 px, rows of 36 px, in groups: learn, my progress, create, reports, administration. At 1000 px and below, a button opens the menu.
- Top bar: search (Ctrl+K), Ask the coach, Preview as, notices.
- Home is today's change, ready to decide. Other things to do come below it as a list.
- Every page starts with the same header (`head`): where you are, title, one sentence, actions. No icon in front of the title.
- Similar things are rows with a hairline (`.nxt`, `.cc`, `.li`), not a grid of equal cards. Use a card for one task or one chart.
- Figures stand in a row without boxes (`stats`). One chart on a page is clearly the largest.
- Spacing in steps of 4 px. Radius: 8 px for controls, 12 px for cards.

## Colour
| Use | Token | Value |
|---|---|---|
| Page, side menu, card | `--page`, `--nav`, `--bg` | `#f8f8f7`, `#f0f0ee`, `#ffffff` |
| Text, soft text, line, edge of a control | `--ink`, `--soft`, `--line`, `--edge` | `#1a1b1e`, `#5a5c63`, `#e3e3e1`, `#c4c5c8` |
| Blue pencil: main button, links, the one figure that matters | `--pen`, used as `--p` | `#1d4ed0` |
| Marker | `--mark` | `#ffe45e` |
| Code | `--code`, `--code-ink`, `--code-dim` | `#17181b`, `#e8e8e4`, `#93959c` |
| Good, bad, warning | `--good`, `--bad`, `--warn` | `#14713a`, `#b8281f`, `#7d4e00` |

A company can replace the blue with its own colour under Settings. The site refuses one that is too light for white text.
Charts are grey, with blue only on the figure that matters.

## Type
Instrument Sans for text, JetBrains Mono for code and small numbers. Both are in `web/fonts`, so nothing loads from outside. Weights 400 to 600. Size and colour show importance, not bold text.

## Icons
Lucide, 18 px, line 1.5, in the colour of the text beside them. They are symbols inside `web/index.html`. Use `ic('name')`, and add a symbol before you use a new name.

## The 3D desk
Used in two places only, because there it explains something:
- **The tour** (`#tour`), which is the first screen of a first visit. Scrolling plays one bug from start to fix. The person decides before the story starts.
- **The result of a case.** The steps are laid on a desk in order of time, with the shared thing between the two sides. People can play, step and turn it, or choose the flat picture. The choice is kept.

Rules: the same objects as the page (code sheet, marker, tickets), real words on them, soft light, no effects. Never on a reading page, in a report or in administration. Every word is also in the page as text. It draws only while something moves, loads only when needed (about 150 KB compressed), and gives way to the flat picture when 3D is not possible. With reduced motion, it jumps between steps.
Code: `web/js/scene/world.js` (the scenes), `web/js/ui/space.js` (when to use them), `web/vendor/three.js` (made from `tools/three-entry.js`).

## Do not use
Coloured tiles behind icons, a colour for each section, coloured edges on cards, greetings as titles, buttons that float over content, emoji, gradients, glass or glow, robot images, labels in capitals, or animation that runs by itself.

## Must pass
390, 900 and 1440 wide without sideways scroll. Contrast of 4.5 to 1. Keyboard with visible focus. Reduced motion. A page without AI. An empty list. The longest title. And this one: if another product's name stood in the corner, the screen should look wrong.
