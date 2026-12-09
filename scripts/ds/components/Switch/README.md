# Switch

An on/off control (`shared/ui/Switch.tsx`, look in `Switch.css`): a native checkbox drawn as a track with a knob, and its words next to it.

## Variants and sizes

- One variant, one size: track 40 × 22 px, knob 16 px (raw values, see Found). Words in the body text, `gap-2` from the track.
- `label` is the accessible name; `children` are the visible words (usually the same). `tip` is a hover text.

## States

| State          | Look                                                                |
| -------------- | ------------------------------------------------------------------- |
| Off            | track `input`, knob `card`                                          |
| On             | track `primary`, knob `primary-fg`, knob at the right               |
| Hover          | none of its own (pointer cursor)                                    |
| Focus          | 2 px `ring` outline, 2 px offset                                    |
| Active         | the knob moves in `dur-fast` (120 ms; none with reduced motion)     |
| Disabled       | opacity 0.55, not-allowed cursor                                    |
| Error, loading | none: a switch takes effect at once or with the form's «Αποθήκευση» |

## When to use

- A setting that is on or off and says so in a few words: «Αυτόματοι εξοδούχοι», «Ισχύει / Δεν ισχύει για εμάς», «Καμία υπηρεσία».

## When not to use

- An action («Άδειασε»): **Button**.
- Two named choices that are not on/off («Με λόγια / Πίνακας»): **Tabs › Segmented**.
- A choice inside a list of many rows that is ticked for a later action: a checkbox.

## Do and don't

- **Do** name the thing that is on, not the action: «Αυτόματοι εξοδούχοι», not «Άνοιξε τους αυτόματους».
- **Don't** use a switch that needs «Αποθήκευση» in a place where other switches take effect at once.
- **Do** say in a tip why a switch is disabled.

## Found in the code (for the final check)

- Track 40 × 22 px, knob 16 px, corner 11 px: raw values. PROPOSED tokens: `switch-w` 40px, `switch-h` 22px.
- Disabled is opacity 0.55, as in Select (not the dashed look of Button and Input).
