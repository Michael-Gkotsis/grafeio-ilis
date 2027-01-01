// Random days of three desks (improvement 1, step 2): edits, undo, area moves, a desk offline, restores, full databases,
// shared folder and USB mixed. Purpose: `runSeed` drives the world and ends with clean rounds; `travel` = the travelling data
// of a PC (what must be equal on every desk). Does NOT: assert (the tests do).
import fs from 'fs';
import path from 'path';
import { MAIN_DESK, SETTINGS_DESK, ownerOf, setDeskAreas, type DeskArea } from '../../src/core/org';
import type { AppState } from '../../src/shared/domain';
import { fullOpen, makeWorld, restoreFrom, round, settle, tmp, type Pc, type World } from './desk-sync-world';

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const byId = <T>(l: readonly T[] | undefined): T[] =>
  [...(l ?? [])].sort((a, b) => String((a as { id: unknown }).id).localeCompare(String((b as { id: unknown }).id)));

/** The travelling data of a PC: every record table and key that goes between desks, lists by id. */
export function travel(pc: Pc): Record<string, unknown> {
  const s = pc.store.state;
  const settings = Object.fromEntries(
    Object.entries(s.settings as unknown as Record<string, unknown>).filter(
      ([k]) => SETTINGS_DESK[k as keyof typeof SETTINGS_DESK] !== 'local',
    ),
  );
  delete settings.rev;
  return JSON.parse(
    JSON.stringify({
      people: byId(s.people),
      statuses: byId(s.statuses),
      guards: s.guards,
      caps: s.caps,
      notes: byId(s.notes),
      ownFields: byId(s.ownFields),
      tableViews: byId(s.tableViews),
      deskClash: byId((s as { deskClash?: { id: string }[] }).deskClash),
      settings,
    }),
  );
}

/** One user action as the app makes it: a commit with an undo step. */
export function act(pc: Pc, change: (s: AppState) => AppState): void {
  const patch = pc.store.commit(change(pc.store.state));
  pc.store.addAudit(
    { at: '10:00', day: '2026-12-16', text: 'x', files: [], source: 'app', undoable: true },
    patch,
    false,
  );
}

export function undo(pc: Pc): void {
  const u = pc.store.lastUndoable();
  if (!u) return;
  pc.store.transact(() => {
    pc.store.revert(u.patch);
    pc.store.markUndone(u.id, false);
  });
}

const upsert = <T extends { id: string }>(l: readonly T[] | undefined, x: T): T[] => {
  const list = l ?? [];
  return list.some((y) => y.id === x.id) ? list.map((y) => (y.id === x.id ? x : y)) : [...list, x];
};
const without = <T extends { id: string }>(l: readonly T[] | undefined, id: string): T[] =>
  (l ?? []).filter((y) => y.id !== id);

const owns = (pc: Pc, area: DeskArea): boolean => ownerOf(pc.org, area) === pc.id;

/** One random edit of what the desk of `pc` may change now (by its own list of desks). */
export function edit(pc: Pc, rand: () => number, stamp: string): void {
  const int = (n: number): number => Math.floor(rand() * n);
  const del = rand() < 0.25;
  const kind = int(9);
  if (kind === 0) {
    const id = 'n' + int(4);
    act(pc, (s) => ({
      ...s,
      notes: del ? without(s.notes, id) : upsert(s.notes, { id, text: stamp, at: '2026-12-16' }),
    }));
  } else if (kind === 1) {
    const id = 'f' + int(2);
    const val = 'p:' + (1 + int(3));
    act(pc, (s) => {
      const cur = s.ownFields?.find((f) => f.id === id);
      const next = { id, desk: MAIN_DESK, name: 'Πεδίο ' + id, kind: 'text' as const, who: 'p' as const };
      return {
        ...s,
        ownFields: del
          ? without(s.ownFields, id)
          : upsert(s.ownFields, { ...next, vals: { ...cur?.vals, [val]: stamp } }),
      };
    });
  } else if (kind === 2) {
    const id = 'v' + int(2);
    act(pc, (s) => ({
      ...s,
      tableViews: del
        ? without(s.tableViews, id)
        : upsert(s.tableViews, { id, name: stamp, def: {}, at: '2026-12-16', share: 'mine' } as never),
    }));
  } else if (kind === 3) undo(pc);
  else if (kind === 4 && owns(pc, 'people')) {
    const id = 1 + int(8);
    act(pc, (s) => ({ ...s, people: s.people.map((p) => (p.id === id ? { ...p, notes: stamp } : p)) }));
  } else if (kind === 5 && owns(pc, 'status')) {
    const id = 's' + int(3);
    act(pc, (s) => ({
      ...s,
      statuses: del
        ? without(s.statuses, id)
        : upsert(s.statuses, {
            id,
            pid: 1 + int(8),
            type: 'LEAVE',
            from: '2026-12-16',
            to: '2026-12-18',
            note: stamp,
          } as never),
    }));
  } else if (kind === 6 && owns(pc, 'duty')) {
    const date = '2026-12-2' + int(3);
    act(pc, (s) => {
      const guards = { ...s.guards };
      if (del) delete guards[date];
      else guards[date] = { [stamp]: 1 } as never;
      return { ...s, guards };
    });
  } else if (kind === 7 && owns(pc, 'duty'))
    act(pc, (s) => ({ ...s, settings: { ...s.settings, unitOut: stamp } as never }));
  else if (kind === 8 && owns(pc, 'forms')) act(pc, (s) => ({ ...s, settings: { ...s.settings, unitName: stamp } }));
}

export interface SeedOpts {
  steps?: number;
  /** The round of one desk runs the rule of an older app. */
  oldDesk?: { id: string; round: (pc: Pc, dir: string) => Promise<unknown> };
}

/** Runs one seed and settles. @returns the world. */
export async function runSeed(seed: number, o: SeedOpts = {}): Promise<World> {
  const w = await makeWorld();
  // every desk has exchanged once, as a desk of an office has (a restore before the FIRST exchange is not noticed by main)
  await settle(w);
  const rand = rng(seed);
  const pick = <T>(l: readonly T[]): T => l[Math.floor(rand() * l.length)];
  const usb = tmp('gi-dusb-');
  const copies = new Map<string, Buffer>();
  let offline: string | null = null;
  let away = 0;

  const turn = async (pc: Pc, dir: string): Promise<void> => {
    if (o.oldDesk && pc.id === o.oldDesk.id) await o.oldDesk.round(pc, dir);
    else {
      const r = await round(pc, dir);
      if (!r.ok) throw new Error(r.error);
    }
    // the user opens the full database the main desk wrote for this desk
    if (pc.id !== MAIN_DESK && fs.existsSync(path.join(dir, `office-1 ${pc.id} πλήρης.gid`)))
      await fullOpen({ ...w, folder: dir }, pc);
  };

  for (let i = 0; i < (o.steps ?? 60); i++) {
    const x = rand();
    const pc = pick(w.all);
    if (away > 0) away--;
    else offline = null;
    if (x < 0.5) edit(pc, rand, `${pc.id}-${i}`);
    else if (x < 0.9) {
      if (pc.id !== offline) await turn(pc, rand() < 0.2 ? usb : w.folder);
    } else if (x < 0.93) {
      const area = pick<DeskArea>(['status', 'duty', 'people', 'forms']);
      const to = pick(['d2', 'd3']);
      const has = w.main.org.desks?.find((d) => d.id === to)?.areas ?? [];
      const next = setDeskAreas(w.main.org, to, has.includes(area) ? has.filter((a) => a !== area) : [...has, area]);
      if (next.ok) w.main.org = next.org;
    } else if (x < 0.96) {
      offline = pick(['d2', 'd3']);
      away = 5 + Math.floor(rand() * 20);
    } else if (x < 0.98) {
      const desk = pick([w.d2, w.d3]);
      desk.store.flush();
      const old = copies.get(desk.id);
      copies.set(desk.id, fs.readFileSync(path.join(desk.dir, 'ilh.db')));
      if (old && desk.id !== o.oldDesk?.id) await restoreFrom(desk, old);
    } else undo(pc);
  }
  // clean rounds until nothing is left
  for (let i = 0; i < 4; i++) for (const pc of [w.d2, w.d3, w.main]) await turn(pc, w.folder);
  return w;
}
