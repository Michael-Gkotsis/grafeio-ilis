# Badge

A small label that says the state of a thing (`shared/ui/Badge.tsx`, look in `Badge.css`), and `Kbd`, a key cap for keyboard shortcuts.

## Variants (tone)

| Tone      | Look                                    | Means                      |
| --------- | --------------------------------------- | -------------------------- |
| none      | `muted-fg` on `muted`                   | a neutral fact: «Πρόχειρο» |
| `ok`      | `ok` on `ok-bg`                         | done, complete: «✓ Πλήρης» |
| `warn`    | `warn` on `warn-bg`                     | look at this: «⚠ 2 κενές»  |
| `bad`     | `bad` on `bad-bg`                       | wrong or missing: «ΚΕΝΗ»   |
| `info`    | `info` on `info-bg`                     | information: «Νέα»         |
| `ey`      | `ey` on `ey-bg` (violet)                | the status Ε.Υ.            |
| `dn`      | `dn` on `dn-bg` (teal)                  | the status ΔΝ              |
| `outline` | `muted-fg`, edge `border`, no fill      | a quiet tag on a busy row  |
| `note`    | `muted-fg`, dashed `border`, weight 500 | a remark: «παλιό»          |

## Size

One size: height `chip-h` (22 px), text 12 px 700, side padding 8 px, corner 6 px.

## States

A badge shows a state; it has none of its own (no hover, focus, disabled). A badge is never a button: a clickable chip is a **Button** `sm`.

## When to use

- Next to a name or a title, to say its state in one or two words.
- Statuses with their own colour (Ε.Υ., ΔΝ) wherever the status is shown.

## When not to use

- A sentence: **Alert**.
- A count that the user must act on: a badge on a tab is fine, but say the action in the banner too.

## Do and don't

- **Do** put a mark or a word with the colour (✓, ⚠, «ΚΕΝΗ»): colour alone does not reach every eye or every old screen.
- **Don't** use `bad` for a normal state; red means wrong or missing.
- **Do** keep badge words in capitals only when the office writes them so («ΚΕΝΗ», «ΔΝ»).

## Found in the code (for the final check)

- Text 12 px (= `t-xs`), corner 6 px, padding 8 px: raw values in the CSS.
