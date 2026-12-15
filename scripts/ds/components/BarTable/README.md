# BarTable

A table whose number column has an inline bar (`shared/ui/charts/BarTable.tsx`, look in `BarTable.css`), plus an optional status cell.

## Parts

- `rows` (`key`, `name`, `value`, `status` `{ tone, text }`), `head`, `onPick` (the name becomes a button).
- The bar length is `value / biggest` through the CSS variable `--w`; the bar is `chart-1`, 4 px rounded on the right.
- The status cell always starts with ✓ (ok) or ⚠ (warn, bad): «✓ 15/12», «⚠ 05/12».

## Do and don't

- **Do** use it when the exact number matters and the bar only helps the eye. **Don't** colour the bar by status.
