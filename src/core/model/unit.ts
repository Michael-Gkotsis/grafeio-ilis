// Unit kind (ίλη, λόχος or πυροβολαρχία): which report name, unit words and officer rows the app uses.
//
// Purpose: UnitKind readers (unitKindOf, reportOf), the screen-wide current kind (setUnitKind, HK, UNIT), the
//   ίλη ↔ λόχος ↔ πυροβολαρχία text converter (unitText, formText) and the «ΗΚΑΙ» header.
// Does NOT: store the choice (Settings.unitKind) or define the UnitKind type (it lives in settings.ts to keep the
//   model free of type cycles; this file re-exports it).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the report is «ΗΚΑΙ» for a squadron and «ΗΚΑΛ» for a company; one switch renames everything the app prints.
// @decision Michael 18/10: the unit kind is chosen in «Νέα ΕΣΣΟ» (and Settings › «Μονάδα και έντυπα»); no choice =
//   ίλη, as before.
// Covering tests: test/unit.test.ts, test/units.test.ts.
import type { Settings, UnitKind } from './settings';

export type { UnitKind };
export const UNIT_KINDS: { id: UnitKind; label: string; report: string }[] = [
  { id: 'ili', label: 'Ίλη / Επιλαρχία', report: 'ΗΚΑΙ' },
  { id: 'lochos', label: 'Λόχος / Τάγμα', report: 'ΗΚΑΛ' },
  { id: 'pyr', label: 'Πυροβολαρχία / Μοίρα', report: 'ΗΚΑΠ' },
];
/** The kind of the settings; anything unknown is 'ili' (the default, and what an older app reads for 'pyr'). */
export const unitKindOf = (st?: Pick<Settings, 'unitKind'> | null): UnitKind =>
  st?.unitKind === 'lochos' || st?.unitKind === 'pyr' ? st.unitKind : 'ili';
/**
 * True when the app has its own form of the daily report for this kind. ΗΚΑΠ has none (PB.2b, Michael Q3 15/12): a
 * πυροβολαρχία fills only the Excel of its unit through «Χάρτης…».
 */
export const hasAppForm = (st?: Pick<Settings, 'unitKind'> | null): boolean => unitKindOf(st) !== 'pyr';
const REPORT: Record<UnitKind, string> = { ili: 'ΗΚΑΙ', lochos: 'ΗΚΑΛ', pyr: 'ΗΚΑΠ' };
/** «ΗΚΑΙ», «ΗΚΑΛ» or «ΗΚΑΠ» for the settings. */
export const reportOf = (st?: Pick<Settings, 'unitKind'> | null) => REPORT[unitKindOf(st)];

const WEEK_OFFICER: Record<UnitKind, string> = {
  ili: 'ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ',
  lochos: 'ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ',
  pyr: 'ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ',
};
/**
 * The fixed title of the officer of the week on the Ημερήσια Διαταγή: «ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ» for an ίλη, «ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ» for a
 * λόχος and a πυροβολαρχία. The Word tag `{ΙΛΧΟΣ}` and the key `ilxos` keep their names (frozen for users).
 * @decision Michael 17/12 (M7b)
 * @see test/hd-officers.test.ts
 */
export const weekOfficer = (st?: Pick<Settings, 'unitKind'> | null): string => WEEK_OFFICER[unitKindOf(st)];

// The kind in force now, for screen texts (set by the store when the state loads or changes,
// and by the main process for what it writes into the history)
let cur: UnitKind = 'ili';
let names: Record<string, string> = {};
export const setUnitKind = (st?: Pick<Settings, 'unitKind' | 'lists'> | null) => {
  cur = unitKindOf(st);
  names = st?.lists?.hkNames || {};
};
// «ΗΚΑΙ», «ΗΚΑΛ» or «ΗΚΑΠ»
export const HK = () => REPORT[cur];
/** `weekOfficer` for the kind in force on the screen. */
export const WEEK_OFF = () => WEEK_OFFICER[cur];
const UNIT_WORDS: Record<UnitKind, { nom: string; gen: string; all: string }> = {
  ili: { nom: 'Ίλη', gen: 'Ίλης', all: 'Όλη η Ίλη' },
  lochos: { nom: 'Λόχος', gen: 'Λόχου', all: 'Όλος ο Λόχος' },
  pyr: { nom: 'Πυροβολαρχία', gen: 'Πυροβολαρχίας', all: 'Όλη η Πυροβολαρχία' },
};
// the unit in screen texts: «Ίλη», «Ίλης», «Όλη η Ίλη»
export const UNIT = () => UNIT_WORDS[cur];
/** The same words for given settings, for code that runs where no screen kind is set (the worker thread). */
export const unitWordsOf = (st?: Pick<Settings, 'unitKind'> | null) => UNIT_WORDS[unitKindOf(st)];

// Officer rows in «ΗΚΑΛ» and «ΗΚΑΠ» (a Πυροβολαρχία has army ranks like a Λόχος; the others are the same). The key stays the «ΗΚΑΙ» one: cadre, settings and manual entries
// use it.
const ROW_LOCHOS: Record<string, string> = {
  Επίλαρχοι: 'Ταγματάρχες',
  Ίλαρχοι: 'Λοχαγοί',
  'Ανθυπίλαρχοι-Ανθλγοι': 'Υπολοχαγοί-Ανθυπολοχαγοί',
};
// The name of a row: the user's own (Settings › «Άλλο όνομα», lists.hkNames), otherwise the unit kind's.
// st: the settings (in forms), or just the unit kind with the screen names; nothing: what is in force on screen.
export const hkRowName = (key: string, kind: UnitKind) => (kind !== 'ili' && ROW_LOCHOS[key]) || key;
export function hkRowLabel(key: string, st: UnitKind | Pick<Settings, 'unitKind' | 'lists'> | null = cur): string {
  const kind = typeof st === 'string' ? st : unitKindOf(st);
  const own = (typeof st === 'string' ? names : st?.lists?.hkNames || {})[key]?.trim();
  return own || hkRowName(key, kind);
}
// every name a base row may have in a form (to find it in a template of the user's own)
export const hkRowNames = (key: string) => [key, ...(ROW_LOCHOS[key] ? [ROW_LOCHOS[key]] : [])];

// ------------------------------------------------------------------ unit words in texts
// One row = one word in the three kinds (ίλη, λόχος, πυροβολαρχία), the gender it has in each and its case: the ordinal in
// front changes gender («4ης ΙΛΗΣ» → «4ου ΛΟΧΟΥ» → «4ης ΠΥΡΟΒΟΛΑΡΧΙΑΣ»).
// The ROW ORDER is the order preferred when converting back (ΤΑΓΜΑ → ΕΠΧΙΑ, as in the forms; ΜΟΙΡΑ → ΕΠΧΙΑ).
type G = 'f' | 'm' | 'n';
type C = 'nom' | 'gen';
type WordRow = { w: Record<UnitKind, string>; g: Record<UnitKind, G>; c: C };
const row = (ili: string, lochos: string, pyr: string, gi: G, gl: G, gp: G, c: C): WordRow => ({
  w: { ili, lochos, pyr },
  g: { ili: gi, lochos: gl, pyr: gp },
  c,
});
const WORDS: WordRow[] = [
  row('ΙΛΗΣ', 'ΛΟΧΟΥ', 'ΠΥΡΟΒΟΛΑΡΧΙΑΣ', 'f', 'm', 'f', 'gen'),
  row('ΙΛΗ', 'ΛΟΧΟΣ', 'ΠΥΡΟΒΟΛΑΡΧΙΑ', 'f', 'm', 'f', 'nom'),
  row('Ίλης', 'Λόχου', 'Πυροβολαρχίας', 'f', 'm', 'f', 'gen'),
  row('Ίλη', 'Λόχος', 'Πυροβολαρχία', 'f', 'm', 'f', 'nom'),
  row('ΕΠΧΙΑΣ', 'ΤΑΓΜΑΤΟΣ', 'ΜΟΙΡΑΣ', 'f', 'n', 'f', 'gen'),
  row('ΕΠΧΙΑ', 'ΤΑΓΜΑ', 'ΜΟΙΡΑ', 'f', 'n', 'f', 'nom'),
  row('ΕΠΙΛΑΡΧΙΑΣ', 'ΤΑΓΜΑΤΟΣ', 'ΜΟΙΡΑΣ', 'f', 'n', 'f', 'gen'),
  row('ΕΠΙΛΑΡΧΙΑ', 'ΤΑΓΜΑ', 'ΜΟΙΡΑ', 'f', 'n', 'f', 'nom'),
  row('Επιλαρχίας', 'Τάγματος', 'Μοίρας', 'f', 'n', 'f', 'gen'),
  row('Επιλαρχία', 'Τάγμα', 'Μοίρα', 'f', 'n', 'f', 'nom'),
  row('ΗΚΑΙ', 'ΗΚΑΛ', 'ΗΚΑΠ', 'n', 'n', 'n', 'nom'),
];
const ORD: Record<G, Record<C, string>> = {
  f: { nom: 'η', gen: 'ης' },
  m: { nom: 'ος', gen: 'ου' },
  n: { nom: 'ο', gen: 'ου' },
};
const reOf = (words: string[]) =>
  new RegExp(
    '(?:(?<![\\p{L}\\d])(\\d+)(ΟΣ|ΟΥ|ΗΣ|ος|ου|ης|Ο|Η|ο|η)(\\s+))?(?<!\\p{L})(' +
      [...words].sort((a, b) => b.length - a.length).join('|') +
      ')(?!\\p{L})',
    'gu',
  );
// Which kinds' words a conversion reads. Without `from`: ίλη ↔ λόχος as always (only the other one's words are read, so
// the papers of an ίλη and a λόχος never see a πυροβολαρχία word); to πυροβολαρχία: ίλη and λόχος words; to ίλη or
// λόχος from a πυροβολαρχία the caller must say `from`.
const sourcesOf = (to: UnitKind, from?: UnitKind): UnitKind[] =>
  from ? [from] : to === 'lochos' ? ['ili'] : to === 'ili' ? ['lochos'] : ['ili', 'lochos'];
const RE = new Map<string, RegExp>();
const reFor = (sources: UnitKind[]): RegExp => {
  const key = sources.join();
  let re = RE.get(key);
  if (!re) RE.set(key, (re = reOf(sources.flatMap((k) => WORDS.map((x) => x.w[k])))));
  return re;
};
/**
 * Text with the unit words of kind `to`: «2η ΕΠΧΙΑ Ν/Σ» → «2ο ΤΑΓΜΑ Ν/Σ», «ΔΚΤΗΣ ΙΛΗΣ» → «ΔΚΤΗΣ ΛΟΧΟΥ» (and back);
 * «2η ΕΠΧΙΑ» → «2η ΜΟΙΡΑ» for a πυροβολαρχία. The ordinal takes the gender of the new word.
 * @param from - the kind the words are in, when the caller knows it (a switch of the unit kind). Without it only the
 *   words of the OTHER classic kind are read (ίλη ↔ λόχος, exactly as before) and a πυροβολαρχία reads both. A word of
 *   λόχος that has two ίλη forms (ΤΑΓΜΑ) goes back to the first one (ΕΠΧΙΑ).
 */
export function unitText(s: string, to: UnitKind, from?: UnitKind): string {
  if (!s || from === to) return s;
  const sources = sourcesOf(to, from);
  return s.replace(reFor(sources), (_m, n: string | undefined, _suf: string | undefined, sp: string | undefined, w: string) => {
    const e = WORDS.find((x) => sources.some((k) => x.w[k] === w))!;
    if (!n) return e.w[to];
    return n + ORD[e.g[to]][e.c] + sp + e.w[to];
  });
}
// The header and the unit of the title for another unit kind (on a switch, so the user can see and correct them)
export const unitSettingsFor = (
  st: Pick<Settings, 'unit' | 'unitName'>,
  to: UnitKind,
  from?: UnitKind,
): Pick<Settings, 'unit' | 'unitName'> => ({
  unit: st.unit.map((u) => unitText(u, to, from)) as Settings['unit'],
  unitName: unitText(st.unitName, to, from),
});
// Form text (e.g. «ΑΛΧΙΑΣ ΙΛΗΣ» of the template) for the settings' unit kind: for ίλη it stays as it is
// (the templates are written in ίλη words, so a λόχος and a πυροβολαρχία convert FROM ίλη)
export const formText = (st: Pick<Settings, 'unitKind'> | null | undefined, t: string) => {
  const kind = unitKindOf(st);
  return kind === 'ili' ? t : unitText(t, kind, kind === 'lochos' ? undefined : 'ili');
};
// The «ΗΚΑΙ» header (2 lines, top left): the user's own (settings.hkai.head), otherwise the form's
export const HK_HEAD_FORM = ['ΚΕΤΘ', '2η ΕΠΧΙΑ'];
export const hkHeadOf = (st: Pick<Settings, 'unitKind' | 'hkai'>) =>
  HK_HEAD_FORM.map((d, i) => formText(st, (st.hkai?.head?.[i] || '').trim() || d));
