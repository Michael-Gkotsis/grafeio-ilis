// Pure view logic of «Σήμερα»: who is away, which records end, the sentence for each ending record and the tasks.
// Purpose: the computations TodayScreen used inline (moved as they were), so the page stays short and they can be read
//   and tested without React.
// Does NOT: render, read the store (callers pass `state`) or change any rule (the rules are in src/shared).
// Owner layer: renderer/pages/today. Why: moved from screens/todayView.ts (Phase 6) together with the small text
//   helpers the component built inline.
// Covering test: test/today-page-view.test.ts, test/screens-main.test.ts (HTML snapshot), test/notes.test.ts.
import type { Boot } from '../../../../shared/api';
import type { AppState, Person, Status } from '../../../../shared/domain';
import { TYPES, TYPE_KEYS, dutyStartOf, kolColName, shortName } from '../../../../shared/domain';
import { dm, dmy, dow, parseD, DOW_GEN, type ISODate } from '../../../../shared/dates';
import { live, isAway, noDutyOf, statusLbl } from '../../../../shared/ranks';
import { awayNow, activePeople, statusesAt, statusesOn, strengthAt } from '../../../../shared/rules';
import { punLbl } from '../../../../shared/punish';
import { HK } from '../../../../shared/unit';
import { returnOf } from '../../../../shared/returns';
import { USB_DAYS, usbAge, type cadreDutyGaps, type maintDueRows } from '../../../../shared/reminders';
import { noteDue, noteGroups, noteHead, noteWho } from '../../../../shared/notes';
import type { Nav } from '../../../shared/model';
import { reqWaiting } from '../../../shared/lib/reqWaiting';
import { isShown } from '../../../shared/lib/shown';
import { fnShown } from '../../../shared/lib/functions';
import type { JobKind } from '../../../shared/lib/todayWidgets';
import { openNotes } from '../../../shared/lib/openSide';
import { dueKey, noteJobDue } from './jobOrder';
export { endRows, scanRecords, type EndRow, type RecordScan } from './endRecords';

/** One person who is away today, with the status that makes them away. */
export interface AwayRow {
  p: Person;
  s: Status;
}

/**
 * Away today with the reason, sorted by status type, end date and name.
 * @param state - the app state
 * @param today - ISODate, local app time
 * @param now - minutes since midnight, local time
 */
export function awayToday(state: AppState, today: ISODate, now: number): AwayRow[] {
  // Like the ΗΚΑΙ (present until 08:00), then whoever came back by now (Michael, 20/10), and the out/DN person by
  // the hour (present until the start of the leave, away until the return), like the Δύναμη screen
  const at = strengthAt(state.rules, today, today, now);
  const out = activePeople(state).flatMap((p): AwayRow[] => {
    const x = statusesAt(state, p.id, today, at).find((q) => isAway(q, state.settings.lists));
    return x ? [{ p, s: x }] : [];
  });
  return out.sort(
    (a, b) =>
      TYPE_KEYS.indexOf(a.s.type) - TYPE_KEYS.indexOf(b.s.type) ||
      a.s.to.localeCompare(b.s.to) ||
      shortName(a.p).localeCompare(shortName(b.p), 'el'),
  );
}

/**
 * Out/DN: until when the person is away («ως 22:00», «ως Δευ 06:00»), else «σήμερα» when the return is unknown.
 * @param state - the app state
 * @param s - the out or DN status
 * @param today - ISODate, local app time
 */
export function outUntilText(state: AppState, s: Status, today: ISODate): string {
  const r = returnOf(state, s.pid, s.from);
  return !r || r.pending || r.open ? 'σήμερα' : 'ως ' + (r.day === today ? '' : dow(r.day) + ' ') + r.time;
}

/**
 * The sentence next to a record that ends today: what happens to the person from tomorrow.
 * @param state - the app state
 * @param s - the ending status
 * @param today - ISODate, local app time
 * @param tomorrow - ISODate, `today + 1`
 * @param now - minutes since midnight, local time
 */
export function endText(state: AppState, s: Status, today: ISODate, tomorrow: ISODate, now: number): string {
  const t = TYPES[s.type];
  if (t.cat === 'abs')
    return awayNow(s, today, now)
      ? 'Αναμένεται επιστροφή' + (s.toTime ? ' στις ' + s.toTime : '')
      : 'Γύρισε στις ' + s.toTime;
  // the sentences below speak about duties and exits: not with that screen closed
  const duties = noDutyOf(s, state.settings.lists) || t.noArmed;
  if (!fnShown(state.settings, duties ? 'guard' : 'outs')) return '';
  // Another medical record that goes on tomorrow: says what remains, not that the person comes back
  const rest = statusesOn(live(state), s.pid, tomorrow).filter((x) => x.id !== s.id && TYPES[x.type].cat !== 'out');
  const lbl = (x: Status) => statusLbl(x, state.settings.lists) + (x.open ? ' χωρίς λήξη' : ' έως ' + dm(x.to));
  const nd = rest.find((x) => noDutyOf(x, state.settings.lists)),
    na = rest.find((x) => TYPES[x.type].noArmed);
  if (noDutyOf(s, state.settings.lists))
    return nd
      ? 'Μένει ' + lbl(nd)
      : na
        ? 'Από αύριο ξαναμπαίνει σε υπηρεσίες, όχι σε ένοπλες (' + lbl(na) + ')'
        : 'Από αύριο ξαναμπαίνει σε υπηρεσίες';
  if (t.noArmed) return nd || na ? 'Μένει ' + lbl((nd || na)!) : 'Από αύριο ξαναμπαίνει και σε ένοπλες θέσεις';
  return 'Από αύριο μπορεί να βγει έξοδο';
}

/** One line of «Πρέπει σήμερα»: what to do, why, and the button that does it. */
export interface TodayTask {
  key: string;
  /** The switch this job belongs to in the layout of «Σήμερα» (`JOB_KINDS`). */
  kind: JobKind;
  title: string;
  sub: string;
  urgent?: boolean;
  /** PE.1: the colour step 1..5 of a job that is an end (`--end-N`); missing = a plain job. */
  step?: 0 | 1 | 2 | 3 | 4 | 5;
  /** When the job is needed, sortable «ΕΕΕΕ-ΜΜ-ΗΗTΩΩ:ΛΛ» (`dueKey`); missing = needed now (PR 2.9, jobOrder.ts). */
  due?: string;
  /** A job with no hour that can wait: it comes after the jobs of today that have one. */
  rest?: true;
  /** The button; '' = a line with no button (L3.6: a job another desk does). */
  btn: string;
  fn: () => void;
}

/** What {@link todayTasks} reads. */
export interface TodayTaskInput {
  state: AppState;
  /** People by id. */
  pm: ReadonlyMap<number, Person>;
  /** ISODate, local app time. */
  today: ISODate;
  /** ISODate, `today + 1`. */
  tomorrow: ISODate;
  /** Number of empty seats in tomorrow's ΦΡΟΥΡΑ. */
  empty: number;
  /** True when the USB copy is due. */
  due: boolean;
  boot: Boot;
  nav: Nav;
  /** «Αντίγραφο σε USB». */
  usb: () => void;
  /** Maintenance of vehicles, weapons and material that is over or due soon (`maintDueRows`). */
  maint?: ReturnType<typeof maintDueRows>;
  /** Cadre services of tomorrow with nobody (`cadreDutyGaps`). */
  cgaps?: ReturnType<typeof cadreDutyGaps>;
}

const itemName = (m: { row: { a: { type: string; no: string } } }) =>
  (m.row.a.type + ' ' + m.row.a.no).trim() || '(χωρίς αριθμό)';

/**
 * The tasks for the maintenance (vehicles in the screen Οχήματα; weapons and material in Οπλισμός › Μητρώο; the overdue first) and for the cadre services with nobody tomorrow.
 * @see test/audit-1811-phase6.test.ts
 */
export function reminderTasks({ state, tomorrow, nav, maint = [], cgaps = [] }: TodayTaskInput): TodayTask[] {
  const maintTask = (key: string, vehicle: boolean): TodayTask[] => {
    const l = maint
      .filter((m) => (m.row.cat?.kind === 'vehicle') === vehicle)
      .sort((a, b) => Number(b.overdue) - Number(a.overdue));
    if (!l.length) return [];
    const od = l.filter((m) => m.overdue).length;
    return [
      {
        key,
        kind: 'maint',
        title: vehicle ? 'Συντήρηση οχημάτων' : 'Συντήρηση οπλισμού και υλικού',
        urgent: od > 0,
        sub:
          (od ? od + (od === 1 ? ' καθυστερημένη' : ' καθυστερημένες') + ' · ' : '') +
          l.length +
          (l.length === 1 ? ' είδος' : ' είδη') +
          ' με συντήρηση: ' +
          l.slice(0, 3).map(itemName).join(', ') +
          (l.length > 3 ? ' κ.ά.' : ''),
        btn: 'Άνοιξε',
        fn: () =>
          vehicle
            ? nav.go('vehicles')
            : nav.go('weapons', { wtab: isShown(state?.settings ?? {}, 'weapons', 'mitroo') ? 'mitroo' : 'yliko' }),
      },
    ];
  };
  return [
    ...maintTask('maintV', true),
    ...maintTask('maintA', false),
    ...(cgaps.length
      ? [
          {
            key: 'cduty',
            kind: 'cduty' as const,
            title: 'Υπηρεσίες στελεχών αύριο, ' + dow(tomorrow) + ' ' + dm(tomorrow),
            sub:
              'Χωρίς κανέναν: ' +
              cgaps
                .slice(0, 4)
                .map((v) => v.name)
                .join(', ') +
              (cgaps.length > 4 ? ' κ.ά.' : ''),
            btn: 'Συμπλήρωσε',
            fn: () => nav.go('cadre', { cview: 'duty', cmonth: tomorrow.slice(0, 7), cdm: 'svc' }),
          },
        ]
      : []),
  ];
}

/** A task whose screen or tab is hidden (Ρυθμίσεις › Λειτουργίες) leaves the list (main #421). */
const TASK_SHOWN: Record<string, (st: AppState['settings']) => boolean> = {
  empty: (st) => isShown(st, 'guard'),
  req: (st) => fnShown(st, 'records.req', 'p'),
  notes: (st) => isShown(st, 'notes'),
  maintV: (st) => isShown(st, 'vehicles'),
  maintA: (st) => isShown(st, 'weapons', 'mitroo') || isShown(st, 'weapons', 'yliko'),
  cduty: (st) => isShown(st, 'cadre', 'duty'),
};

/**
 * What must be done today, numbered on the screen: empty seats tomorrow, requests waiting for an answer, notes whose
 * reminder has come, a USB copy that is due, maintenance that is due and cadre services nobody has tomorrow.
 * @param a - state, today, and the pieces the screen already computed
 */
export function todayTasks(a: TodayTaskInput): TodayTask[] {
  const { state, pm, today, tomorrow, empty, due, boot, nav, usb } = a;
  const tasks: TodayTask[] = [];
  if (empty > 0)
    tasks.push({
      key: 'empty',
      kind: 'seats',
      title: 'Υπηρεσίες αύριο, ' + dow(tomorrow) + ' ' + dm(tomorrow),
      sub: empty + (empty === 1 ? ' κενή θέση' : ' κενές θέσεις') + ' · πριν τις ' + dutyStartOf(state.settings),
      urgent: true,
      due: dueKey(today, dutyStartOf(state.settings)),
      btn: 'Συμπλήρωσε',
      fn: () => nav.go('guard', { guardDate: tomorrow }),
    });
  const waiting = reqWaiting(state.requests).filter((r) => pm.has(r.pid));
  if (waiting.length)
    tasks.push({
      key: 'req',
      kind: 'req',
      title: waiting.length === 1 ? 'Αίτηση περιμένει απάντηση' : waiting.length + ' αιτήσεις περιμένουν απάντηση',
      sub:
        waiting.map((r) => shortName(pm.get(r.pid)!)).join(', ') +
        ' · πάτα «Εγκρίθηκε» ή «Απορρίφθηκε» όταν υπογράψει ο Διοικητής',
      btn: 'Άνοιξε',
      fn: () => nav.go('records', { stTab: 'req' }),
    });
  // Notes whose reminder has come (Michael, 24/10): the oldest first
  const remNotes = noteGroups(
    openNotes(state.settings, state.notes || []).filter((n) => noteDue(n, today)),
    today,
  ).due;
  if (remNotes.length)
    tasks.push({
      key: 'notes',
      kind: 'notes',
      title: remNotes.length === 1 ? 'Σημείωση με υπενθύμιση' : remNotes.length + ' σημειώσεις με υπενθύμιση',
      sub:
        remNotes
          .slice(0, 2)
          .map((n) => {
            const w = noteWho(state, n);
            return (
              (w.kind === 'gen' ? '' : w.label + ': ') +
              '«' +
              noteHead(n.text, 46) +
              '»' +
              (n.remAt ? ' · ' + (n.rem === today ? '' : dm(n.rem!) + ' ') + n.remAt : '') +
              (n.rem! < today ? ' (εκπρόθεσμη)' : '')
            );
          })
          .join(' · ') + (remNotes.length > 2 ? ' · και ' + (remNotes.length - 2) + ' ακόμα' : ''),
      urgent: remNotes.some((n) => n.rem! < today),
      // a reminder with an hour is a job at that hour (P-109 b); the others are needed now
      ...noteJobDue(remNotes, today),
      btn: 'Δες τις',
      fn: () => nav.go('notes', { nfilter: 'rem' }),
    });
  if (due)
    tasks.push({
      key: 'usb',
      kind: 'usb',
      title: 'Αντίγραφο σε USB',
      sub:
        (boot.lastUsb ? 'Πέρασαν ' + usbAge(boot.lastUsb, today) + ' μέρες από το τελευταίο' : 'Δεν έχει παρθεί ποτέ') +
        '. Αν χαλάσει ο δίσκος του PC, χάνονται όλα (κάθε ' +
        USB_DAYS +
        ' μέρες).',
      btn: 'Αντίγραφο σε USB',
      fn: usb,
    });
  return [...tasks, ...reminderTasks(a)].filter((t) => TASK_SHOWN[t.key]?.(state.settings) ?? true);
}

/**
 * The sub-title of the page header: the date and how many things wait for the user.
 * @param today - ISODate, local app time
 * @param taskCount - number of lines in «Πρέπει σήμερα»
 * @param empty - number of empty seats in tomorrow's ΦΡΟΥΡΑ
 * @param dutyStart - the clock time duties start (settings), e.g. «08:00»
 */
export function todaySub(today: ISODate, taskCount: number, empty: number, dutyStart: string): string {
  const head = 'Ημερήσια κατάσταση ' + DOW_GEN[parseD(today).getDay()] + ' ' + dmy(today) + '. ';
  if (!taskCount) return head + 'Τίποτα δεν περιμένει από σένα αυτή τη στιγμή.';
  const n = taskCount + (taskCount === 1 ? ' πράγμα θέλει εσένα' : ' πράγματα θέλουν εσένα');
  return head + n + (empty > 0 ? '. Το πρώτο πριν τις ' + dutyStart + '.' : '.');
}

/**
 * «έως 12/03 08:00» or «χωρίς λήξη»: when a status ends.
 * @param s - the status (`to` is ISODate, `toTime` an optional «HH:MM»)
 */
export function untilText(s: Status): string {
  return s.open ? 'χωρίς λήξη' : 'έως ' + dm(s.to) + (s.toTime ? ' ' + s.toTime : '');
}

/**
 * The note line under a prevented (κωλυόμενος) person: what the status is, without the end.
 * @param s - the κωλυόμενος status
 * @param lists - the settings lists (leave kinds)
 */
export function kolNote(s: Status, lists: AppState['settings']['lists']): string {
  if (s.type === 'STEP') return [TYPES.STEP.long, s.note].filter(Boolean).join(' · ');
  if (s.type === 'LEAVE') return [statusLbl(s, lists), s.note].filter(Boolean).join(' · ');
  return s.note || 'Κωλυόμενος';
}

/**
 * The badge text of a prevented person: the ΗΚΑΙ column that loses him, or «παρών».
 * @param minus - true when he is taken off the present count
 * @param col - the ΗΚΑΙ column code, `-` or empty when none
 */
export function kolBadge(minus: boolean, col: string | undefined, hk = true): string {
  if (!minus) return 'παρών';
  if (col && col !== '-') return kolColName(col);
  return hk ? 'εκτός ' + HK() : 'απών';
}

/**
 * The tooltip of that badge.
 * @param minus - true when he is taken off the present count
 * @param col - the ΗΚΑΙ column code, `-` or empty when none
 */
export function kolBadgeTip(minus: boolean, col: string | undefined, hk = true): string {
  if (!hk) return minus ? 'Αφαιρείται από τους παρόντες' : 'Μένει στους παρόντες';
  if (!minus) return 'Μένει στους παρόντες, δεν μπαίνει στην ' + HK();
  return (
    'Αφαιρείται από τους παρόντες· ' +
    (col && col !== '-' ? 'στην ' + HK() + ': ' + kolColName(col) : 'δεν μετρά σε στήλη της ' + HK())
  );
}

/**
 * The record label in «Λήγουν»: «ποινή (…)» for a penalty, else the status label.
 * @param s - the status
 * @param lists - the settings lists
 */
export function recordWhat(s: Status, lists: AppState['settings']['lists']): string {
  return s.type === 'PUN' ? 'ποινή (' + punLbl(s.kind) + ')' : statusLbl(s, lists);
}

/**
 * The time cell of a news line: nothing for today, else «Τρι 12/03 », followed by the bold time in the screen.
 * @param day - ISODate of the entry
 * @param today - ISODate, local app time
 */
export function newsDay(day: ISODate, today: ISODate): string {
  return day === today ? '' : dow(day) + ' ' + dm(day) + ' ';
}
