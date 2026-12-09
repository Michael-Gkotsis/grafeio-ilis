# Sheet

The side panel (`shared/ui/Sheet.tsx`, look in `Sheet.css`): a titled panel that slides over the right side of the screen, over `overlay`. The soldier and cadre cards use it. `SheetNav` (`shared/ui/SheetNav.tsx`) is «5 / 119» with ▲ ▼: the previous or next person of the list the card was opened from (also ↑ ↓ PageUp PageDown).

## Parts and sizes

- `title`, `subtitle`, `actions` (e.g. `SheetNav`) and ×; the body under a line.
- Width up to 480 px (`wide` for more); fill `card`, edge `border` at the left, shadow `shadow`. Head and body padding 18/20 px, body gap 18 px.
- On a phone (below `bp-phone`) it comes up from the bottom, up to 88 % of the height.

## States

| State                    | Look                                                                           |
| ------------------------ | ------------------------------------------------------------------------------ |
| Open                     | slides in (`dur-fast`); none with reduced motion                               |
| Close                    | ×, Esc, or a click on `overlay`                                                |
| Focus                    | as its controls                                                                |
| Dirty                    | the Sheet does not ask; a card with an unsaved note asks itself (`DiscardAsk`) |
| Disabled, error, loading | in the content                                                                 |

## When to use

- The details of one person or one item, opened from a list, while the list stays in view behind it.

## When not to use

- A question or a short task: **Dialog**.
- A long task: a page.

## Do and don't

- **Do** put `SheetNav` in the head when the card was opened from a list.
- **Do** keep the most used actions at the top of the body.
- **Don't** open a Sheet from a Sheet: change the content of the open one.

## Found in the code (for the final check)

- Width 480 px, padding 18/20 px, gap 18 px, phone corner 16 px: raw values (the corner is `r-dlg`, written raw).
