# Input

The text field: the class `.ui-input` on an `<input>` (look in `ChoiceField.css`). There is no React component of its own; the fields **Fields**, **Select**, **Combo** and **ChoiceField** use the same class, so they look the same.

## Variants and sizes

- One variant. Height `h-ctl` (40 px; compact 32 px), text `t-sm`, fill `card`, edge `input`, corner 6 px (see Found).
- `.ui-input--static`: a value the user cannot change here, shown as a field (fill `muted`, text `muted-fg`).
- Width: 100 % of its box. A screen sets a narrower width in its own CSS (an ΑΣΜ, a time).

## States

| State           | Look                                                                                                                                                                                                                          |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Default         | fill `card`, edge `input`                                                                                                                                                                                                     |
| Hover           | edge `muted-fg`                                                                                                                                                                                                               |
| Focus           | edge `ring` + a 3 px halo `ring-soft` (the field has no outline; the halo is its focus ring)                                                                                                                                  |
| Active (typing) | the same as focus                                                                                                                                                                                                             |
| Disabled        | fill `muted`, text `muted-fg`, edge dashed                                                                                                                                                                                    |
| Read-only       | `.ui-input--static`, as disabled but with a solid edge                                                                                                                                                                        |
| Error           | **missing in the app**: only the «Χάρτης…» screen has one (`.hkmap .ui-input[aria-invalid="true"]`: edge `bad`). PROPOSED: the same rule for every field, edge `bad-line`, and the reason in a line under the field in `bad`. |
| Loading         | none: a field does not load.                                                                                                                                                                                                  |

## When to use

- Free text the app cannot offer as a list: a name, a phone, a note.
- Put a label above it (or next to it in a row) in `t-sm` 600. A field without a visible label needs `aria-label`.

## When not to use

- A value from a known list: use **Select** (few, fixed) or **Combo** (many, or typed).
- A date, a time, a month: use **Fields**.
- Yes/no: use **Switch**.

## Do and don't

- **Do** write the example value in the format the app wants: «dd/mm/yyyy», «6900123456».
- **Don't** use the placeholder as the label: it goes away when the user types.
- **Do** say what is wrong in words under the field: «Ο ΑΣΜ έχει 6 ψηφία».
- **Don't** show an error before the user leaves the field.

## Found in the code (for the final check)

- Corner 6 px and side padding 10 px are raw values, not `r-ctl` (9 px) and a `gap-*` step: fields are rounder in the compact density than buttons. PROPOSED: `r-field` 6px, or use `r-ctl`.
- The text is `t-sm` (13 px) while a button is `t-ctl` (14 px).
- About 10 screen rules in `legacy.css` change the height of `.ui-input` (26–48 px). PROPOSED: a size `sm` like the button.
