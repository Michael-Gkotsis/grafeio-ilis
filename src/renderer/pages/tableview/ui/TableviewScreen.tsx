// The page «Αναλύσεις»: the view name, three sentences, the bar, the table with a side panel, the dock.
//
// Purpose: `TableviewScreen` puts the parts together.
// Does NOT: compute (core/tableview), keep the view (the route) or write anything but the Excel of the table.
// Owner layer: renderer/pages/tableview.
// Why: one table that says what it shows; a press on a heading explains it and a press on a number lists the people.
// Covering test: test/tableview-screen.test.ts.
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { periodLabel } from '../model/period';
import { useTable } from '../model/useTable';
import { useTableview } from '../model/useTableview';
import { agesOf, asOfText, hhmm } from '../model/words';
import { Head } from './Head';
import { Body } from './Body';
import { Dock } from './Dock';
import { Summary } from './Summary';
import { ErrorBand } from './States';
import { useFill } from './useFill';

/** The screen. */
export function TableviewScreen() {
  const { state, today } = useStore();
  const m = useTableview();
  const t = useTable(m.def, m.key, m.scope);
  const root = useFill();
  const { shown } = t;
  // a unit may have no soldiers of its own and still read the offices below
  const empty = m.scope !== 'ALL' && !state.people.some((p) => p.active);
  return (
    <div className="tv" ref={root}>
      <Head
        view={m.view}
        hasOffices={m.hasOffices}
        open={m.switching}
        setOpen={m.setSwitching}
        onPick={m.pickView}
        asOf={shown ? asOfText(shown.moment) : ''}
        ages={shown ? agesOf(shown.answer.ages, today) : null}
        stale={!!t.error}
      />
      {!empty && <Summary shown={shown} />}
      <div className="tv__tools">
        <Button
          variant="outline"
          className="tv__tool"
          aria-expanded={m.panel?.k === 'period'}
          onClick={() => (m.panel?.k === 'period' ? m.close() : m.open({ k: 'period' }))}
        >
          Περίοδος <b>{periodLabel(m.def.period, today)}</b>
          <span className="tv__chev" aria-hidden="true" />
        </Button>
      </div>
      {t.error && <ErrorBand at={shown ? hhmm(shown.moment.now) : ''} error={t.error} retry={t.retry} />}
      <Body m={m} t={t} empty={empty} />
      <Dock m={m} shown={shown} empty={empty} />
    </div>
  );
}
