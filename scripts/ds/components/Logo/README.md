# Logo

The squadron logo (`shared/ui/Logo.tsx`): a shield with two chevrons and a star (`chev`, default), or the shield with 1–3 stars for officers (`star1`, `star2`, `star3`), or a picture the user uploaded (`src`). The same drawing as `assets/Logos/logo.svg` and the window icon.

## Sizes

`size` in px (default 32). Used at 24–32 px in the top bar and the side menu, larger in Ρυθμίσεις › Εμφάνιση.

## Look

The drawing keeps its own gold and green gradients in both themes: they are part of the mark, not tokens. An uploaded picture is drawn `contain` in the same square.

## States

None.

## When to use

- The top bar, the side menu, the boot screen, and where the user chooses the logo.

## When not to use

- On a paper (Excel, Word): the papers have their own headers («Επικεφαλίδες εγγράφων»).
- As a button or an icon.

## Do and don't

- **Do** keep the square shape and the clear space around it.
- **Don't** recolour the shield for a theme.
- **Don't** stretch an uploaded picture: it is drawn `contain`.
