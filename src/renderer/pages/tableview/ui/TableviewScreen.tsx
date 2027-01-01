// The page «Αναλύσεις»: the view name, three sentences, the bar, the table with a side panel, the dock.
//
// Purpose: `TableviewScreen` puts the parts together, or shows the empty page when there is no view.
// Does NOT: compute (core/tableview), keep the view (the route) or write anything but the Excel of the table.
// Owner layer: renderer/pages/tableview.
// Why: one table that says what it shows; a press on a heading explains it and a press on a number lists the people.
// Covering test: test/tableview-screen.test.ts.
import { useRef } from 'react';
import { sideShown } from '../../../shared/lib/functions';
import { useNav, useOrg, useScope, useStore } from '../../../shared/model';
import { canMakeView } from '../model/newView';
import { pickView } from '../model/savedViews';
import { useRowPick } from '../model/useRowPick';
import { useTable } from '../model/useTable';
import { useTableview } from '../model/useTableview';
import { useViews } from '../model/useViews';
import { agesOf, asOfText, hhmm } from '../model/words';
import { Bar } from './Bar';
import { CompareLine } from './CompareLine';
import { Head } from './Head';
import { Body } from './Body';
import { Guide } from './Guide';
import { Dock } from './Dock';
import { Summary } from './Summary';
import { ErrorBand, NoTables } from './States';
import { NoView } from './NoView';
import { GoneLine } from './ViewNotes';
import { useFill } from './useFill';

/**
 * The screen: the open view; else the empty page; with every function closed, not even a view can be made.
 */
export function TableviewScreen() {
  const { org } = useOrg();
  const { office } = useScope();
  const { state } = useStore();
  const nav = useNav();
  const views = useViews();
  const hasOffices = !office && (org?.children.length ?? 0) > 0;
  const makes = canMakeView(state, hasOffices);
  // why a ref: the route param goes at once, and with no view the page must stay with its table
  const asked = useRef(false);
  if (nav.params.tvrooms) asked.current = true;
  // also while another office is shown: the view is saved to the own office
  if (nav.params.tvnew && makes) return <Guide views={views} hasOffices={hasOffices} />;
  if (pickView(views.list, nav.params.tvw, views.tvFirst) || asked.current) return <Page />;
  return views.list.length || makes ? <NoView views={views} hasOffices={hasOffices} /> : <NoTables />;
}

function Page() {
  const { state, today } = useStore();
  const m = useTableview();
  const t = useTable(m.live?.def ?? m.def, m.key, m.scope, m.blocked.length > 0, m.live?.extra);
  const root = useFill();
  const { shown } = t;
  const pick = useRowPick((shown?.key ?? '') + '|' + (shown?.def.row.by ?? ''));
  // a unit may have no soldiers of its own and still read the offices below
  // a table of cadre, weapons or vehicles does not need soldiers
  // with «Στρατιώτες» closed the page never speaks of them
  const empty =
    m.scope !== 'ALL' &&
    m.def.row.by !== 'thing' &&
    sideShown(state.settings, 'p') &&
    !state.people.some((p) => p.active);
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
      {!empty && <CompareLine m={m} />}
      {!empty && <GoneLine text={m.gone} />}
      {t.error && <ErrorBand at={shown ? hhmm(shown.moment.now) : ''} error={t.error} retry={t.retry} />}
      <Body m={m} t={t} empty={empty} pick={pick} />
      <Dock m={m} shown={shown} empty={empty} pick={pick} />
    </div>
  );
}
