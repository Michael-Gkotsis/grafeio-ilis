# ColumnChart

Columns by category, stacked (default) or side by side (`shared/ui/charts/ColumnChart.tsx`).

## Parts

- `categories`, `series` (`{ key, name, values }`), `keys` (ALL keys in their fixed order: the colour of a series is its place there), `stacked`, `percent` (100% stacks: every column is 100% of its own total, the axis says «%» and the note «Ποσοστά, όχι άτομα»; the tooltip says the share AND the number), `unit`, `onPick`.
- Colours: `chart-1` to `chart-4` in that order; a 5th and later series fold into one grey-quiet «Άλλα». Legend for two or more series. The total sits on top of a stack.
- Marks: 24 px columns, 4 px rounded top anchored to the baseline, a 2 px gap of card colour between stacked fills, one y axis from 0 with `chart-grid` lines.
- `format` writes the numbers; `pickSegments` presses one part of a stack and `canPick` says which parts have a press; `bare` and `ariaLabel` as in **BarList**.

- `colWidth` widens the columns (default 24), `fit` writes a value only where it has room (side by side columns then get theirs), `axisUnit` follows each number of the y axis («%»).
- `wrapLetter` (the width of one letter, px) keeps each name under its column: it wraps on up to three lines, then is cut with «…» and the full name is in the tip.

## Do and don't

- **Do** pass `keys` when a filter can remove a series.
- **Don't** put two units on one axis.
