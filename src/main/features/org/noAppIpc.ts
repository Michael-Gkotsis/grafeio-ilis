// The IPC handlers of an office with no app (L6.3): `orgAddNoApp` and `orgFormMake`.
//
// Purpose: `registerNoAppIpc`. `orgAddNoApp(name)` adds a child with `noApp: true` (no invitation file); `orgFormMake(childId, from, until)`
//   makes the Excel form of that office, asks where to save it (the folder of the other exports first) and shows it in its folder.
// Does NOT: decide the rules (invite.ts `makeNoApp`, core/org/xlForm.ts, core/org/formTake.ts), take the filled form (service.ts,
//   formTake.ts) or build the book (main/excelForm.ts).
// Owner layer: main (architecture), `features/org`. Imports app/*, the exports feature through its index.
// Why: «numbers only» (Michael 17/12): the unit gives such an office a form for some days and takes the numbers back. Every answer is
//   `{ ok: true, ... } | { ok: false, error }` with a Greek error, and `null` when the user closes the save dialog.
// Covering test: test/levels-noapp.test.ts (the parts without a dialog), test/ipc-contract.test.ts (channels).
import path from 'path';
import { dialog, shell } from 'electron';
import { dmy } from '../../../core/lib/dates';
import { FORM_V, formLayout, formMetaCells, mainOnly, NAME_FIRST, withList } from '../../../core/org';
import { upperOrd } from '../../../shared/text';
import { carrierName } from '../../../core/org/xlCarrier';
import type { ISODate } from '../../../shared/dates';
import { today } from '../../../shared/dates';
import { outputDir } from '../../app/dirs';
import { DATA } from '../../app/paths';
import { store, win } from '../../app/state';
import { handle } from '../../ipc/handle';
import { writeDurable } from '../../files';
import { readPeopleList } from '../../shared/facts/peopleList';
import { fail } from '../commands';
import { excel } from '../exports';
import { makeNoApp } from './invite';
import { syncJournal } from './journalOn';
import { loadOrg, saveOrg } from './orgDisk';
import { stamp } from './stamp';

const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// L6.6: the choice «Νούμερα και λίστα στρατιωτών» is kept in org.json for the next form (additive, saved only when it changed).
function rememberList(id: string, on: boolean): void {
  const org = loadOrg(DATA);
  const next = { ...org, children: org.children.map((c) => (c.id === id ? withList(c, on) : c)) };
  saveOrg(DATA, next);
  syncJournal(next);
}

/** Registers `orgAddNoApp` and `orgFormMake`. */
export function registerNoAppIpc(): void {
  handle('orgAddNoApp', (_e, name: string) => {
    try {
      const r = makeNoApp(loadOrg(DATA), String(name ?? ''));
      if (!r.ok) return fail(r.error);
      saveOrg(DATA, r.org);
      syncJournal(r.org);
      return { ok: true as const, org: r.org };
    } catch (e) {
      return fail('Δεν γράφτηκε το αρχείο του γραφείου: ' + msg(e));
    }
  });
  handle('orgFormMake', async (_e, childId: string, from: ISODate, until: ISODate, list?: boolean) => {
    try {
      const org = loadOrg(DATA);
      const gate = mainOnly(org, 'φτιάχνει έντυπα για τα γραφεία κάτω από αυτό'); // L3.1a: before the dialog
      if (gate) return fail(gate);
      if (!org.self.name) return fail(NAME_FIRST);
      const child = org.children.find((c) => c.id === childId);
      if (!child?.noApp) return fail('Αυτό το γραφείο έχει εφαρμογή: δεν χρειάζεται έντυπο Excel.');
      const layout = formLayout(upperOrd(`ΔΥΝΑΜΗ ΤΟΥ ${child.name} ΓΙΑ ${org.self.name}`), from, until);
      if (!layout.ok) return fail(layout.error);
      const wantList = list === undefined ? !!child.list : list === true; // L6.6: missing = the choice kept for this office
      const cells = formMetaCells({
        v: FORM_V,
        kind: 'form',
        to: org.self.id,
        office: child.id,
        name: child.name,
        from,
        until,
        made: stamp(),
        ...(wantList && { list: true as const }),
      });
      const kept = wantList ? readPeopleList(DATA, child.id) : null;
      const listIn = wantList
        ? {
            title: upperOrd(`ΣΤΡΑΤΙΩΤΕΣ ΤΟΥ ${child.name} ΣΤΙΣ ${dmy(until)}`),
            rows: kept?.rows ?? [],
          }
        : undefined;
      const book = await excel().formBook({
        s: store.state,
        date: today(),
        layout,
        cells,
        ...(listIn && { list: listIn }),
      });
      const pick = await dialog.showSaveDialog(win!, {
        title: 'Αποθήκευση εντύπου',
        defaultPath: path.join(outputDir(), carrierName(child.name, org.self.name, new Date())),
        filters: [{ name: 'Έντυπο Excel', extensions: ['xlsx'] }],
      });
      if (pick.canceled || !pick.filePath) return null;
      writeDurable(pick.filePath, book);
      if (!!child.list !== wantList) rememberList(child.id, wantList);
      shell.showItemInFolder(pick.filePath);
      return { ok: true as const, file: pick.filePath, bytes: book.length };
    } catch (e) {
      return fail('Δεν γράφτηκε το έντυπο: ' + msg(e));
    }
  });
}
