# LineChart

Lines over day labels (`shared/ui/charts/LineChart.tsx`).

## Parts

- `labels`, `series`, `keys`, `unit` (written after a value, «%»), `yMin` / `yMax` (a line may start above 0; one axis only), `reference` (dashed line with a label), `onPick`.
- 2 px lines, 8 px end markers with a 2 px ring, x ticks every 7th label, the name and last value at each line end (pushed apart so they never touch), a legend for two or more lines.
- Hover or the arrow keys on the plot: a crosshair, a marker per series and a tooltip with every value of the day. A gap (null) lifts the pen; it is never drawn as zero.
- `later` (`from`, `mark`) draws the days after `from` lighter and marks that day («σήμερα»); `lone` shows a point with a gap on both sides as a dot; `format` writes the numbers; `bare` and `ariaLabel` as in **BarList**.

- `plainEnds` writes only the value at each line end, without the name, when the legend names the lines.

## Do and don't

- **Do** pass `keys` so a colour stays with its series.
- **Don't** draw more than four lines: use **SmallMultiples**.
