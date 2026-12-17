# KpiStrip

Counters in one strip (`shared/ui/KpiStrip.tsx`, look in `KpiStrip.css`), and `Strip` (`shared/ui/Strip.tsx`), a row of buttons that scrolls sideways.

## KpiStrip

- Up to four counters (`cells`: `label`, `value`, `tone` 'ok', `tint` 'dyn' | 'ok' | 'warn' | 'bad', `tip`, optional `sub` = a small second line under the number) and an optional wide «check» cell (`check`) that shows the sum in words.
- A cell with `onPick` is a button (`aria-pressed`): it filters the list under it. Without `onPick` it is a plain box.
- Look: one strip with 1 px lines between the cells (`border`), corner 8 px; label 12.5 px 600 `muted-fg`; number 22 px 600, tabular figures; an `ok` number in `ok`.

| State                    | Look                                                 |
| ------------------------ | ---------------------------------------------------- |
| Default                  | fill `card`                                          |
| Hover (button cell)      | fill `hover`                                         |
| Pressed                  | fill `selected`                                      |
| Tinted cell (`tint`)     | the colours of «Ο Λόχος τώρα» on Σήμερα (`bar`, `ok-bg`, `warn-bg`, `bad-bg`); pressed = 3 px inset ring in the text colour |
| Focus                    | 2 px `ring` outline inside the cell                  |
| Disabled, error, loading | none; a wrong sum says so in the check cell in `bad` |

## Strip

- A row of buttons (months, units, chips) that scrolls with the mouse wheel when it does not fit; the hidden edge fades; the pressed button stays in view.
- No look of its own: the buttons are **Button** `sm`.

## When to use

- KpiStrip: the counts of a day at the top of Δύναμη and ΗΚΑΙ, where each count is also a filter.
- Strip: a row of 6+ choices on one line (months of a year, units).

## When not to use

- One number: say it in a sentence.
- 2–5 choices: **Tabs › Segmented**.

## Do and don't

- **Do** make the check cell say the sum in numbers: «119 = 109 + 9 + 1 ✓».
- **Don't** put more than four counters in a strip.
- **Do** keep the order of the counters the same as the paper form.

## Found in the code (for the final check)

- Label 12.5 px, number 22 px, sum 16 px, padding 10/14 px, corner 8 px, gap under it 12 px: raw values.
- The fade of `Strip` uses a 48 px mask in `legacy.css`.
