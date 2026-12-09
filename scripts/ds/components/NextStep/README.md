# NextStep

The next-step banner (`shared/ui/NextStep.tsx`, look in `NextStep.css`): what the screen needs now, in one sentence, with the one button for it. Part of the three daily-screen parts of UX v2 (with **DateBar** and **PaperDock**).

## Variants (tone)

| Tone             | Fill / edge / sign            | Use it for                                                 |
| ---------------- | ----------------------------- | ---------------------------------------------------------- |
| `warn` (default) | `warn-bg` / `warn` / `warn`   | work is open: «Λείπουν 20 θέσεις»                          |
| `bad`            | `bad-bg` / `bad-line` / `bad` | the screen cannot do its job: «Δεν βρέθηκε το Δυναμολόγιο» |
| `info`           | `info-bg` / `info` / `info`   | a fact about what will happen                              |
| `ok`             | `ok-bg` / `ok` / `ok`         | nothing is open: «Η μέρα είναι πλήρης»                     |

## Parts and sizes

- A round sign (32 px, the tone colour with the fill colour on it), the title (`t-lg` 700), an optional line under it (`t-sm` `muted-fg`), the buttons at the right (`actions`), and an optional list under all (`details`).
- Padding `gap-3`/`gap-4`, corner `radius-lg`, edge 1 px in the tone.

## States

The banner changes with the screen; it has no hover, focus, disabled or loading state of its own. Its buttons have theirs.

## When to use

- At the top of a daily screen, ONE banner that says the most urgent open job and has the button that does it.

## When not to use

- A fact about one card or field: **Alert**.
- A result of an action: **Toast**.
- Two jobs at once: say the first; the others go in `details` or wait.

## Do and don't

- **Do** write the title as the state in words: «Λείπουν 20 θέσεις για τη Τρίτη».
- **Do** give the main button the `default` variant, the second `outline`.
- **Don't** show the banner with `ok` and buttons: when nothing is open, say so and stop.
- **Don't** put two banners on one screen.

## Found in the code (for the final check)

- The sign is 32 px (raw value).
- The title is `t-lg` 700, the same as a section title: the banner and a card head look alike in weight.
