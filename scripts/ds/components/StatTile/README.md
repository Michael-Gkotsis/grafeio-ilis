# StatTile

A tile with a label, one big number, a change line and a tiny sparkline (`shared/ui/charts/StatTile.tsx`, look in `StatTile.css`). The number is the main thing; the sparkline is context.

## Parts

- `label`, `value` (text, already in Greek style: «93%», «5,3»), `change` («+6 από την περασμένη εβδομάδα»), `note`, `spark` (2+ numbers, oldest first), `sparkZero` (boolean, default false: the line runs from 0 up to the biggest value instead of from the smallest value; use it for counts, so a small change does not look big).
- `status` `{ tone: 'ok' | 'warn' | 'bad' }`: the change line gets ✓ (ok) or ⚠ and the colour of the tone. Colour alone never says good or bad.

## Look

- Card fill, 1 px `border`, corner `r-card`; label 12 px `muted-fg`; number 28 px 650, tabular figures, `foreground`; sparkline 2 px `chart-quiet` with one 8 px end marker in `chart-1` and a 2 px ring in the card colour.

## When to use

- The top of an «Αναλύσεις» page: 3 to 4 tiles in a row.

## When not to use

- A count that is also a filter: **KpiStrip**.

## Do and don't

- **Do** give a status only when the number has a target.
- **Don't** colour the big number.
