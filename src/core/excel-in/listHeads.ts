// The column headings the user chose in the lists of ANOTHER unit, and the service blocks that leave the copy (#411).
// Purpose: `hiddenBlockKeys` (blocks of inactive services that leave the form), `headRowsOf` / `headTexts` / `headsFor` (the heading
//   text of every chosen column, saved in `lst.heads`) and `fixCols` (finds a moved column again from its heading).
// Does NOT: read or write any file or save a profile (src/main/tplLists.ts and the command `adaptTpl` do).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #411); a new file because listSvc.ts and listOuts.ts may not grow (rule 6).
// Covering test: test/elegxos-2611-p4-epiloges.test.ts.
import type { SheetModel } from './sheetModel';
import type { AppState } from '../model/state';
import type { ListProfile } from '../model/tplStore';
import { blocksOf } from '../model/settingsAccess';
import { nk } from './listCommon';
import { detectOuts } from './listOuts';
import { svcHeaderRow, svcKeyOf, type SvcSheet, type SvcTarget } from './listSvc';

/**
 * Blocks of inactive services without «Να μένει στο έντυπο» leave the copy (as in our own ΦΡΟΥΡΑ).
 * Computed each time and not saved in the profile: when the service opens again, the block comes back in the next form.
 * A block the user set to «Να μένει» (show 'keep') stays.
 */
export function hiddenBlockKeys(
  s: AppState,
  det: SvcSheet,
  lst: ListProfile | null | undefined,
  targets: SvcTarget[],
): string[] {
  const gone = blocksOf(s.settings).filter((b) => b.hidden && !b.keep && b.kind !== 'ly');
  if (!gone.length) return [];
  const norm = (x: string) =>
    nk(x)
      .replace(/[^\p{L}\d/ ]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*\/\s*/g, '/');
  const activeNames = new Set(targets.filter((t) => !t.value.startsWith('post:')).map((t) => norm(t.label)));
  const labelCount = new Map<string, number>();
  for (const b of det.blocks) labelCount.set(b.key, (labelCount.get(b.key) || 0) + 1);
  const out: string[] = [];
  for (const b of det.blocks) {
    const key = svcKeyOf(b);
    if (lst?.show?.[key] === 'keep') continue;
    const user = lst?.posts?.[key];
    if (user != null) {
      if (gone.some((g) => 'blk:' + g.id === user)) out.push(key);
      continue;
    }
    const k = b.key.replace(/\s*\/\s*/g, '/');
    if ((labelCount.get(b.key) || 1) === 1 && !activeNames.has(k) && gone.some((g) => norm(g.name) === k))
      out.push(key);
  }
  return out;
}

/** The heading rows: '' = the service list, 'o' / 'l' = the lists of outs / leaves. */
export function headRowsOf(sh: SheetModel, kind: 'services' | 'outs'): Record<string, number> {
  if (kind === 'services') {
    const r = svcHeaderRow(sh);
    return r == null ? {} : { '': r };
  }
  const det = detectOuts(sh);
  const out: Record<string, number> = {};
  if (det) for (const l of det.lists) if (out[l.side] == null) out[l.side] = l.header;
  return out;
}
export const headTexts = (sh: SheetModel, rows: Record<string, number>): Record<string, string[]> =>
  Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, (sh.rows[r] || []).map((v) => nk(v))]));
/** The heading texts of the columns in `cols` (to save in `lst.heads`): only the ones that are not empty. */
export function headsFor(
  cols: Record<string, number>,
  texts: Record<string, string[]> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, c] of Object.entries(cols)) {
    const t = texts?.[k.includes('.') ? k.slice(0, k.indexOf('.')) : '']?.[c];
    if (t) out[k] = t;
  }
  return out;
}
const colLetter = (c: number) => {
  let n = c + 1,
    s = '';
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};
/** A column the user chose that moved in the file is found again from its heading text; if it is not found once, a warning. */
export function fixCols(
  sh: SheetModel,
  kind: 'services' | 'outs',
  lst: ListProfile,
): { cols: Record<string, number> | undefined; warnings: string[] } {
  const warnings: string[] = [];
  if (!lst.cols || !lst.heads || !Object.keys(lst.heads).length) return { cols: lst.cols, warnings };
  const rows = headRowsOf(sh, kind);
  const cols: Record<string, number> = { ...lst.cols };
  for (const [k, c] of Object.entries(lst.cols)) {
    const want = lst.heads[k];
    if (!want) continue;
    const row = rows[k.includes('.') ? k.slice(0, k.indexOf('.')) : ''];
    if (row == null) continue;
    const cells = sh.rows[row] || [];
    if (nk(cells[c]) === want) continue;
    const at: number[] = [];
    for (let i = 0; i < cells.length; i++) if (nk(cells[i]) === want) at.push(i);
    if (at.length === 1) cols[k] = at[0];
    else
      warnings.push(
        'Η στήλη «' +
          want.toLowerCase() +
          '» που διάλεξες μπορεί να μετακινήθηκε στο αρχείο (η επικεφαλίδα δεν βρίσκεται πια στη στήλη ' +
          colLetter(c) +
          '): έλεγξε την Αντιστοίχιση.',
      );
  }
  return { cols, warnings };
}
