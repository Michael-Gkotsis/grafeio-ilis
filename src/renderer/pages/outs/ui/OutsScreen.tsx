// Screen «Εξοδούχοι»: who goes out and who has ΔΝ on a day, with the hours of the day, the returns and the Excel.
// Purpose: `OutsScreen`, route `outs`.
// For a total of offices and for one office below: the read-only `OutsTotal` (test/office-guard-outs.test.ts).
// Does NOT: hold state (model/useOuts.ts), the rules (model/view.ts) or the parts' markup (the other files of ui/,
//   plain functions called as `{part(o)}` so the render count is the one the screen always had).
// Owner layer: renderer/pages/outs. Why: moved from screens/guard.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order.
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { lazy, Suspense, useMemo, useState } from 'react';
import { sigFormOf } from '../../../../shared/sigs';
import { useHeadPick } from '../../../entities/doc-head';
import { DateBar, MoreMenu, PageHeader } from '../../../shared/ui';
import { useScope } from '../../../shared/model';
import { OfficeRow } from '../../../widgets/office-row';
import { goingCounts } from '../model/totalOuts';
import { TemplateNote } from '../../../widgets/export';
import { isSat } from '../../../../shared/weekend';
import { weekendOf } from '../../../../core/outs/dayRooms';
import { useOuts } from '../model/useOuts';
import { savedOuts } from '../model/view';
import { autoAlerts, BacksBox, pendAlerts, roomsAlert } from './OutsAlerts';
import { confirmDialog } from './OutsConfirm';
import { OutsDock, OutsPreview } from './OutsDock';
import { useOutsFmt } from './OutsFmtSelect';
import { OutRoomsDialog } from './OutRoomsDialog';
import { OutsHours } from './OutsHours';
import { findBar } from './OutsFilters';
import { outsList } from './OutsList';
import { outsNext } from './OutsNext';
import { dutyShows } from '../../../shared/lib/dutyShows';

// Βραδινή εκπαίδευση (Michael, 13/10): η μέρα δεν μετρά στη στέρηση εξόδου κανενός· η λήξη τους μετακινείται μόνη της
const nightTip = (guard: boolean) =>
  'Όταν έχει βραδινή εκπαίδευση, η μέρα δεν μετρά στη στέρηση εξόδου' +
  (guard ? ' (όπως και οι μέρες με υπηρεσία)' : '') +
  ': η λήξη μετακινείται μία μέρα. Δεν αλλάζει τους εξοδούχους.';

// The office buttons of the own screen: the way back to the total (nothing without offices below).
function GoingOffices({ date }: { date: string }) {
  const count = useMemo(() => goingCounts(date), [date]);
  return <OfficeRow count={count} />;
}

/** The own office's page: head with «Περισσότερα», day strip, hours, banner, notices, search, list, dock «Το χαρτί», dialog. */
function OwnOuts() {
  const o = useOuts();
  const fmt = useOutsFmt();
  const { date, nav, state } = o;
  const [pv, setPv] = useState(false);
  const [rooms, setRooms] = useState(false);
  const weekend = weekendOf(date);
  const hp = useHeadPick(sigFormOf('outs'));
  // the state of a day in words: the chosen day counts the draft, the others what is saved
  const note = (d: string) => {
    const c = d === date ? { OUT: o.cnt('OUT'), DN: o.cnt('DN') + o.cnt('DNSK') } : countSaved(state.statuses, d);
    return c.OUT || c.DN ? c.OUT + (c.OUT === 1 ? ' έξοδος · ' : ' έξοδοι · ') + c.DN + ' ΔΝ' : 'κανένας';
  };
  return (
    <div>
      <PageHeader title="Εξοδούχοι" sub="Ποιοι βγαίνουν έξοδο και ποιοι διανυκτερεύουν, και το χαρτί των εξοδούχων.">
        <div className="page-head__acts">
          <MoreMenu
            resetKey={date}
            sections={[
              {
                key: 'day',
                rows: [
                  {
                    key: 'night',
                    label: 'Βραδινή εκπαίδευση',
                    checked: o.night,
                    tip: nightTip(dutyShows(state.settings).guard),
                    onClick: () => o.setNight(!o.night),
                  },
                  {
                    key: 'fmt',
                    label: 'Μορφή Excel',
                    value: fmt.name,
                    onClick: () => fmt.set(fmt.fmt === 'all' ? 'cur' : 'all'),
                  },
                ],
              },
            ]}
          />
        </div>
      </PageHeader>
      <GoingOffices date={date} />
      <DateBar value={date} onChange={(d: string) => nav.set({ outDate: d })} days={o.outDays} note={note} />
      <OutsHours date={date} />
      {pendAlerts(o)}
      {autoAlerts(o)}
      {roomsAlert(o, () => setRooms(true))}
      <BacksBox o={o} />
      {outsNext(o)}
      {findBar(o)}
      {outsList(o)}
      <p className="note" style={{ margin: '8px 0 0' }}>
        <TemplateNote ids={['outs']} />
      </p>
      <OutsDock o={o} pick={hp} onView={() => setPv(true)} />
      {pv && <OutsPreview o={o} pick={hp} onClose={() => setPv(false)} />}
      {o.confirm && confirmDialog(o)}
      {rooms && weekend && <OutRoomsDialog days={weekend} rooms={o.roomList} onClose={() => setRooms(false)} />}
    </div>
  );
}

// why lazy: only an office with offices below ever draws it
const OutsTotal = lazy(async () => ({ default: (await import('./OutsTotal')).OutsTotal }));

/** The «Εξοδούχοι» page: the own office's, or the read-only page of a total and of an office below. */
export function OutsScreen() {
  const { office, all } = useScope();
  if (!office && !all) return <OwnOuts />;
  return (
    <Suspense fallback={null}>
      <OutsTotal />
    </Suspense>
  );
}

// What is saved for a day, counted by kind («ΔΝ ΣΚ» counts as ΔΝ).
function countSaved(statuses: Parameters<typeof savedOuts>[0], d: string) {
  const v = Object.values(savedOuts(statuses, d, isSat(d)));
  return { OUT: v.filter((x) => x === 'OUT').length, DN: v.filter((x) => x !== 'OUT').length };
}
