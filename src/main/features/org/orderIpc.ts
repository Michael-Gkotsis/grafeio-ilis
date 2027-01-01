// The orders of the office above (L3.5a): the IPC `orgOrder`, and what the office below does with the orders that come down.
//
// Purpose: `registerOrderIpc` (`orgOrder`: dry run on the copy, then the command `sendOrder`, then an answer for that child at once
//   when there is a shared folder), `takeOrdersFor` (the `AnswerEnv.orders` of the app: the command `takeOrders` on the open Store),
//   `doneOf` (the ids a copy says it did and the ones that failed, from the worker).
// Does NOT: decide what an order may be (core/commands/handlers/orders.ts), write files other than the answer, or open dialogs.
// Owner layer: main (architecture), `features/org`.
// Why (plan: «the unit never writes in a company's copy»): the order is tried on the unit's COPY of the company in the worker, then
//   kept in the unit's own database (`ordersOut`). Any desk may make it; only the main desk writes answers, so on another desk the
//   order reaches main with the desk exchange, and the poll of main writes the answer (`ordersWaiting`).
// Covering test: test/levels-orders.test.ts (the pure parts and the main parts on temp folders); the dialogs are covered by L3.5b.
import path from 'path';
import { app } from 'electron';
import { childById, extSig, mainOnly, markAnswered, type Order, type OrgFile } from '../../../core/org';
import type { Command } from '../../../shared/commands';
import { today } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { off } from '../../shared/worker';
import { ordersDoneOf, orderTryOn } from '../../shared/db/orders';
import { fail, runCmd } from '../commands';
import { push } from './deskApply';
import { noteCommonSent, registerCommonIpc } from './commonIpc';
import { viewsDown } from './sharedViews';
import { extFor } from './extSeatsMain';
import { sharedSig } from '../../../core/org/viewsShared';
import { loadOrg, saveOrg } from './orgDisk';
import { answerEach } from './receipts';
import { probeFolder } from './roundLog';
import { stamp } from './stamp';

const WASM = (): string => path.join(__dirname, 'sql-wasm.wasm');

/** The ids of the orders the copy file `file` says it did (worker). */
export const doneOf = (file: string): Promise<Awaited<ReturnType<typeof ordersDoneOf>>> =>
  off('ordersDone', [WASM(), file], () => ordersDoneOf(WASM(), file));

/** The ids the offices below confirmed: the `ordersDone` of every child (the command prunes with them). */
const confirmed = (org: OrgFile): string[] => org.children.flatMap((c) => c.ordersDone ?? []);

/** `AnswerEnv.orders` of the app: runs `takeOrders` on this office, then tells the window. */
export function takeOrdersFor(
  from: string,
  fromName: string,
  orders: Order[],
): { ok: true; done: number; failed: number } | { ok: false; error: string } {
  const r = runCmd({ t: 'takeOrders', from, fromName, orders } as Command);
  if (!r.ok) return r;
  push();
  const ids = new Set(orders.map((o) => o.id));
  const lines = (store.state.ordersIn ?? []).filter((l) => ids.has(l.id));
  const failed = lines.filter((l) => !l.ok).length;
  return { ok: true, done: lines.length - failed, failed };
}

/** The answer for `childId` at once, when this office is the main desk with a shared folder (nothing is said when it cannot). */
function answerNow(org: OrgFile, childId: string): void {
  if (!org.folder || probeFolder(org.folder) || mainOnly(org, '') || !childById(org, childId)) return;
  try {
    const at = stamp();
    const views = viewsDown();
    const extOf = extFor(org);
    const w = answerEach(org.folder, org, [childId], at, app.getVersion(), store.state.ordersOut ?? [], { views }, extOf);
    if (w.length) saveOrg(DATA, markAnswered(org, childId, 'folder', at, extSig(extOf(childId)?.rows ?? []), sharedSig(views)));
  } catch (e) {
    console.error('org: απάντηση με εντολή', e);
  }
}

/** Registers `orgOrder` and the two calls of «διαφέρει». */
export function registerOrderIpc(): void {
  registerCommonIpc();
  handle('orgOrder', async (_e, childId: string, cmd: Command, why?: string, move?: string) => {
    try {
      const org = loadOrg(DATA);
      const child = childById(org, childId);
      if (!child) return fail('Αυτό το γραφείο δεν είναι κάτω από εσένα.');
      if (child.noApp) return fail(`Το «${child.name}» δεν έχει εφαρμογή: δεν παίρνει εντολές.`); // L6.3
      const t = await off('orderTry', [DATA, WASM(), childId, cmd as never, today()], () =>
        orderTryOn(DATA, WASM(), childId, cmd as never, today()),
      );
      if (!t.ok) return fail(t.error);
      const r = runCmd({
        t: 'sendOrder',
        to: childId,
        toName: child.name,
        cmd: cmd as never,
        text: t.text,
        ...(why && { why }),
        ...(move && { move }),
        done: confirmed(org),
      });
      if (!r.ok) return fail(r.error);
      answerNow(noteCommonSent(org, childId, cmd), childId);
      return { ok: true as const, text: t.text };
    } catch (e) {
      return fail('Δεν έγινε η εντολή: ' + (e instanceof Error ? e.message : String(e)));
    }
  });
}
