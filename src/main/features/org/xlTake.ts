// Takes a package out of an Excel package (L6.2).
//
// Purpose: `hiddenOf` opens an `.xlsx` and reads its hidden data sheet once, `markerOf` tells a package carrier from a form (L6.3),
//   `carrierBytes` / `unwrapCarrier` join the parts, check the sha1 and give the bytes of the `.gil` inside; `senderOfCarrier` says
//   who sent a carrier or a form addressed to this office.
// Does NOT: take the package (packs.ts does, with the same lines and answers as for a `.gil`), move files or write anything.
// Owner layer: main (architecture), `features/org`. Reader: the app's own light xlsx reader (`shared/excel/xlsx`), not ExcelJS.
// Why: a package that was changed in Excel (a part cut, a cell edited) must be refused with a Greek line, never half taken.
// Covering test: test/levels-xl-carrier.test.ts.
import crypto from 'crypto';
import { readCarrier, XL_DATA_SHEET } from '../../../core/org/xlCarrier';
import { readFormMeta } from '../../../core/org';
import { Workbook } from '../../shared/excel/xlsx';
import { readAnyPack } from './packs';

/** Said for an Excel file that is neither a package nor a form of the app. */
export const NOT_XL = 'Το αρχείο Excel δεν είναι πακέτο της εφαρμογής.';
const CHANGED = 'Το αρχείο Excel άλλαξε μετά την αποστολή.';

/** An opened Excel file and the rows of its hidden data sheet (a reader gives text; an empty cell is null). */
export interface Hidden {
  wb: Workbook;
  cells: (string | null)[][];
}

/** Opens the file and reads the hidden sheet `XL_DATA_SHEET` once; null = not an Excel file of the app. Never throws. */
export async function hiddenOf(bytes: Uint8Array): Promise<Hidden | null> {
  try {
    const wb = await Workbook.open(bytes);
    if (!wb.hasSheet(XL_DATA_SHEET)) return null;
    const ws = await wb.sheet(XL_DATA_SHEET);
    const cells = Array.from({ length: ws.lastRow() }, (_, i) => [
      ws.get('A' + (i + 1)),
      ws.get('B' + (i + 1)),
      ws.get('C' + (i + 1)),
    ]);
    return { wb, cells };
  } catch {
    return null;
  }
}

/** What the marker row of the hidden sheet says the file is: a package carrier (L6.2), a form (L6.3), or neither. */
export function markerOf(cells: readonly (string | null)[][]): 'carrier' | 'form' | null {
  const [mark, kind] = (cells[0] ?? []).map((v) => (v ?? '').trim());
  return mark === 'ΓΛ' && (kind === 'carrier' || kind === 'form') ? kind : null;
}

/** The bytes of the package in the rows of the hidden sheet, or the Greek reason. */
export function carrierBytes(cells: readonly (string | null)[][]): { ok: true; bytes: Buffer } | { ok: false; error: string } {
  const c = readCarrier(cells);
  if (!c.ok) return c;
  const raw = Buffer.from(c.b64, 'base64');
  return crypto.createHash('sha1').update(raw).digest('hex') === c.sha1
    ? { ok: true, bytes: raw }
    : { ok: false, error: CHANGED };
}

/** The bytes of the package inside the file, or the Greek reason. Never throws. */
export async function unwrapCarrier(
  bytes: Uint8Array,
): Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string }> {
  const h = await hiddenOf(bytes);
  return h ? carrierBytes(h.cells) : { ok: false, error: NOT_XL };
}

/**
 * The id of the office that sent this file when it is for `selfId`: a carrier (the sender of its package) or, L6.3, a form (the
 * office that fills it); null otherwise (another office, neither, damaged).
 */
export async function senderOfCarrier(bytes: Uint8Array, selfId: string): Promise<string | null> {
  const h = await hiddenOf(bytes);
  if (!h) return null;
  if (markerOf(h.cells) === 'form') {
    const m = readFormMeta(h.cells);
    return m.ok && m.meta.to === selfId ? m.meta.office : null;
  }
  const u = carrierBytes(h.cells);
  if (!u.ok) return null;
  const p = readAnyPack(u.bytes);
  return p.ok && p.meta.to.id === selfId ? p.meta.from.id : null;
}
