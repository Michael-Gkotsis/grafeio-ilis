# Combo

A text field with suggestions under it (`shared/ui/Combo.tsx`). The user can write anything; the list shows the options that match what is written. The date, time and hour-range fields (**Fields**) are built on it.

## Variants and sizes

- One variant: give it `className="ui-input"` so it has the look, size and states of **Input**.
- Options: plain strings, or `{ value, label, group }` for a group title in the list.

## States

| State                            | Look                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| Default, hover, focus, disabled  | as **Input**                                                                              |
| Open                             | the list under the field, as in **Select**; it shows only the options that match the text |
| Active option                    | fill `secondary`, text `secondary-fg`                                                     |
| Typed text that is not an option | accepted as it is                                                                         |
| Error, loading                   | none (error PROPOSED in Input)                                                            |

## When to use

- The usual answers are known, but the user may need another one: «Ποιος τιμώρησε», a place, an hour.

## When not to use

- The value MUST be one of the list: **Select** (it cannot take other text).
- The list is short and the user should see all of it: **Tabs › Segmented**.
- A known list plus a rare other value, where «other» must be a clear choice: **ChoiceField**.

## Do and don't

- **Do** put the most used answers first.
- **Don't** use Combo for a value the app checks against a list (a seat code): the user can type a wrong one.
- **Do** keep the options short; the user reads them while typing.
