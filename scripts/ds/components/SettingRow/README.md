# SettingRow

A row of a setup page (`shared/ui/SettingRow.tsx`, look in `SettingRow.css`): the name, one sentence, «Τώρα: …» and the one button that opens or changes it. `SettingList` holds the rows; `BackLine` is the line «‹ Ρυθμίσεις › Υπηρεσίες › Αργίες» over a page that a row opened (UX v2 rule R12: each setting shows its value, so the user reads the setup with no click).

## Parts

- `title` (bold), `text` (one sentence, `muted-fg`), `now` (the current value, `foreground` 600), the button (`action`, default «Άνοιξε ›»), or `children` in place of the button (a **Switch**).
- `SettingList`: fill `card`, edge `border`, corner `radius-lg`; a line between rows; row padding `gap-3`/`gap-4`.
- `BackLine`: the steps as quiet buttons in `primary`, the last step bold in `foreground`.

## States

| State                    | Look                                                         |
| ------------------------ | ------------------------------------------------------------ |
| Default                  | as above                                                     |
| Hover                    | on the button; a `BackLine` step gets fill `hover`           |
| Focus                    | 2 px `ring` outline on the button or the step                |
| Disabled, error, loading | none on the row; say a problem in `now` («Δεν έχει οριστεί») |

## When to use

- Every setting in Ρυθμίσεις: the user reads the setup like a list of sentences.

## When not to use

- A form with several fields that are saved together: a **Card** with the fields and «Αποθήκευση».
- A setting of one screen: the **MoreMenu** of that screen.

## Do and don't

- **Do** write `now` as the value in words: «14 επίσημες, 2 δικές μας», not «16».
- **Do** use a **Switch** in place of the button for on/off.
- **Don't** put two buttons in one row; open a page for more.

## Found in the code (for the final check)

- `BackLine` step padding 4/6 px and corner 6 px: raw values.
