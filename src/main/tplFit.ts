// «Οι γραμμές και οι ώρες ακολουθούν την εφαρμογή» for the form of ANOTHER unit (#419).
// Purpose: `fitBlocks` finds the mapped blocks whose Numbers × People differ from the duty of the app and replaces each by a block
//   with the shape of the duty (the block itself is the model for the look); the hours come from the app when the user set them.
// Does NOT: write the file (`restructureSvc` in formEdit.ts does, on the copy that comes out) or touch a block that has formulas in
//   its rows (a warning says so), a duty that is not active, or a word that appears twice in the file.
// Owner layer: main (architecture).
// Why: ported from main (src/main/tplLists.ts, #419); a new file because tplLists.ts keeps its size.
// Covering test: test/svc-fit.test.ts.
import { key as cellKey, type SheetModel } from '../core/excel-in/sheetModel';
import type { ListProfile } from '../core/model/tplStore';
import type { AppState } from '../core/model/state';
import { appHours, matchSvc, svcKeyOf, type SvcSheet, type SvcTarget } from '../core/excel-in/unitLists';
import type { AddSvc } from './formEdit';

const hasFormula = (sh: SheetModel, from: number, to: number): boolean => {
  for (let r = from; r <= to; r++)
    for (let c = 0; c < (sh.rows[r]?.length ?? 0); c++) if (sh.fx.has(cellKey(r, c))) return true;
  return false;
};

/** Adds to `remove` / `add` the blocks that change shape (`remove` and `add` are changed in place). */
export function fitBlocks(
  sh: SheetModel,
  det: SvcSheet,
  lst: ListProfile,
  targets: SvcTarget[],
  s: AppState,
  remove: string[],
  add: AddSvc[],
  warnings: string[],
): void {
  const ms = matchSvc(det, targets, lst).filter(
    (m) => (m.sure === 'sure' || m.sure === 'mine') && m.value.startsWith('blk:') && !lst.show?.[m.labelKey],
  );
  const cnt = new Map<string, number>();
  for (const m of ms) cnt.set(m.value, (cnt.get(m.value) || 0) + 1);
  for (const m of ms) {
    const t = targets.find((x) => x.value === m.value);
    const b = m.block;
    const bi = det.blocks.indexOf(b);
    if (
      !t ||
      t.kept ||
      !t.groups.length ||
      cnt.get(m.value) !== 1 ||
      bi < 0 ||
      remove.includes(svcKeyOf(b)) ||
      add.some((a) => a.value === m.value)
    )
      continue;
    if (det.blocks.filter((x) => x.key === b.key).length > 1 || !b.rows.length) continue;
    if (b.groups.length === t.groups.length && b.groups.every((gr, i) => gr.length === t.groups[i].length)) continue;
    if (hasFormula(sh, b.rows[0].r, b.rows[b.rows.length - 1].r)) {
      warnings.push(
        'Το μπλοκ «' +
          b.label +
          '» έχει τύπους μέσα στις γραμμές του: οι γραμμές του δεν προσαρμόστηκαν στην εφαρμογή.',
      );
      continue;
    }
    const hc = det.cols.hours.c;
    const mine = appHours(s, t);
    const fileHours = (gi: number) => {
      const ug = b.groups[gi];
      const row = ug ? b.rows[ug[0]] : undefined;
      return hc != null && row ? String(sh.rows[row.r]?.[hc] ?? '').trim() : '';
    };
    add.push({
      value: m.value,
      label: b.label,
      nums: t.groups.length,
      per: Math.max(1, ...t.groups.map((gp) => gp.length)),
      hours: t.groups.map((_, gi) => mine?.[gi] || fileHours(gi)),
      after: bi === 0 ? '^' : svcKeyOf(det.blocks[bi - 1]),
      like: svcKeyOf(b),
      stack: true,
      shifts: b.rows.some((x) => x.shift !== ''),
    });
    remove.push(svcKeyOf(b));
  }
}
