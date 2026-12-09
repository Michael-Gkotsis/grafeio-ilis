# VirtualList

A long list that draws only the rows the user can see (`shared/ui/VirtualList.tsx`): about 20 rows are in the page, however many items there are. This keeps the old Atom PCs fast on the Δυναμολόγιο and the Ιστορικό.

## Parts

- `items`, `rowHeight` (px, the same for every row), `height` (px of the box), `renderRow(item, index, style)`: the row MUST use the given `style` (its place).
- Optional: `head` + `headHeight` (a sticky header row), `minWidth` (side scroll for wide tables), `resetKey` (back to the top when the list changes), `scrollRef`.

## Look and states

No look of its own: the rows are the screen's rows (`h-row` high in a table). No states of its own.

## When to use

- Any list that can pass about 100 rows: people, history, weapons.

## When not to use

- A short list (a dialog's choices): a plain list is simpler.
- Rows of different heights: it needs one row height.

## Do and don't

- **Do** pass `rowHeight` equal to the real row height (`h-row`), in both densities.
- **Do** keep the search and the filters above the list, not inside it.
- **Don't** put a row's open details inside the list: open a **Sheet**.

## Found in the code (for the final check)

- The row height is passed in px by each screen; with «Συμπαγής» the screen must pass the compact height itself.
