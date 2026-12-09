# Select

The app's own drop-down list (`shared/ui/Select.tsx`, look in `Select.css`): a button that opens a list of fixed choices. It replaces the native `<select>`: the list follows the theme and can search.

## Variants and sizes

- `ui-select` (default): a compact chooser in a toolbar or a filter row. Height `h-ctl`, text 13 px, corner 6 px.
- `className="ui-input"`: the same list drawn as a form field (full width, the look of **Input**). Use it inside a form.
- Groups: `<optgroup label>` gives a group title in the list (11 px capitals, `muted-fg`).
- `search`: a search field at the top of the list; on by itself from 10 choices.

## States

| State                               | Look                                            |
| ----------------------------------- | ----------------------------------------------- |
| Default                             | fill `card`, edge `input`                       |
| Hover                               | edge `muted-fg`                                 |
| Focus and open                      | edge `ring` + halo `ring-soft`; the arrow turns |
| Active option (keyboard or pointer) | fill `secondary`, text `secondary-fg`           |
| Chosen option                       | weight 600 + a 3 px `primary` mark at the left  |
| Option that cannot be chosen        | `muted-fg`, opacity 0.6                         |
| Disabled                            | opacity 0.55                                    |
| Error, loading                      | none (see Input: error PROPOSED)                |

## When to use

- One choice from a fixed list of up to about 15: a room, a duty, a sort order, a filter.

## When not to use

- 2 to 4 choices that the user should see at once: **Tabs › Segmented**.
- A long list or a value the user may type (names, ranks): **Combo**.
- A list with a free «Άλλο…» answer: **ChoiceField**.

## Do and don't

- **Do** start with the usual answer selected.
- **Don't** use an empty first option as a label: put the label next to the list.
- **Do** group long lists with `optgroup`.
- **Don't** put an action in a list («Διαγραφή»): a list chooses, a button acts.

## Found in the code (for the final check)

- Corner 6 px, side padding 8 px and text 13 px are raw values (see Input).
- The disabled look is opacity, not the `muted` fill of Input (see Fields).
