# Button

The button of the app (`shared/ui/Button.tsx`, look in `Button.css`): six variants, a small size, a tip that says why it is grey, and a busy state while its work runs.

## Variants

| Variant                | Look (tokens)                                                 | Use it for                                | Example                         |
| ---------------------- | ------------------------------------------------------------- | ----------------------------------------- | ------------------------------- |
| `default` (main)       | fill `primary`, text `primary-fg`                             | the ONE main action of a screen or dialog | «Αποθήκευση», «Συμπλήρωσε»      |
| `secondary`            | fill `secondary`, text `secondary-fg`, edge `input`           | a second action of the same weight family | «Δες το χαρτί»                  |
| `outline`              | fill `card`, edge `input`; hover fill `hover`, edge `primary` | most actions in rows and cards            | «Άλλαξε», «Βάλε άτομο»          |
| `ghost` (quiet)        | no fill, text `info`; hover fill `hover`                      | cancel, close, a rare action              | «Ακύρωση»                       |
| `destructive` (danger) | fill `card`, edge `bad-line`, text `bad`; hover fill `bad-bg` | delete, empty, take out                   | «Διαγραφή…», «Άδειασε τη μέρα…» |
| `link`                 | no fill, text `info`, underlined                              | an action inside a sentence               | «Δες όλες από 01/12 (4)»        |

## Sizes

- Normal: height `h-ctl` (40 px; compact 32 px), side padding `pad-ctl`, text `t-ctl` weight 600, corner `r-ctl`.
- `sm`: height `h-sm` (34 px; compact 28 px): inside a table row, a chip or a toolbar.
- `icon`: a square button with an icon only; it must have `aria-label`.

## States

| State          | Look                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Default        | as the variant                                                                                                   |
| Hover          | `default` brighter (filter 1.08), `secondary` 0.97; `outline`, `ghost`, `destructive` change fill as above       |
| Focus          | 2 px `ring` outline, 2 px offset (`base.css`, every control)                                                     |
| Active         | the same as hover (no own look)                                                                                  |
| Disabled       | fill `muted`, text `muted-fg`, edge `input` dashed, no shadow; the tip says why («Λείπει: …», `why`)             |
| Busy (loading) | the button is disabled with `aria-busy` while the Promise of `onClick` runs, so a double click cannot save twice |
| Error          | none: a button has no error state. The error goes next to the field or in a toast.                               |

## When to use

- Every action the user starts with a click. A button that opens a dialog ends in «…».
- Words: a verb in the second person, the result in it: «Αποθήκευση σε Excel», «Βάλε άτομο».

## When not to use

- Not to move to another screen: use the side menu or a link.
- Not for an on/off setting: use **Switch**.
- Not for a choice of one from a few: use **Tabs › Segmented**.

## Do and don't

- **Do** keep ONE `default` button per screen or dialog, at the right end of the dialog foot.
- **Don't** put two `default` buttons side by side; make the second one `outline`.
- **Do** give a disabled button a `why`: «Λείπει: ημερομηνία».
- **Don't** hide an action the user cannot do yet; show it disabled with the reason.
- **Do** use `destructive` for an action that removes data, and ask first in a dialog.
- **Don't** use red text on a `default` button to mean danger.

## Found in the code (for the final check)

- The `secondary` hover is a brightness filter, not a token: it can drift from the palette in dark.
- `.xlcard` and `.op__bulk` in `legacy.css` restyle `outline` and `ghost` on the olive surfaces (tokens `bar-btn`, `bar-fg`): a variant that only exists by place. PROPOSED: a named variant `on-bar`.
- The icon size (16 px) and the gap (6 px) are raw values. PROPOSED tokens: `icon-sm` 16px, `gap-1.5` 6px.
