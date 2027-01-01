// State of the «Σήμερα» page: every number and list the screen shows, computed once per render.
// Purpose: `useToday`, the hooks of `TodayScreen`, in the order the screen always called them.
// Does NOT: draw anything (ui/) or hold the rules (model/view.ts and src/shared).
// Owner layer: renderer/pages/today. Why: moved verbatim from screens/today.ts (Phase 6); hook order is unchanged.
// Covering test: test/screens-main.test.ts, test/notes.test.ts, test/today-page-view.test.ts.
import { useMemo, useState } from 'react';
import { useNav, useOrg, usePool, useReadOnly, useStore, useUsbCopy } from '../../../shared/model';
import { useNowMin } from '../../../shared/lib/clock';
import { frouraEmpty } from '../../../shared/lib/sheets/froura';
import type { AppState, Status } from '../../../../shared/domain';
import type { ISODate } from '../../../../core/lib/dates';
import { kolView, personMap, strengthOf, strengthAt } from '../../../../shared/rules';
import { nowHM } from '../../../../shared/dates';
import { withAutoOuts } from '../../../../core/outs/autoOut';
import { cadreDutyGaps, maintDueRows, newsSince, usbDue } from '../../../../shared/reminders';
import { outCountOn } from '../../../../shared/weaponView';
import { withBelow } from '../../../../core/org/pool';
import { brokenSeats } from './brokenTask';
import { dutiesKept } from './dutiesKept';
import { useEndRows } from './useEndRows';
import { awayToday, endText, outUntilText, scanRecords } from './view';
import { sinceDay } from './endedSince';
import { openEnds } from '../../../shared/lib/openSide';
import { openScan } from './closed';
import { cadreToday } from './cadreToday';
import { sidesOf } from '../../../shared/lib/functions';

/** What follows «Ρυθμίσεις › Λειτουργίες»: the ends without the closed functions, and the cadre numbers of «Σήμερα». */
function useShownParts(state: AppState, today: ISODate) {
  // PE.1: the ends of «Λήξεις», once per change of the records
  const endRowsAll = useEndRows(state, today);
  const endAll = useMemo(() => openEnds(state, endRowsAll), [state, endRowsAll]);
  // «Στρατιώτες» closed: the boxes and cards count the cadre
  const cadre = useMemo(
    () => (sidesOf(state.settings) === 'c' ? cadreToday(state, today) : null),
    [state, today],
  );
  return { endAll, cadre };
}

/** Which empty-seat jobs «Σήμερα» asks for: a higher office with no duties of its own is not asked to fill any. */
function useDutiesKept(state: AppState) {
  const { org } = useOrg();
  // a copy shown read only keeps its jobs
  const ro = useReadOnly();
  return dutiesKept(state, ro ? 0 : (org?.children.length ?? 0));
}

/** Maintenance of vehicles, weapons and material that is over or due soon; cadre services with nobody tomorrow. */
function useReminders(state: AppState, today: ISODate, tomorrow: ISODate) {
  const maint = useMemo(
    () => maintDueRows(state, today),
    [state.people, state.cadreList, state.assets, state.settings, today],
  );
  const gaps = useMemo(() => cadreDutyGaps(state, tomorrow), [state.settings, state.cadreDuties, tomorrow]);
  return { maint, gaps };
}

/**
 * Seats that hold a person the rules forbid today, or a man who left on any later day; a unit also sees the men of the
 * offices below once their pools are loaded (no call of its own).
 */
function useBrokenSeats(state: AppState, today: ISODate) {
  const { pools } = usePool();
  return useMemo(() => brokenSeats(withBelow(state, pools), today), [state, pools, today]);
}

/**
 * Everything the screen reads and calls.
 * @returns the store pieces (`state`, `today`, `tomorrow`, `boot`), `nav`, `usb`, the dialog flag `forms` with
 *   `setForms`, the counts `c`, the lists `away`, `kol`, `news`, the scan of records (`ending`, `endTom`, `expired`,
 *   `nRec`), the numbers `empty`, `wOut`, `now`, `keeps` (dutiesKept.ts), the flag `due`, and the closures `outUntil`, `endTxt`
 */
export function useToday() {
  const { state, today, tomorrow, boot, audit } = useStore();
  const nav = useNav();
  const usb = useUsbCopy();
  const [forms, setForms] = useState(false);
  const due = usbDue(boot.lastUsb, today);
  const news = newsSince(audit, boot.seenUntil, boot.sessionStart);
  const pm = personMap(state.people);
  const now = useNowMin();
  // automatic exit holders (core/outs/autoOut.ts) count as away from the start of going out, like a saved exit
  const view = useMemo(() => withAutoOuts(state, today), [state, today]);
  const c = useMemo(() => strengthOf(view, today, strengthAt(state.rules, today, today, now)), [view, today, now]);
  // Away today with the reason and until when; the list stops at 12, the rest are on the Δύναμη screen
  const away = useMemo(() => awayToday(view, today, now), [view, today, now]);
  // Out/DN: until when the person is away («ως 22:00», «ως Δευ 06:00»), else «σήμερα» when the return is unknown
  const outUntil = (s: Status) => outUntilText(state, s, today);
  const keeps = useDutiesKept(state);
  const empty = keeps.guard ? frouraEmpty(state, tomorrow) : 0;
  const seats = useBrokenSeats(state, today);
  // People prevented (κωλυόμενοι) declared today (duty outside our unit), at the same moment as the present count
  const kol = useMemo(() => kolView(state, today, strengthAt(state.rules, today, today, now)), [state, today, now]);
  // Weapons out now: the same people the Οπλισμός header counts (movements and armed duties)
  const wOut = useMemo(
    () => outCountOn(state, today, nowHM()),
    [
      state.people,
      state.settings,
      state.rules,
      state.guards,
      state.dutyLog,
      state.weaponLog,
      state.dutyFix,
      today,
      now,
    ],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  // One scan of all statuses, only when they change (not on every render of «Σήμερα»)
  // (P-105: it looks back to the day of the last use, so a Monday after a weekend names what ended and who came back)
  const since = useMemo(() => sinceDay(audit, boot.seenUntil, today), [audit, boot.seenUntil, today]);
  const scan = useMemo(
    () => scanRecords(state, pm, today, tomorrow, since),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.statuses, state.settings.lists, state.people, today, tomorrow, since],
  );
  const { endAll, cadre } = useShownParts(state, today);
  const endTxt = (s: Status) => endText(state, s, today, tomorrow, now);
  const { maint, gaps } = useReminders(state, today, tomorrow);
  const cgaps = keeps.cadre ? gaps : [];
  return {
    state,
    today,
    tomorrow,
    boot,
    nav,
    usb,
    forms,
    setForms,
    due,
    news,
    pm,
    now,
    c,
    away,
    outUntil,
    empty,
    keeps,
    broken: seats.k,
    brokenLeft: seats.left,
    kol,
    wOut,
    scan: openScan(state, scan),
    endAll,
    cadre,
    endTxt,
    maint,
    cgaps,
  };
}
