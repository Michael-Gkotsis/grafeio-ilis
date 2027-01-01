// A table of a form becomes a table of records (a thing of «Αναλύσεις»), or a list again.
//
// Purpose: `newRec`, `recCols` (the first columns), `setTable` (table `i` of the form and of its builder options
//   becomes `{ of }` or `{ kind }`), `setFileTable` (the same for a file of the user).
// Does NOT: make the values of the paper (recResolve.ts) or the Excel of the template (main/reports.ts).
// Owner layer: core/reports (pure). Why: a thing is stored as a «Κενός πίνακας» with `rec`, never as a new kind, so an
//   older version still opens the form; the switch must leave nothing of the other shape behind.
// Covering test: test/rec-screens-model.test.ts.
import type { BuildCol, BuildOpts, BuildTable, RepKind, RepTable, Report } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { THINGS } from '../tableview/things/catalogue';
import type { PeriodSpec } from '../tableview/types';
import { BLANK_ROWS } from './kinds';
import { colsForKind } from './kindCols';
import { defaultPick, pickForKind } from './picks';
import { blankBuild, PRESETS } from './presets';
import type { RecDef, RecOf } from './recShape';
import { X_KEY, xDefs } from './xCols';

// why: «today» for what is true of a day, a month for what is counted over days, the coming days for «Λήξεις»
const PERIOD: Record<RecOf, PeriodSpec> = {
  soldier: { k: 'today' },
  cadre: { k: 'today' },
  status: { k: 'today' },
  seat: { k: 'today' },
  weapon: { k: 'today' },
  place: { k: 'today' },
  wmove: { k: 'today' },
  out: { k: 'today' },
  vehicle: { k: 'month' },
  material: { k: 'today' },
  aev: { k: 'month' },
  req: { k: 'month' },
  smove: { k: 'month' },
  end: { k: 'ahead', days: 30 },
  note: { k: 'month' },
  cabs: { k: 'month' },
  cduty: { k: 'month' },
  cmeas: { k: 'today' },
  room: { k: 'today' },
  bed: { k: 'today' },
  locker: { k: 'today' },
};

// as many as a portrait page holds next to the name
const COLS: Record<RecOf, string[]> = {
  soldier: ['f.rank'],
  cadre: ['cadre.rank', 'cadre.role', 'cadre.state'],
  status: ['status.kind', 'status.why', 'status.from', 'status.to'],
  seat: ['seat.day', 'seat.service', 'seat.seat', 'seat.hours'],
  weapon: ['wpn.type', 'wpn.state', 'wpn.holder'],
  place: ['place.weapon', 'place.holder', 'place.state'],
  wmove: ['wmove.no', 'wmove.reason', 'wmove.outDay', 'wmove.inDay'],
  out: ['out.kind', 'out.from', 'out.to'],
  vehicle: ['veh.type', 'veh.state', 'veh.km'],
  material: ['mat.cat', 'mat.qty', 'mat.holder', 'mat.state'],
  aev: ['aev.day', 'aev.what', 'aev.km', 'aev.who'],
  req: ['req.text', 'req.day', 'req.from', 'req.to', 'req.answer'],
  smove: ['smove.what', 'smove.where', 'smove.from', 'smove.to'],
  end: ['end.kind', 'end.day', 'end.left'],
  note: ['note.at', 'note.who', 'note.rem'],
  cabs: ['cabs.kind', 'cabs.from', 'cabs.to', 'cabs.days'],
  cduty: ['cduty.service', 'cduty.day', 'cduty.dow'],
  cmeas: ['cmeas.name', 'cmeas.from', 'cmeas.to'],
  room: ['rm.beds', 'rm.taken', 'rm.free', 'rm.cover'],
  bed: ['bed.room', 'bed.state', 'bed.who', 'bed.locker'],
  locker: ['lk.room', 'lk.state', 'lk.who'],
};

// why: distances have five or six digits; a year or a serial number must never get a dot, so the list is explicit
const DOTTED = new Set(['km', 'lastKm', 'nextKm', 'kmLeft', 'dist'].map((k) => X_KEY + 'veh.' + k));
for (const k of ['aev.km', 'aev.kmsince']) DOTTED.add(X_KEY + k);

/** The options a new column of a table of records starts with. */
export const recColOpts = (key: string): { dot: true } | undefined => (DOTTED.has(key) ? { dot: true } : undefined);

/** @param many - the rows come from all the offices (the choice can be changed on «Ποια μπαίνουν») */
export const newRec = (of: RecOf, many?: boolean): RecDef => ({
  ...(many ? { v: 2 as const, offices: {} } : { v: 1 as const }),
  of,
  period: PERIOD[of],
});

// a list of people of many offices reads «Γραφείο, βαθμός, ονοματεπώνυμο»
const PEOPLE: readonly RecOf[] = ['soldier', 'cadre'];
const RANKS = ['f.rank', 'cadre.rank'];

/** Α/Α, the name of the record and its first columns; with `many` also «Γραφείο». */
export function recCols(s: AppState, of: RecOf, many?: boolean): BuildCol[] {
  const defs = xDefs(s, of, many);
  const pick = (id: string) => defs.find((d) => d.k === X_KEY + id);
  const people = !!many && PEOPLE.includes(of);
  const rank = COLS[of].filter((id) => RANKS.includes(id));
  const ids = people ? [...rank, 'label'] : ['label', ...COLS[of]];
  return [
    { f: 'aa', h: 'Α/Α', w: 'narrow' },
    ...[...(many ? ['office'] : []), ...ids].flatMap((id): BuildCol[] => {
      const d = pick(id);
      const o = d && recColOpts(d.k);
      const h = people && id === 'label' ? 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ' : d?.head;
      return d ? [{ f: d.k, h: h!, w: 'auto', ...(o ? { o } : {}) }] : [];
    }),
  ];
}

// as the title: the name follows the thing only while it is the one a start gave, never the name the user wrote
const NAME_GEN: Record<RecOf, string> = {
  soldier: 'στρατιωτών',
  cadre: 'στελεχών',
  status: 'καταστάσεων',
  seat: 'υπηρεσιών',
  weapon: 'όπλων',
  place: 'θέσεων όπλων',
  wmove: 'κινήσεων όπλων',
  out: 'εξοδούχων',
  vehicle: 'οχημάτων',
  material: 'υλικών',
  aev: 'συντηρήσεων και καυσίμων',
  req: 'αιτήσεων',
  smove: 'κινήσεων δύναμης',
  end: 'λήξεων',
  note: 'σημειώσεων',
  cabs: 'απουσιών στελεχών',
  cduty: 'υπηρεσιών στελεχών',
  cmeas: 'μέτρων στελεχών',
  room: 'θαλάμων',
  bed: 'κρεβατιών',
  locker: 'φοριαμών',
};
/** The untouched name of a form whose first table becomes `to`. */
export const nameFollowing = (to: Target): string =>
  to.of ? 'Κατάσταση ' + NAME_GEN[to.of] : to.kind === 'people' || to.kind === 'cadre' ? PRESETS[0].name : 'Κατάσταση';

/** The form and its builder options. */
export interface FormParts {
  r: Report;
  build: BuildOpts;
}
/** What a table becomes. */
export type Target =
  | { of: RecOf; many?: boolean; kind?: undefined }
  | { kind: RepKind; of?: undefined; many?: undefined };

const autoTitle = (of: RecOf): string => 'ΚΑΤΑΣΤΑΣΗ ' + (of === 'soldier' ? 'ΣΤΡΑΤΙΩΤΩΝ' : THINGS[of].gen);
const PLAIN = 'ΚΑΤΑΣΤΑΣΗ';

// the titles the app itself writes: those of the ready examples and of an empty form
const APP_TITLES = new Set(['', PLAIN, ...PRESETS.map((p) => p.opts.title)]);
// the title follows the thing only while it is the one the app gave
function titleFor(title: string, was: RecOf | undefined, of: RecOf | undefined): string {
  const own = !APP_TITLES.has(title) && !(was && title === autoTitle(was));
  if (own) return title;
  return of ? autoTitle(of) : PLAIN;
}

// the columns a list of `kind` starts with
const listCols = (kind: RepKind): BuildCol[] => colsForKind(blankBuild().cols, kind);

// what of a table of the form says who is in it
function whoOf<T extends Report | RepTable>(t: T, to: Target): T {
  const { rec: _rec, src: _s, who: _w, ana: _a, hk: _h, ...rest } = t;
  const kind: RepKind = to.of ? 'blank' : to.kind;
  const base = pickForKind('blank', defaultPick(), 'name', kind);
  const blank = to.of ? 1 : kind === 'blank' ? BLANK_ROWS : null;
  return {
    ...rest,
    kind,
    ...(blank ? { pick: { ...base.pick, mode: 'all', n: blank }, sort: 'pick' } : { pick: base.pick, sort: base.sort }),
    ...(to.of ? { rec: newRec(to.of, to.many) } : {}),
  } as T;
}

// what of the builder options of a table follows: its columns and the rows of a «Κενός πίνακας»
function buildOf<T extends BuildTable | BuildOpts>(s: AppState, t: T, to: Target): T {
  const { grid: _g, nrows: _n, who: _w, src: _s, ...rest } = t as BuildTable;
  const nrows = to.of ? 1 : to.kind === 'blank' ? BLANK_ROWS : undefined;
  return {
    ...rest,
    ...(to.of ? { kind: 'blank' } : 'kind' in rest ? { kind: to.kind } : {}),
    cols: to.of ? recCols(s, to.of, to.many) : listCols(to.kind),
    ...(nrows ? { nrows } : {}),
  } as unknown as T;
}

/**
 * A form on a file of the user: table `i` becomes `to`. Its columns are read again from the headings of the file, so
 * only who is in it changes here.
 */
export function setFileTable(r: Report, i: number, to: Target): Report {
  if (i === 0) return { ...whoOf(r, to), split: 'none', splitBy: undefined };
  const old = r.more?.[i - 1];
  return old ? { ...r, more: (r.more || []).map((t) => (t.id === old.id ? whoOf(t, to) : t)) } : r;
}

/** Table `i` (0 = the first) becomes `to`. Call it to make a table of records, or to leave one. */
export function setTable(s: AppState, { r, build }: FormParts, i: number, to: Target): FormParts {
  if (i === 0) {
    const was = r.rec?.of;
    return {
      r: { ...whoOf(r, to), split: 'none', splitBy: undefined },
      build: { ...buildOf(s, build, to), title: titleFor(build.title, was, to.of) },
    };
  }
  const old = r.more?.[i - 1];
  const bt = build.more?.[i - 1];
  if (!old || !bt) return { r, build };
  return {
    r: { ...r, more: (r.more || []).map((t) => (t.id === old.id ? whoOf(t, to) : t)) },
    build: { ...build, more: (build.more || []).map((t) => (t.id === bt.id ? buildOf(s, t, to) : t)) },
  };
}
