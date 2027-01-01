// What the «Δυναμολόγιο» buttons do: change a filter, open or delete a saved list, make the Excel or the print.
// Purpose: `peopleActions`, the handlers of the list as plain functions over the values `usePeople` already holds.
// Does NOT: call a hook (so the hook order of `usePeople` stays as it was) or draw the buttons (ui/).
// Owner layer: renderer/pages/people. Why: moved verbatim from screens/people.ts (Phase 6), to keep `usePeople` short.
// Covering test: test/screens-main.test.ts (the toolbar), test/people-page-view.test.ts (the wording).
import type { Command } from '../../../../shared/commands';
import type { OwnField } from '../../../../core/model/ownField';
import { isOwnFilter, ownFilterText } from '../../../../core/people/ownFilter';
import { dayName, dayWord, dm } from '../../../../shared/dates';
import { unitOf, type SavedView } from '../../../../shared/domain';
import type { Sig } from '../../../../shared/sigs';
import type { Nav, StoreValue } from '../../../shared/model';
import type { HeadPickState } from '../../../entities/doc-head';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';
import { warnN, type Toast } from '../../../shared/ui';
import type { SubRow } from '../../../../shared/mode';
import { filterLabel, type RelRow } from './view';

/** What the handlers read from the list's state. `date` and `today` are ISODate, local time. */
export type PeopleActionsCtx = Pick<StoreValue, 'state' | 'today' | 'run' | 'undoMark'> & {
  date: string;
  nav: Nav;
  toast: Toast;
  setQ: (q: string) => void;
  setSaving: (on: boolean) => void;
  setXl: (busy: boolean) => void;
  /** This time's header choice of the roster (`take` gives it and forgets it). */
  hp: Pick<HeadPickState, 'take'>;
  unit: string;
  room: number | null;
  filter: string;
  dq: string;
  curView: SavedView | undefined;
  views: SavedView[];
  /** Unit mode: the sub-units, for the label of a `sub:` filter. */
  subList: SubRow[];
  /** The religions of the dropdown, for the label of a `rel:` filter. */
  relList: RelRow[];
  /** The specialties of the dropdown, for the label of an `eid:` filter. */
  eidList: RelRow[];
  /** The visible own fields, for the label of an `own:` filter. */
  own: { fields: readonly OwnField[] };
};

/** The text of the toast after the Excel: the file name and the day, or why it did not come out. */
export const exportedText = (file: string, date: string, today: string): string =>
  `Βγήκε ${fileWhere(file)}: ένα φύλλο για κάθε φίλτρο, ${
    date === today ? 'για σήμερα.' : `για ${dayWord(date, today)} ${dm(date)}.`
  }`;

/** The handlers of the list. Pure over `c`; none of them is a hook. */
export function peopleActions(c: PeopleActionsCtx) {
  const {
    state,
    today,
    date,
    nav,
    toast,
    run,
    undoMark,
    setQ,
    setSaving,

    unit,
    room,
    filter,
    dq,
    curView,
    views,
  } = c;
  const setFilter = (f: string) => nav.set({ filter: f });
  const setUnit = (u: string) =>
    nav.set({ unit: u, room: room != null && u !== 'all' && unitOf({ room }, state.settings) !== u ? null : room });
  const setRoom = (r: number | null) =>
    nav.set({
      room: r,
      unit: r != null && unit !== 'all' && unitOf({ room: r }, state.settings) !== unit ? 'all' : unit,
    });
  const clear = () => {
    setQ('');
    nav.set({ filter: 'all', unit: 'all', room: null, pdate: undefined });
  };
  const applyView = (v: SavedView) => {
    if (curView === v) {
      clear();
      return;
    }
    setQ(v.q);
    nav.set({ unit: v.unit, room: v.room, filter: v.filter });
  };
  const delView = async (v: SavedView) => {
    const cmd: Command = {
      t: 'setSettings',
      settings: { views: views.filter((x) => x.id !== v.id) },
      text: `διαγραφή λίστας «${v.name}»`,
    };
    if (await run(cmd, false)) toast({ text: `Διαγράφηκε η λίστα «${v.name}»`, actions: [undoMark()] });
  };
  const saveView = async (name: string) => {
    const v: SavedView = { id: Date.now().toString(36), name, unit, room, filter, q: dq.trim() };
    const cmd: Command = {
      t: 'setSettings',
      settings: { views: [...views, v] },
      text: `αποθηκευμένη λίστα «${name}»`,
    };
    if (await run(cmd, false)) {
      setSaving(false);
      toast({ text: `Αποθηκεύτηκε η λίστα «${name}». Τη βρίσκεις στη γραμμή φίλτρων.` });
    }
  };
  const dateLbl = date === today ? '' : dayName(date, today);
  const filtered = unit !== 'all' || room != null || filter !== 'all' || !!dq.trim();
  const fLabel = isOwnFilter(filter)
    ? ownFilterText(c.own.fields, filter, 'p')
    : filterLabel(filter, c.subList, c.relList, c.eidList);
  return {
    setFilter,
    setUnit,
    setRoom,
    clear,
    applyView,
    delView,
    saveView,
    dateLbl,
    filtered,
    fLabel,
    ...exportActions(c),
  };
}

// The Excel and the print of the roster. `sigs` = signatures and `hid` = header for this time only («Υπογραφές στο χαρτί…»).
function exportActions({ today, date, toast, setXl, hp }: PeopleActionsCtx) {
  const exportXl = async (sigs?: Sig[], hid?: string) => {
    setXl(true);
    try {
      const r = await window.api.exportLists(date, sigs, hid ?? hp.take());
      toast(
        r.ok
          ? { text: exportedText(r.file, date, today), actions: [folderAction()] }
          : { tone: 'bad', title: 'Δεν βγήκε.', text: r.error },
      );
    } finally {
      setXl(false);
    }
  };
  // Συνολικό Δυναμολόγιο με την κεφαλίδα της ΗΚΑΙ, για εκτύπωση (Michael, 17/10)
  const printRoster = async (sigs?: Sig[], hid?: string) => {
    setXl(true);
    try {
      const r = await window.api.exportRoster(today, true, sigs, hid ?? hp.take());
      if (!r.ok) {
        toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      } else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
    } finally {
      setXl(false);
    }
  };
  return { exportXl, printRoster };
}
