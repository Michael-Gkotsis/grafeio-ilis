// The head of the page: the view name (it opens the view switch) and the moment of the numbers.
//
// Purpose: `Head`.
// Does NOT: hold the state of the switch (model/useTableview.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { useRef } from 'react';
import type { ReadyView } from '../../../../core/tableview';
import { ViewSwitch } from './ViewSwitch';

/** Props of `Head`. */
export interface HeadProps {
  view: ReadyView;
  hasOffices: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  onPick: (id: string) => void;
  /** «Στοιχεία ως …», empty before the first answer. */
  asOf: string;
  ages: { text: string; tip: string } | null;
  stale: boolean;
  /** The table is not the ready view any more. */
  changed: boolean;
  onRevert: () => void;
}

/** The title row. */
export function Head({ view, hasOffices, open, setOpen, onPick, asOf, ages, stale, changed, onRevert }: HeadProps) {
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <header className="tv__head">
      <div className="tv__titlebox">
        <h1 className="tv__title">
          <button
            type="button"
            ref={button}
            className="tv__view"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {view.name}
            <span className="tv__chev" aria-hidden="true" />
          </button>
        </h1>
        {changed && (
          <span className="tv__changed">
            <span className="tv__mark">αλλαγμένη</span>
            <button type="button" className="tv__link" onClick={onRevert}>
              Πάρ' το πίσω
            </button>
          </span>
        )}
        {open && <ViewSwitch view={view} hasOffices={hasOffices} onPick={onPick} onClose={close} />}
      </div>
      <p className={'tv__asof' + (stale ? ' tv__asof--stale' : '')}>
        {asOf}
        {ages && (
          <span className="tv__ages" data-tip={ages.tip}>
            {ages.text}
          </span>
        )}
      </p>
    </header>
  );
}
