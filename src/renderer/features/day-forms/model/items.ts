// The forms listed in «Έντυπα ημέρας» and their pre-flight checks.
// Purpose: `dayItems` lists tomorrow's ΦΡΟΥΡΑ, today's ΗΚΑΙ and Εξοδούχοι, and the user's own daily forms;
// `repCheck` is the check of one of the user's own forms.
// Does NOT: run the export (see exportAll.ts) or draw anything.
// Owner layer: renderer/features/day-forms. Why: moved verbatim from screens/dayForms.ts (Phase 5.3b).
// Covering test: test/reports-flow.test.ts, test/reports-phase3.test.ts.
import type { ExportKind } from '../../../../shared/api';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { preflight, type Check } from '../../../../shared/preflight';
import { hdDefaultDay, hdDocOf, hdGaps } from '../../../../shared/hd';
import { dailyOk, repDate, rowNoun, type Report } from '../../../../shared/reports';
import { HK, weekOfficer } from '../../../../shared/unit';
import { hasVals } from '../../../../shared/values';
import { hkOwnInUse } from '../../../../core/hkai/hkOwnForm';
import { formShown } from '../../../shared/lib/formShown';
import { isShown } from '../../../shared/lib/shown';
import { formRows, hasOffices } from '../../../../core/reports/recResolve';
import { goingSay } from '../../../../core/tableview/things/words';

/** One line of the dialog. `rep` is set for the user's own forms. */
export type Item = { kind: ExportKind | 'rep' | 'hd'; date: ISODate; name: string; label: string; rep?: Report };

/** What happened to one line: 'run' while it is being made, else the result and the file. */
export type Done = { ok: boolean; text: string; file?: string };

/** The lines, in the order they are shown. `today` and `tomorrow` are ISODates (local time). */
export function dayItems(state: AppState, today: ISODate, tomorrow: ISODate): Item[] {
  // PC.6d3: the form that comes out as the ΗΚΑΙ is made by the ΗΚΑΙ line, so it is not a line of its own
  const asHk = hkOwnInUse(state.settings, state.settings.forms?.hkai?.file);
  const all: Item[] = [
    { kind: 'froura', date: tomorrow, name: 'ΦΡΟΥΡΑ', label: 'η κατάσταση υπηρεσιών' },
    { kind: 'hkai', date: today, name: HK(), label: 'η ' + HK() },
    { kind: 'hd', date: hdDefaultDay(today), name: 'Ημερήσια Διαταγή', label: 'η Ημερήσια Διαταγή' },
    { kind: 'outs', date: today, name: 'Εξοδούχοι και παραμένοντες', label: 'οι εξοδούχοι' },
    ...(state.settings.reports || [])
      .filter((r) => r.daily && dailyOk(r) && r.id !== asHk && formShown(state.settings, r))
      .map((r) => ({ kind: 'rep' as const, date: repDate(r, today), name: r.name, label: 'το έντυπο', rep: r })),
  ];
  // a paper of a closed function leaves, also a form of the user with only closed things; its form belongs to «Έντυπα»
  return all.filter((it) => isShown(state.settings, PAPER_SCREEN[it.kind] ?? 'reports'));
}

const PAPER_SCREEN: Partial<Record<Item['kind'], string>> = { froura: 'guard', hkai: 'hkai', hd: 'hd', outs: 'outs' };

/** δικά σου έντυπα: χωρίς πρότυπο δεν βγαίνει· χωρίς κανέναν βγαίνει άδειο, με προειδοποίηση (εκτός αν έχει πίνακες τιμών: βγαίνει πάντα) */
export function repCheck(state: AppState, r: Report, d: ISODate): Check[] {
  if (!(state.settings.reportTpls || []).some((t) => t.id === r.tpl))
    return [{ level: 'err', text: 'Το πρότυπό του δεν υπάρχει πια. Άνοιξέ το στα Έντυπα με «Άλλαξε».' } as Check];
  if (formRows(state, r, d).length || hasVals(r) || hasOffices(r)) return [];
  const none = r.rec ? goingSay(r.rec.of, 0) : 'Κανείς δεν περνά τους όρους του (0 ' + rowNoun(r.kind) + ')';
  return [{ level: 'warn', text: none + '.' } as Check];
}

/** Ημερήσια Διαταγή: every field the user writes and is empty is a point to see (P-092 b). */
export const hdCheck = (state: AppState, d: ISODate): Check[] =>
  hdGaps(hdDocOf(state, d), weekOfficer(state.settings)).map((g) => ({ level: 'warn' as const, text: 'Λείπει: ' + g + '.', go: 'hd' as const }));

/** All checks of one line of the dialog. */
export const itemChecks = (state: AppState, it: Item): Check[] =>
  it.rep ? repCheck(state, it.rep, it.date) : it.kind === 'hd' ? hdCheck(state, it.date) : preflightOf(it, state);

/**
 * Which lines start ticked: only the papers that are ready. A paper with a ✕, or with a point the user must see (not
 * «Για ενημέρωση»), starts not ticked (P-092 a); the user can tick it.
 */
export const startTicks = (checks: Check[][]): boolean[] =>
  checks.map((cs) => !cs.some((c) => c.level === 'err' || !c.info));

const preflightOf = (it: Item, state: AppState): Check[] => preflight(it.kind as ExportKind, state, it.date);
