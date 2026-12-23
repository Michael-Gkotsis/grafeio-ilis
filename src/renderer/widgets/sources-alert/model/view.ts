// What the «Αρχεία Excel» alert of «Σήμερα» says.
// Purpose: `sourceAlertLines` turns the status of the files into one line per file («αρχείο: είδη · λόγος»), plus the
//   forms with an error and the «ο έλεγχος υπηρεσιών δείχνει ακόμα <μήνα>» line.
// Does NOT: use hooks or draw anything; it is a pure function of the status and the day.
// Owner layer: renderer/widgets/sources-alert. Why: moved verbatim from screens/srcStatus.ts (Phase 5.3c part 2).
// Covering test: test/screens-main.test.ts (Σήμερα), test/sources.test.ts.
import { KIND } from '../../../../core/excel-in/fields';
import { noRowShort } from '../../../../core/excel-in/noRow';
import type { FormKind, ListKind } from '../../../../core/model/bindings';
import type { Settings } from '../../../../core/model/settings';
import type { SourceStatus } from '../../../../shared/api';
import { fnShown, type Fn } from '../../../shared/lib/functions';
import { plainError } from '../../../../core/lib/errorText';
import { MONTHS, type ISODate } from '../../../../shared/dates';
import type { SourcesState } from './useSourceStatus';

/** The file name of a path (either separator). */
export const base = (f: string) => f.split(/[\\/]/).pop() || f;

/** The reason of a hold: after «Επαναφορά ΕΣΣΟ» it names the day and the safe button first (P-254). */
const holdWhy = (hold: string) => {
  const m = /^Η σειρά άλλαξε στις (\S+)/.exec(hold);
  return m ? 'η σειρά άλλαξε στις ' + m[1] + ' · πάτα πρώτα «Ενημέρωση Excel»' : 'περιμένει «Ανανέωση από Excel»';
};

/** Why a source needs attention, in words; empty when it is fine. */
const why = (x: SourceStatus) =>
  !x.exists
    ? 'δεν βρέθηκε'
    : x.remap
      ? 'περιμένει αντιστοίχιση (Στήλες…): ' + x.remap
      : x.hold
        ? holdWhy(x.hold)
        : x.changed
          ? 'άλλαξε εκτός εφαρμογής'
          : x.locked
            ? 'είναι ανοιχτό στο Excel, η αλλαγή περιμένει'
            : !x.error && x.noRow?.length
              ? noRowShort(x.noRow)
              : plainError(x.error).say;

/** The function each file serves; a kind that is not here (none today) always shows. */
const SOURCE_FN: Record<ListKind, Fn> = {
  people: 'people',
  outside: 'people',
  punish: 'records.pun',
  medical: 'records.med',
  hospital: 'records.med',
  step: 'records.med',
  leave: 'records.leave',
  dn: 'outs',
  posts: 'guard',
  caps: 'guard',
  duties: 'guard',
  cadres: 'cadre',
  cadreAbs: 'cadre',
};
const PAPER_FN: Partial<Record<FormKind, Fn>> = {
  froura: 'guard',
  frouraSpen: 'guard',
  check: 'guard',
  hkai: 'hkai',
  outs: 'outs',
};

/**
 * The status without the files and papers of a closed function («Ρυθμίσεις › Λειτουργίες»). A file with a failed write or
 * a change outside the app always stays: the user's data can be lost. Lost paths stay too.
 * @returns the same object when nothing is closed
 */
export function openSources(st: SourcesState, settings: Settings): SourcesState {
  const sources = st.sources.flatMap((x) => {
    if (fnShown(settings, SOURCE_FN[x.kind])) return [x];
    // the month of the duty check asks for «Νέος μήνας»: a matter of «Υπηρεσίες», not of the error
    return x.error || x.changed ? [x.month ? { ...x, month: undefined } : x] : [];
  });
  const forms = st.forms.filter((x) => {
    const fn = PAPER_FN[x.form];
    return !fn || fnShown(settings, fn);
  });
  const same = sources.length === st.sources.length && sources.every((x, i) => x === st.sources[i]);
  return same && forms.length === st.forms.length ? st : { ...st, sources, forms };
}

/** The technical texts of the failed writes, for «Λεπτομέρειες» under the alert (empty when none). */
export const sourceAlertDetails = (st: SourcesState): string[] =>
  st.sources.flatMap((x) => {
    const d = !x.exists || x.remap || x.hold || x.changed || x.locked ? '' : plainError(x.error).detail;
    return d ? [base(x.file) + ' · ' + KIND[x.kind].label + ': ' + d] : [];
  });

/** One line per file that needs attention (empty when all is well). @param today ISODate, local time */
export function sourceAlertLines(st: SourcesState, today: ISODate): string[] {
  const files = new Map<string, Map<string, string[]>>();
  for (const x of st.sources) {
    const w = why(x);
    if (!w) continue;
    const f = files.get(x.file) || new Map<string, string[]>();
    files.set(x.file, f);
    f.set(w, [...(f.get(w) || []), KIND[x.kind].label]);
  }
  const lines: string[] = [...files].map(
    ([f, m]) => base(f) + ': ' + [...m].map(([w, ks]) => ks.join(', ') + ' · ' + w).join('; '),
  );
  for (const x of st.forms) if (x.error) lines.push(base(x.file) + ': ' + x.error);
  // P-224: the setup came with the data from another PC; its files and drives are not here
  for (const x of st.lost || [])
    lines.push(
      x.what === 'form'
        ? base(x.path) +
            ': το έντυπο της μονάδας δεν βρέθηκε σε αυτόν τον υπολογιστή (διάλεξέ το ξανά στα «Αρχεία Excel»)'
        : 'Ο φάκελος ' +
            x.path +
            ' δεν υπάρχει σε αυτόν τον υπολογιστή (τα αρχεία γράφονται στο Έγγραφα\\Γραφείο Ίλης)',
    );
  // έλεγχος υπηρεσιών: από την 1η του μήνα, αν το φύλλο είναι ακόμα του προηγούμενου
  const duties = st.sources.find((x) => x.kind === 'duties');
  const now = today.slice(0, 7);
  const acc = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1].replace(/ς$/, '');
  if (duties?.month && duties.month < now)
    lines.push(
      duties.monthSheet
        ? // P-038: «Νέος μήνας» would be wrong, the sheet is there: the user only points the app at it
          'Ο έλεγχος υπηρεσιών δείχνει ακόμα ' +
            acc(duties.month) +
            ', αλλά το αρχείο έχει ήδη φύλλο για τον ' +
            acc(now) +
            '. Πάτα «Στήλες…» και διάλεξέ το.'
        : 'Ο έλεγχος υπηρεσιών δείχνει ακόμα ' +
            acc(duties.month) +
            '. Πάτα «Νέος μήνας» για να μπει φύλλο για τον ' +
            acc(now) +
            ' στο ίδιο αρχείο (ή Στήλες… / Άλλο αρχείο… αν το έχεις ήδη).',
    );
  return lines;
}

/**
 * What makes one alert different from another: the lines and the details of the failed writes. `''` when nothing is
 * wrong. The user's «Κλείσε» is remembered with this text (`Prefs.srcSeen`); a new line or a new reason shows it again.
 */
export const alertSig = (lines: string[], details: string[]): string =>
  lines.length ? [...lines, ...details].join('\n') : '';
