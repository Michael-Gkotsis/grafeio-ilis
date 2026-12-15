# MonthMap

A month as weeks × weekdays, Monday first («Δε Τρ Τε Πε Πα Σα Κυ»), `shared/ui/charts/MonthMap.tsx`.

## Parts

- `year`, `month`, `values` (one per day, null = no data), `unit`, `onPick` (click on a day; `index` = day − 1).
- Colour: five sequential steps `chart-seq-1`…`5` (olive, light to dark; reversed in the dark theme), the day number on each step in `chart-fg-lo` or `chart-fg-hi`. A day with no data is an empty outlined box. The legend says «λιγότερες … περισσότερες».

## Do and don't

- **Do** use it for «more or less». **Don't** read it as good or bad: it never uses red or green.
