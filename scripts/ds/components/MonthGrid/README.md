# MonthGrid

The month grid (`shared/ui/MonthGrid.tsx`, look in `legacy.css`): rows × the days of one month, with weekend and holiday shading. The user picks a range of days inside ONE row (drag, or click and Shift+click), and the menu the screen gives opens next to it. Used by «Στελέχη › Πρόγραμμα αδειών», «Υπηρεσίες στελεχών» and «Στρατιώτες › Ημερολόγιο μήνα».

## Parts

- `days`: number, weekday, weekend, holiday name (the tip of the day head). `rows`: a head (the person), one cell per day (`text`, `cls`, `tip`, `mark`), and tail columns (`tailLabel`, totals).
- `menu(sel, close)`: what to do with the picked days. With `dock` the menu is a bar stuck to the bottom of the screen (`.mg-dock`) in place of a floating menu. With no `menu` (a read-only office) the days cannot be picked.
- `onPick(row, day)`: a plain click on one cell.
- `focus` (day index, optional): when the grid opens, or the value changes, it scrolls so that this day is next to the name column. «Υπηρεσίες στελεχών» passes the Monday of the week of today.
- Shift+click makes a range from the last picked day of the same row, also after the menu closed.

## Look

- Weekend columns `grid-we`, holiday columns `grid-hol`, picked days `grid-sel`, an exemption `grid-apal`. Cell codes are short words («Α», «Υ»); their colours come from the screen's classes (`cls`).

## States

| State                    | Look                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Default                  | the cells as the screen draws them                                                                                  |
| Hover                    | the name of the row underlines; menu rows get fill `hover`                                                          |
| Picking                  | the picked range in `grid-sel`                                                                                      |
| Focus                    | the name of the row: 2 px `ring` outline; menu rows: fill `hover`                                                   |
| Warning                  | a small `wr-line` corner on a cell that breaks a rule; a dashed `warn-line` edge on a cell the app filled by itself |
| Disabled, error, loading | none on the grid; a cell that cannot change says why in its tip                                                     |

## When to use

- A plan over a month for many people: leaves, cadre duties, the month calendar.

## When not to use

- One day: the screen of that day (**DateBar**).
- One person over many months: a list.

## Do and don't

- **Do** use the same cell codes as the paper forms («Α», «Υ», «ΝΟΣ»).
- **Do** say the total of each row in a tail column.
- **Don't** colour a cell without a code in it: colour alone does not print.

## Found in the code (for the final check)

- The CSS of the grid is still in `legacy.css` (not next to the component, as the repo rules ask).
- `grid-sel` (`p-azure-600`) is a blue that is not in the blue ramp of the palette.
