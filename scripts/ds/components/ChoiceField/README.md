# ChoiceField

A labelled list that also takes a value typed by hand (`shared/ui/ChoiceField.tsx`): **Select** with the known options and a last entry «Άλλο (γράψε το)…» that opens a text field. Used for rank, weapon, Ο/Σ.

## Parts

- Label above (`field__label`), the list (`ui-input`), and, after «Άλλο…», a text field and an optional help line (`field__help`, `otherHelp`).
- `otherLabel` changes the words of the last entry.
- `groups` (optional): the same options under headings, e.g. the cadre ranks (Αξιωματικοί, Με επιλογή…). One value stands in one group only.
- `tip` (optional id from `shared/lib/fieldTips.ts`, PE.5): the label gets a «?» (when «Βοήθεια στα πεδία» is «Με «?»») and a short tip on hover or on F1 in the field; Esc closes it.

## States

As **Select** and **Input**. The help line is `muted-fg`. Error and loading: none (error PROPOSED in Input).

## When to use

- A value is almost always one of a short known list, but sometimes not: a rank of another branch, a new weapon type.

## When not to use

- The value must be one of the list: **Select**.
- Many possible values, typed often: **Combo**.

## Do and don't

- **Do** say in `otherHelp` what happens to a typed value (it is not kept for next time).
- **Don't** use it for a value that other data depends on (a seat code, a duty).
- **Do** keep the label short and above the field: «Βαθμός».
