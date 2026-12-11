// biome-ignore-all format: moved from test/sweep-2026-11-24.test.ts as it is (dense lines)
// Shared by test/sweep-2026-11-24.test.ts and test/sweep-2026-11-24-old.test.ts (regression sweep of 24/11): the dates, the cadre duty
// settings, a command runner and the month fill both files use. Owner layer: test only.
import fs from 'fs';
import path from 'path';
import { apply, type Command } from '../src/shared/commands';
import type { AppState, CadreDutyCfg } from '../src/shared/domain';
import { addDays, type ISODate } from '../src/shared/dates';
import { fillDay as fillDayBase } from '../src/shared/rules';
import { fillSeats } from '../src/core/cadre/dutyFill';

export const D0 = '2026-12-01';   // a Tuesday
export const DAYS = 30;
export const WASM = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
export const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
let n = 0;
const ctx = { today: D0, newId: () => 'sw' + ++n };
export const run = (s: AppState, c: Command) => apply(s, c, ctx).state;
export const CFG: Partial<CadreDutyCfg> = {
  groups: [{ id: 'g', name: 'Αξιωματικοί', services: [{ id: 'sv', name: 'ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '' }] }],
  limits: { off: { base: 12, extra: 1 }, nco: { base: 12, extra: 1 } }, rest: 1, carry: true, fairHol: true
};
// the commands give `fillSeats` to `fillDay`: core/duty cannot import core/cadre, so the caller hands the cadre filler over
const fillDay = (s: AppState, d: ISODate, rooms: readonly number[] | null) => fillDayBase(s, d, rooms, fillSeats);

export function fillDays(s: AppState, days = DAYS, from: ISODate = D0): { s: AppState; warn: string[][]; empty: string[][] } {
  const warn: string[][] = [], empty: string[][] = [];
  for (let i = 0; i < days; i++) { const r = fillDay(s, addDays(from, i), null); s = { ...s, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) }; warn.push(r.warn); empty.push(r.empty); }
  return { s, warn, empty };
}
