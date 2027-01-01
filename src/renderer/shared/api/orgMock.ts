// Fake office levels for the browser mode (no Electron): a unit with three companies, one of them 3 days late.
//
// Purpose: `orgMock`, the `OrgApi` part of `mockApi`. Fake names only.
// Does NOT: read or write files. Changes (`orgSet`) live in this page only.
// Owner layer: renderer/shared/api.
// Why: the screens of «Επίπεδο γραφείου» (PR 1.3) can be seen at port 5200 without the Electron app.
// Covering test: test/levels-ipc.test.ts, test/levels-name.test.ts.
import { wantedOwn } from '../../../core/org/poolOwn';
import { NAME_FIRST, TIERS, addDesk, belowTiers, isTier, levelOfTier, tierOf, tierRefusal, tierRow, poolOf, poolWindow, desksOf, markAnswered, mergeList, mergeStates, officeRow, ownCounts, rootLines, sumRows, treeLines, type TreeLine, nameProblem, removeDesk, renameDesk, setDeskAreas, type BelowOffice, type ChildOffice, type OrgFile } from '../../../core/org';
import { ownRows } from '../../../core/org/ownLine';
import type { Api } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { addDays, nowHM, today } from '../../../shared/dates';
import { commonParts, type CommonPayload } from '../../../core/org/common';
import { withCommonLeft, withCommonSent } from '../../../core/org/commonDiff';
import { mockDiffs } from './orgMockDiff';
import { mockRooms } from './roomPlansMock';

const NO_FILES = { ok: false as const, error: 'Στη δοκιμή στον browser δεν διαβάζονται ούτε γράφονται αρχεία.' };
const co = (n: number, late: number): ChildOffice => ({
  id: 'fake-co-' + n,
  level: 'company' as const,
  name: n === 2 ? 'Λόχος Διοίκησης και Υποστήριξης' : n + 'ος Λόχος',
  last: {
    at: addDays(today(), -late) + 'T09:00',
    file: `${n}ος Λόχος προς Μονάδα.gil`,
    ...(n === 2 ? { full: true as const } : { rows: 20 + n }),
  },
  // L2.8: the first has been answered, the second waits for an answer, the third is asking for a full package
  seq: { base: 'fake-base-' + n, n: 100 + n },
  ...(n === 1 && { answered: { at: addDays(today(), 0) + 'T09:30:00', place: 'folder' as const, base: 'fake-base-1', n: 101 } }),
  ...(n === 3 && { needFull: true as const }),
});
/**
 * L3.1b: `?desks` in the page address gives the fake unit three desks (this PC = the main desk); `?desks=2` makes this PC the
 * «2ο Γραφείο», which is not the main desk (read only screens). Without it the unit has one desk, as every office today.
 */
const deskMock = (): Pick<OrgFile, 'desks' | 'desk'> => {
  const q = typeof location === 'undefined' ? null : /[?&]desks(?:=(\w+))?(?:&|$)/.exec(location.search);
  if (!q) return {};
  return {
    desks: [
      { id: 'main', name: 'Κύριο γραφείο' },
      { id: 'fake-desk-1', name: '2ο Γραφείο', areas: ['duty', 'hkai'] },
      { id: 'fake-desk-2', name: '3ο Γραφείο', areas: ['assets'] },
    ],
    ...(q[1] === '2' && { desk: 'fake-desk-1' }),
  };
};
/**
 * L5.2: `?tier` in the page address makes the fake office a company with two Διμοιρίες below it (`?tier=10` a Φυλάκιο
 * with an office above, `?tier=<n>` any tier with no office below). Without it the office is the unit with three companies.
 */
/** `?tier=50`: a brigade with three units, each with its companies; one company has a platoon. Fake names only. */
const brigadeKids = (): Pick<OrgFile, 'children' | 'below'> => {
  const last = { at: today() + 'T09:00', file: 'fake.gil', rows: 10 };
  const units = [501, 502, 503].map((n): ChildOffice => ({ id: 'fake-u' + n, level: 'unit', name: n + ' Τάγμα', last }));
  const companies = units.flatMap((u, i) =>
    [...['1ος Λόχος', '2ος Λόχος', '3ος Λόχος'], ...(i === 0 ? ['Λόχος Διοικήσεως'] : [])].map(
      (name, k): BelowOffice => ({ id: u.id + '-l' + (k + 1), level: 'company', name, up: u.id, via: u.id, last }),
    ),
  );
  const platoon: BelowOffice = {
    id: 'fake-u502-p1',
    level: 'company',
    tier: 20,
    name: '1η Διμοιρία',
    up: 'fake-u502-l1',
    via: 'fake-u502',
    last,
  };
  return { children: units, below: [...companies, platoon] };
};

const tierMock = (): OrgFile | null => {
  const q = typeof location === 'undefined' ? null : /[?&]tier(?:=(\d+))?(?:&|$)/.exec(location.search);
  if (!q) return null;
  const n = q[1] ? Number(q[1]) : 30;
  const tier = isTier(n) ? n : 30;
  const self = { id: 'fake-co-self', level: levelOfTier(tier) ?? 'company', ...(tier !== 30 && { tier }), name: '2ος Λόχος' };
  const platoon = (i: number): ChildOffice => ({ id: 'fake-pl-' + i, level: 'company', tier: 20, name: i + 'η Διμοιρία', last: { at: addDays(today(), -i) + 'T09:00', file: i + 'η Διμοιρία.gil', rows: 10 + i } });
  const kids = tier === 30 ? [platoon(1), platoon(2)] : [];
  const parent = tier === 10 ? { id: 'fake-up', level: 'company' as const, name: '2ος Λόχος' } : undefined;
  if (tier === 50)
    return { self: { ...self, name: 'Ταξιαρχία Δοκιμής' }, ...brigadeKids(), remindDays: 1 };
  return { self, ...(parent && { parent }), children: kids, remindDays: 1 };
};
/** The level (and tier) of a fake office above `self`: the next tier up. */
const fakeAbove = (self: OrgFile['self']): Pick<OrgFile['self'], 'level' | 'tier'> => {
  const up = TIERS.find((r) => r.tier > tierOf(self)) ?? TIERS[TIERS.length - 1];
  return { level: up.level, ...(tierRow(up.level).tier !== up.tier && { tier: up.tier }) };
};
let org: OrgFile = tierMock() ?? {
  self: { id: 'fake-unit', level: 'unit', name: 'Μονάδα Δοκιμής' },
  children: [co(1, 0), co(2, 1), co(3, 3)],
  remindDays: 1,
  ...deskMock(),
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
  | 'orgAnswer'
  | 'orgOrder'
  | 'orgCommon'
  | 'orgCommonLeave'
  | 'orgAddNoApp'
  | 'orgFormMake'
  | 'orgNext'
  | 'orgDeskInvite'
  | 'orgDeskOpen'
  | 'orgDeskSet'
  | 'orgDeskSync'
  | 'orgDeskState'
  | 'orgRoundState'
  | 'orgDeskFullOpen'
  | 'orgMirror'
  | 'orgRows'
  | 'orgClashes'
  | 'orgPool'
  | 'orgMerged'
  | 'exportUnitSum'
  | 'exportRosterEach'
> = {
  orgRead: async () => ({ ok: true, org }),
  orgSet: async (p) => {
    const bad = p.name === undefined ? null : nameProblem(p.name);
    if (bad) return { ok: false, error: bad };
    const wanted = p.tier ?? (p.level ? tierRow(p.level).tier : undefined);
    const why = wanted !== undefined && wanted !== tierOf(org.self) ? tierRefusal(org, wanted) : null;
    if (why) return { ok: false, error: why };
    const { tier: _t, ...selfRest } = org.self;
    const level = (wanted !== undefined && levelOfTier(wanted)) || org.self.level;
    org = {
      ...org,
      self: {
        ...(wanted === undefined ? org.self : { ...selfRest, level }),
        ...(p.tier !== undefined && tierRow(level).tier !== p.tier && { tier: p.tier }),
        ...(p.name !== undefined && { name: p.name.trim() }),
      },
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
  orgInvite: async (name, level, tier) => {
    if (tier !== undefined && !(isTier(tier) && belowTiers(tierOf(org.self)).includes(tier))) {
      return { ok: false, error: 'Αυτό το επίπεδο δεν μπορεί να είναι κάτω από εσένα.' };
    }
    if (!org.self.name) return { ok: false, error: NAME_FIRST };
    if (!name.trim()) return { ok: false, error: 'Γράψε το όνομα του γραφείου.' };
    const tooLong = nameProblem(name.trim());
    if (tooLong) return { ok: false, error: tooLong };
    org = { ...org, children: [...org.children, { id: 'fake-new-' + org.children.length, level: tier === undefined ? level : (levelOfTier(tier) ?? level), ...(tier !== undefined && tierRow(levelOfTier(tier) ?? level).tier !== tier && { tier }), name: name.trim() }] };
    return { ok: true, org, file: 'Πρόσκληση ' + name.trim() + '.gil' };
  },
  orgAddNoApp: async (name) => {
    if (!org.self.name) return { ok: false, error: NAME_FIRST };
    const bad = nameProblem(name);
    if (bad) return { ok: false, error: bad };
    org = { ...org, children: [...org.children, { id: 'fake-noapp-' + org.children.length, level: 'company', name: name.trim(), noApp: true }] };
    return { ok: true, org };
  },
  orgFormMake: async () => ({ ok: true, file: 'Έντυπο δοκιμής.xlsx', bytes: 9000 }),
  orgOpenInvite: async () => {
    if (org.parent) return { ok: false, error: 'Έχεις ήδη γραφείο πάνω από εσένα.' };
    org = {
      ...org,
      parent: { id: 'fake-up', ...fakeAbove(org.self), name: 'Γραφείο Δοκιμής' },
    };
    return { ok: true, org };
  },
  orgSend: async (place, asExcel) => {
    const parent = org.parent;
    if (!parent) return { ok: false, error: 'Δεν έχεις γραφείο πάνω από εσένα. Άνοιξε πρώτα μια πρόσκληση.' };
    if (!org.self.name) return { ok: false, error: NAME_FIRST };
    if (place === 'folder' && !org.folder) return { ok: false, error: 'Δεν έχεις βάλει κοινό φάκελο.' };
    org = { ...org, sent: { at: addDays(today(), 0) + 'T' + new Date().toTimeString().slice(0, 8), to: parent.id } };
    return { ok: true, file: 'Δοκιμή\\' + org.self.name + ' προς ' + parent.name + (asExcel ? '.xlsx' : '.gil') };
  },
  orgCommon: async () => ({ ok: true, diffs: mockDiffs(org) }),
  orgCommonLeave: async (childId, marks) => {
    org = withCommonLeft(org, childId, marks);
    return { ok: true, org };
  },
  orgOrder: async (childId, cmd) => {
    if (!org.children.some((c) => c.id === childId))
      return { ok: false, error: 'Αυτό το γραφείο δεν είναι κάτω από εσένα.' };
    if (cmd.t === 'takeCommon') org = withCommonSent(org, childId, commonParts(cmd as CommonPayload), 'mock-order');
    return { ok: true, text: 'Δοκιμή' };
  },
  orgAnswer: async (childId, place) => {
    const child = org.children.find((c) => c.id === childId);
    if (!child) return { ok: false, error: 'Αυτό το γραφείο δεν είναι κάτω από εσένα.' };
    org = markAnswered(org, childId, place, addDays(today(), 0) + 'T' + new Date().toTimeString().slice(0, 8));
    return { ok: true, file: 'Δοκιμή\\' + org.self.name + ' προς ' + child.name + '.gila' };
  },
  orgDeskInvite: async (name, areas) => {
    const r = addDesk(org, name, areas, 'fake-desk-' + desksOf(org).length);
    if (!r.ok) return { ok: false, error: r.error };
    org = r.org;
    return { ok: true, org, desk: r.desk, file: 'Πρόσκληση ' + r.desk.name + '.gid' };
  },
  orgDeskOpen: async () => ({ ok: false, error: 'Η πρόσκληση γραφείου δεν δοκιμάζεται εδώ.' }),
  orgDeskSet: async (op) => {
    const r =
      op.op === 'rename' ? renameDesk(org, op.id, op.name) : op.op === 'areas' ? setDeskAreas(org, op.id, op.areas) : removeDesk(org, op.id);
    if (!r.ok) return { ok: false, error: r.error };
    org = r.org;
    return { ok: true, org };
  },
  orgDeskSync: async () => ({
    ok: true,
    lines: desksOf(org).length > 1 ? ['Δεν ήρθε τίποτα'] : [],
    org,
  }),
  orgDeskState: async () => ({
    ok: true,
    desks: desksOf(org).map((d) => ({
      id: d.id,
      name: d.name,
      areas: [...(d.areas ?? [])],
      self: d.id === (org.desk ?? 'main'),
      waiting: 0,
      needFull: false,
    })),
  }),
  orgRoundState: async () => ({ ok: true, state: {} }),
  orgDeskFullOpen: async () => ({ ok: false, error: 'Η πλήρης βάση γραφείου δεν δοκιμάζεται εδώ.' }),
  orgNext: async () => ({
    ok: true,
    next: org.parent ? { kind: 'changes', rows: 4, since: org.sent?.at ?? null, kb: 3 } : null,
  }),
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
  orgMirror: async () => NO_FILES, // mockApi.ts replaces it with `mockMirror` (it needs the state of the page)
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
  orgClashes: async () => ({
    ok: true,
    clashes: org.children.length > 1
      ? [
          {
            asm: '100222',
            rows: [
              { officeId: org.children[0].id, officeName: org.children[0].name, pid: 7, name: 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ', inOn: '2026-12-02' },
              { officeId: org.children[1].id, officeName: org.children[1].name, pid: 12, name: 'ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ', inOn: '2026-12-14' },
            ],
          },
        ]
      : [],
  }),
  exportUnitSum: async (date) => ({ ok: true, file: '(δοκιμή) ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ ' + date + '.xlsx', warnings: [] }),
  exportRosterEach: async (date, ids) => ({
    ok: true,
    files: ids.map((id) => '(δοκιμή) ΔΥΝΑΜΟΛΟΓΙΟ ' + id + ' ' + date + '.xlsx'),
    warnings: [],
  }),
  orgPool: async () => ({ ok: true, pools: [], at: '' }), // mockApi.ts replaces it with `mockPool`
  orgMerged: async () => NO_FILES, // mockApi.ts replaces it with `mockMerged` (it needs the state of the page)
};

/**
 * The fake copy of one fake company: the first 40 / 45 / 50 people of the page's state with other made-up surnames,
 * the statuses of those people, other cadre names and no duties, notes or requests. Fake names only.
 * @param state - the state of the browser page (the unit itself)
 * @param id - `fake-co-1` … `fake-co-3`; any other id has no copy
 */
export function mockMirror(state: AppState, id: string): Awaited<ReturnType<Api['orgMirror']>> {
  // the offices of the fake brigade (`?tier=50`) have smaller copies of their own
  const far = [...org.children, ...(org.below ?? [])].findIndex((o) => o.id === id && !id.startsWith('fake-co-'));
  const n = far >= 0 && org.below ? far + 1 : Number(id.replace('fake-co-', ''));
  const known = far >= 0 && org.below ? true : n >= 1 && n <= 3;
  if (!known) return { ok: false, error: 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.' };
  const tag = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞ'[n - 1];
  const [from, size] = far >= 0 && org.below ? [(n * 9) % 60, 12 + ((n * 5) % 17)] : [0, 40 + (n - 1) * 5];
  const people = state.people
    .slice(from, from + size)
    .map((p) => ({ ...p, last: p.last + '-' + tag, asm: p.asm ? n + p.asm : p.asm }));
  const ids = new Set(people.map((p) => p.id));
  const cadreList = state.cadreList.slice(0, 3 + n).map((c) => ({ ...c, last: c.last + '-' + tag }));
  // two offices in three have drawn their θάλαμοι, so «Θάλαμοι» of a total shows both cases
  const rooms =
    n % 3 === 0 ? { roomPlans: [], cadreList } : mockRooms({ settings: state.settings, people, cadreList });
  return {
    ok: true,
    state: {
      ...state,
      people,
      statuses: state.statuses.filter((x) => ids.has(x.pid) && (x.pid + n) % 4 !== 0),
      ...rooms,
      cadreAbs: [],
      guards: {},
      dutyLog: {},
      dutyHand: {},
      baseline: {},
      weaponLog: [],
      requests: [],
      notes: [],
      settings: { ...state.settings, unit: [state.settings.unit[0], state.settings.unit[1], n + 'ος Λόχος'] },
    },
  };
}

/** The seats of the page's state that the people of a fake company hold: the duties of its copy. */
function seatsOf(state: AppState, people: AppState['people']): AppState['guards'] {
  const ids = new Set(people.map((p) => p.id));
  return Object.fromEntries(
    Object.entries(state.guards).map(([d, g]) => [d, Object.fromEntries(Object.entries(g).filter(([, p]) => ids.has(p)))]),
  );
}

/**
 * The fake joined state of «Όλη η Μονάδα»: `mergeStates` of the own state (no `root`, with people) and the fake companies
 * that `mockMirror` gives, each with the duties of its people.
 */
export function mockMerged(state: AppState, root?: string): Awaited<ReturnType<Api['orgMerged']>> {
  const copies = mergeList(org, root).flatMap((office) => {
    const r = mockMirror(state, office.id);
    if (!office.last || !r.ok) return [];
    return [{ office, state: { ...r.state, guards: seatsOf(state, r.state.people) } }];
  });
  const own = !root && ownCounts(state) ? [{ office: org.self, state, own: true as const }] : [];
  const opts = { self: org.self.id, rules: state.rules, today: today(), hm: nowHM(), ownFields: state.ownFields };
  return { ok: true, state: mergeStates([...own, ...copies], state.settings, opts) };
}

/** The fake pools of the fake companies: `poolOf` over the fake copies of `mockMirror`. */
export function mockPool(state: AppState): Awaited<ReturnType<Api['orgPool']>> {
  const day = today();
  const { from, to } = poolWindow(day);
  const pools = org.children.flatMap((office, index) => {
    const r = mockMirror(state, office.id);
    return office.last && r.ok
      ? [poolOf(office, index, r.state, from, to, org.self.id, office.last.at.slice(0, 10), wantedOwn(state))]
      : [];
  });
  return { ok: true, pools, at: day };
}

/**
 * `orgRows` of the browser page: the lines with the ΗΚΑΙ counts of each fake copy (so they add up with the soldiers and
 * cadre of the joined state), with the line of the page's own office first in the total.
 */
export async function mockOrgRows(state: AppState, date: string, root?: string): ReturnType<Api['orgRows']> {
  const r = await orgMock.orgRows(date, root);
  if (!r.ok) return r;
  const count = (line: (typeof r.rows)[number]) => {
    const copy = mockMirror(state, line.office.id);
    return copy.ok && line.last ? officeRow({ ...copy.state, guards: seatsOf(state, copy.state.people) }, date) : line.row;
  };
  // the offices below a child (`?tier=50`), as main gives them: the line counts its whole subtree (L5.4)
  const tree = new Map(treeLines(org, () => null).map((t) => [t.office.id, t]));
  const lineOf = (line: (typeof r.rows)[number], sub: TreeLine['sub'] = []): (typeof r.rows)[number] => {
    const own = count(line);
    if (!sub.length) return { ...line, row: own };
    const kids = sub.map((k) => {
      const last = (k.office as BelowOffice).last;
      return lineOf({ office: k.office, row: null, last, fresh: { ok: true } }, k.sub);
    });
    const row = sumRows([own, ...kids.map((k) => k.row)].flatMap((x) => (x ? [x] : [])));
    return { ...line, row, own, sub: kids };
  };
  const rows = r.rows.map((line) => lineOf(line, tree.get(line.office.id)?.sub));
  return { ok: true, rows: root ? rootLines(rows, root) : [...ownRows(org, state, date), ...rows] };
}
