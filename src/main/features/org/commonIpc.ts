// «Διαφέρει»: the IPC `orgCommon` (what differs in the copies of the offices below) and `orgCommonLeave` («Άφησέ το έτσι»).
//
// Purpose: `registerCommonIpc`, and `noteCommonSent` (orderIpc.ts: remembers the parts an order of common settings carried).
// Does NOT: send anything (orgOrder) or compare here (the worker: shared/db/common.ts). A desk that is not the main one has no
//   copies and answers nothing.
// Owner layer: main (architecture), `features/org`.
// Covering test: test/levels-common-diff.test.ts.
import path from 'path';
import { commonParts, type CommonPayload } from '../../../core/org/common';
import { commonDue, withCommonLeft, withCommonSent } from '../../../core/org/commonDiff';
import { mainOnly, type OrgFile } from '../../../core/org';
import type { Command } from '../../../shared/commands';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { commonDiffsOf } from '../../shared/db/common';
import { off } from '../../shared/worker';
import { fail } from '../commands';
import { loadOrg, saveOrg } from './orgDisk';

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The org file with the parts of `cmd` noted as sent by the newest order to `childId`; any other command changes nothing. */
export function noteCommonSent(org: OrgFile, childId: string, cmd: Command): OrgFile {
  if (cmd.t !== 'takeCommon') return org;
  const order = (store.state.ordersOut ?? []).filter((o) => o.to === childId).pop();
  if (!order) return org;
  const sent = cmd as CommonPayload;
  const keys = sent.fields?.map((f) => f.key);
  const next = withCommonSent(org, childId, commonParts(sent), order.id, keys);
  try {
    saveOrg(DATA, next);
    return next;
  } catch (e) {
    console.error('org: κοινές ρυθμίσεις', e);
    return org;
  }
}

/** Registers `orgCommon` and `orgCommonLeave`. */
export function registerCommonIpc(): void {
  handle('orgCommon', async () => {
    try {
      const org = loadOrg(DATA);
      const children = org.children.filter((c) => commonDue(c).length);
      if (!children.length || mainOnly(org, '')) return { ok: true as const, diffs: [] };
      const wasm = path.join(__dirname, 'sql-wasm.wasm');
      const { settings, rules, ownFields } = store.state;
      const ours = { settings, rules, ownFields };
      const diffs = await off('orgCommon', [DATA, wasm, children, ours], () =>
        commonDiffsOf(DATA, wasm, children, ours),
      );
      return { ok: true as const, diffs };
    } catch (e) {
      return fail('Δεν ελέγχθηκαν οι κοινές ρυθμίσεις: ' + msg(e));
    }
  });
  handle('orgCommonLeave', (_e, childId: string, marks: Record<string, string>) => {
    try {
      const org = withCommonLeft(loadOrg(DATA), childId, marks);
      saveOrg(DATA, org);
      return { ok: true as const, org };
    } catch (e) {
      return fail('Δεν γράφτηκε το αρχείο του γραφείου: ' + msg(e));
    }
  });
}
