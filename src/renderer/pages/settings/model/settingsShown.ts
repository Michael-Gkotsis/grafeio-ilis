// What «Ρυθμίσεις» says when functions are closed: its groups, their words, «Αρχή» and the search.
//
// Purpose: `shownGroups`, the labels and summaries without the closed parts, `shownStartSteps` / `shownOften` for «Αρχή»,
//   `shownEntry` / `shownCount` for the search and the counts.
// Does NOT: decide which section shows (shared/lib/sectionRules.ts) or change a setting; a hidden value stays stored.
// Owner layer: renderer/pages/settings. Why: with everything open every word is as before (@decision Michael 23/12).
// Covering test: test/closed-settings-screen.test.ts.
import { HK } from '../../../../shared/unit';
import { listsRoute, type ListKind } from '../../../features/list-edit';
import { fnShown, sideShown } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { placeShown, roomsShown, settingShown } from '../../../shared/lib/sectionRules';
import type { Settings } from '../../../../core/model/settings';
import { CHECK_ROWS } from './settingsChecks';
import { SET_GROUPS, groupLabel, groupSummary, sectionLabel, type SetGroup } from './screenView';
import { ROUTES, SETTINGS_INDEX, isTabWhere, pathOf, type SettingEntry } from './settingsIndex';
import { OFTEN, startSteps, type OftenRow, type StartStep } from './startView';

type Hide = Pick<Settings, 'hide'>;

/** The groups that still have a section, each with its open sections only. */
export const shownGroups = (st: Hide): SetGroup[] =>
  SET_GROUPS.map((g) => ({ ...g, sections: g.sections.filter((k) => settingShown(st, k)) })).filter(
    (g) => g.sections.length,
  );

/** The label of a section without the closed part of it. */
export function shownSectionLabel(st: Hide, section: string, unit = false): string {
  if (section === 'hkrows' && !fnShown(st, 'hkai')) return 'Αυτόματοι εξοδούχοι';
  if (section === 'assets' && !fnShown(st, 'weapons')) return 'Μητρώο οχημάτων';
  if (section === 'esso' && !fnShown(st, 'records.kin', 'p')) return sectionLabel(section);
  return sectionLabel(section, unit);
}

/** The label of a group of the left menu without the closed part of it. */
export function shownGroupLabel(st: Hide, group: SetGroup): string {
  if (group.key !== 'outs') return groupLabel(group);
  return joinWords([fnShown(st, 'outs') && 'Έξοδοι', fnShown(st, 'hkai') && HK()], 'και');
}

/** The words of the summaries that belong to a function: [text, shows]; the text with everything open is unchanged. */
type Part = [string, ((st: Hide) => boolean)?];
const open = (fn: string) => (st: Hide) => fnShown(st, fn);
const soldiers = (st: Hide) => sideShown(st, 'p');

const SUMMARY_PARTS: Record<string, Part[]> = {
  me: [
    ['Ίλη ή λόχος'],
    ['κεφαλίδα'],
    ['τόπος'],
    ['τίτλος και λογότυπο'],
    ['ΕΣΣΟ', soldiers],
    ['θάλαμοι και ουλαμοί', roomsShown],
    ['στελέχη ανά βαθμό', open('hkai')],
    ['οθόνες που φαίνονται'],
  ],
  outs: [
    ['Ώρες εξόδου ανά μέρα', open('outs')],
    ['θάλαμοι ΣΚ', open('outs')],
    ['ώρα ΗΚΑΙ', open('hkai')],
    ['ενότητες και γραμμές ΗΚΑΙ', open('hkai')],
    ['μορφή Εξοδούχων', open('outs')],
  ],
  files: [
    ['Φέρε Δυναμολόγιο από Excel', soldiers],
    ['ποια Excel κρατά ενημερωμένα'],
    ['φάκελοι'],
    ['ονόματα αρχείων'],
    ['Το Excel της μονάδας'],
    ['γράμματα Excel'],
  ],
  paper: [['Ποιος υπογράφει κάθε χαρτί'], ['πού μπαίνουν στη σελίδα'], ['πρότυπο Word Ημερήσιας Διαταγής', open('hd')]],
};

/** The summary of the lists: the words «σε ΗΚΑΙ» and the kinds of closed status pages go. */
function listsSummary(st: Hide): string {
  const kinds = joinWords([fnShown(st, 'records.leave') && 'άδειας', fnShown(st, 'records.med') && 'ιατρικών'], 'και');
  const how = [fnShown(st, 'hkai') && 'κείμενο στην ΗΚΑΙ', 'μόνο σημείωση'].filter(Boolean).join(', ');
  return ['Βαθμοί', 'Ο/Σ', kinds && `είδη ${kinds} (${how})`, fnShown(st, 'people.imer') && 'κωδικοί ημερολογίου']
    .filter(Boolean)
    .join(', ');
}

/** The one line of a group card, with the closed parts left out. */
export function shownSummary(st: Hide, group: string): string {
  if (group === 'lists') return listsSummary(st);
  if (group === 'duty' && !fnShown(st, 'guard')) return 'Υπηρεσίες στελεχών';
  const parts = SUMMARY_PARTS[group];
  if (!parts) return groupSummary(group);
  return parts
    .filter(([, shows]) => !shows || shows(st))
    .map(([words]) => words)
    .join(', ');
}

/** The sentence under the title of the screen. */
export const headerText = (st: Hide): string =>
  joinWords(
    [
      'Η μονάδα',
      (fnShown(st, 'guard') || fnShown(st, 'cadre.duty')) && 'οι υπηρεσίες',
      'οι λίστες',
      'τα αρχεία Excel',
      'τα έντυπα που συμπληρώνει η εφαρμογή',
    ],
    'και',
  ) + '.';

/** The room step speaks only of what uses the rooms now. */
function roomsText(st: Hide, text: string): string {
  const outs = fnShown(st, 'outs');
  const guard = fnShown(st, 'guard');
  if (outs && guard) return text;
  if (outs) return 'Από αυτούς βγαίνουν οι εξοδούχοι.';
  if (guard) return 'Από αυτούς βγαίνουν οι υπηρεσίες ανά θάλαμο.';
  return 'Οι θάλαμοι και οι ουλαμοί της μονάδας.';
}

/** «Πρώτα βήματα» without the steps of closed functions. */
export function shownStartSteps(...args: Parameters<typeof startSteps>): StartStep[] {
  const st: Hide = args[0] as Settings;
  return startSteps(...args)
    .filter((s) => (s.key !== 'rooms' || roomsShown(st)) && (s.key !== 'import' || soldiers(st)))
    .map((s) => (s.key === 'rooms' ? { ...s, text: roomsText(st, s.text) } : s));
}

/** The sentence of the banner over «Πρώτα βήματα». */
export const stepsSentence = (st: Hide): string =>
  'Πρώτα βήματα: ' +
  joinWords(['η μονάδα', roomsShown(st) && 'οι θάλαμοι', soldiers(st) && 'το Δυναμολόγιο'], 'και') +
  '.';

const OFTEN_NEEDS: Record<string, (st: Hide) => boolean> = {
  hol: open('guard'),
  blocks: open('guard'),
  esso: soldiers,
};

/** «Αυτά αλλάζουν συχνά». */
export const shownOften = (st: Hide): OftenRow[] => OFTEN.filter((r) => OFTEN_NEEDS[r.key]?.(st) ?? true);

/** The rows of the search that are about one function inside a place that stays: label → shows. */
const ROW_NEEDS: Record<string, (st: Hide) => boolean> = {
  'Μονάδα στον τίτλο της ΗΚΑΙ': open('hkai'),
  'Στελέχη ανά βαθμό για την ΗΚΑΙ': open('hkai'),
  'Λειτουργεί και ως Κέντρο': soldiers,
  'Παραμεθόριος (ΤΑΠ) και μήνες θητείας': soldiers,
  'Κανόνες αδειών στρατιωτών: μέρες, το πολύ, κοινό όριο': (st) => fnShown(st, 'records.leave', 'p'),
  'Κανόνες αδειών στελεχών: μέρες, κάθε φορά ως, ως πότε': (st) => fnShown(st, 'records.leave', 'c'),
  'Θάλαμοι εξόδου Σαββατοκύριακου': open('outs'),
  'Ώρες εξόδου, επιστροφής και εκπαίδευσης ανά ημέρα': open('outs'),
  'Ώρα ΗΚΑΙ': open('hkai'),
  'Όπλο πριν και μετά από ένοπλη υπηρεσία': open('weapons'),
  'Αυτόματοι εξοδούχοι': open('outs'),
  'Υπογραφές στη σελίδα 2 των Εξοδούχων': open('outs'),
  'Άγνωστοι κωδικοί στον έλεγχο υπηρεσιών': open('guard'),
  'Έλεγχος υπηρεσιών σε διάστημα (στρατιώτες)': open('guard'),
  'Έλεγχος υπηρεσιών σε διάστημα (στελέχη)': open('cadre.duty'),
};

const STATUS_KINDS_SHOWN: [ListKind, string][] = [
  ['med', 'ιατρικά'],
  ['pun', 'είδη ποινής'],
  ['leave', 'είδη άδειας'],
  ['kin', 'λόγοι κίνησης'],
];

/** The row of the status lists: named and opened by the open status pages only. */
function statusListsEntry(st: Hide, e: SettingEntry): SettingEntry | null {
  const kinds = STATUS_KINDS_SHOWN.filter(([k]) => fnShown(st, 'records.' + k));
  if (!kinds.length) return null;
  if (kinds.length === STATUS_KINDS_SHOWN.length) return e;
  const [first] = kinds[0];
  const names = kinds.map(([, n]) => n);
  if (fnShown(st, 'records.leave') && fnShown(st, 'cadre')) names.push('καταστάσεις στελεχών');
  return {
    ...e,
    label: 'Λίστες των καταστάσεων: ' + names.join(', '),
    where: { ...ROUTES.statusLists, ...listsRoute(first) } as SettingEntry['where'],
  };
}

/** The row itself when its words do not change. */
const relabel = (e: SettingEntry, label: string): SettingEntry => (label === e.label ? e : { ...e, label });

/** A search result as it shows now, or null when it is about a closed function. */
export function shownEntry(st: Hide, e: SettingEntry): SettingEntry | null {
  if (e.where === ROUTES.statusLists) return statusListsEntry(st, e);
  const { where } = e;
  const place = isTabWhere(where) ? settingShown(st, where.tab) : placeShown(st, where.view, where.params);
  if (!place || !(ROW_NEEDS[e.label]?.(st) ?? true)) return null;
  if (isTabWhere(where) && e.label === sectionLabel(where.tab)) return relabel(e, shownSectionLabel(st, where.tab));
  return e.label.startsWith('Λίστες: ') && !fnShown(st, 'hkai')
    ? relabel(e, e.label.replace(', κείμενο στην ΗΚΑΙ', ''))
    : e;
}

/** The «Ομάδα › Ενότητα» line of a result, in the words of the open functions. */
export function shownPath(st: Hide, where: SettingEntry['where']): string {
  if (!isTabWhere(where)) return pathOf(where);
  const group = shownGroups(st).find((g) => g.sections.includes(where.tab));
  return group ? `${shownGroupLabel(st, group)} › ${shownSectionLabel(st, where.tab)}` : pathOf(where);
}

const CHECK_LABELS = new Set<string>(CHECK_ROWS.map((r) => r.label));

/** The settings of a group that show now (`groupCount` of settingsIndex.ts when everything is open). */
export const shownCount = (st: Hide, group: string): number =>
  SETTINGS_INDEX.filter((e) => e.home === group && !CHECK_LABELS.has(e.label) && shownEntry(st, e)).length;
