# Icon

The icon set of the app (`shared/ui/Icon.tsx`): 32 line icons as ready React elements, `{Icon.print}`, `{Icon.chev}` …

## The set

print, eye, save, home, people, cadre, guard, strength, history, file, out, med, more, search, gear, x, shield, back, chev, up, down, star, collapse, help, weapon, vehicle, notes, bell, edit, trash, check, expand.

## Look

- View box 24 × 24, stroke 2, no fill, `currentColor`: an icon takes the colour of its text.
- Size from the CSS of the place: 16 px in a **Button**, larger in the side menu.
- `aria-hidden`: the word next to the icon carries the meaning.

## States

None of its own: it follows its button or link (colour, disabled).

## When to use

- Next to the word of a button or a menu item, to help the eye find it.

## When not to use

- Alone, with no word, except a known small control (×, ▲ ▼, ‹): then the button needs `aria-label`.
- As a picture or decoration.

## Do and don't

- **Do** use one icon for one meaning everywhere (`print` = print).
- **Don't** draw a new icon in a screen file: add it to `Icon.tsx`, with the same stroke and view box.
- **Don't** use emoji in place of an icon.

## Found in the code (for the final check)

- The icon size is set by each place (16 px in buttons, raw). PROPOSED token `icon-sm` 16px (see **Button**).
