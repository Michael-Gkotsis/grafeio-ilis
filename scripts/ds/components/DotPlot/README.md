# DotPlot

Two dots for each row joined by a line: before and now (`shared/ui/charts/DotPlot.tsx`; the axis is `model/dots.ts`).

## Parts

- `rows` (`{ key, label, before, now }`), `beforeName`, `nowName`, `beforeKey`, `nowKey`, `near`, `unit`, `onPick`.
- The now dot is `chart-1`, the before dot `chart-2`; a 3 px line joins them. Each dot has a round hit area of 12 px.
- The axis starts at 0. With `near` it starts a little under the smallest value; its first number then says «από 80%» and a note says it again.

## Do and don't

- **Do** use it for two moments of many names (two months, two periods).
- **Don't** start the axis near the values by default: a small move would look big.
