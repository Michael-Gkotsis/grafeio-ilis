# PaperDock

The «Το χαρτί» dock (`shared/ui/PaperDock.tsx`, look in `PaperDock.css`): a bar that stays at the bottom of a screen that makes a paper (ΦΡΟΥΡΑ, Εξοδούχοι, ΗΚΑΙ). It names the paper, says its state in words, and holds the buttons that make it. `ExportDock` (`widgets/export`) is this dock with the four export buttons of the app.

## Parts and variants

- `title`: the paper and its day, `t-lg`. `status`: one line, `t-sm`, in `muted-fg` or in the tone (`ok`, `warn`, `bad`). The buttons at the right.
- Fill `card`, edge `border`, sticky at `gap-3` from the bottom of the screen, padding `gap-3`/`gap-4`.

## States

| State                 | Look                                                     |
| --------------------- | -------------------------------------------------------- |
| Paper ready           | `status` in `ok`                                         |
| Paper with gaps       | `status` in `warn`: «Θα βγει με 2 κενές θέσεις»          |
| Paper cannot be made  | `status` in `bad`: say why and what to do                |
| Hover, focus, loading | on the buttons (a busy button while the file is written) |

## When to use

- On every screen whose work ends in a paper: one dock, at the bottom, always in the same place.

## When not to use

- A screen that makes no paper.
- A list of papers of the day: «Τα χαρτιά της μέρας» (Έντυπα).

## Do and don't

- **Do** say what the paper will look like before it is made: «Θα βγει με 2 κενές θέσεις».
- **Do** keep the order of the buttons the same on every screen: «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel», «Υπογραφές».
- **Don't** put actions that do not make the paper in the dock.
