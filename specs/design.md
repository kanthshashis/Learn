# Design

A calm, structured work tool. The source is `web/css/app.css`.

## Layout
- Dark side menu, grouped: learn, my progress, create, reports, administration. At 1000 px and below, a button opens the menu.
- Top bar: search (Ctrl+K), Preview as, notices.
- Every page starts with the same header (`head`): icon, title, one sentence, actions.
- Content in white cards on a pale page. Two columns at most. Steps are shown when a task has steps.

## Colour
Colour says which activity you are in. Set by `data-sec` on `body`.

| Activity | Token | Value |
|---|---|---|
| Review a change | `--review` | `#1d5bd0` |
| Practise cases | `--practise` | `#b34a06` |
| Courses | `--learn` | `#0a7065` |
| Team sessions | `--team` | `#7a3a9c` |
| Progress, administration | `--track` | `#3d4f73` |
| Good, bad, warning | `--good`, `--bad`, `--warn` | `#14713a`, `#c0261c`, `#8a5300` |
| Text, soft text, line, page, menu | `--ink`, `--soft`, `--line`, `--page`, `--side` | `#17233b`, `#52607a`, `#dce2ec`, `#f4f6fa`, `#14213d` |

Each activity colour has a pale partner (`--review-t` and so on). A company can replace the activity colours with one brand colour. The site refuses one that is too light for white text.

## Type
IBM Plex Sans for text, JetBrains Mono for code. Both come from Google Fonts. To keep all traffic inside the company, put the font files in `web/fonts` and change the link in `index.html`.

## Icons
Lucide, as symbols inside `web/index.html`. Use `ic('name')`. Add a symbol before you use a new name.

## Do not use
Emoji, gradients, glass effects, glowing or robot images, labels in capitals, more than one accent on a page, animation that runs by itself, or a new colour, radius or shadow.

## Must pass
390, 900 and 1440 wide without sideways scroll. Contrast of 4.5 to 1. Keyboard with visible focus. Reduced motion. A page without AI. An empty list. The longest title.
