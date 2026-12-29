// The IPC handler of the paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» (office levels, L2.3).
//
// Purpose: `registerUnitSumIpc` registers `exportUnitSum` (print or Excel): reads the numbers of the offices below (the worker job
//   `officeRows`, the same as `orgRows`), makes the signed book, writes it into the output folder and opens it.
// Does NOT: build the sheet (main/excelUnitSum.ts), decide the cells (core/org/unitSum.ts) or change any data of any office.
// Owner layer: main (architecture), `features/org`. Imports app/*, `shared/db`, `shared/worker`, and the exports feature
//   only through its index.
// Why: the numbers must be the ones of the ΗΚΑΙ of each office (`officeRow`), so the rows come from the same job as the
//   screen «Όλη η Μονάδα». The stale sentences go in the warnings of the result: the export window shows them.
// Covering test: test/levels-paper.test.ts, test/ipc-contract.test.ts (channel).
import path from 'path';
import { shell } from 'electron';
import type { Sig } from '../../../shared/sigs';
import { unitSumStale } from '../../../core/org';
import { ownRows } from '../../../core/org/ownLine';
import { today, type ISODate } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { LockedError, writeAll } from '../../files';
import { officeRowsOf } from '../../shared/db/mirror';
import { off } from '../../shared/worker';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { made, printPreview } from '../exports';
import { loadOrg } from './orgDisk';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');

/** Registers `exportUnitSum(date, print?, sigs?, headId?)`: a NEW file «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ dd-mm-yyyy.xlsx», opened in Excel or, with `print`, in the print preview. */
export function registerUnitSumIpc() {
  handle('exportUnitSum', async (_e, date: ISODate, print?: boolean, sigs?: Sig[], headId?: string) => {
    try {
      const org = loadOrg(DATA);
      const { children, remindDays, below = [] } = org;
      const offices = await off('officeRows', [DATA, WASM(), children, date, remindDays, below], () =>
        officeRowsOf(DATA, WASM(), children, date, remindDays, below),
      );
      // the own office is row 1; its data are of today
      const mine = ownRows(org, store.state, date).map((l) => ({ ...l, last: { at: today(), file: '' } }));
      const lines = [...mine, ...offices];
      const r = await made('unitSum', date, store.state, sigs, { lines }, headId);
      const [out] = await serial(() => writeAll([{ dir: outputDir(), name: r.name, data: r.data }]));
      const warnings = [...unitSumStale(lines, date), ...r.warnings];
      if (print) {
        const p = await printPreview(out, warnings);
        if (!p.ok) warnings.push('Δεν άνοιξε η εκτύπωση: ' + p.error);
      } else shell.openPath(out);
      return { ok: true as const, file: out, warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
    }
  });
}
