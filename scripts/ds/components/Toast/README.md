# Toast

A short message after an action, at the top left of the screen, next to the side menu (`shared/ui/Toast.tsx`, look in `Toast.css`). Screens call `useToast()`; `ToastProvider` keeps at most 3 (`TOAST_MAX`).

## Variants (tone)

| Tone   | Mark           | Stripe      | Closes by itself             | Use it for                                         |
| ------ | -------------- | ----------- | ---------------------------- | -------------------------------------------------- |
| `ok`   | ✓ on `ok-bg`   | `ok`        | after 6 s, 10 s with buttons | an action is done: «Αποθηκεύτηκε», «Συμπληρώθηκε»  |
| `warn` | ! on `warn-bg` | `warn-line` | no                           | done, but the user must look: «Χωρίς άλλη επιλογή» |
| `bad`  | ✕ on `bad-bg`  | `bad-line`  | no (`role="alert"`)          | not done, and why                                  |

## Parts

- `title` (15 px 700) and/or `text`; `items` = a list on `warn-bg` (the «Χωρίς άλλη επιλογή» names); `actions` = small buttons («Αναίρεση»); × closes it.
- Fill `card`, edge `border`, a 5 px stripe at the left in the tone, corner 10 px, shadow `shadow`.
- A bar at the bottom shows the time left; pointing at the toast or focusing it stops the time.
- A menu or list that is open (`MoreMenu`, the office switch, a drop list) draws above the toasts, so a toast never hides the menu.

## States

| State                    | Look                                             |
| ------------------------ | ------------------------------------------------ |
| Enter                    | slides in (`dur-fast`); none with reduced motion |
| Hover / focus            | the timer stops; × gets an `input` edge          |
| More than 3              | the oldest `ok` toast leaves first               |
| Disabled, error, loading | none: a toast reports, it does not wait          |

## When to use

- To confirm an action the user just did, in a few words, with «Αναίρεση» when it can be undone.
- To report a result that needs a look (`warn`) or a failure (`bad`).

## When not to use

- A question: **Dialog**.
- A state that stays (an empty seat, a missing setting): the next-step banner or an **Alert** on the screen.
- A message the user must read before going on: **Dialog**.

## Do and don't

- **Do** say the result and the place: «Αποθηκεύτηκε σε Excel: ΦΡΟΥΡΑ 08-12.xlsx».
- **Do** say in a `bad` toast what the user can do: «Κλείσ’ το και ξαναδοκίμασε.».
- **Don't** show a `ok` toast for something the screen already shows clearly.
- **Don't** put more than one or two buttons in a toast.

## Found in the code (for the final check)

- Corner 10 px, title 15 px, icon 24 px, padding 11/8/11/13 px: raw values. PROPOSED: `r-pop` (with Select's list).
- The toast stack sits at `side-w + 16px`; with the rail it moves (`rail-w`).
