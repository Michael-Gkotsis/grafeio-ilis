// What the buttons of the «Εξοδούχοι» screen do: propose by rooms, everybody who can, night training, save.
// Purpose: `makeOutsActions`, plain closures (no hooks) built on every render from the screen's state.
// Does NOT: hold state or draw; it only calls `run`, `toast` and the draft setters it is given.
// Owner layer: renderer/pages/outs. Why: moved verbatim from screens/guard.ts (Phase 6).
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import type { Toast } from '../../../shared/ui';
import type { StoreValue } from '../../../shared/model';
import { personMap } from '../../../../shared/rules';
import { dayWord, dm, type ISODate } from '../../../../shared/dates';
import { shortName, type AppState, type Person } from '../../../../shared/domain';
import { isDeprivation } from '../../../../shared/punish';
import { dutyEndsAfterOut } from '../../../../core/outs/autoOut';
import { canLeft, leftOutText, withEndNotes } from './outsPress';
import { roomsTxt, type AwayMap, type OutDraft, type OutVal, type toChanges } from './view';

/** What the actions read and call. */
export interface ActionsIn {
  state: AppState;
  run: StoreValue['run'];
  undoMark: StoreValue['undoMark'];
  toast: Toast;
  today: ISODate;
  date: ISODate;
  rooms: number[] | null;
  people: Person[];
  room: number | null;
  reasons: Record<number, string | null>;
  aways: AwayMap;
  draft: OutDraft;
  setDraft: (v: OutDraft | ((d: OutDraft) => OutDraft)) => void;
  /** The remarks of the day (the draft); `setNotes` is missing in the tests that only fill the draft. */
  notes?: Record<number, string>;
  setNotes?: (v: Record<number, string> | ((n: Record<number, string>) => Record<number, string>)) => void;
}

/** What «Αποθήκευση» reads. */
export interface SaveIn {
  run: StoreValue['run'];
  undoMark: StoreValue['undoMark'];
  toast: Toast;
  date: ISODate;
  changes: ReturnType<typeof toChanges>;
  noteChanges: { pid: number; note: string }[];
  /** People who go out against the rules or ΔΝ without the right: saving then asks for `force`. */
  warns: unknown[];
  nChanges: number;
  /** «ΔΝ ΣΚ» people who come back on Sunday morning, and those whose leave starts on Sunday. */
  sunBackOnly: { pid: number }[];
  sunLeave: { pid: number }[];
  pmO: Map<number, Person>;
  /** «Αυτόματοι εξοδούχοι» are on: the command gets `auto` («Μένει» instead of no status). */
  auto: boolean;
  setConfirm: (v: boolean) => void;
}

/** «Πρόταση»: the rooms of the day go out (those kept in by the rules stay), the draft is replaced. */
export function makeByRooms(a: ActionsIn) {
  const { rooms, people, reasons, aways, draft, setDraft, toast } = a;
  return () => {
    if (!rooms) return;
    const n: OutDraft = Object.fromEntries(
      people
        .filter((p) => p.room != null && rooms.includes(p.room) && !reasons[p.id] && !aways.has(p.id))
        .map((p) => [p.id, draft[p.id] === 'DN' || draft[p.id] === 'DNSK' ? draft[p.id] : 'OUT']),
    );
    setDraft(n);
    // Q6: a man whose duty is still running when the exit starts gets the remark with the hour his exit starts
    a.setNotes?.((nn) => withEndNotes(nn, Object.keys(n).map(Number), dutyEndsAfterOut(a.state, a.date)));
    const kept = people.filter(
      (p) => p.room != null && rooms.includes(p.room) && reasons[p.id] && !aways.has(p.id),
    ).length;
    toast({
      text:
        'Πρόταση: θάλαμοι ' +
        roomsTxt(rooms, a.state.settings) +
        ' έξω (' +
        Object.keys(n).length +
        '). ' +
        kept +
        ' από αυτούς μένουν λόγω κανόνων και μπαίνουν στους Παραμένοντες.',
    });
  };
}

/**
 * «Όλοι όσοι μπορούν: έξοδος»: «Έξοδος» for everybody allowed who has no choice yet (in the picked room, if any).
 * A man whose duty of yesterday ends after the exit start (the guard changes at 13:00 on a holiday, the exit starts at
 * 09:00) gets the remark «Βγαίνει 13:00 (τέλος υπηρεσίας)»: his exit starts when his duty ends (P-155 a, Michael Q6).
 * On a past day the toast names the men a seat or a status of that day left out (P-259 b).
 */
export function makeAllCan(a: ActionsIn) {
  const { state, date, today, people, reasons, aways, room, draft, setDraft, setNotes, toast } = a;
  return () => {
    const go = canLeft(people, reasons, aways, draft, room);
    setDraft((d) => ({ ...d, ...Object.fromEntries(canLeft(people, reasons, aways, d, room).map((p) => [p.id, 'OUT' as OutVal])) }));
    setNotes?.((n) => withEndNotes(n, go.map((p) => p.id), dutyEndsAfterOut(state, date)));
    if (!(date < today)) return;
    const left = people
      .filter((p) => reasons[p.id] && !aways.has(p.id) && !draft[p.id] && (room == null || p.room === room))
      .map((p) => ({ p, why: reasons[p.id] as string }));
    if (left.length) toast({ text: leftOutText(date, left) });
  };
}

/**
 * «Βραδινή εκπαίδευση» (Michael, 13/10): the day does not count in anybody's out-deprivation and their end dates
 * move by themselves; the toast says who moved.
 */
export function makeSetNight(a: ActionsIn) {
  const { state, run, undoMark, toast, today, date } = a;
  return async (on: boolean) => {
    const before = new Map(state.statuses.filter(isDeprivation).map((x) => [x.id, x.to]));
    const next = await run({ t: 'setNightTraining', date, on }, false);
    if (!next) return;
    const pm = personMap(next.people);
    const moved = next.statuses
      .filter((x) => before.has(x.id) && before.get(x.id) !== x.to)
      .map((x) => shortName(pm.get(x.pid)!) + ' ως ' + dm(x.to));
    toast({
      text:
        (on ? 'Βραδινή εκπαίδευση ' : 'Χωρίς βραδινή εκπαίδευση ') +
        dayWord(date, today) +
        ' ' +
        dm(date) +
        '. ' +
        (moved.length ? 'Στέρηση εξόδου: ' + moved.join(', ') + '.' : on ? 'Δεν μετρά στη στέρηση εξόδου.' : ''),
      actions: [undoMark()],
    });
  };
}

/** «Αποθήκευση» of the confirm dialog: runs `outs`; on success closes the dialog and says what was saved. */
export function makeSave(a: SaveIn) {
  const { run, undoMark, toast, date, changes, noteChanges, warns, nChanges, sunBackOnly, sunLeave, pmO, setConfirm } =
    a;
  const auto = a.auto ? { auto: true as const } : {};
  const names = (xs: { pid: number }[]) => xs.map((x) => shortName(pmO.get(x.pid)!)).join(', ');
  return async () => {
    const done = await run(
      {
        t: 'outs',
        date,
        changes,
        notes: noteChanges.length ? noteChanges : undefined,
        force: warns.length > 0 || undefined,
        ...auto,
      },
      false,
    );
    if (!done) return false;
    setConfirm(false);
    toast({
      text:
        'Αποθηκεύτηκαν οι εξοδούχοι ' +
        dm(date) +
        ' (' +
        nChanges +
        ' αλλαγές)' +
        (sunBackOnly.length ? '. Γυρίζουν Κυριακή πρωί: ' + names(sunBackOnly) : '') +
        (sunLeave.length ? '. Άδεια από Κυριακή: ' + names(sunLeave) : ''),
      actions: [undoMark()],
    });
    return true;
  };
}

/** The four handlers of the screen: {@link makeByRooms}, {@link makeAllCan}, {@link makeSetNight}, {@link makeSave}. */
export function makeOutsHandlers(a: ActionsIn, save: Omit<SaveIn, 'run' | 'undoMark' | 'toast' | 'date'>) {
  const { run, undoMark, toast, date } = a;
  return {
    byRooms: makeByRooms(a),
    allCan: makeAllCan(a),
    setNight: makeSetNight(a),
    save: makeSave({ run, undoMark, toast, date, ...save }),
  };
}
