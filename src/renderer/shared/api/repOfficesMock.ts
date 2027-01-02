// `repOffices` of the browser mode: the offices of `orgMock.ts` with a few made-up rows.
//
// Purpose: so «Από ποια γραφεία» of a form can be looked at without the app (`?unit`).
// Does NOT: read data or apply the conditions of the table.
// Owner layer: renderer/shared/api (browser mode only).
// Covering test: test/rec-offices-screen.test.ts.
import type { RecDef } from '../../../core/reports/recTypes';
import type { RepOffice, RepOfficesApi } from '../../../shared/ipc/repOffices';
import { orgMock } from './orgMock';

const ROWS = ['ΔΕΙΓΜΑ Α', 'ΔΕΙΓΜΑ Β', 'ΔΕΙΓΜΑ Γ'];

/** The offices of the fake tree; the last one has sent nothing. */
async function offices(): Promise<RepOffice[]> {
  const got = await orgMock.orgRead();
  if (!got.ok) return [];
  const { org } = got;
  const below: RepOffice[] = org.children.map((c, i) => ({
    id: c.id,
    name: c.name,
    depth: 1,
    ...(c.noApp
      ? { n: 0, why: 'noApp' as const }
      : i === org.children.length - 1 && i > 0
        ? { n: 0, why: 'noPack' as const }
        : { n: ROWS.length - (i % 2), at: c.last?.at.slice(0, 10), time: c.last?.at.slice(11, 16) }),
  }));
  return [{ id: org.self.id, name: org.self.name, depth: 0, n: 2, self: true }, ...below];
}

/** The mock of `repOffices`. */
export const repOfficesMock: RepOfficesApi = {
  repOffices: async (rec: RecDef) => {
    const all = await offices();
    const ids = rec.offices ? rec.offices.ids : all.filter((o) => o.self).map((o) => o.id);
    const taken = all.filter((o) => !ids || ids.includes(o.id));
    return {
      ok: true,
      offices: all,
      rows: taken.flatMap((o) => ROWS.slice(0, o.n).map((name) => ({ name, office: o.name }))),
    };
  },
};
