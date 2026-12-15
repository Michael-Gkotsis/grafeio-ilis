# SmallMultiples

One small line chart for each series, all on the SAME y scale (`shared/ui/charts/SmallMultiples.tsx`, look in `MonthMap.css` block `smult`).

## Parts

- `labels`, `series`, `keys`, `unit`, `yMin` / `yMax` (default: the smallest and biggest value of all series), `onPick`.
- Each box: the name, a 2 px line, an 8 px end marker with the last value, the first and last label. Hover on a box gives a crosshair and a tooltip.

## Do and don't

- **Do** use it from three series up, instead of a tangle of lines.
- **Don't** give each box its own scale: the shared scale is the point.
