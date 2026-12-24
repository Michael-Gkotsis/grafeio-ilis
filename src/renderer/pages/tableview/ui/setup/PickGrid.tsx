// A titled grid of choice buttons, three in a row.
//
// Purpose: `PickGrid` of the tabs «Ποιους» and «Εμφάνιση»; the chosen one is `aria-pressed`.
// Does NOT: know what a choice means.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.

export interface Choice {
  id: string;
  label: string;
  on: boolean;
  /** Why it cannot be chosen: greyed (still focusable) with this tip. */
  why?: string;
  pick: () => void;
}

/** The grid under its title; `cols` = 2 or 3 buttons in a row. */
export function PickGrid({ title, choices, cols = 3 }: { title?: string; choices: Choice[]; cols?: 2 | 3 }) {
  if (!choices.length) return null;
  return (
    <>
      {title && <h3 className="tv__lbl">{title}</h3>}
      <fieldset className={'tv__picks' + (cols === 2 ? ' tv__picks--2' : '')} aria-label={title}>
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            className="tv__pick"
            data-pick={c.id}
            aria-pressed={c.on}
            aria-disabled={c.why ? true : undefined}
            aria-label={c.why ? c.label + '. ' + c.why : undefined}
            data-tip={c.why}
            onClick={() => !c.why && c.pick()}
          >
            {c.label}
          </button>
        ))}
      </fieldset>
    </>
  );
}
