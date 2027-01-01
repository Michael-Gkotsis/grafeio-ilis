// «Έντυπα» with closed functions: what the form page may offer and how it words it.
//
// Purpose: `offeredKinds`, `firstKind`, `kindHelp`, `fieldShown`, `fieldWords`, `condShown`, `tipShown`,
//   `countOffered`,
//   `metricLabel`, `groupTitle`, `plainWords`, `shownPresets`; the form itself is in shared/lib/formShown.ts.
// Does NOT: change a form, a paper or the engine (core/reports never reads `settings.hide`). A thing a form already
//   uses stays in its editor: only the offer of closed things goes (the caller adds the one in use).
// Owner layer: renderer/pages/reports. Why: one place decides, the components ask (@decision Michael 23/12).
// Covering test: test/closed-reports.test.ts.
import { TYPES, type TypeKey } from '../../../../shared/domain';
import {
  DEF_CATS,
  ST_CATS,
  FIELDS,
  PRESETS,
  REP_CONDS,
  REP_KINDS,
  type RepKind,
  type RepPick,
  type Report,
} from '../../../../shared/reports';
import type { ValueTable } from '../../../../core/model/reportTypes';
import type { Metric } from '../../../../core/reports/metricDefs';
import type { Settings } from '../../../../core/model/settings';
import { fnShown, sideShown, sidesOf, type Fn } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { upper } from '../../../../shared/text';
import { HK } from '../../../../shared/unit';
import { catShown, formShown, kindShown, metricShown, typeShown } from '../../../shared/lib/formShown';

export { catShown, formShown, kindShown, metricShown, typeShown } from '../../../shared/lib/formShown';

type Hide = Pick<Settings, 'hide'>;
type Preset = (typeof PRESETS)[number];
type CondId = (typeof REP_CONDS)[number]['id'];

// words that name a function, to leave a sentence or a bracket of a closed function out
const WORDS: readonly [fn: Fn, word: RegExp][] = [
  ['hkai', /ΗΚΑ[ΙΛΠ]/],
  ['guard', /υπηρεσί|φρουρ/i],
  ['outs', /εξοδούχ|έξοδ|(^|[^Α-Ω])ΔΝ/i],
  ['weapons', /όπλ|οπλισμ/i],
  ['records.med', /ιατρικ/i],
  ['records.pun', /ποιν[έήώ]/i],
  ['records.leave', /άδει/i],
  ['cadre', /στελέχ|στέλεχ|στελεχ/i],
  ['people', /στρατιώτ|στρατιωτ/i],
];

/** Does the text name a closed function? `not` = a function whose word means another thing in this text. */
export const namesClosed = (st: Hide, text: string, not?: Fn): boolean =>
  WORDS.some(([fn, word]) => fn !== not && word.test(text) && !fnShown(st, fn));

/** A name without the brackets that name a closed function; the name itself stays. */
export const shortNamed = (st: Hide, label: string): string =>
  label.replace(/\s*\([^()]*\)/g, (b) => (namesClosed(st, b) ? '' : b));

/** A help text without the brackets and the sentences that name a closed function. */
export function tipShown(st: Hide, tip: string): string {
  return shortNamed(st, tip)
    .split(/(?<=\.)\s+/)
    .filter((s) => !namesClosed(st, s))
    .join(' ');
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The words of a count or a row without «ΗΚΑΙ» when that function is closed. */
export function plainWords(st: Hide, text: string): string {
  if (fnShown(st, 'hkai')) return text;
  const cut = text.replace(/ΗΚΑ[ΙΛΠ] γραμμή: /g, 'Γραμμή: ').replace(/ της ΗΚΑ[ΙΛΠ]/g, '');
  return capital(cut.replace(/(^|[+−] )ΗΚΑ[ΙΛΠ]:? /g, '$1'));
}

/** A count is offered in a list: its function and its side are open. */
export const countOffered = (st: Hide, m: Pick<Metric, 'id' | 'off' | 'side'>): boolean =>
  !m.off && metricShown(st, m.id) && (!m.side || sideShown(st, m.side));

/** The name of a count of the list. */
export function metricLabel(st: Hide, id: string, label: string): string {
  if (id === 'str.all' && sidesOf(st) !== 'all') return 'Σε δύναμη';
  return plainWords(st, label);
}

/** The title of a group of counts. */
export function groupTitle(st: Hide, title: string): string {
  if (!fnShown(st, 'hkai') && /^Σύνολα ΗΚΑ/.test(title)) return 'Σύνολα';
  if (!fnShown(st, 'guard') && title.startsWith('Κωλυόμενοι (')) return 'Κωλυόμενοι';
  return title;
}

/** The kinds the lists offer: the open ones and the one the table already has. */
export const offeredKinds = (st: Hide, current?: RepKind) =>
  REP_KINDS.filter((k) => k.id === current || kindShown(st, k.id));

/** The kind a new form starts on. */
export const firstKind = (st: Hide): RepKind => REP_KINDS.find((k) => kindShown(st, k.id))?.id ?? 'blank';

const STATUS_NOUNS: readonly [Fn, string][] = [
  ['records.med', 'ιατρικό'],
  ['records.pun', 'ποινή'],
  ['records.leave', 'άδεια'],
];

/** The help line under the name of a kind. */
export function kindHelp(st: Hide, kind: RepKind, help: string): string {
  if (kind === 'status') {
    const nouns = joinWords(
      STATUS_NOUNS.map(([fn, noun]) => fnShown(st, fn) && noun),
      'ή',
    );
    return 'Μία γραμμή για κάθε ' + (nouns || 'κατάσταση') + ', με τα στοιχεία του στρατιώτη';
  }
  if (sidesOf(st) !== 'c') return help;
  if (kind === 'weapon') return help.replace('για κάθε στρατιώτη με όπλο', 'για κάθε όπλο σε χρήση');
  return kind === 'duty' ? help.replace(', με τον στρατιώτη που την έχει', '') : help;
}

// the function a column serves ALONE; the columns of a kind that serves it are the kind itself
const FIELD_FN: Readonly<Record<string, Fn>> = {
  duty: 'guard',
  dn: 'outs',
  sout: 'outs',
  weapon: 'weapons',
  wtype: 'weapons',
  rack: 'weapons',
  wpos: 'weapons',
  inout: 'weapons',
  mreason: 'weapons',
  mout: 'weapons',
  minr: 'weapons',
  min: 'weapons',
  smed: 'records.med',
  sother: 'records.med',
  spun: 'records.pun',
  by: 'records.pun',
  reason: 'records.pun',
  sabs: 'records.leave',
  lvKan: 'records.leave',
  lvTap: 'records.leave',
  bMonths: 'records.leave',
  cduty: 'cadre.duty',
  capal: 'cadre.duty',
};

const has = (kind: RepKind, key: string) => FIELDS[kind].some((f) => f.k === key);

/** The side of a column of a «Κενός πίνακας» that only the cadre or only the soldiers have. */
const blankSide = (key: string): 'p' | 'c' | null => {
  if (has('cadre', key) && !has('people', key)) return 'c';
  return has('people', key) && !has('cadre', key) ? 'p' : null;
};

/** A column is offered for a table of this kind. */
export function fieldShown(st: Hide, kind: RepKind, key: string): boolean {
  if (kind === 'duty' && key === 'duty') return true;
  if (kind === 'status' && key === 'dcode') return true;
  if (key === 'cleave') return fnShown(st, 'records.leave') || fnShown(st, 'cadre.plan');
  const fn = FIELD_FN[key];
  if (fn && !fnShown(st, fn)) return false;
  const side = kind === 'blank' ? blankSide(key) : null;
  const sides = sidesOf(st);
  return !side || sides === 'all' || sides === side;
}

/** A column that only the cadre have says so in a «Κενός πίνακας», while soldiers show too. */
export const sayCadre = (st: Hide): boolean => sidesOf(st) === 'all';

const COND_FN: Partial<Record<CondId, Fn>> = {
  duty: 'guard',
  med: 'records.med',
  other: 'records.med',
  pun: 'records.pun',
  leave: 'records.leave',
  dnright: 'outs',
  weapon: 'weapons',
};

/** A condition is offered; one in use stays. */
export const condShown = (st: Hide, id: CondId): boolean => {
  const fn = COND_FN[id];
  return !fn || fnShown(st, fn);
};

/** The types of «Καταστάσεις» that are offered. */
export const shownTypes = (st: Hide): TypeKey[] => (Object.keys(TYPES) as TypeKey[]).filter((k) => typeShown(st, k));

// a count of a ready example goes in: it is offered, or it is a ΗΚΑΙ row (the breakdown of the cadre roll)
const rowStays = (st: Hide, r: ValueTable['rows'][number]): boolean =>
  !r.expr.length || r.expr.some((e) => e.metric.startsWith('hk.') || metricShown(st, e.metric));

// a preset started with a closed side: its tables and counts of that side do not go in
function cutPreset(st: Hide, p: Preset): Preset {
  const more = p.opts.more || [];
  const keep = more.map((t) => kindShown(st, t.kind));
  const vals = (p.vals || [])
    .map((v) => ({ ...v, rows: v.rows.filter((r) => rowStays(st, r)) }))
    .filter((v) => v.rows.length);
  const rows = (tables: ValueTable[]) => tables.flatMap((v) => v.rows).length;
  if (keep.every(Boolean) && rows(vals) === rows(p.vals || [])) return p;
  const gone = [
    ...more.filter((_, i) => !keep[i]).map((t) => t.id),
    ...(p.vals || []).filter((v) => !vals.some((x) => x.id === v.id)).map((v) => v.id),
  ];
  const bands = p.bands?.map((b) => b.filter((id) => !gone.includes(id))).filter((b) => b.length);
  return {
    ...p,
    help: sidesOf(st) === 'c' && p.kind === 'cadre' ? 'Στελέχη (επόμενη εργάσιμη) και νούμερα' : p.help,
    opts: { ...p.opts, ...(p.opts.more ? { more: more.filter((_, i) => keep[i]) } : {}) },
    ...(p.more ? { more: p.more.filter((_, i) => keep[i]) } : {}),
    ...(p.vals ? { vals } : {}),
    ...(bands ? { bands } : {}),
  };
}

/** The ready examples that are offered, each without what belongs to a closed function. */
export const shownPresets = (st: Hide): Preset[] =>
  PRESETS.filter((p) => kindShown(st, p.kind ?? 'people')).map((p) => cutPreset(st, p));

/** The columns a list offers for a table of this kind, each with its name; `current` (the column in use) stays. */
export const offeredFields = (st: Hide, kind: RepKind, current?: string) =>
  FIELDS[kind]
    .filter((f) => f.k === current || fieldShown(st, kind, f.k))
    .map((f) => ({ ...f, label: shortNamed(st, f.label) }));

/** A cell of the form that a list offers («Αξιωματικός υπηρεσίας» and «ΕΣΣΟ» serve one function each). */
export function cellShown(st: Hide, key: string): boolean {
  if (key === 'officer') return fnShown(st, 'cadre.duty');
  return key !== 'esso' || sideShown(st, 'p');
}

// the papers of the unit that are on: ΦΡΟΥΡΑ, «ΗΚΑΙ», Εξοδούχοι (`outs` = the word for them in the sentence)
const unitWords = (st: Hide, hkai: string, outs: string): (string | false)[] => [
  fnShown(st, 'guard') && 'ΦΡΟΥΡΑ',
  fnShown(st, 'hkai') && hkai,
  fnShown(st, 'outs') && outs,
];

/** The names of the unit's papers that are on, for «Τα έντυπα της μονάδας για …»; '' = none. */
export const unitPapers = (st: Hide): string => joinWords(unitWords(st, HK(), 'Εξοδούχους'), 'και');

/** The tip of the button of «Τα χαρτιά της μέρας». */
export const dayTip = (st: Hide): string =>
  joinWords([...unitWords(st, HK(), 'Εξοδούχοι'), 'τα δικά σου έντυπα της μέρας'], 'και') + ': ένας έλεγχος για όλα';

/** The tick of a form that also comes out with the papers of the day. */
export function dailyLabel(st: Hide): string {
  const also = joinWords(unitWords(st, 'ΗΚΑΙ', 'Εξοδούχους'), 'και');
  return 'Βγαίνει και από «Τα χαρτιά της μέρας»' + (also ? ', μαζί με ' + also : '');
}

/** Why the file of a form cannot be deleted; a hidden form is not spoken of. */
export const usedWhy = (st: Hide, used: Report[]): string =>
  used.some((r) => formShown(st, r)) ? 'Το χρησιμοποιούν έντυπα: σβήσε πρώτα εκείνα' : 'Το χρησιμοποιεί κι άλλο έντυπο';

/** A list of names («ΛΙΣΤΑ ΕΥ», «ΛΙΣΤΑ ΕΥ ΣΗΜΕΡΑ») is offered: its people or its status is of an open function. */
export function listShown(st: Hide, tag: string): boolean {
  const name = tag.replace(/^ΛΙΣΤΑ /, '').replace(/ ΣΗΜΕΡΑ$/, '');
  const cond = REP_CONDS.find((c) => [c.yes, c.no].some((w) => upper(w) === name));
  if (cond) return condShown(st, cond.id) && sideShown(st, 'p');
  const type = (Object.keys(TYPES) as TypeKey[]).find((k) => upper(TYPES[k].label) === name);
  return !type || typeShown(st, type);
}

/** The people a picker offers: with one side closed, only the other one; both or none closed = the same list. */
export function pickable<T extends { cid?: string }>(st: Hide, people: T[]): T[] {
  const sides = sidesOf(st);
  return sides === 'all' ? people : people.filter((p) => !!p.cid === (sides === 'c'));
}

/** The count a new line starts on: «Σε δύναμη (στρατιώτες)», with the soldiers closed the cadre. */
export const firstMetric = (st: Hide): string => (metricShown(st, 'str.total') ? 'str.total' : 'cadre.all');

/** A new row of a table with numbers, on a count that is offered; with the soldiers open the same object. */
export function fitRow<T extends ValueTable['rows'][number]>(st: Hide, row: T): T {
  const id = firstMetric(st);
  if (id === 'str.total') return row;
  return { ...row, expr: row.expr.map((e) => (e.metric === 'str.total' ? { ...e, metric: id } : e)) };
}

/** The help of «+ Πίνακας με αριθμούς»; the example of the leaves only while they are open. */
export const valsTip = (st: Hide): string =>
  'Γραμμές όπως «Παρόντες»' +
  (fnShown(st, 'records.leave') ? ' ή «Ενεργές άδειες»' : '') +
  ', με αριθμούς από την εφαρμογή.';

/** The example in the search of the columns: «Ψάξε: τηλέφωνο, όπλο…». */
export const colSearchSay = (st: Hide): string => 'Ψάξε: τηλέφωνο' + (fnShown(st, 'weapons') ? ', όπλο' : '') + '…';

/** «Ένα χαρτί ή πολλά»: rooms, platoons, Σ.Ι. and companies are of the soldiers; the split in use stays. */
export const splitsShown = <T extends { value: string }>(st: Hide, splits: readonly T[], current?: string): T[] =>
  splits.filter((x) => x.value === 'none' || x.value === current || sideShown(st, 'p'));

/** «Πού βγαίνει»: the sheet in the «Δυναμολόγιο» is the soldiers' file; the choice in use stays. */
export const targetsShown = <T extends { v: string }>(st: Hide, choices: readonly T[], current: string): T[] =>
  choices.filter((x) => x.v !== 'people' || x.v === current || sideShown(st, 'p'));

/**
 * A table that becomes «Καταστάσεις» takes the usual groups; with one of them closed it takes only the open ones. All
 * open = the same object.
 */
export function fitStatus<T extends { kind?: RepKind; pick?: RepPick }>(st: Hide, t: T): T {
  if (t.kind !== 'status' || !t.pick || t.pick.cats?.length || DEF_CATS.every((c) => catShown(st, c))) return t;
  const open = DEF_CATS.filter((c) => catShown(st, c));
  // all three closed: the groups that are left (exits, other absences)
  const cats = open.length ? open : ST_CATS.map((c) => c.id).filter((c) => catShown(st, c));
  return cats.length ? { ...t, pick: { ...t.pick, cats } } : t;
}

const STATUS_WORDS: readonly [Fn, one: string, many: string][] = [
  ['records.med', 'ιατρικό', 'ιατρικά'],
  ['records.pun', 'ποινή', 'ποινές'],
  ['records.leave', 'άδεια', 'άδειες'],
  ['records.med', 'εισαγωγή', 'εισαγωγές'],
];

/** «ιατρικά, ποινές, άδειες, εισαγωγές» (or the singular), only the open ones. */
export const statusWords = (st: Hide, many: boolean): string =>
  STATUS_WORDS.filter(([fn]) => fnShown(st, fn))
    .map(([, one, all]) => (many ? all : one))
    .join(', ');

/** The example in the search of the conditions: «Ψάξε: όπλο, άδεια…». */
export function condSearchSay(st: Hide): string {
  const eg = [fnShown(st, 'weapons') && 'όπλο', fnShown(st, 'records.leave') && 'άδεια'].filter(Boolean).join(', ');
  return eg ? 'Ψάξε: ' + eg + '…' : 'Ψάξε όρο…';
}
