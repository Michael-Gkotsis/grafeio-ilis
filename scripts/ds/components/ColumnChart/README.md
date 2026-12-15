# ColumnChart

Columns by category, stacked (default) or side by side (`shared/ui/charts/ColumnChart.tsx`).

## Parts

- `categories`, `series` (`{ key, name, values }`), `keys` (ALL keys in their fixed order: the colour of a series is its place there), `stacked`, `unit`, `onPick`.
- Colours: `chart-1` to `chart-4` in that order; a 5th and later series fold into one grey-quiet «Άλλα». Legend for two or more series. The total sits on top of a stack.
- Marks: 24 px columns, 4 px rounded top anchored to the baseline, a 2 px gap of card colour between stacked fills, one y axis from 0 with `chart-grid` lines.

## Do and don't

- **Do** pass `keys` when a filter can remove a series.
- **Don't** put two units on one axis.
