# Dialog

A window over the screen that asks one thing or holds one task (`shared/ui/Dialog.tsx`, look in `Dialog.css`): title, optional description, body, and a foot with the buttons.

## Variants and sizes

| Size    | Width            | Use it for                                   |
| ------- | ---------------- | -------------------------------------------- |
| default | up to 640 px     | a question, a short form                     |
| `lg`    | up to 860 px     | a form with two columns, a list to pick from |
| `xl`    | up to 1240 px    | a large table or a preview                   |
| `full`  | the whole window | the «Χάρτης…» screens                        |

`role="alertdialog"` for a question that must be answered (the app uses it for the «discard» question). `dirty` makes Esc, × and a click outside ask first: «Όσα έγραψες εδώ δεν έχουν αποθηκευτεί. Αν κλείσεις, χάνονται.» (`DiscardAsk`); the dialog's own «Άκυρο» closes without a question.

## Look

- Fill `card`, corner `r-dlg` (16 px; compact 10 px), shadow `shadow` (elevation level 2), over `overlay`.
- Title `t-xl` 700; description 13 px `muted-fg`; body gap 12 px; foot buttons at the right, line `border` above them.
- On a phone (below `bp-phone`) the dialog comes up from the bottom.

## States

| State                    | Look                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Open                     | fades in and grows a little (`pop`, `dur-fast`); none with reduced motion                                  |
| Focus                    | the element with `data-autofocus`, else the first field or the main button; Esc closes only the top dialog |
| Close                    | ×, Esc, or a click on `overlay` (unless `closeOnOverlay` is false)                                         |
| Dirty                    | closing asks first                                                                                         |
| Disabled, error, loading | in the content: a disabled main button with `why`, an **Alert**, a busy button                             |

## When to use

- A question before an action that is hard to undo: «Άδειασε τη μέρα;».
- A short task that belongs to the current screen: «Νέα υπηρεσία», «Δήλωση κατάστασης».

## When not to use

- A message after an action: **Toast**.
- A long task with many steps that the user returns to: a page (like «Νέο έντυπο»).
- Not a dialog over a dialog, except the «Να φύγω;» question.

## Do and don't

- **Do** write the title as the question or the task: «Άδειασε τη μέρα;», «Νέα υπηρεσία».
- **Do** name the buttons with the result: «Άδειασε τη μέρα» / «Ακύρωση», not «ΟΚ» / «Άκυρο».
- **Do** put the main button last at the right; a removing action is `destructive`.
- **Don't** put an important fact only in the description: it is small and grey.

## Found in the code (for the final check)

- Head padding 18/20/12 px, body 4/20/16 px, foot 12/20 px, body gap 12 px: raw values, not `gap-*` steps.
- The description is 13 px raw (= `t-sm`).
