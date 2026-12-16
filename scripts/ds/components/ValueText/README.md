# ValueText

A line of text where the person can put values of the app (`shared/ui/ValueText.tsx`, look in `ValueText.css`). The stored text keeps the words (`ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}`); the screen shows each known word as a chip «Ημερομηνία (16/12/2026)».

## Variants and sizes

- One variant. The box looks like **Input** (same border and focus ring) and grows to more lines when the text is long.
- The chip is `info` on `info-bg`, 12 px bold. The list is a floating card (`card`, `border`, `shadow`, z-index 85) with group headings, a row for each value with the value of today at the right, and a footer.

## States

| State                 | Look                                                                       |
| --------------------- | -------------------------------------------------------------------------- |
| Empty                 | the placeholder in `muted-fg`                                              |
| «{{» typed            | the list opens under the field, filtered by the letters after «{{»         |
| Active row            | `secondary` fill, `secondary-fg` text (the same as a Select option)        |
| Chip pressed          | a small menu: the forms of a date, «Βγάλε την τιμή», «Άλλη τιμή…»          |
| Word of a new version | a quiet note «Μια παλιά έκδοση της εφαρμογής θα γράψει «{ly}» όπως είναι.» |

## Keys

↑ ↓ choose, Enter puts the value, Esc closes and keeps the text as typed, Alt+↓ next to a chip opens its menu. One «{» opens nothing.

## When to use

- A text that goes on a paper and may hold the date, the hours, the signers or the numbers of the day.

## When not to use

- A name, a number or a text that never changes by day: **Input** (ChoiceField).

## Found in the code (for the final check)

- No new token. Colour pairs: `info` on `info-bg`, `secondary-fg` on `secondary`, `muted-fg` on `card`: all in the contrast test already.
