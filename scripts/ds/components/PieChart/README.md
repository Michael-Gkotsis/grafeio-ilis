# PieChart

A pie of 2 to 5 parts of ONE total (`shared/ui/charts/PieChart.tsx`; the arcs are `model/pie.ts`).

## Parts

- `parts` (`{ key, label, value }`), `unit`, `onPick`.
- Slices from 12 o'clock, clockwise, in the order of the parts: `chart-1` to `chart-4`, then the quiet colour for a 5th part. A 2 px edge of card colour keeps neighbours apart.
- The name and the percent are written next to each slice (`Όπλο 70%`), never only in a tooltip. The «Πίνακας» switch shows value and percent.

- A part may carry its own colour (`slot`, 1 to 4) and be without a press (`press: false`).
- `radius` (default 76), `format` (how the value is written), `bare` (no card, no «Πίνακας» switch) and `ariaLabel`, as in **BarList**.

## Do and don't

- **Do** use it only when the parts add up to one whole and there are 2 to 5 of them (the screen says why a pie does not fit: «εδώ 8»).
- **Don't** give it a negative or zero part, or a mean or a share: a mean has no total.
