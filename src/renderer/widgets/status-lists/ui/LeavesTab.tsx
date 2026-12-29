// «ΗΚΑΙ › Άδειες» (Michael, 18/10): regular, honorary and sick leaves, who is away and when they come back.
// Purpose: `LeavesTab`, the list of leaves with «Ώρες και κατεύθυνση…», «Διόρθωση…» and «Τελειώνει νωρίτερα», and the
//   leave-overlap boxes above it.
// Does NOT: decide which leaves show (model/leaveView.ts does) or edit them (the leave-end and fix-status features do).
// Owner layer: renderer/widgets/status-lists. Why: moved verbatim from screens/leaves.ts (Phase 6.0); the «Καταστάσεις»
//   hub and the ΗΚΑΙ both drop it in as one piece.
// Covering test: test/screens-main.test.ts, test/leaves.test.ts, test/proanaxorisi-overlap.test.ts.
import { Writable } from '../../../shared/model';
import type { ChangeEvent } from 'react';
import { dm, dow } from '../../../../shared/dates';
import { TYPES, fullName, type Status } from '../../../../shared/domain';
import { hasTimes, lvStart } from '../../../../shared/hours';
import { badgeLbl } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { OfficeTag, RkName } from '../../../entities/person';
import { leaveTimesTxt, preText } from '../../../entities/status';
import { StatusFixDialog } from '../../../features/fix-status';
import { LeaveEndDialog, LeaveTimesDialog, leaveStarted } from '../../../features/leave-end';
import { LISTS_TAB, ListEditor, kindListsOf, openTabs } from '../../../features/list-edit';
import type { ListExtras } from '../../../shared/lib/listExtras';
import { Badge, Button, PageHeader, Segmented } from '../../../shared/ui';
import { fnShown, sidesOf, tabShown } from '../../../shared/lib/functions';
import { useLeaves, type LeavesModel } from '../model/useLeaves';
import { whenTxt } from '../model/leaveView';
import { OverlapBox, OverlapDialog } from './OverlapBox';

/** One leave of the list: name link, kind, dates and when, and the buttons that act on it (only in «Τώρα»). */
function leaveItem(m: LeavesModel, s: Status) {
  const { state, today, nav, pm, view, away, setTimes, setFix, setEnd } = m;
  const t = TYPES[s.type];
  const p = pm.get(s.pid)!;
  const tt = leaveTimesTxt(s);
  const pre = preText(s);
  return (
    <li key={s.id}>
      <div>
        <button type="button" className="linkish who" onClick={() => nav.openPerson(s.pid)}>
          <RkName p={p} fn={fullName} />
        </button>
        <OfficeTag sub={p.sub} />{' '}
        <Badge tone={t.tone} data-tip={t.long}>
          {badgeLbl(s, state.settings.lists)}
        </Badge>
        <small>
          {dow(lvStart(s))} {dm(lvStart(s))} – {s.open ? '…' : dow(s.to) + ' ' + dm(s.to)}
          {pre ? ' · ' + pre : ''} · {whenTxt(s, today, away)}
          {tt ? ' · ' + tt : ''}
          {s.dest ? ' · → ' + s.dest : ''}
          {s.req ? ' · από αίτηση' : ''}
          {s.note ? ' · ' + s.note : ''}
        </small>
      </div>
      {/* every button of the line writes: none in a read-only office (Office levels 1.7) */}
      <Writable>
        {view === 'now' && hasTimes(s.type) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setTimes(s)}
            data-tip="Ώρα αναχώρησης την πρώτη μέρα, ώρα επιστροφής την τελευταία και κατεύθυνση"
            data-tip-side="left"
          >
            Ώρες και κατεύθυνση…
          </Button>
        )}
      </Writable>
      {/* L3.5c: «Άλλαξε», «Τελειώνει νωρίτερα» and «Ακύρωση…» only run a command: an order in the view of one office */}
      <Writable order>
        {view === 'now' && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setFix(s)}
            data-tip="Μπήκε λάθος; Άλλαξε είδος, ημερομηνίες, ώρες και κατεύθυνση"
            data-tip-side="left"
          >
            Άλλαξε
          </Button>
        )}
        {view === 'now' &&
          (leaveStarted(s, today) ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEnd(s)}
              data-tip="Γύρισε νωρίτερα: η άδεια τελειώνει τη μέρα και ώρα που λες"
              data-tip-side="left"
            >
              Τελειώνει νωρίτερα
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setEnd(s)}
              data-tip="Δεν θα φύγει: η άδεια φεύγει ολόκληρη"
              data-tip-side="left"
            >
              Ακύρωση…
            </Button>
          ))}
      </Writable>
    </li>
  );
}

/** The tip of «Λίστες»: it names the lists of the open sides. */
const listsTip = (sides: 'all' | 'p' | 'c') =>
  sides === 'p'
    ? 'Τα είδη άδειας'
    : sides === 'c'
      ? 'Οι καταστάσεις στελεχών'
      : 'Τα είδη άδειας και οι καταστάσεις στελεχών';

/** Page header, «Ισχύουν τώρα / Έχουν λήξει» switch and the search box. */
function leavesHead(m: LeavesModel) {
  const { state, nav, pm, view, listsTab, nNow, nSoon, overlaps, setOvDlg } = m;
  const sides = sidesOf(state.settings);
  const cadreOnly = sides === 'c';
  const tabs = openTabs('leave', sides, [
    {
      value: 'now',
      label: 'Ισχύουν τώρα (' + nNow + (nSoon ? ' + ' + nSoon + ' φεύγουν' : '') + ')',
      tip:
        nNow +
        ' σε άδεια τώρα' +
        (nSoon ? ' και ' + nSoon + ' που φεύγουν τις επόμενες μέρες (δεν μετρούν ακόμα στους απόντες)' : ''),
    },
    { value: 'back', label: 'Έχουν λήξει', tip: 'Όσοι γύρισαν τις τελευταίες 14 μέρες' },
    { value: LISTS_TAB, label: 'Λίστες', tip: listsTip(sides) },
  ]).map((t) => (cadreOnly && t.value === 'now' ? { ...t, tip: 'Όσες ισχύουν τώρα' } : t));
  const written = [
    fnShown(state.settings, 'hkai') && 'στην ' + HK(),
    fnShown(state.settings, 'strength') && 'στη Δύναμη',
  ].filter(Boolean);
  return (
    <>
      <PageHeader
        level={2}
        title="Άδειες"
        sub={
          'Κανονικές, τιμητικές και αναρρωτικές' + (written.length ? '· γράφονται ' + written.join(' και ') : '') + '.'
        }
      >
        {/* the tab «Αιτήσεις» may be hidden (Ρυθμίσεις › Λειτουργίες) */}
        {tabShown(state.settings, 'records', 'req') && (
          <Button variant="outline" onClick={() => nav.go('records', { stTab: 'req' })}>
            Αιτήσεις
          </Button>
        )}
        <Writable order={!cadreOnly}><Button onClick={() => nav.declare({ cat: 'abs' })}>Νέα άδεια</Button></Writable>
      </PageHeader>
      {!cadreOnly && <OverlapBox overlaps={overlaps} pm={pm} lists={state.settings.lists} onChange={setOvDlg} />}
      {tabs.length > 1 && (
        <div style={{ marginBottom: '12px' }}>
          <Segmented
            value={listsTab ? LISTS_TAB : cadreOnly ? 'now' : view}
            onChange={(v: string) => nav.set({ leaveTab: v })}
            items={tabs}
          />
        </div>
      )}
    </>
  );
}

/** The search box with the number found. */
function leavesSearch(m: LeavesModel) {
  const { q, setQ, dq, list } = m;
  return (
    <div className="toolbar">
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση"
        placeholder="Γράψε επώνυμο…"
        value={q}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
      />
      {dq.trim() && (
        <span className="toolbar__count">
          {list.length} {list.length === 1 ? 'βρέθηκε' : 'βρέθηκαν'}
        </span>
      )}
    </div>
  );
}

/** Props of `LeavesTab`. */
export interface LeavesTabProps {
  /** PA.2: what the status page adds around the list (tiles, cadre rows, a kind filter); none = as before. */
  extras?: ListExtras;
}

export function LeavesTab({ extras }: LeavesTabProps = {}) {
  const m = useLeaves(extras?.kind);
  const { state, view, list, times, setTimes, fix, setFix, end, setEnd, ovDlg, setOvDlg } = m;
  // PA.1: the last inner tab is the editor of the leave lists (leave kinds and cadre absences)
  const lists = kindListsOf('leave', sidesOf(state.settings));
  if (m.listsTab && lists.length)
    return (
      <div>
        {leavesHead(m)}
        <ListEditor ids={lists} />
      </div>
    );
  return (
    <div>
      {leavesHead(m)}
      {extras?.top}
      {!extras?.hideList && (
        <>
          {leavesSearch(m)}
          <div className="ui-card">
            {list.length ? (
              <ul className="rec">{list.map((s) => leaveItem(m, s))}</ul>
            ) : (
              <div className="empty">
                {view === 'now'
                  ? 'Κανείς σε άδεια τώρα ή στις επόμενες μέρες.'
                  : 'Κανείς δεν γύρισε από άδεια τις τελευταίες 14 μέρες.'}
              </div>
            )}
          </div>
        </>
      )}
      {extras?.below}
      {times && <LeaveTimesDialog st={times} onClose={() => setTimes(null)} />}
      {fix && <StatusFixDialog st={fix} onClose={() => setFix(null)} />}
      {ovDlg && <OverlapDialog ov={ovDlg} onClose={() => setOvDlg(null)} />}
      {end && <LeaveEndDialog st={end} onClose={() => setEnd(null)} />}
    </div>
  );
}
