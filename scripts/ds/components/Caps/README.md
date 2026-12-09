# Caps

Text that CSS shows in capitals, with the ending of an ordinal kept in lower case (`shared/ui/Caps.tsx`, look in `Caps.css`): «2ης ίλης» shows as «2ης ΙΛΗΣ», not «2ΗΣ ΙΛΗΣ». The same rule as `upperOrd` in the Excel and Word files (repo rule 2, @decision Michael 3/12).

## How it works

- It wraps the ending of each ordinal (a number stuck to ο, η, ος, ου, ης, οι, ες, ων) in `<span class="ord">`, which CSS keeps in lower case under `text-transform: uppercase`.

## When to use

- Every heading or label that CSS draws in capitals and may hold text the user wrote: the title of the top bar, the name of a duty block.

## When not to use

- Text the code writes in capitals itself: use `upper` / `capsOrd` (`core/lib/text.ts`), never a bare `toUpperCase()`.
- Keys and text read from other files: `upperKey` (plain capitals).

## Do and don't

- **Do** use Caps for any `text-transform: uppercase` on user text.
- **Don't** write «1Ο», «2Η» on a screen or a paper: the office writes «1ο», «2η».

## States

None.
