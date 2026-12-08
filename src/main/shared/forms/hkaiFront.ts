// The front sheet of a ΗΚΑΙ template, and the refusal of a file that is not a ΗΚΑΙ.
//
// Purpose: `pickFront` gives the name of the sheet the ΗΚΑΙ is written on (the one the user chose, else the sheet where
//   the most rank rows were found) and throws a `TemplateError` when the file does not look like a ΗΚΑΙ at all.
// Does NOT: read the file or write it (hkai.ts does).
// Owner layer: main (architecture), `shared/forms`.
// Why: ported from main (#402). A file that is not a ΗΚΑΙ/ΗΚΑΛ (roster, service list, empty book) got numbers at the places of
//   the sample (B10, C10…) of a foreign sheet: a file with no meaning, or a wrong reason («lost formulas»).
// Covering test: test/elegxos-2611-p3-not-hkai.test.ts.
import { reportOf } from '../../../shared/unit';
import { cleanHkaiCells, type detectHkai, type HkaiMap } from '../../../shared/sources';
import type { AppState } from '../../../shared/domain';
import { TemplateError } from './templateError';
import { checkHkaiKnown } from './unknownForm';

/** The parts of the ΗΚΑΙ options this file reads. */
interface FrontOpts {
  front?: string;
  map?: unknown;
  cells?: Partial<HkaiMap>;
}

/**
 * The front sheet.
 * @param names the sheet names of the book, in order
 * @param det what `detectHkai` found on each sheet (`found` = the rank rows, the columns and the title it recognised)
 * @throws TemplateError when the user gave no mapping and no cells, and no sheet has 3 recognised parts
 * @throws UnknownFormError (a TemplateError) when the front sheet is not the ΗΚΑΙ of the app (unknownForm.ts)
 */
export function pickFront(
  s: AppState,
  opts: FrontOpts,
  names: string[],
  det: Map<string, ReturnType<typeof detectHkai>>,
  has: (name: string) => boolean,
): string {
  const front =
    opts.front && has(opts.front) ? opts.front : [...names].sort((a, b) => det.get(b)!.found - det.get(a)!.found)[0];
  if (!opts.map && !cleanHkaiCells(opts.cells).cells && Math.max(...names.map((n) => det.get(n)!.found)) < 3)
    throw new TemplateError(
      'Το αρχείο δεν μοιάζει με ' +
        reportOf(s.settings) +
        ': δεν βρέθηκαν οι γραμμές των βαθμών (Επίλαρχοι, Λοχίες, Στρατιώτες…). Διάλεξε το σωστό αρχείο στα Αρχεία Excel › «Το Excel της μονάδας…».',
    );
  // a form of another unit (some rank rows, but not the whole ΗΚΑΙ of the app) is not written; old «Κελιά…» corrections keep working
  if (!opts.map && !cleanHkaiCells(opts.cells).cells) checkHkaiKnown(s, det.get(front)!.map);
  return front;
}
