// «Στείλε ως Excel…»: the package of this office inside ONE .xlsx (L6.2).
//
// Purpose: `asExcelPack` runs the normal package writer into a temp folder, wraps the `.gil` it wrote in the book of
//   `excelCarrier.ts` and writes that book into the chosen folder. The org file marks (`sent`…) are the ones of the `.gil` send.
// Does NOT: choose full or changes (sendPack.ts does, the same plan), open a dialog or save `org.json` (ipc.ts does).
// Owner layer: main (architecture), `features/org`. Imports app/*, `shared/db`, `shared/worker`, the exports feature through its index.
// Why: the office above may have no app, so the numbers are readable sheets; an office with the app takes the same file as the
//   `.gil` inside it (xlTake.ts). The temp folder is always removed. A failed wrap writes no file and changes no mark.
// Covering test: test/levels-xl-carrier.test.ts.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { addDays, type ISODate } from '../../../shared/dates';
import { daySums, officeRow, type OrgFile, type UnitSumLine } from '../../../core/org';
import { carrierCells, carrierName } from '../../../core/org/xlCarrier';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { writeDurable } from '../../files';
import { officeRowsOf } from '../../shared/db/mirror';
import { off } from '../../shared/worker';
import { excel } from '../exports';
import { freeName } from './names';
import type { SentPack } from './sendPack';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
/** The days of the sheet «ΗΜΕΡΕΣ», today included. */
export const CARRIER_DAYS = 14;

/** This office as the first line of the paper: its own numbers of `date`, and the time of the package as «στοιχεία της». */
const ownLine = (org: OrgFile, at: string, date: ISODate): UnitSumLine => ({
  office: org.self,
  row: officeRow(store.state, date),
  last: { at, file: '' },
});

/** The offices below as the screen «Όλη η Μονάδα» reads them (empty for a company alone: no worker call). */
async function belowLines(org: OrgFile, date: ISODate): Promise<UnitSumLine[]> {
  const { children, remindDays, below = [] } = org;
  if (!children.length && !below.length) return [];
  return off('officeRows', [DATA, WASM(), children, date, remindDays, below], () =>
    officeRowsOf(DATA, WASM(), children, date, remindDays, below),
  );
}

/** The bytes of the Excel package that wraps `gil`. */
async function wrap(org: OrgFile, gil: Buffer, at: string): Promise<Buffer> {
  const date = at.slice(0, 10) as ISODate;
  const cells = carrierCells(gil.toString('base64'), crypto.createHash('sha1').update(gil).digest('hex'), {
    from: org.self.name,
    to: org.parent?.name ?? '',
    at,
  });
  return excel().carrierBook({
    s: store.state,
    date,
    name: org.self.name,
    lines: [ownLine(org, at, date), ...(await belowLines(org, date))],
    days: daySums(store.state, addDays(date, 1 - CARRIER_DAYS), date).reverse(),
    cells,
  });
}

/**
 * Runs `make(tmp)` (the normal writer, into a temp folder), then writes the `.xlsx` of that package into `dir` under a free name
 * and answers with that file; the temp folder is removed on every path.
 */
export async function asExcelPack(
  dir: string,
  org: OrgFile,
  at: string,
  make: (tmp: string) => SentPack,
): Promise<SentPack> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-xl-'));
  try {
    const r = make(tmp);
    if (!r.ok) return r;
    const book = await wrap(org, fs.readFileSync(r.file), at);
    fs.mkdirSync(dir, { recursive: true });
    const [y, m, d] = at.slice(0, 10).split('-').map(Number);
    const [h, mi, s] = [at.slice(11, 13), at.slice(14, 16), at.slice(17, 19)].map(Number);
    const name = carrierName(org.self.name, org.parent?.name || 'Γραφείο', new Date(y, m - 1, d, h, mi, s || 0));
    const file = path.join(
      dir,
      freeName(name, (n) => fs.existsSync(path.join(dir, n))),
    );
    writeDurable(file, book);
    return { ...r, file };
  } catch (e) {
    return {
      ok: false,
      error: 'Δεν γράφτηκε το Excel στο ' + dir + ': ' + (e instanceof Error ? e.message : String(e)),
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
