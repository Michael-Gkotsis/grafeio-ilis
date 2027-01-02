// «Ιατρικά» and «ΗΚΑΙ › Ποινές»: one list of medical records or penalties, with tabs, search and corrections.
// Purpose: `RecordList` (mode 'med' or 'pun'), its tabs, kind filters and the «Τελειώνει νωρίτερα» / «Διόρθωση…» / «Κείμενο»
//   buttons.
// Does NOT: decide what each tab lists (model/view.ts does), write the records (the commands do) or draw the dialogs
//   it opens (features/leave-end, features/fix-status and ui/PunTextDialog.tsx do).
// Owner layer: renderer/widgets/status-lists. Why: moved verbatim from screens/other.ts (Phase 6.0); «Ιατρικά» and the
//   ΗΚΑΙ both drop it in as one piece. Ίδια λίστα, άλλο φίλτρο (Michael, 18/10).
// Covering test: test/screens-main.test.ts, test/screens-tabs.test.ts, test/note-only.test.ts.
import { Writable } from '../../../shared/model';
import type { ChangeEvent } from 'react';
import { addDays, dayWord, dm, dow } from '../../../../shared/dates';
import { TYPES, effects, fullName, type Status } from '../../../../shared/domain';
import { hasTimes } from '../../../../shared/hours';
import { medNote, statusLbl } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { OfficeTag, RkName, rkShort } from '../../../entities/person';
import { StatusFixDialog } from '../../../features/fix-status';
import { LeaveEndDialog } from '../../../features/leave-end';
import { LISTS_TAB, ListEditor, kindListsOf, openTabs } from '../../../features/list-edit';
import { fnShown, sidesOf } from '../../../shared/lib/functions';
import { openDef } from '../../../shared/lib/openSide';
import type { ListExtras } from '../../../shared/lib/listExtras';
import { Badge, Button, DateBar, Dialog, PageHeader, Segmented, Strip } from '../../../shared/ui';
import { detailTxt, emptyTxt, nowTabLabel, punByTxt, skipTxt } from '../model/view';
import { useRecordList, type RecordListModel } from '../model/useRecordList';
import { PunTextDialog } from './PunTextDialog';

/** Props of `RecordList`. */
export interface RecordListProps {
  /** 'med' is the «Ιατρικά» screen, 'pun' the «Ποινές» tab of the ΗΚΑΙ. */
  mode: 'med' | 'pun';
  /** PA.2: what the status page adds around the list (tiles, cadre rows, a kind filter); none = as before. */
  extras?: ListExtras;
}

/** The inner tabs; one tab alone is not drawn. */
const segmented = (
  value: string,
  onChange: (v: string) => void,
  items: { value: string; label: string; tip?: string }[],
) => items.length > 1 && <Segmented value={value} onChange={onChange} items={items} />;

/** Header, tab switch and (for «Μεταβολές ημέρας») the day bar. */
function recordHead(m: RecordListModel) {
  const { mode, state, nav, today, tab, hasNotes, nMed, nMedLater, nNote, nPun, nPunLater, chDay, y, listsTab } = m;
  const sides = sidesOf(state.settings);
  const cadreOnly = sides === 'c';
  return mode === 'med' ? (
    <>
      <PageHeader level={2} title="Ιατρικά" sub="Όταν λήξει ένα ιατρικό, αφαιρείται μόνο του την επόμενη μέρα.">
        <Writable order={!cadreOnly}><Button onClick={() => nav.declare({ cat: 'med', from: today, to: addDays(today, 2) })}>Νέο ιατρικό</Button></Writable>
      </PageHeader>
      <div style={{ marginBottom: '12px' }}>
        {segmented(
          listsTab ? LISTS_TAB : cadreOnly ? 'med' : tab,
          (v) => nav.set({ recTab: v }),
          openTabs('med', sides, [
            { value: 'med', label: nowTabLabel(nMed, nMedLater), tip: 'Όσα ισχύουν τώρα' },
            { value: 'changes', label: 'Αλλαγές της μέρας', tip: 'Όσα ξεκινούν ή λήγουν τη μέρα που διαλέγεις' },
            { value: 'expired', label: 'Έχουν λήξει', tip: 'Όσα έληξαν τις τελευταίες 14 μέρες' },
            ...(hasNotes
              ? [
                  {
                    value: 'notes',
                    label: 'Σημειώσεις (' + nNote + ')',
                    tip: 'Ιατρικά «μόνο σημείωση»: φαίνονται μόνο εδώ και στην καρτέλα του στρατιώτη',
                  },
                ]
              : []),
            { value: LISTS_TAB, label: 'Λίστες', tip: 'Τα είδη ιατρικών: ποια υπάρχουν και τι κάνει το καθένα' },
          ]),
        )}
        {!cadreOnly && !listsTab && tab === 'changes' && (
          <span style={{ marginLeft: '12px' }}>
            <DateBar
              value={chDay}
              onChange={(d: string) => nav.set({ recDate: d })}
              days={[y, today, addDays(today, 1)]}
            />
          </span>
        )}
      </div>
    </>
  ) : (
    <>
      <PageHeader
        level={2}
        title="Ποινές"
        sub={
          fnShown(state.settings, 'hkai')
            ? 'Ισχύουν αμέσως και γράφονται στην ' + HK() + ' της μέρας που επιβλήθηκαν.'
            : 'Ισχύουν αμέσως.'
        }
      >
        <Writable order={!cadreOnly}><Button onClick={() => nav.declare({ cat: 'pun', from: today, to: addDays(today, 4) })}>Νέα ποινή</Button></Writable>
      </PageHeader>
      <div style={{ marginBottom: '12px' }}>
        {segmented(
          listsTab ? LISTS_TAB : cadreOnly ? 'pun' : tab,
          (v) => nav.set({ punTab: v }),
          openTabs('pun', sides, [
            { value: 'pun', label: nowTabLabel(nPun, nPunLater), tip: 'Όσες ισχύουν τώρα' },
            { value: 'expired', label: 'Έχουν λήξει', tip: 'Όσες έληξαν τις τελευταίες 14 μέρες' },
            { value: 'allpun', label: 'Όλες', tip: 'Όλες οι ποινές, με αναζήτηση' },
            { value: LISTS_TAB, label: 'Λίστες', tip: 'Τα είδη ποινής: ποια υπάρχουν και πώς μετρά το καθένα' },
          ]),
        )}
      </div>
    </>
  );
}

/** The search box with the number found. */
function recordSearch(m: RecordListModel) {
  const { mode, pq, setPq, dpq, list } = m;
  return (
    <div className="toolbar">
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση"
        placeholder={mode === 'med' ? 'Γράψε επώνυμο…' : 'Γράψε επώνυμο…'}
        value={pq}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setPq(e.target.value)}
      />
      {dpq.trim() && (
        <span className="toolbar__count">
          {list.length} {list.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}
        </span>
      )}
    </div>
  );
}

/** ΕΥ, ΕΑ, ΕΟ, ΣΤΕΠ… chips with how many people have each one (only when there is more than one kind). */
function medFilters(m: RecordListModel) {
  const { tab, medCnt, nMed, nMedLater, medF, nav } = m;
  return (
    tab === 'med' &&
    medCnt.length > 1 && (
      <div className="filters">
        <Strip role="group" aria-label="Είδος ιατρικού">
          {[
            ['', 'Όλα', nMed + nMedLater] as [string, string, number],
            ...medCnt.map(([l, n]) => [l, l, n] as [string, string, number]),
          ].map(([k, l, n]) => (
            <button
              key={k || 'all'}
              type="button"
              className="ui-chip"
              aria-pressed={medF === k}
              onClick={() => nav.set({ medF: medF === k ? '' : k })}
            >
              {l}
              <span className="cnt">{n}</span>
            </button>
          ))}
        </Strip>
      </div>
    )
  );
}

/** The last button of a line: «Αυτόματα» / «Έληξε» / «Ισχύει» or «Τελειώνει νωρίτερα». */
function recordEnd(m: RecordListModel, s: Status) {
  const { tab, today, setEnd, setStop } = m;
  if (tab === 'expired') return <Badge tone="ok">Αυτόματα</Badge>;
  if (tab === 'allpun' || s.to < today)
    return <Badge tone={s.to < today ? 'outline' : 'warn'}>{s.to < today ? 'Έληξε' : 'Ισχύει'}</Badge>;
  // it writes: none in a read-only office; the badges above stay (Office levels 1.7); L3.5c: a command, so an order in the view of one office
  return (
    <Writable order>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => (hasTimes(s.type) ? setEnd(s) : setStop(s))}
        data-tip={'Μόνο αν σταμάτησε πριν από τις ' + dm(s.to) + ' (π.χ. τον έκοψε ο γιατρός). Αλλιώς λήγει μόνο του.'}
        data-tip-side="left"
      >
        Τελειώνει νωρίτερα
      </Button>
    </Writable>
  );
}

/** One record of the list: name link, kind, dates and when, and the buttons that act on it. */
function recordItem(m: RecordListModel, s: Status) {
  const { nav, state, pm, nl, tab, today, chDay, y, setFix, setTxt } = m;
  const t = TYPES[s.type];
  const eff = effects(openDef(state.settings, t));
  const p = pm.get(s.pid)!;
  return (
    <li key={s.id}>
      <div>
        <button type="button" className="linkish who" onClick={() => nav.openPerson(s.pid)}>
          <RkName p={p} fn={fullName} />
        </button>
        <OfficeTag sub={p.sub} />{' '}
        <Badge tone={medNote(s, nl) ? 'note' : t.tone} data-tip={t.long}>
          {statusLbl(s, state.settings.lists)}
        </Badge>
        <small>
          {dow(s.from)} {dm(s.from)} – {s.open ? '…' : dow(s.to) + ' ' + dm(s.to)} ·{' '}
          {detailTxt(s, tab, today, chDay, y)}
          {tab !== 'expired' && tab !== 'changes' && tab !== 'notes' && eff ? ' · ' + eff : ''}
          {s.note ? ' · ' + s.note : ''}
          {punByTxt(s)}
          {fnShown(state.settings, 'guard') && skipTxt(state, s)}
        </small>
      </div>
      {/* «Άλλαξε» and «Κείμενο» (it saves the text first) write: none in a read-only office */}
      <Writable order>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setFix(s)}
          data-tip="Μπήκε λάθος; Άλλαξε ημερομηνίες και στοιχεία ή σβήσε το"
          data-tip-side="left"
        >
          Άλλαξε
        </Button>
      </Writable>
      <Writable>
        {s.type === 'PUN' && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setTxt(s)}
            data-tip="Έτοιμο κείμενο για το Word, με «Αντιγραφή»"
            data-tip-side="left"
          >
            Κείμενο
          </Button>
        )}
      </Writable>
      {recordEnd(m, s)}
    </li>
  );
}

/** «Τελειώνει νωρίτερα;» for a record without times: ends it from today, after a question. */
function stopDialog(m: RecordListModel, stop: Status) {
  const { state, pm, today, run, act, setStop } = m;
  const t = openDef(state.settings, TYPES[stop.type]);
  const p = pm.get(stop.pid)!;
  const what = (stop.type === 'PUN' ? 'Η ποινή' : t.label) + ' του ' + rkShort(p);
  return (
    <Dialog
      role="alertdialog"
      title="Τελειώνει νωρίτερα;"
      description={what + ' · ' + dm(stop.from) + '–' + (stop.open ? 'χωρίς λήξη' : dm(stop.to))}
      onClose={() => setStop(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setStop(null)}>
            Όχι, να λήξει κανονικά
          </Button>
          <Button
            onClick={async () => {
              const x = stop;
              setStop(null);
              await act(() => run({ t: 'endStatus', id: x.id }, false), what + ': σταμάτησε, από σήμερα δεν ισχύει')();
            }}
          >
            Ναι, από σήμερα δεν ισχύει
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>
        {what}{' '}
        {stop.open ? (
          <>
            είναι <b>χωρίς λήξη</b>
          </>
        ) : (
          <>
            θα έληγε{' '}
            <b>
              {dayWord(stop.to, today)} {dm(stop.to)}
            </b>
          </>
        )}
        . Αν πατήσεις «Ναι», σταματά τώρα: από σήμερα{' '}
        {t.noDuty
          ? 'ξαναμπαίνει σε υπηρεσίες'
          : t.noArmed
            ? 'ξαναμπαίνει και σε ένοπλες θέσεις'
            : t.noOut
              ? 'μπορεί να βγει έξοδο'
              : 'δεν ισχύει'}
        .
      </p>
    </Dialog>
  );
}

export function RecordList({ mode, extras }: RecordListProps) {
  const m = useRecordList(mode, extras?.kind);
  const { state, list, tab, today, chDay, stop, txt, setTxt, end, setEnd, fix, setFix } = m;
  // PA.1: the last inner tab is the editor of this page's lists (the same card as Ρυθμίσεις › Λίστες)
  const lists = kindListsOf(mode, sidesOf(state.settings));
  if (m.listsTab && lists.length)
    return (
      <div>
        {recordHead(m)}
        <ListEditor ids={lists} />
      </div>
    );
  return (
    <div>
      {recordHead(m)}
      {extras?.top}
      {!extras?.hideList && (
        <>
          {recordSearch(m)}
          {!extras?.top && medFilters(m)}
          <div className="ui-card">
            {list.length ? (
              <ul className="rec">{list.map((s) => recordItem(m, s))}</ul>
            ) : (
              <div className="empty">{emptyTxt(mode, tab, today, chDay)}</div>
            )}
          </div>
        </>
      )}
      {extras?.below}
      {stop && stopDialog(m, stop)}
      {txt && <PunTextDialog st={txt} onClose={() => setTxt(null)} />}
      {end && <LeaveEndDialog st={end} onClose={() => setEnd(null)} />}
      {fix && <StatusFixDialog st={fix} onClose={() => setFix(null)} />}
      {tab === 'med' && !extras?.hideList && (
        <p className="note" style={{ marginTop: '8px' }}>
          ΕΟ = ελεύθερος ορθοστασίας, ΕΑ = ελεύθερος ασκήσεων, ΕΥ = ελεύθερος υπηρεσίας. ΣΤΕΠ = εισαγωγή ΣΤΕΠ.
        </p>
      )}
    </div>
  );
}
