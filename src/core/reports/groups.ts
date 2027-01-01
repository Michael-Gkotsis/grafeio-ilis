// Splitting a report into sheets and telling the user what «Βγάλε» will do.
//
// Purpose: `groupsOf` / `groupOf` (rows into groups by room, platoon or Σ.Ι.), `repFileName` and `outPlan` (the
//   plain-words text).
// Does NOT: write any sheet (src/main/reports.ts does).
// Owner layer: core/reports (pure: no fs, no Electron, no React); imports core/lib, core/model, core/reports/kinds,
//   core/reports/rowTypes.
// Why: the guide shows what will happen before «Βγάλε», and the file name and the sheets it names must be the ones
//   the writer makes.
// Covering tests: test/reports-flow.test.ts, test/report-blank.test.ts, test/reports-sheets.test.ts.
import type { ISODate } from '../lib/dates';
import { capsOrd, collator, upper } from '../lib/text';
import { unitOf } from '../model/settingsAccess';
import { ownRoomName } from '../model/roomNames';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import type { Report, RepKind, RepSplit } from '../model/reportTypes';
import type { Settings } from '../model/settings';
import { fileName, safeName } from '../forms/fileNames';
import { itemKey } from '../people/ranks';
import { splitOk } from './kinds';
import type { Row, WhoAt } from './rowTypes';

/** Splitting into sheets: groups in the order of room / platoon / Σ.Ι., and inside each one the order of the list. */
export interface RepGroup {
  key: string;
  label: string;
  short: string;
  rows: Row[];
}
/** The kind a table splits as: a table of records whose rows have soldiers splits like a list of soldiers. */
export const splitKind = (t: { kind: RepKind; rec?: unknown }, rows: Row[]): RepKind =>
  t.rec && rows.some((x) => (x as { bw?: WhoAt }).bw?.kind === 'people') ? 'people' : t.kind;
/** The group of a row (the soldier's room, platoon, Σ.Ι. or company). */
export function groupOf(s: Pick<AppState, 'settings'>, x: Row, split: RepSplit): Omit<RepGroup, 'rows'> {
  const p = ((x as { bw?: WhoAt }).bw?.x ?? x) as Person; // a row of a table of records carries its person
  let key: string, label: string, short: string;
  if (split === 'room') {
    key = p.room == null ? '~' : String(p.room).padStart(3, '0');
    const own = p.room == null ? '' : upper(ownRoomName(s.settings, p.room));
    label = p.room == null ? 'ΧΩΡΙΣ ΘΑΛΑΜΟ' : own || 'ΘΑΛΑΜΟΣ ' + p.room;
    short = p.room == null ? 'ΧΩΡΙΣ ΘΑΛ' : own || 'Θ' + p.room;
  } else if (split === 'unit') {
    const u = unitOf(p, s.settings);
    key = u === '—' ? '~' : u;
    label = u === '—' ? 'ΧΩΡΙΣ ΟΥΛΑΜΟ' : 'ΟΥΛΑΜΟΣ ' + u;
    short = u === '—' ? 'ΧΩΡΙΣ ΟΥΛ' : u;
  } else if (split === 'sub') {
    const u = (p.sub || '').trim();
    key = u ? itemKey(u) : '~';
    label = upper(u) || 'ΧΩΡΙΣ ΛΟΧΟ';
    short = label;
  } else {
    const si = (p.si || '').trim();
    key = si || '~';
    label = si || 'ΧΩΡΙΣ Σ.Ι.';
    short = si || 'ΧΩΡΙΣ ΣΙ';
  }
  return { key, label: capsOrd(label), short: capsOrd(short) };
}
/** Orders groups by key; the «χωρίς» group (key '~') comes last. */
export const byGroup = (a: { key: string }, b: { key: string }) =>
  Number(a.key === '~') - Number(b.key === '~') || collator.compare(a.key, b.key); // «χωρίς» (none) at the end
/**
 * Splits the rows into groups, one sheet each, by room, platoon or Σ.Ι.; one group without a label when there is no
 * split or the kind cannot split.
 */
export function groupsOf(
  s: Pick<AppState, 'settings'>,
  kind: RepKind,
  rows: Row[],
  split: RepSplit | undefined,
): RepGroup[] {
  if (!split || split === 'none' || !splitOk(kind)) return [{ key: '', label: '', short: '', rows }];
  const by = new Map<string, RepGroup>();
  for (const x of rows) {
    const k = groupOf(s, x, split);
    const g = by.get(k.key);
    if (g) g.rows.push(x);
    else by.set(k.key, { ...k, rows: [x] });
  }
  return [...by.values()].sort(byGroup);
}
/**
 * The Excel file name of a form on day `d`: the name in capitals, forbidden characters replaced, the date in the
 * format of Ρυθμίσεις › Ονόματα αρχείων (default dd-mm-yyyy, e.g. 19-10-2026).
 */
export const repFileName = (r: Pick<Report, 'name'>, d: ISODate, st?: Pick<Settings, 'fileNames'>) =>
  fileName(st || {}, 'report', safeName(upper(r.name || 'ΕΝΤΥΠΟ')), d, 'xlsx');
const baseName = (f?: string) => (f || '').split(/[\\/]/).pop() || '';
/** The word for a split in the singular and the plural, for the text of the plan. */
export const SPLIT_NOUN: Record<RepSplit, [string, string]> = {
  none: ['', ''],
  room: ['θάλαμο', 'θαλάμους'],
  unit: ['ουλαμό', 'ουλαμούς'],
  si: ['Σ.Ι.', 'Σ.Ι.'],
  sub: ['λόχο', 'λόχους'],
};
/**
 * What will happen when «Βγάλε» is pressed, in plain words (guide, «Βγάλε…»): how many sheets or pages, which, and
 * where. Returns the `groups` and the `text`.
 */
export function outPlan(
  s: Pick<AppState, 'settings'>,
  r: Report,
  rows: Row[],
  d: ISODate,
): { groups: RepGroup[]; text: string } {
  const split = splitOk(splitKind(r, rows)) && !!r.split && r.split !== 'none';
  const groups = split ? groupsOf(s, splitKind(r, rows), rows, r.split) : [];
  const gl = (f: (g: RepGroup) => string) =>
    groups
      .slice(0, 6)
      .map((g) => f(g) + ' (' + g.rows.length + ')')
      .join(', ') + (groups.length > 6 ? ' κ.ά.' : '');
  const one = SPLIT_NOUN[r.split || 'none'][0];
  const file = repFileName(r, d, s.settings);
  const parts = (page: boolean) =>
    (groups.length === 1 ? (page ? '1 σελίδα' : '1 φύλλο') : groups.length + (page ? ' σελίδες' : ' φύλλα')) +
    (page ? ', μία' : ', ένα') +
    ' για κάθε ' +
    one +
    (groups.length ? ': ' + gl((g) => g.short) : '');
  let text: string;
  if (r.out === 'print')
    text =
      'Ανοίγει η προεπισκόπηση εκτύπωσης' +
      (split ? ' με ' + parts(true) : '') +
      '. Το αρχείο «' +
      file +
      '» μένει και στον φάκελο των Excel.';
  else if (r.out === 'sheet') {
    const t = r.target || { to: 'people', sheet: '' };
    const where = t.to === 'file' ? baseName(t.file) : baseName(s.settings.sources?.people?.file) || 'Δυναμολόγιο';
    const base = upper(t.sheet || r.name || 'ΕΝΤΥΠΟ').trim();
    text =
      (split
        ? 'Γράφονται ' + parts(false) + ', μέσα στο ' + where
        : 'Γράφεται το φύλλο «' + base.slice(0, 31) + '» μέσα στο ' + where) +
      '. Τα άλλα φύλλα του αρχείου δεν αλλάζουν.';
  } else
    text =
      'Φτιάχνεται το αρχείο «' +
      file +
      '» στον φάκελο των Excel' +
      (split ? ', με ' + parts(false) : '') +
      ', και ανοίγει.';
  return { groups, text };
}
