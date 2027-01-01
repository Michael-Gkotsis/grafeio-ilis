// «Τι μετρά» of the panel of a column: a state of the ΗΚΑΙ, a value of the app, or the sum of other columns (PC.6b).
// Purpose: `ColsWhat` shows the three choices of mockup C13. A column that counts people has the first (its states and the link to the
//   tab «Καταστάσεις» with that row open); a NEW column with no group has the other two. The rest are grey with the reason.
// Does NOT: save (the panel does) or change the states of a column (that is the tab «Καταστάσεις»).
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C13): a value or a sum belongs only to a new column, so no old paper changes.
// Covering test: test/pc6b-cols-screen.test.ts.
import { hkStateRows } from '../../../../../core/hkai/hkStates';
import { hkValueName } from '../../../../../core/hkai/hkValueCounts';
import { requestLeave } from '../../../../shared/lib/pending';
import { useNav, useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import type { ColsEdit } from '../../model/useColsEdit';
import type { PicCol } from '../../model/colsView';
import { proposedHead, sumChoices } from '../../model/colsDraft';
import { feedsLine } from '../../model/setupView';
import { SumPick, ValuePick } from './ColsValue';

/** Props of {@link ColsWhat}. */
export interface ColsWhatProps {
  col: PicCol;
  cols: PicCol[];
  edit: ColsEdit;
}

const ONLY_NEW = 'Μόνο για νέα στήλη χωρίς ομάδα («+ Νέα στήλη δεξιά» μετά τους «Διαθέσιμοι»)';

/** The choices. A column of the form that totals has none. */
export function ColsWhat({ col, cols, edit }: ColsWhatProps) {
  const { state } = useStore();
  const nav = useNav();
  const st = state.settings;
  const info = col.kind === 'info';
  if (!info && col.kind !== 'state' && col.kind !== 'own') return null;
  const d = edit.draft;
  const feeds = hkStateRows(st).find((r) => r.key === col.key)?.feeds ?? [];
  const row = (what: 'state' | 'val' | 'sum', title: string, on: boolean, body: React.ReactNode) => (
    <label className={'hkcols__what' + (d.what === what ? ' hkcols__what--on' : '')} title={on ? undefined : ONLY_NEW}>
      <input
        type="radio"
        name="hkcols-what"
        checked={d.what === what}
        disabled={!on}
        onChange={() => edit.patch({ what })}
      />
      <span className="hkcols__whatbody">
        <b>{title}</b>
        {body}
      </span>
    </label>
  );
  return (
    <fieldset className="hkcols__box">
      <legend className="field__label">Τι μετρά</legend>
      {row(
        'state',
        'Μια κατάσταση της ΗΚΑΙ',
        !info,
        !info && (
          <>
            <span className="hkcols__feeds">{feedsLine(feeds)}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => requestLeave(() => nav.set({ hkset: 'st', hkrow: col.key }))}
            >
              Άλλαξε ποιες καταστάσεις μετρά…
            </Button>
          </>
        ),
      )}
      {row(
        'val',
        'Μια τιμή της εφαρμογής',
        info,
        info && d.what === 'val' ? (
          <ValuePick val={d.val} onChange={(val) => edit.patch({ val, ...proposedHead(state, col.key, d, val) })} />
        ) : info ? (
          <span className="hkcols__feeds">{hkValueName(d.val, st, undefined, state)}</span>
        ) : null,
      )}
      {row(
        'sum',
        'Άθροισμα άλλων στηλών (τύπος)',
        info,
        info && d.what === 'sum' ? (
          <SumPick choices={sumChoices(cols, st)} sum={d.sum} onChange={(sum) => edit.patch({ sum })} />
        ) : null,
      )}
    </fieldset>
  );
}
