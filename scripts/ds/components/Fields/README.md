# Fields

The date and time fields: `DateField`, `TimeField`, `MonthField`, `RangeField`, `DateRangeField` (`shared/ui`). They are **Input** + a list (they are built on **Combo** and **Select**), so they share the look, the sizes and the states of Input; the list adds an active option (`secondary`) and a mark on the chosen one (3 px `primary` at the left).

## The five fields

| Field            | Value                                      | The list offers                                              | Use it for                 |
| ---------------- | ------------------------------------------ | ------------------------------------------------------------ | -------------------------- |
| `DateField`      | `yyyy-mm-dd` in code, shown **dd/mm/yyyy** | today, tomorrow, the next days with weekday and holiday name | one day                    |
| `TimeField`      | `HH:MM`                                    | the usual hours of the unit (duty change, ΗΚΑΙ time, now)    | one hour                   |
| `MonthField`     | `yyyy-mm`                                  | the last 12 and the next 3 months, in Greek                  | one month (reports, plans) |
| `RangeField`     | `HH:MM - HH:MM`                            | the usual shifts                                             | the hours of a duty        |
| `DateRangeField` | two days                                   | a start and an end                                           | a leave, a period          |

The user can also type the value. `DateField` with `clearable` can give an empty value back; `min` and `max` limit the days.

## States

As **Input**: default, hover (`muted-fg` edge), focus and open (`ring` edge + `ring-soft` halo), disabled (opacity 0.55). Error: missing, as in Input (PROPOSED there). Loading: none.

## When to use

- Always for a date, an hour, a month or a span. Never a plain **Input** for them: the field checks the value and shows the format the office uses.

## When not to use

- A day on a month grid: use the month grid of the screen.
- A date the user cannot change: a `.ui-input--static`, or plain text.

## Do and don't

- **Do** show dates as dd/mm/yyyy, with the weekday where the day matters («Τρί 08/12»).
- **Don't** ask for a date and an hour in one field: use two fields.
- **Do** put the usual answer first in the list (today, the duty change).
- **Don't** use two separate `DateField`s for a span: use `DateRangeField`.
- **Tips (PE.5):** `TimeField` takes `tip`, `DateRangeField` takes `fromTip` / `toTip` (ids from `shared/lib/fieldTips.ts`); the label shows «?» and the tip on hover or F1.

## Found in the code (for the final check)

- The disabled look of a list field is opacity 0.55 (`.ui-dd:disabled`), while **Input** uses `muted` fill and a dashed edge: two disabled looks.
- The list (`.ui-dd__pop`) has a corner of 8 px and text 14 px: raw values. PROPOSED: `r-pop` 8px.
