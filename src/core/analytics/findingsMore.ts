// The two rules of the findings strip that are made from numbers the screen already has: a followed measure on the wrong
// side of its limit, and offices whose data are old («Όλη η Μονάδα»).
//
// Purpose: `limitFinding` (one followed measure with its value), `oldOffices` (the offices below with the day of their
//   newest package).
// Does NOT: ask the worker or read the state (the home has the value of a card, `orgRows` has the offices), hide or sort.
// Owner layer: core/analytics (pure: no fs, no Electron, no React). It imports `core/org` words only: no engine.
// Why: the limit of a measure is judged with the value the card shows (the same question, asked once), so the finding
//   can never disagree with the card. The words of an old office are the ones of the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ».
// Covering test: test/analytics-findings.test.ts.
import { daysBetween, dm, type ISODate } from '../lib/dates';
import { unitSumStale, type UnitSumLine } from '../org/unitSum';
import type { DayRange } from './types';
import { plural, type Finding } from './findingTypes';
import type { RuleSet } from './ruleDefs';

/** What a followed measure gives the rule: its name, how it is counted, its limit and the value the card shows. */
export interface LimitInput {
  id: string;
  name: string;
  per: 'day' | 'period';
  limit: { value: number; side: 'min' | 'max' };
  /** '%' for a share, else ''. */
  unit: '%' | '';
  /** The value of the card (a period shows its total, a «per day» measure its last day); null = no answer. */
  value: number | null;
  range: DayRange;
}
const num = (v: number): string => v.toLocaleString('el-GR', { maximumFractionDigits: 1 });

/**
 * A followed measure that is on the wrong side of its own limit: below a minimum, above a maximum. A value exactly on the
 * limit is fine. No value (no answer) gives no finding: the app does not guess.
 */
export function limitFinding(x: LimitInput, set: RuleSet): Finding | null {
  if (!set.on || x.value == null) return null;
  const { value, side } = x.limit;
  if (side === 'min' ? x.value >= value : x.value <= value) return null;
  const at = x.per === 'day' ? 'στις ' + dm(x.range.to) : 'από ' + dm(x.range.from) + ' ως ' + dm(x.range.to);
  const word = side === 'min' ? 'κάτω από το όριό σου ' : 'πάνω από το όριό σου ';
  return {
    rule: 'measureLimit',
    key: 'measureLimit:' + x.id,
    sig: num(x.value) + '|' + num(value),
    tone: set.tone,
    sentence: x.name + ': ' + num(x.value) + x.unit + ' ' + at + ', ' + word + num(value) + x.unit + '.',
    bars: [
      { label: 'Τώρα', value: x.value, mark: true },
      { label: side === 'min' ? 'Κάτω όριο' : 'Πάνω όριο', value },
    ],
    unit: x.unit,
    act: { t: 'measure', id: x.id },
    actLabel: 'Δες τον αριθμό ›',
    why: {
      rule:
        'Δείχνει έναν αριθμό που παρακολουθείς όταν είναι ' +
        (side === 'min' ? 'κάτω' : 'πάνω') +
        ' από το όριο που έβαλες.',
      lines: [
        'Αριθμός: ' + x.name,
        'Ημέρες: ' + dm(x.range.from) + ' ως ' + dm(x.range.to),
        'Τιμή: ' + num(x.value) + x.unit,
        (side === 'min' ? 'Κάτω όριο: ' : 'Πάνω όριο: ') + num(value) + x.unit,
      ],
    },
  };
}

/**
 * «Όλη η Μονάδα»: the offices whose newest package is older than `set.days` whole days. ONE finding with a line for each
 * office (the sentence of the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ»). An office with no copy has no day, so it is not judged.
 */
export function oldOffices(lines: UnitSumLine[], today: ISODate, set: RuleSet): Finding | null {
  if (!set.on) return null;
  const late = lines.flatMap((l) => {
    if (!l.row || !l.last) return [];
    const days = daysBetween(l.last.at.slice(0, 10), today) - 1;
    return days > set.days ? [{ l, days }] : [];
  });
  if (late.length === 0) return null;
  const words = late.map((x) => unitSumStale([x.l], today)[0]).filter((t): t is string => !!t);
  return {
    rule: 'oldOffice',
    key: 'oldOffice',
    sig: late.map((x) => x.l.office.id + ':' + x.l.last?.at.slice(0, 10)).join(','),
    tone: set.tone,
    sentence: late.length === 1 ? '1 γραφείο έχει παλιά στοιχεία.' : late.length + ' γραφεία έχουν παλιά στοιχεία.',
    bars: late.map((x) => ({ label: x.l.office.name, value: x.days, mark: true })),
    unit: 'μέρες πριν',
    lines: words,
    act: { t: 'exchange' },
    actLabel: 'Άνοιξε την Ανταλλαγή ›',
    why: {
      rule:
        'Δείχνει γραφεία που το τελευταίο πακέτο τους είναι παλιότερο από ' + plural(set.days, 'μέρα', 'μέρες') + '.',
      lines: ['Σήμερα: ' + dm(today), 'Γραφεία με παλιά στοιχεία: ' + late.length],
    },
  };
}
