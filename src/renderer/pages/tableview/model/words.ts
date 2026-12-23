// The words around the table: the age of the data, the meaning of a column, the list behind a number.
//
// Purpose: `asOfText`, `agesOf`, `meaningOf` (the parts of «Τι σημαίνει») and `whoKinds` (the chips of «Ποιοι είναι»).
// Does NOT: draw or ask the engine.
// Owner layer: renderer/pages/tableview (pure). Why: the words are tested on fixed answers.
// Covering test: test/tableview-view.test.ts.
import {
  AHEAD_TEXT,
  clockLine,
  fmtDay,
  fmtDayName,
  hkHourLine,
  notText,
  PERIOD_LINE,
  type ColDef,
  type OfficeAge,
  type TableAnswer,
  type TableDef,
  type WhoAnswer,
} from '../../../../core/tableview';
import { dmy, dow, type ISODate } from '../../../../shared/dates';

/** The moment of an answer, from the app clock. */
export interface Moment {
  today: ISODate;
  /** Minutes from midnight. */
  now: number;
  /** The groups of «Κατάσταση» left out (`skipKinds`). */
  skip?: string[];
}

const pad = (n: number) => String(n).padStart(2, '0');
/** «09:41». */
export const hhmm = (min: number): string => pad(Math.floor(min / 60)) + ':' + pad(min % 60);

/** «Στοιχεία ως Τρί 22/12/2026 09:41». */
export const asOfText = (m: Moment): string => 'Στοιχεία ως ' + dow(m.today) + ' ' + dmy(m.today) + ' ' + hhmm(m.now);

/** The short line about old or missing data of the offices below, with the others in the tip; null when all is new. */
export function agesOf(ages: OfficeAge[], today: ISODate): { text: string; tip: string } | null {
  const late = ages
    .flatMap((o) => (o.day && o.day < today ? [{ name: o.name, day: o.day }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
  const none = ages.filter((o) => !o.day && !o.noApp).map((o) => o.name);
  if (!late.length && !none.length) return null;
  const parts = [
    ...(late.length ? ['Παλαιότερα: ' + late[0].name + ', ' + fmtDay(late[0].day)] : []),
    ...(none.length ? ['Χωρίς στοιχεία: ' + none.join(', ')] : []),
  ];
  return {
    text: parts.join(' · '),
    tip: [...late.map((o) => o.name + ' ' + fmtDay(o.day)), ...none.map((n) => n + ': χωρίς στοιχεία')].join(' · '),
  };
}

/** One part of «Τι σημαίνει». */
export interface MeaningPart {
  head: string;
  text: string;
}
/** «Τι σημαίνει» of a column. */
export interface Meaning {
  means: string;
  parts: MeaningPart[];
  /** «Τρί 22/12: 137 − 41 = 96», only for «Ελεύθεροι» when the numbers on the screen add up. */
  example?: { before: string; result: string };
}

/** The numbers of the reference day of a table of days, or of its «Σύνολο» line, by column id. */
function refNumbers(a: TableAnswer, ids: string[], byDay: boolean): Record<string, unknown> {
  const cells = byDay ? a.rows.find((r) => r.key === a.ref)?.cells : a.ends.find((e) => e.key === 'total')?.cells;
  return Object.fromEntries(ids.map((id, i) => [id, cells?.[i]]));
}

function freeExample(a: TableAnswer, ids: string[], byDay: boolean): Meaning['example'] {
  const n = refNumbers(a, ids, byDay);
  const present = n['str.present'];
  const busy = n['duty.men'];
  const free = n['str.free'];
  if (typeof present !== 'number' || typeof busy !== 'number' || typeof free !== 'number') return undefined;
  if (present - busy !== free) return undefined;
  return { before: fmtDayName(a.ref) + ': ' + present + ' − ' + busy + ' = ', result: String(free) };
}

/** What `meaningOf` needs besides the column. */
export interface MeaningCtx {
  answer: TableAnswer;
  ids: string[];
  byDay: boolean;
  moment: Moment;
  hkTime: string;
  report: string;
  /** Who the table counts. */
  count?: TableDef['count'];
}

/** The parts of the panel, in the order of the mockup; a part with nothing to say is left out. */
export function meaningOf(col: ColDef, c: MeaningCtx): Meaning {
  const clock = col.clock
    ? clockLine(hhmm(c.moment.now), c.hkTime, c.report)
    : col.id.startsWith('hk.')
      ? hkHourLine(c.hkTime, c.report)
      : '';
  const ahead = col.ahead && c.answer.to > c.moment.today ? AHEAD_TEXT : '';
  const days = [col.days, ahead].filter(Boolean).join('. ');
  const parts: [string, string][] = [
    ['Πώς μετριέται', col.how],
    ['Ποια ώρα', clock],
    ['Δεν μετρά', notText(col, c.count)],
    ['Άλλες μέρες', days],
    ['Σε περίοδο', col.shape === 'day' && c.byDay ? PERIOD_LINE : ''],
    ['Με πολλές μέρες', c.answer.averaged?.includes(col.id) ? 'Ο αριθμός είναι ο μέσος όρος των ημερών' : ''],
  ];
  const example = col.id === 'str.free' ? freeExample(c.answer, c.ids, c.byDay) : undefined;
  return {
    means: col.means,
    parts: parts.flatMap(([head, text]) => (text ? [{ head, text }] : [])),
    ...(example ? { example } : {}),
  };
}

/** The reason of a row without the end date («Κανονική ως 24/12» → «Κανονική»). */
const kindOfReason = (text: string): string => text.replace(/ ως \d\d\/\d\d/g, '');
/** Columns whose reason is a seat or a note, not a kind. */
const NO_KINDS = ['duty.men', 'look.disch'];

/** The chips of a list: one for each reason when there is more than one. */
export function whoKinds(who: WhoAnswer, colId: string): { kind: string; n: number }[] {
  const at = who.heads.indexOf('Αιτία') - 1;
  if (at < 0 || NO_KINDS.includes(colId)) return [];
  const count = who.rows.reduce((m, r) => {
    const k = kindOfReason(r.cells[at] ?? '');
    return m.set(k, (m.get(k) ?? 0) + 1);
  }, new Map<string, number>());
  return count.size > 1 ? [...count].map(([kind, n]) => ({ kind, n })).sort((a, b) => b.n - a.n) : [];
}

/** The rows of the list that have the chosen reason (all with no choice). */
export function whoRowsOf(who: WhoAnswer, kind: string): WhoAnswer['rows'] {
  const at = who.heads.indexOf('Αιτία') - 1;
  return kind ? who.rows.filter((r) => kindOfReason(r.cells[at] ?? '') === kind) : who.rows;
}
