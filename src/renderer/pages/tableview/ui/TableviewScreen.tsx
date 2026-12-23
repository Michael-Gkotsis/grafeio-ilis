// The page «Αναλύσεις»: the view name, three sentences, the bar, the table with a side panel, the dock.
//
// Purpose: `TableviewScreen` puts the parts together.
// Does NOT: compute (core/tableview), keep the view (the route) or write anything but the Excel of the table.
// Owner layer: renderer/pages/tableview.
// Why: one table that says what it shows; a press on a heading explains it and a press on a number lists the people.
// Covering test: test/tableview-screen.test.ts.
import { useStore } from '../../../shared/model';
import { useRowPick } from '../model/useRowPick';
import { useTable } from '../model/useTable';
import { useTableview } from '../model/useTableview';
import { agesOf, asOfText, hhmm } from '../model/words';
import { Bar } from './Bar';
import { CompareLine } from './CompareLine';
import { Head } from './Head';
import { Body } from './Body';
import { Dock } from './Dock';
import { Summary } from './Summary';
import { ErrorBand } from './States';
import { GoneLine } from './ViewNotes';
import { useFill } from './useFill';

/** The screen. */
export function TableviewScreen() {
  const { state, today } = useStore();
  const m = useTableview();
  const t = useTable(m.live?.def ?? m.def, m.key, m.scope, m.blocked.length > 0, m.live?.extra);
  const root = useFill();
  const { shown } = t;
  const pick = useRowPick((shown?.key ?? '') + '|' + (shown?.def.row.by ?? ''));
  // a unit may have no soldiers of its own and still read the offices below
  // a table of cadre, weapons or vehicles does not need soldiers
  const empty = m.scope !== 'ALL' && m.def.row.by !== 'thing' && !state.people.some((p) => p.active);
  return (
    <div className="tv" ref={root}>
      <Head
        m={m}
        asOf={shown ? asOfText(shown.moment) : ''}
        ages={shown ? agesOf(shown.answer.ages, today) : null}
        stale={!!t.error}
      />
      {!empty && <Summary shown={shown} />}
      <Bar m={m} empty={empty} shown={shown} />
      {!empty && <CompareLine m={m} shown={shown} />}
      {!empty && <GoneLine text={m.gone} />}
      {t.error && <ErrorBand at={shown ? hhmm(shown.moment.now) : ''} error={t.error} retry={t.retry} />}
      <Body m={m} t={t} empty={empty} pick={pick} />
      <Dock m={m} shown={shown} empty={empty} pick={pick} />
    </div>
  );
}
