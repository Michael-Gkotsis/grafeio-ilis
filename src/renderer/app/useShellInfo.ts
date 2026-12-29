// Values the top bar and the menus show: the clock text, the undoable action, the ESSO and the menu badges.
// Purpose: `useShellInfo()` and `useNavBadges()` derive them from the store; the first also keeps old «Αναίρεση» toasts honest.
// Does NOT: change state, draw anything or bind keys.
// Owner layer: renderer/app. Why: Shell was 150 lines of derived values before the markup started.
// Covering test: test/screens-main.test.ts (shell snapshots with the clock text and the undo tooltip).
import { useEffect, useMemo } from 'react';
import { DEFAULT_TZ, appVsOs, clockShift, durLabel, osParts, zoneLabel } from '../../shared/dates';
import { isWaiting } from '../../shared/domain';
import { dueCount } from '../../shared/notes';
import { fnShown, sideShown, sidesOf, tabShown } from '../shared/lib/functions';
import { joinWords } from '../shared/lib/joinWords';
import { openNotes } from '../shared/lib/openSide';
import { useScope } from '../shared/model';
import type { AppState } from '../../shared/domain';
import { currentEssos } from '../../shared/rosterLists';
import { essoPersonTxt } from '../../shared/esso';
import { essoRows, isUnit } from '../../shared/mode';
import { personMap } from '../../shared/rules';
import { cadreCounts, statusCounts } from '../pages/statuses';
import { useNowMin } from '../clock';
import { frouraEmpty } from '../sheets';
import { useToastPrune } from '../ui';
import type { NavBadges } from './SideNav';
import { useStore } from './store';

/** At most this many recent actions can be undone; the main process counts the same (db.lastUndoable). */
const UNDO_WINDOW = 50;

const pad2 = (n: number) => String(n).padStart(2, '0');

/** What the app counts by its clock, for the open functions only. */
function countsBy(st: AppState['settings']): string {
  const hkai = fnShown(st, 'hkai');
  const outs = fnShown(st, 'outs');
  const back = outs || fnShown(st, 'records.leave');
  const words = joinWords([hkai && 'η ΗΚΑΙ των 08:00', outs && 'οι έξοδοι', back && 'οι επιστροφές'], 'και');
  return words && ' Με αυτήν ' + (back ? 'μετρούν ' : 'μετρά ') + words + '.';
}

/** The tooltip of the clock: zone, correction and, when they differ, the time on Windows. */
function clockTipOf(st: AppState['settings']): string {
  const fx = clockShift();
  const vs = appVsOs();
  const os = osParts();
  return (
    'Η ώρα της εφαρμογής (' +
    zoneLabel(st.tz || DEFAULT_TZ) +
    (fx ? ' · διόρθωση ' + (fx > 0 ? '+' : '−') + Math.abs(fx) + '′' : '') +
    ').' +
    countsBy(st) +
    ' Κλικ: Ρυθμίσεις › Ώρα και ζώνη ώρας' +
    (Math.abs(vs) >= 1
      ? ' Τα Windows δείχνουν ' + pad2(os.h) + ':' + pad2(os.mi) + ' (διαφέρουν ' + durLabel(vs) + ').'
      : '')
  );
}

/** The numbers on the menu entries. The menu belongs to the CHOSEN scope, also while a page of the own office shows. */
export function useNavBadges(): NavBadges {
  const { state, today, tomorrow } = useStore();
  const nm = useNowMin();
  // a total has no seats of its own: its joined settings would count the services of one office for all of them
  const total = !!useScope().all;
  const guard = useMemo(
    () =>
      !total && fnShown(state.settings, 'guard') && state.people.some((p) => p.active)
        ? frouraEmpty(state, tomorrow)
        : 0,
    [state, tomorrow, total],
  );
  const requests = useMemo(
    () =>
      tabShown(state.settings, 'records', 'req')
        ? state.requests.filter((r) => isWaiting(r) && state.people.some((p) => p.id === r.pid && p.active)).length
        : 0,
    [state.requests, state.people, state.settings],
  );
  const notes = useMemo(
    () => dueCount(openNotes(state.settings, state.notes || []), today),
    [state.notes, state.settings, today],
  );
  // PA.1: the numbers of the rows of the menu group «Καταστάσεις» (the same ones the old tabs showed)
  const people = state.people;
  // with only the cadre open they count the cadre records in force, as the tiles of the pages do
  const cadreOnly = sidesOf(state.settings) === 'c';
  const kinds = useMemo(
    () => (cadreOnly ? cadreCounts(state, today, nm) : statusCounts(state, personMap(people), today, nm)),
    [
      cadreOnly,
      state.statuses,
      state.requests,
      state.cadreAbs,
      state.cadreList,
      state.settings.lists,
      people,
      today,
      nm,
    ],
  );
  return { guard, requests, notes, kinds };
}

/**
 * @returns `hm` (hh:mm app time), `clockTip` (zone, correction and, if different, the Windows time), `lastUndo`
 *   (what the undo button would undo), `essos` (Settings › New ESSO, else the most common among people in strength);
 *   unit mode: `unitN` = [people in strength, how many ΕΣΣΟ they come from]
 */
export function useShellInfo() {
  const { state, audit } = useStore();
  const nm = useNowMin();
  const hm = pad2(Math.floor(nm / 60)) + ':' + pad2(nm % 60);
  // The tooltip explains the clock.
  const clockTip = useMemo(
    () => clockTipOf(state.settings),
    [state.settings.tz, state.settings.clockFix, state.settings.hide, nm],
  );
  // An old «Αναίρεση» toast stays only while its action is still the last one.
  const prune = useToastPrune();
  useEffect(() => {
    prune(audit.find((a) => a.undoable && !a.undone)?.id ?? -1);
  }, [audit, prune]);
  // Like the main process: the first not-yet-undone action among the latest UNDO_WINDOW undoable ones.
  const lastUndo = useMemo(
    () =>
      audit
        .filter((a) => a.undoable)
        .slice(0, UNDO_WINDOW)
        .find((a) => !a.undone),
    [audit],
  );
  // unit mode: «ΜΟΝΑΔΑ 140» (in strength) instead of the ΕΣΣΟ
  const unitMode = isUnit(state.settings);
  const unitN = useMemo((): [number, number] | null => {
    if (!unitMode) return null;
    const active = state.people.filter((p) => p.active);
    return [active.length, essoRows(active).length];
  }, [unitMode, state.people]);
  const soldiers = sideShown(state.settings, 'p');
  const essos = useMemo(
    () => (state.settings.essos ? essoPersonTxt(state.settings.essos) : currentEssos(state.people)),
    [state.settings.essos, state.people],
  );
  // the chip of the ΕΣΣΟ (or «ΜΟΝΑΔΑ 140») is about the soldiers
  return {
    hm,
    clockTip,
    lastUndo,
    essos: soldiers ? essos : '',
    unitN: soldiers ? unitN : null,
  };
}
