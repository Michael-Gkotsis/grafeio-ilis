// The ΗΚΑΙ/ΗΚΑΛ of the app in two papers, one file: the unit's and the ΕΣΣΟ's (PD.2c2, Michael 15/12, Q7).
//
// Purpose: `fillHkaiApart` fills the app's form once from the unit view and once from the ΕΣΣΟ view of the day
//   (`apartViews`) and puts the sheets of both in one file (`mergeSheets`: both come from the same template): the unit's
//   front and back, then the ΕΣΣΟ's front and back, named «ΕΣΣΟ 2027 Α΄» and «ΕΣΣΟ 2027 Α΄ (2)».
// Does NOT: choose the form (`fillHkaiFor` calls it only on the bundled path), fill a unit's own form with a «Χάρτης…»,
//   or run when `essoApart` is off or no guest is in strength: then it fills the one paper exactly as before.
// Owner layer: main (architecture), `shared/forms`. Why: hkai.ts is at its size limit; it passes its own filler in, so
//   there is no import cycle.
// Covering test: test/pd2c2-apart.test.ts.
import type { ISODate } from '../../../shared/dates';
import type { AppState } from '../../../shared/domain';
import { apartViews } from '../../../core/hkai/hkApart';
import { mergeSheets, Workbook } from '../excel/xlsx';
import type { ExportResult } from './types';

/** The bundled filler of the ΗΚΑΙ: one state, one paper. */
type Filler = (tpl: Buffer, s: AppState, d: ISODate, opts: never) => Promise<ExportResult>;

/** The sheet of the file that is not the front (the back page), or null when the paper has one sheet. */
async function backOf(data: Buffer, front?: string): Promise<string | null> {
  return (await Workbook.open(data)).sheetNames().find((n) => n !== front) ?? null;
}

/**
 * Fills the ΗΚΑΙ for `d`: two papers in one file when `essoApart` is on and a guest is in strength, else `fill` once.
 * The unit paper keeps the name, the layout and the front sheet of the one paper; the layout blocks of the ΕΣΣΟ sheets
 * follow it (same keys: a moved signature moves on both papers).
 */
export async function fillHkaiApart<O>(
  fill: (tpl: Buffer, s: AppState, d: ISODate, opts: O) => Promise<ExportResult>,
  tpl: Buffer,
  s: AppState,
  d: ISODate,
  opts: O,
): Promise<ExportResult> {
  const views = apartViews(s, d);
  if (!views) return (fill as Filler)(tpl, s, d, opts as never);
  const unit = await fill(tpl, views.unit, d, opts);
  const esso = await fill(tpl, views.esso, d, opts);
  const [uBack, eBack] = await Promise.all([backOf(unit.data, unit.sheet), backOf(esso.data, esso.sheet)]);
  const pick = (r: ExportResult, back: string | null) => [r.sheet!, ...(back ? [back] : [])];
  const [front, second] = views.names;
  const eNames = [front, ...(eBack ? [second] : [])];
  const data = await mergeSheets(
    [unit.data, esso.data],
    [pick(unit, uBack), pick(esso, eBack)],
    [pick(unit, uBack), eNames],
  );
  const rename = new Map<string, string>([
    [esso.sheet!, front],
    ...(eBack ? ([[eBack, second]] as [string, string][]) : []),
  ]);
  const layout = [
    ...(unit.layout || []),
    ...(esso.layout || []).map((l) => ({ ...l, sheet: rename.get(l.sheet) ?? l.sheet })),
  ];
  return {
    ...unit,
    data,
    warnings: [...new Set([...unit.warnings, ...esso.warnings])],
    ...(layout.length ? { layout } : {}),
  };
}
