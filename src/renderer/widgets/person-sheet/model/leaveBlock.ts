// The block «Άδειες» of the soldier card, tab «Διοικητικά» (G1 part 3, mockup 4): rows, words and the draft of «Άλλαξε».
//
// Purpose: `leaveBlock` (a row for each leave kind that has a right, a most, or days taken; the common limit; the lines of his
//   fields), `leaveDraft` / `leavePerson` (the window «Άλλαξε»: resident, months before, days before, permission to go over).
// Does NOT: draw anything (ui/LeaveBlock.tsx), save (the window runs ONE `updatePerson`) or judge a new leave (core/leaves/check.ts).
// Owner layer: renderer/widgets/person-sheet (pure, tested).
// Why: Michael 17/12: the clerk reads what the man took, what is left and when the ΤΑΠ is due, on his card.
// Covering test: test/leave-balance-ui.test.ts.
import { dm, dmy, type ISODate } from '../../../../core/lib/dates';
import { balanceOf, borderMonths } from '../../../../core/leaves/balance';
import { tapNext } from '../../../../core/leaves/tap';
import { TAP_KEY } from '../../../../core/leaves/rules';
import { autoLeaveSet, LEAVE_SET_NAME, leaveSetOf, type LeaveSet, type YearSpan } from '../../../../core/leaves/sets';
import type { Person } from '../../../../core/model/person';
import { AWAY_BEFORE, AWAY_KINDS, AWAY_WORD } from '../../../../core/statuses/awayDays';
import type { AppState } from '../../../../core/model/state';
import { overDraft, overOkOf, withOverOk, type OverOkDraft } from '../../../entities/leave-limit';

type Core = Pick<AppState, 'statuses' | 'people' | 'settings'>;

/** One row: «Κανονική: Πήρε 6 από 12 · μένουν 6» with the bar (`share` 0–1; null = no bar). */
export interface LeaveRow {
  key: string;
  name: string;
  text: string;
  share: number | null;
}

/** Everything the block draws. */
export interface LeaveBlockData {
  rows: LeaveRow[];
  common: LeaveRow | null;
  /** The lines of his own fields (empty when there is nothing to say). */
  fields: { label: string; text: string }[];
}

const days = (n: number): string => (n === 1 ? '1 μέρα' : n + ' μέρες');
const share = (used: number, of: number): number => (of > 0 ? Math.min(1, used / of) : used > 0 ? 1 : 0);

/**
 * «Πήρε 6 από 12 · μένουν 6»; when he has not earned the whole service yet it adds « · σε όλη τη θητεία 18»
 * (a new man reads «0 από 0» otherwise, which looks like no right at all); a kind with only a most says
 * «4 από 40»; one with neither says «3 μέρες». A rule by the year names it: «Πήρε 6 από 30 το 2026 · μένουν 24».
 */
function rowText(
  used: number,
  have: number | null,
  max: number | null,
  total: number | null,
  year: YearSpan | null,
): string {
  const when = !year ? '' : year.from.endsWith('-01-01') ? ' το ' + year.from.slice(0, 4) : ' από ' + dmy(year.from);
  if (have !== null)
    return (
      'Πήρε ' +
      used +
      ' από ' +
      have +
      when +
      ' · μένουν ' +
      Math.max(0, have - used) +
      (total !== null && total > have ? (year ? ' · σε όλο το έτος ' : ' · σε όλη τη θητεία ') + total : '')
    );
  if (max !== null) return used + ' από ' + max + when;
  return days(used) + when;
}

/** The rows and lines of the block for `p` on `today`. */
export function leaveBlock(s: Core, p: Person, today: ISODate): LeaveBlockData {
  const bal = balanceOf(s, p, today);
  const tap = tapNext(s, p, today);
  const rows = bal.rows
    .filter((r) => r.right.now !== null || r.right.total !== null || r.max !== null || r.used > 0)
    .map((r): LeaveRow => {
      const have = r.right.now ?? r.right.total;
      if (r.key === TAP_KEY && p.resident)
        return {
          key: r.key,
          name: r.name,
          text: 'χωρίς ΤΑΠ (μόνιμος κάτοικος)' + (r.used ? ' · ' + days(r.used) : ''),
          share: null,
        };
      let text = rowText(r.used, have, r.max, r.right.total, r.year);
      if (r.key === TAP_KEY && have !== null) {
        const months = borderMonths(s, p, today);
        text = text.replace(
          /^(Πήρε \d+ από \d+)/,
          '$1 (' + months + (months === 1 ? ' μήνας' : ' μήνες') + ' στην παραμεθόριο)',
        );
        // a block whose day passed stays: «δώσε 8 (έπρεπε ως 09/12)», so a missed ΤΑΠ is not lost from view
        if (tap)
          text += ' · δώσε ' + tap.owed + (tap.due < today ? ' (έπρεπε ως ' + dm(tap.due) + ')' : ' ως ' + dm(tap.due));
      }
      return {
        key: r.key,
        name: r.name,
        text,
        share: have !== null ? share(r.used, have) : r.max !== null ? share(r.used, r.max) : null,
      };
    });
  const { used, limit } = bal.common || { used: 0, limit: 0 };
  const common: LeaveRow | null =
    limit > 0
      ? {
          key: 'common',
          name: 'Κοινό όριο',
          text: used + ' από ' + limit + ' · μένουν ' + Math.max(0, limit - used),
          share: share(used, limit),
        }
      : null;
  return {
    rows,
    common,
    fields: fieldLines(
      s,
      p,
      bal.rows.map((r) => ({ key: r.key, name: r.name })),
    ),
  };
}

/** The lines about his own fields: border, days before he came, permission. */
function fieldLines(s: Core, p: Person, kinds: { key: string; name: string }[]): LeaveBlockData['fields'] {
  const out: LeaveBlockData['fields'] = [];
  const set = leaveSetOf(p, s.settings.lists);
  if (set !== 'con' || p.leaveSet)
    out.push({ label: 'Κανόνες αδειών', text: LEAVE_SET_NAME[set] + (p.leaveSet ? ' (με το χέρι)' : '') });
  if (s.settings.border && set === 'con')
    out.push({
      label: 'Παραμεθόριος',
      text:
        (p.resident ? 'Μόνιμος κάτοικος της περιοχής (χωρίς ΤΑΠ)' : 'Όχι μόνιμος κάτοικος') +
        ' · Μήνες πριν έρθει: ' +
        (p.borderBefore || 0),
    });
  // the days of απόσπαση and διάθεση before he came count only for a conscript (ΦΕΚ proposal 12)
  const away = set === 'con' ? AWAY_KINDS.map((k) => ({ key: AWAY_BEFORE[k], name: AWAY_WORD[k] })) : [];
  const before = [...kinds, ...away].filter((k) => (p.leaveBefore?.[k.key] || 0) > 0);
  out.push({
    label: 'Πήρε πριν έρθει',
    text: before.length ? before.map((k) => k.name + ' ' + p.leaveBefore![k.key]).join(' · ') : 'Τίποτα',
  });
  out.push({
    label: 'Πάνω από το όριο',
    text: p.overOk
      ? 'Μπορεί να περάσει το όριο' +
        (p.overOk.days !== undefined ? ' · έως ' + days(p.overOk.days) : '') +
        ' · «' +
        p.overOk.why +
        '»'
      : 'Δεν μπορεί να περάσει το όριο',
  });
  return out;
}

/** The boxes of the window «Άλλαξε» (texts, so a half-typed number is not lost). */
export interface LeaveDraft {
  /** The leave rules he follows; '' = by his rank and origin. */
  set: '' | LeaveSet;
  resident: boolean;
  borderBefore: string;
  /** Days taken before he came, by leave key. */
  before: Record<string, string>;
  over: OverOkDraft;
}

/** The draft of a card; `keys` are the leave kinds the window shows a box for. */
export const leaveDraft = (p: Person, keys: string[]): LeaveDraft => ({
  set: p.leaveSet || '',
  resident: !!p.resident,
  borderBefore: p.borderBefore ? String(p.borderBefore) : '',
  before: Object.fromEntries(keys.map((k) => [k, p.leaveBefore?.[k] ? String(p.leaveBefore[k]) : ''])),
  over: overDraft(p),
});

/** The words of the first choice: «Αυτόματα (ΕΠΟΠ)». */
export const autoSetWords = (s: Core, p: Person): string =>
  'Αυτόματα (' + LEAVE_SET_NAME[autoLeaveSet(p, s.settings.lists)] + ')';

const whole = (t: string, top: number): number | null => {
  const n = Number(t);
  return t.trim() === '' ? 0 : Number.isInteger(n) && n >= 0 && n <= top ? n : null;
};

/** The card a draft makes (the fields that are 0 or empty are taken out), or the Greek reason it is not ready. */
export function leavePerson(p: Person, d: LeaveDraft): { ok: true; person: Person } | { ok: false; error: string } {
  const months = whole(d.borderBefore, 120);
  if (months === null) return { ok: false, error: 'Οι μήνες πριν έρθει είναι ακέραιος αριθμός από 0 έως 120' };
  const before = { ...(p.leaveBefore || {}) };
  for (const [k, t] of Object.entries(d.before)) {
    const n = whole(t, 1000);
    if (n === null) return { ok: false, error: 'Οι μέρες «Πήρε πριν έρθει» είναι ακέραιοι αριθμοί' };
    if (n > 0) before[k] = n;
    else delete before[k];
  }
  const over = overOkOf(d.over);
  if (!over.ok) return over;
  const q = withOverOk({ ...p }, over.value);
  if (d.set) q.leaveSet = d.set;
  else delete q.leaveSet;
  if (d.resident) q.resident = true;
  else delete q.resident;
  if (months > 0) q.borderBefore = months;
  else delete q.borderBefore;
  if (Object.keys(before).length) q.leaveBefore = before;
  else delete q.leaveBefore;
  return { ok: true, person: q };
}
