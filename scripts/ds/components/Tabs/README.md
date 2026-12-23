# Tabs

Two ways to pick one of a few (`shared/ui/Tabs.tsx`, look in `Tabs.css`): `Tabs` change the part of a screen that shows; `Segmented` changes a value.

## Variants and sizes

| Variant           | Look                                                                                                           | Use it for                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `Tabs`            | words on a line; the chosen one in `foreground` 700 with a 2 px `primary` line under it; others `muted-fg` 600 | the parts of one screen: «Θέσεις», «Έλεγχος υπηρεσιών», «Ποιος κάνει τι» |
| `Segmented`       | a row of small buttons (`card`, edge `input`); the chosen one fill `selected`, edge `primary`, 700             | a value with 2–5 choices: «Με λόγια / Πίνακας»                           |
| `Segmented small` | height 28 px (or `h-ctl` if smaller)                                                                           | inside a toolbar or a card head                                          |

A tab label may carry a count: «Θέσεις (20)».

## States

| State                    | Look                                                               |
| ------------------------ | ------------------------------------------------------------------ |
| Default                  | as above                                                           |
| Hover                    | tab text `foreground`                                              |
| Focus                    | 2 px `ring` outline (`base.css`)                                   |
| Chosen                   | `aria-selected` (Tabs) / `aria-pressed` (Segmented), look as above |
| Disabled (`Segmented` only) | dashed edge, words `muted-fg` (`off` of an item); say why beside it |
| Error, loading           | none: a tab that cannot be used is hidden («Οθόνες και καρτέλες»)  |

## When to use

- `Tabs`: 2 to 6 parts of one screen that the user moves between.
- `Segmented`: 2 to 5 choices that the user should see at once.

## When not to use

- More than 6 parts: a menu or a second screen.
- On/off: **Switch**.
- A long or changing list: **Select**.

## Do and don't

- **Do** put the most used tab first: it opens first.
- **Don't** use Tabs to step through a task (step 1, 2, 3): use the step line of the task.
- **Do** keep tab words to one or two words.

## Found in the code (for the final check)

- Tab padding 10/14/12 px, segmented corner 6 px, padding 10 px, small height 28 px: raw values.
- The type of `Tabs` props is named `SwitchProps` in the code: the same word as the **Switch** component. PROPOSED rename: `TabsProps` (code only, no look change).
