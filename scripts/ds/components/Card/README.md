# Card

A box that holds one subject of a screen (`shared/ui/Card.tsx`, look in `Card.css`): a title line with actions at the right, then the body.

## Variants

| Variant      | Props                                                    | Use it for                                                                                                               |
| ------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Plain        | `title`, `children`                                      | one subject: «Οι δουλειές της μέρας»                                                                                     |
| With actions | `actions` (buttons or a badge at the right of the title) | the actions that act on the whole card                                                                                   |
| Foldable     | `open`, `onToggle`, `summary`                            | a long list the user opens when needed (Υπηρεσίες): the title is a button with an arrow, the closed card shows `summary` |
| Flush        | `flush`                                                  | a table or a list that touches the edges (no body padding)                                                               |

## Look and sizes

- Fill `card`, edge 1 px `border`, corner `r-card` (13 px; compact 8 px), shadow `shadow-sm` (elevation level 1).
- Title: `t-card` 700 in `h2` colour. Head padding from `gap-2`/`gap-4`, body padding `gap-3`. Summary 13 px `muted-fg`.

## States

| State                    | Look                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| Default                  | as above                                                                      |
| Hover                    | none on the card; the title of a foldable card underlines                     |
| Focus                    | the title button of a foldable card: 2 px `ring` outline                      |
| Open / closed            | the arrow turns 90° in `dur-fast`                                             |
| Disabled, error, loading | none on the card; the content shows them (an **Alert** inside, a busy button) |

## When to use

- To group the parts of one subject on a screen, so the user sees where a subject starts and ends.

## When not to use

- Not a card inside a card: use a heading or a band inside the body.
- Not for a message: **Alert**, **Toast** or the next-step banner.
- Not to make a click target: a card is not a button.

## Do and don't

- **Do** give every card a title of a few words that names its subject.
- **Don't** put the main action of the screen in a card head; it goes in the screen's dock or header.
- **Do** keep cards on the `background`, with `gap-4` between them.

## Found in the code (for the final check)

- The head gap is 10 px and the head padding uses `calc(var(--gap-2) + 5px)`: values between the spacing steps.
- The summary is 13 px raw (= `t-sm`).
