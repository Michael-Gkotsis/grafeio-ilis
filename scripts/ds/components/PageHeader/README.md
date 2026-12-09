# PageHeader

The heading of a screen (`shared/ui/PageHeader.tsx`, look in `PageHeader.css`): the title, an optional quote, a one-sentence subtitle, and the actions at the right.

## Parts and sizes

- `title`: `<h1>` in `t-title` (25 px; compact 20 px) 700, or `<h2>` with `level={2}`.
- `sub`: one sentence, `t-md`, `muted-fg`, at most 80 characters wide. `quote`: an italic line.
- `children`: the actions at the right (`page-head__acts`); a **DateBar** may sit in the header too.
- Gap `gap-3` to the content under it.

## States

None of its own; the actions have theirs.

## When to use

- At the top of every screen: the user always knows where they are.

## When not to use

- A part inside a screen: a **Card** title or a section heading.

## Do and don't

- **Do** use the name of the screen in the side menu as the title.
- **Do** keep ONE main button in the actions; others `outline` or in a **MoreMenu**.
- **Don't** write the subtitle as help text; one sentence that says what the screen is for.

## Found in the code (for the final check)

- Line height 1.15, letter spacing −0.015em, min widths 220/180/260 px: raw values.
