// Takes a package out of an Excel package (L6.2).
//
// Purpose: `unwrapCarrier` reads the hidden data sheet of an `.xlsx`, joins the parts, checks the sha1 and gives the bytes of the
//   `.gil` inside; `senderOfCarrier` says who sent a carrier addressed to this office.
// Does NOT: take the package (packs.ts does, with the same lines and answers as for a `.gil`), move files or write anything.
// Owner layer: main (architecture), `features/org`. Reader: the app's own light xlsx reader (`shared/excel/xlsx`), not ExcelJS.
// Why: a package that was changed in Excel (a part cut, a cell edited) must be refused with a Greek line, never half taken.
// Covering test: test/levels-xl-carrier.test.ts.
import crypto from 'crypto';
import { readCarrier, XL_DATA_SHEET } from '../../../core/org/xlCarrier';
import { Workbook } from '../../shared/excel/xlsx';
import { readAnyPack } from './packs';

const PLAIN = 'Το αρχείο Excel δεν είναι πακέτο της εφαρμογής.';
const CHANGED = 'Το αρχείο Excel άλλαξε μετά την αποστολή.';

/** The bytes of the package inside the file, or the Greek reason. Never throws. */
export async function unwrapCarrier(
  bytes: Uint8Array,
): Promise<{ ok: true; bytes: Buffer } | { ok: false; error: string }> {
  try {
    const wb = await Workbook.open(bytes);
    if (!wb.hasSheet(XL_DATA_SHEET)) return { ok: false, error: PLAIN };
    const ws = await wb.sheet(XL_DATA_SHEET);
    const cells = Array.from({ length: ws.lastRow() }, (_, i) => [
      ws.get('A' + (i + 1)),
      ws.get('B' + (i + 1)),
      ws.get('C' + (i + 1)),
    ]);
    const c = readCarrier(cells);
    if (!c.ok) return c;
    const raw = Buffer.from(c.b64, 'base64');
    return crypto.createHash('sha1').update(raw).digest('hex') === c.sha1
      ? { ok: true, bytes: raw }
      : { ok: false, error: CHANGED };
  } catch {
    return { ok: false, error: PLAIN };
  }
}

/** The id of the office that sent this carrier when it is for `selfId`; null otherwise (another office, not a carrier, damaged). */
export async function senderOfCarrier(bytes: Uint8Array, selfId: string): Promise<string | null> {
  const u = await unwrapCarrier(bytes);
  if (!u.ok) return null;
  const p = readAnyPack(u.bytes);
  return p.ok && p.meta.to.id === selfId ? p.meta.from.id : null;
}
