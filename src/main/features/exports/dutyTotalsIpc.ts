// The IPC handler of «Έλεγχος υπηρεσιών» of a period (soldiers or cadre): a new Excel file, or its print.
//
// Purpose: `registerDutyTotalsIpc` (checks the arguments, makes the book, writes and opens it, or prints it).
// Does NOT: build the sheets (main/excelDutyTotals.ts) or count duties.
// Owner layer: main (architecture), `features/exports`.
// Why: its own file, so `ipc.ts` does not grow. A print shows only the split on the screen and uses a temp file, so it
//   never writes over the saved book with all the sheets.
// Covering test: test/duty-totals-excel.test.ts (the arguments, the book).
import crypto from 'crypto';
import { app, shell } from 'electron';
import { today, type ISODate } from '../../../shared/dates';
import type { Sig } from '../../../shared/sigs';
import { dutyTotalsArgs } from '../../../core/cadre/tallyPeriod';
import { LockedError, writeAll } from '../../files';
import { handle } from '../../ipc/handle';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { store } from '../../app/state';
import { fail } from '../commands';
import { poolsNow } from '../org/poolCache';
import { writeTempPrint } from '../reports/printOnly';
import { made } from './build';
import { dutyState } from './dutyState';
import { printPreview } from './service';

/** Writes the book and opens it in Excel, or opens its print preview from a temp file. */
async function deliver(name: string, data: Buffer, print: boolean, warnings: string[]) {
  if (!print) {
    const [out] = await serial(() => writeAll([{ dir: outputDir(), name, data }]));
    shell.openPath(out);
    return { ok: true as const, file: out, warnings };
  }
  const tmp = await writeTempPrint(app.getPath('temp'), crypto.randomUUID(), name, data);
  const p = await printPreview(tmp.file, warnings, tmp.drop);
  if (p.ok) return { ok: true as const, file: tmp.file, warnings };
  tmp.drop();
  return { ok: false as const, error: 'Δεν άνοιξε η εκτύπωση: ' + p.error };
}

/** Registers `exportDutyTotals`. */
export function registerDutyTotalsIpc() {
  handle(
    'exportDutyTotals',
    async (
      _e,
      who: string,
      from: ISODate,
      to: ISODate,
      print?: boolean,
      split?: string,
      sigs?: Sig[],
      headId?: string,
    ) => {
      try {
        const a = dutyTotalsArgs(who, from, to, split);
        if ('error' in a) return { ok: false as const, error: a.error };
        // the soldiers of the offices below in unit seats, as the screen and the monthly check show them
        const s = a.who === 'soldiers' ? dutyState('check', store.state, poolsNow()) : store.state;
        const arg = { who: a.who, from: a.from, to: a.to, ...(print ? { only: a.split } : {}) };
        const r = await made('dutyTotals', today(), s, sigs, arg, headId);
        return await deliver(r.name, r.data, !!print, r.warnings);
      } catch (e) {
        return e instanceof LockedError ? { ok: false as const, error: e.message, locked: true } : fail(e);
      }
    },
  );
}
