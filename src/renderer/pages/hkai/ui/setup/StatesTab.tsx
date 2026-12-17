// The tab «Καταστάσεις» of «ΗΚΑΙ › Στήσιμο»: one row for each column of the ΗΚΑΙ that counts people (mockup C12).
// Purpose: `StatesTab` draws the table (number, name on the paper, the app states that feed it, group, «Σήμερα»), the
//   warning for a state that counts in no column, the rule of the order, and the side panel of the row that was pressed.
// Does NOT: count (the numbers come from `useStatesToday`, made after the first paint) or save (`useStatesEdit`).
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12, Q19): which state counts where is one table, not many cards.
// Covering test: test/pc6a-setup-page.test.ts.
import { useEffect, useRef, useState } from 'react';
import { hkStateRows, noColStates, truthLine } from '../../../../../core/hkai/hkStates';
import { useNav, useStore } from '../../../../shared/model';
import { Button, NextStep } from '../../../../shared/ui';
import { awayWarning, countText, feedsLine, grpWord } from '../../model/setupView';
import { useStatesEdit } from '../../model/useStatesEdit';
import { useStatesToday } from '../../model/useStatesToday';
import { NOWHERE, StatesPanel } from './StatesPanel';
import { StatesReset } from './StatesReset';

/** The table and its side panel. */
export function StatesTab() {
  const { state, today } = useStore();
  const nav = useNav();
  // PC.6b: the tab «Στήλες» opens a row with the route param `hkrow`; it is read once and cleared
  const [sel, setSel] = useState<string | null>(() => (typeof nav.params.hkrow === 'string' ? nav.params.hkrow : null));
  useEffect(() => {
    if (nav.params.hkrow) nav.set({ hkrow: undefined });
  }, []);
  const now = useStatesToday(state, today);
  const edit = useStatesEdit();
  const rows = hkStateRows(state.settings);
  const nowhere = noColStates(state.settings);
  const away = now?.away[0];
  const side = useRef<HTMLDivElement>(null);
  // under 1100 px the panel is drawn below the table: bring it into view when a row is pressed
  useEffect(() => {
    if (sel && !window.matchMedia?.('(min-width: 1100px)').matches)
      side.current?.scrollIntoView?.({ block: 'nearest' });
  }, [sel]);
  return (
    <div className="hkstates">
      {away && (
        <NextStep
          tone="warn"
          title={awayWarning(away)}
          actions={<Button onClick={() => setSel(NOWHERE)}>Βάλ’ τη σε κατάσταση…</Button>}
        />
      )}
      <div className="hkstates__grid">
        <div className="hkstates__main">
          <table className="hkstates__table">
            <thead>
              <tr>
                <th className="hkstates__th hkstates__th--n">#</th>
                <th className="hkstates__th">Στο χαρτί</th>
                <th className="hkstates__th">Από τις καταστάσεις της εφαρμογής</th>
                <th className="hkstates__th">Ομάδα</th>
                <th className="hkstates__th hkstates__th--num">Σήμερα</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.key} className={'hkstates__row' + (sel === r.key ? ' hkstates__row--on' : '')}>
                  <td className="hkstates__td hkstates__td--n">{i + 1}</td>
                  <td className="hkstates__td">
                    <button
                      type="button"
                      className="hkstates__pick"
                      aria-pressed={sel === r.key}
                      onClick={() => setSel(r.key)}
                    >
                      {r.name}
                    </button>
                    {r.own && <span className="hkstates__own"> (δική σου)</span>}
                  </td>
                  <td className="hkstates__td hkstates__td--feeds">{feedsLine(r.feeds)}</td>
                  <td className="hkstates__td">{grpWord(r.grp)}</td>
                  <td className="hkstates__td hkstates__td--num">
                    {countText(now?.byCol[r.key] ?? (now ? 0 : undefined))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="hkstates__foot">
            <Button size="sm" variant="outline" onClick={() => setSel('new')}>
              + Νέα κατάσταση
            </Button>
            {nowhere.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setSel(NOWHERE)}>
                Σε καμία στήλη ({nowhere.length})
              </Button>
            )}
            <StatesReset settings={state.settings} edit={edit} />
          </div>
          <p className="note hkstates__rule">{truthLine()}</p>
        </div>
        <div ref={side} className="hkstates__side">
          {sel && <StatesPanel sel={sel} today={now} edit={edit} onClose={() => setSel(null)} />}
        </div>
      </div>
    </div>
  );
}
