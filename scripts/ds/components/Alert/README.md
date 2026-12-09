# Alert

A line of text in a coloured box that stays on the screen (`shared/ui/Alert.tsx`, look in `Alert.css`).

## Variants (tone)

| Tone   | Look                        | Use it for                               |
| ------ | --------------------------- | ---------------------------------------- |
| none   | `muted` fill, `border` edge | a fact the user should know here         |
| `info` | `info-bg` fill              | information about what will happen       |
| `warn` | `warn-bg` fill              | something to check before going on       |
| `bad`  | `bad-bg` fill               | something wrong that stops the work here |

The text keeps the `foreground` colour on every fill (7:1 or more), at 13 px (`t-sm`). Padding 7/12 px, corner 6 px, gap 8 px.

## States

An alert has no hover, focus, disabled or loading state. A link or a small **Button** inside it may act («Όρισε το Δυναμολόγιο»).

## When to use

- Inside a card, a dialog or a form: a fact about THIS place that stays while it is true.

## When not to use

- The main next step of a screen: the next-step banner (`NextStep`, stage 3).
- A result of an action: **Toast**.
- A question: **Dialog**.

## Do and don't

- **Do** start a `warn` or `bad` alert with ⚠ or ✕, so the meaning does not hang on colour.
- **Do** say what to do: «Όρισε το Δυναμολόγιο».
- **Don't** stack more than two alerts; join them into one list.
- **Don't** use `bad` for a warning: red means the work cannot go on.

## Found in the code (for the final check)

- Padding 7/12 px, corner 6 px, gap 8 px: raw values. There is no `ok` tone, while **Badge** and **Toast** have one.
