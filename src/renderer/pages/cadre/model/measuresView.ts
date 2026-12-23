// The words of Στελέχη › «Ευεργετικά Μέτρα» (B13, B14): the sentence of a measure, the line of the list, the rows of the members.
//
// Purpose: pure functions that make every text of the tab from the data (`measureItems`) and from the draft of the dialog.
// Does NOT: read the store, open a window or write anything (useMeasures.ts and the ui do).
// Owner layer: renderer/pages/cadre. Why: PA.4 (Michael 15/12): every text is pure and has a test.
// Covering test: test/pa4-measures-view.test.ts.
import { DOW_GEN, dayOrd, dm, dmy, type ISODate } from '../../../../core/lib/dates';
import type { MeasureItem, MeasureMember } from '../../../../core/cadre/measureList';
import type { Measure, MeasureStops } from '../../../../core/model/measures';
import { MEASURE_WARN } from '../../../../core/cadre/measureRead';
import { IVF_MAX_DAYS, NIGHT_FROM, NIGHT_TO, PARENT_NIGHTS, SINGLE_END } from '../../../../core/cadre/readyMeasures';

/** The label of the tab: «Ευεργετικά Μέτρα (5)» when 5 members have a measure that holds today; no number when nobody has. */
export const tabLabel = (n: number): string => 'Ευεργετικά Μέτρα' + (n > 0 ? ' (' + n + ')' : '');

/** «1 στέλεχος», «3 στελέχη», «κανένας». */
export const membersText = (n: number): string => (n === 0 ? 'κανένας' : n === 1 ? '1 στέλεχος' : n + ' στελέχη');

/** The weekdays as «Σαββάτου και Κυριακής» (Monday first). */
const daysGen = (d: number[]): string => {
  const names = [1, 2, 3, 4, 5, 6, 0].filter((x) => d.includes(x)).map((x) => DOW_GEN[x].toLowerCase());
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' και ' + names[names.length - 1] : names[0] || '';
};
const daysShort = (d: number[]): string =>
  [1, 2, 3, 4, 5, 6, 0]
    .filter((x) => d.includes(x))
    .map((x) => ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'][x])
    .join(', ');

/** The short names of the services in `ids` («ΑΥ, ΕΠΟΠΤΗΣ»); an unknown id shows as it is. */
export type SvcNames = (ids: string[]) => string;

/** «Τι σταματά»: one short label for each part of what a measure stops (the chips of B13). */
export function stopsChips(st: MeasureStops, names: SvcNames): string[] {
  return [
    ...(st.all ? ['Όλες οι υπηρεσίες'] : []),
    ...(st.except ? ['Όλες εκτός από ' + names(st.except)] : []),
    ...(st.h24 ? ['24ωρες υπηρεσίες'] : []),
    ...(st.endsAfter ? ['Τελειώνουν μετά τις ' + st.endsAfter] : []),
    ...(st.dows ? [daysShort(st.dows)] : []),
    ...(st.holidays ? ['Αργίες'] : []),
    ...(st.night ? ['Νυχτερινές'] : []),
    ...(st.nightMax ? ['Ως ' + st.nightMax + ' νυχτερινές τον μήνα'] : []),
    ...(st.pairNight ? ['Όχι την ίδια νύχτα με τον/τη σύζυγο'] : []),
  ];
}

/** The parts of «δεν μπαίνει …», each starting with «σε»: «σε 24ωρες υπηρεσίες», «σε υπηρεσίες Σαββάτου και Κυριακής». */
function stopsPhrases(st: MeasureStops, names: SvcNames): string[] {
  return [
    ...(st.all ? ['σε καμία υπηρεσία'] : []),
    ...(st.except ? ['σε καμία υπηρεσία εκτός από ' + names(st.except)] : []),
    ...(st.h24 ? ['σε 24ωρες υπηρεσίες'] : []),
    ...(st.endsAfter ? ['σε υπηρεσίες που τελειώνουν μετά τις ' + st.endsAfter] : []),
    ...(st.dows ? ['σε υπηρεσίες ' + daysGen(st.dows)] : []),
    ...(st.holidays ? ['σε υπηρεσίες τις αργίες'] : []),
    ...(st.night ? ['σε νυχτερινές υπηρεσίες'] : []),
    ...(st.nightMax ? ['σε πάνω από ' + st.nightMax + ' νυχτερινές υπηρεσίες τον μήνα'] : []),
    ...(st.pairNight ? ['σε νυχτερινή υπηρεσία την ίδια νύχτα με τον/τη σύζυγο'] : []),
  ];
}
const joinAnd = (a: string[]): string => a.join(' και ');

const monthsText = (n: number): string => (n === 1 ? '1 μήνα' : n + ' μήνες');
/** «Σε ειδοποιεί 14 μέρες πριν λήξει.» (an own measure with no end says nothing: nothing ends). */
export const warnSentence = (n: number): string =>
  n === 0 ? 'Σε ειδοποιεί τη μέρα που λήγει.' : 'Σε ειδοποιεί ' + (n === 1 ? '1 μέρα' : n + ' μέρες') + ' πριν λήξει.';

/** The sentence of an own measure (B13): what it stops, how long it keeps, the warning. */
export function measureSentence(m: Measure, names: SvcNames): string {
  const stops = 'Όποιος το έχει δεν μπαίνει ' + joinAnd(stopsPhrases(m.stops, names)) + '.';
  const keeps =
    m.length.t === 'months'
      ? 'Κρατά ' + monthsText(m.length.n) + ' από την αρχή.'
      : m.length.t === 'until'
        ? 'Κρατά ως μια μέρα που λες.'
        : 'Κρατά μέχρι να το βγάλεις.';
  return [stops, keeps, ...(m.length.t === 'none' ? [] : [warnSentence(m.warn ?? MEASURE_WARN)])].join(' ');
}

const BUILTIN_SENTENCE: Record<string, string> = {
  'b:none': 'Όποιος το έχει δεν μπαίνει σε καμία υπηρεσία. Κρατά ως μια μέρα που λες, αλλιώς μέχρι να το βγάλεις.',
  'b:only':
    'Όποιος το έχει μπαίνει μόνο στις υπηρεσίες που διαλέγεις για κάθε στέλεχος. Κρατά ως μια μέρα που λες, αλλιώς μέχρι να το βγάλεις.',
  'b:no24': 'Όποιος το έχει δεν μπαίνει σε 24ωρες υπηρεσίες. Κρατά ως μια μέρα που λες, αλλιώς μέχρι να το βγάλεις.',
  'b:noDow': 'Όποιος το έχει δεν μπαίνει τις μέρες της εβδομάδας που διαλέγεις για κάθε στέλεχος. Δεν έχει λήξη.',
};
/** The chips of a built-in measure. */
const BUILTIN_CHIPS: Record<string, string[]> = {
  'b:none': ['Όλες οι υπηρεσίες'],
  'b:only': ['Όλες εκτός από αυτές που διαλέγεις'],
  'b:no24': ['24ωρες υπηρεσίες'],
  'b:noDow': ['Μέρες που διαλέγεις'],
};

const NIGHT_SAY = 'Δεν μπαίνει σε υπηρεσία που πιάνει από ' + NIGHT_FROM + ' ως ' + NIGHT_TO + '.';
const OPEN_END = ' Κρατά μέχρι να το βγάλεις.';
const DAY_END = ' Κρατά ως μια μέρα που λες.';
/** The sentence of each ready measure of the ΦΕΚ, while the user has not changed it. */
const READY_SENTENCE: Record<string, string> = {
  'f:single':
    'Μπαίνει μόνο σε πρωινές υπηρεσίες: όχι 24ωρες, όχι όσες τελειώνουν μετά τις ' +
    SINGLE_END +
    ' και όχι νυχτερινές.' +
    OPEN_END,
  'f:mother': NIGHT_SAY + ' Κρατά ως τη μέρα που το παιδί γίνεται 2 ετών.',
  'f:custody': NIGHT_SAY + OPEN_END,
  'f:spouse': NIGHT_SAY + OPEN_END,
  'f:preg': 'Δεν μπαίνει σε καμία υπηρεσία.' + DAY_END,
  'f:ivf': 'Δεν μπαίνει σε καμία υπηρεσία.' + DAY_END + ' Συνήθως ως ' + IVF_MAX_DAYS + ' μέρες.',
  'f:parent': 'Μπαίνει το πολύ σε ' + PARENT_NIGHTS + ' νυχτερινές υπηρεσίες τον μήνα.' + OPEN_END,
  'f:couple': 'Δεν μπαίνει σε νυχτερινή υπηρεσία την ίδια νύχτα με τον/τη σύζυγο.' + OPEN_END,
};

/** The sentence of any item of the list. `kindWarn` = days of warning of the kind «Ευεργετικά μέτρα» (null = off). */
export function itemSentence(it: MeasureItem, names: SvcNames, kindWarn: number | null): string {
  if (it.ready && !it.changed && it.measure) {
    const warns = it.measure.length.t === 'none' ? '' : ' ' + warnSentence(it.measure.warn ?? MEASURE_WARN);
    return READY_SENTENCE[it.id] + warns;
  }
  if (it.measure) return measureSentence(it.measure, names);
  const base = BUILTIN_SENTENCE[it.id] || '';
  return it.id === 'b:noDow' || kindWarn === null ? base : base + ' ' + warnSentence(kindWarn);
}
/** «Τι σταματά» of any item of the list. */
export const itemChips = (it: MeasureItem, names: SvcNames): string[] =>
  it.measure ? stopsChips(it.measure.stops, names) : BUILTIN_CHIPS[it.id] || [];

/** The line under the name in the list (B13): «βασικό · 1 στέλεχος · λήγει 31/01», «δικό σου · κανένας». */
export function listLine(it: MeasureItem): string {
  const live = it.members.filter((m) => m.state !== 'ended');
  const ends = live
    .map((m) => m.to)
    .filter(Boolean)
    .sort();
  const tail = ends.length ? 'λήγει ' + dm(ends[0]) : live.length ? 'χωρίς λήξη' : '';
  return [
    it.ready ? 'ΦΕΚ' : it.basic ? 'βασικό' : 'δικό σου',
    ...(it.id === 'b:none' || it.id === 'b:only' ? ['ελαφράς υπηρεσίας'] : []),
    membersText(live.length),
    ...(tail ? [tail] : []),
    ...(it.hidden ? ['κρυμμένο'] : []),
  ].join(' · ');
}

/** The words of the last column of a member: «σε 61 μέρες», «σήμερα το τελευταίο», «έληξε», «από 01/03», «χωρίς λήξη». */
export function leftText(m: Pick<MeasureMember, 'from' | 'to' | 'state'>, today: ISODate): string {
  if (m.state === 'future') return 'από ' + dm(m.from as ISODate);
  if (!m.to) return 'χωρίς λήξη';
  const n = dayOrd(m.to) - dayOrd(today);
  return n < 0 ? 'έληξε' : n === 0 ? 'τελευταία μέρα σήμερα' : 'σε ' + (n === 1 ? '1 μέρα' : n + ' μέρες');
}

/** One row of the table of members, as text. */
export interface MemberText {
  from: string;
  to: string;
  why: string;
  left: string;
  /** One cell for both days: «01/11/2026 – 14/02/2027», «ως 31/12/2026» (no start), «από 01/11/2026» (no end). */
  span: string;
}
/** The cells of a member row. A built-in measure has no start day («—») and may have services or days instead of a reason. */
export function memberText(m: MeasureMember, today: ISODate, names: SvcNames): MemberText {
  const detail = m.services ? names(m.services) : m.days ? daysShort(m.days) : '';
  const span = m.from
    ? (m.to ? '' : 'από ') + dmy(m.from) + (m.to ? ' – ' + dmy(m.to) : '')
    : m.to
      ? 'ως ' + dmy(m.to)
      : '—';
  return {
    span,
    from: m.from ? dmy(m.from) : '—',
    to: m.to ? dmy(m.to) : 'χωρίς λήξη',
    why: [detail, m.why].filter(Boolean).join(' · '),
    left: leftText(m, today),
  };
}

/** The members of an item split into the ones that count (live and future) and the ones that ended. */
export const splitEnded = (it: MeasureItem): { shown: MeasureMember[]; ended: MeasureMember[] } => ({
  shown: it.members.filter((m) => m.state !== 'ended'),
  ended: it.members.filter((m) => m.state === 'ended'),
});

/** The note under the list: what the first four are. */
export const BASIC_NOTE =
  'Τα 4 πρώτα μέτρα είναι αυτά που είχε ως τώρα το «Στοιχεία υπηρεσιών» κάθε στελέχους. Ό,τι είχες γράψει είναι ήδη εδώ.';

/** The sentence under the dialog «Νέο ευεργετικό μέτρο» (B14): «Έτσι θα δουλεύει: …». */
export function liveSentence(
  name: string,
  stops: MeasureStops | null,
  length: Measure['length'],
  warn: number,
  names: SvcNames,
): string {
  const who = 'όποιος έχει «' + (name.trim() || 'το μέτρο') + '»';
  if (!stops) return 'Έτσι θα δουλεύει: διάλεξε τι σταματά το μέτρο.';
  const nor = stopsPhrases(stops, names).join(' ούτε ');
  const how =
    length.t === 'months'
      ? ', για ' + monthsText(length.n)
      : length.t === 'until'
        ? ', ως τη μέρα που θα γράψεις για κάθε στέλεχος'
        : ', μέχρι να το βγάλεις';
  const wn = length.t === 'none' ? '' : ' Η εφαρμογή ' + warnSentence(warn).replace(/^Σε ειδοποιεί/, 'σε ειδοποιεί');
  return 'Έτσι θα δουλεύει: ' + who + ' δεν μπαίνει ' + nor + how + '.' + wn;
}
