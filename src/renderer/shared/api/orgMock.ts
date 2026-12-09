// Fake office levels for the browser mode (no Electron): a unit with three companies, one of them 3 days late.
//
// Purpose: `orgMock`, the `OrgApi` part of `mockApi`. Fake names only.
// Does NOT: read or write files. Changes (`orgSet`) live in this page only.
// Owner layer: renderer/shared/api.
// Why: the screens of «Επίπεδο γραφείου» (PR 1.3) can be seen at port 5200 without the Electron app.
// Covering test: test/levels-ipc.test.ts.
import type { OrgFile } from '../../../core/org';
import type { Api } from '../../../shared/api';
import { addDays, today } from '../../../shared/dates';

const NO_FILES = { ok: false as const, error: 'Στη δοκιμή στον browser δεν διαβάζονται ούτε γράφονται αρχεία.' };
const co = (n: number, late: number) => ({
  id: 'fake-co-' + n,
  level: 'company' as const,
  name: n + 'ος Λόχος',
  last: { at: addDays(today(), -late) + 'T09:00', file: `${n}ος Λόχος προς Μονάδα.gil` },
});
let org: OrgFile = {
  self: { id: 'fake-unit', level: 'unit', name: 'Μονάδα Δοκιμής' },
  children: [co(1, 0), co(2, 1), co(3, 3)],
  remindDays: 1,
};

/** The ten `org*` methods of `Api` with fake data. */
export const orgMock: Pick<
  Api,
  | 'orgRead'
  | 'orgSet'
  | 'orgPickFolder'
  | 'orgInvite'
  | 'orgOpenInvite'
  | 'orgSend'
  | 'orgTake'
  | 'orgMirror'
  | 'orgRows'
  | 'orgMerged'
> = {
  orgRead: async () => ({ ok: true, org }),
  orgSet: async (p) => {
    org = {
      ...org,
      self: { ...org.self, ...(p.level && { level: p.level }), ...(p.name !== undefined && { name: p.name }) },
      remindDays: p.remindDays ?? org.remindDays,
    };
    if (p.folder !== undefined) {
      const { folder: _old, ...rest } = org;
      org = p.folder ? { ...rest, folder: p.folder } : rest;
    }
    return { ok: true, org };
  },
  orgPickFolder: async () => {
    org = { ...org, folder: 'Z:\\Ανταλλαγή (δοκιμή)' };
    return { ok: true, org };
  },
  orgInvite: async (name, level) => {
    if (!name.trim()) return { ok: false, error: 'Γράψε το όνομα του γραφείου.' };
    org = { ...org, children: [...org.children, { id: 'fake-new-' + org.children.length, level, name: name.trim() }] };
    return { ok: true, org, file: 'Πρόσκληση ' + name.trim() + '.gil' };
  },
  orgOpenInvite: async () => {
    if (org.parent) return { ok: false, error: 'Έχεις ήδη γραφείο πάνω από εσένα.' };
    org = {
      ...org,
      parent: { id: 'fake-up', level: org.self.level === 'unit' ? 'brigade' : 'unit', name: 'Γραφείο Δοκιμής' },
    };
    return { ok: true, org };
  },
  orgSend: async (place) => {
    const parent = org.parent;
    if (!parent) return { ok: false, error: 'Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.' };
    if (place === 'folder' && !org.folder) return { ok: false, error: 'Δεν έχεις βάλει κοινό φάκελο.' };
    org = { ...org, sent: { at: addDays(today(), 0) + 'T' + new Date().toTimeString().slice(0, 8), to: parent.id } };
    return { ok: true, file: 'Δοκιμή\\' + (org.self.name || 'Γραφείο') + ' προς ' + parent.name + '.gil' };
  },
  orgTake: async () => ({
    ok: true,
    lines: [
      {
        file: '3ος Λόχος προς Μονάδα.gil',
        status: 'new',
        text: 'Πακέτο του 3ου Λόχου: δεν ήταν κανένα παλιότερο, μπήκε.',
      },
    ],
    org,
  }),
  orgMirror: async () => NO_FILES,
  orgRows: async () => ({
    ok: true,
    rows: org.children.map((office, i) => {
      const total = 40 + i * 5;
      const apo = 6 + i;
      return {
        office,
        row: { total, apo, kol: 2, avail: total - apo - 2, guardsN: 4 + i },
        last: office.last,
        fresh: i === 2 ? { ok: false as const, late: 3 } : { ok: true as const },
      };
    }),
  }),
  orgMerged: async () => NO_FILES,
};
