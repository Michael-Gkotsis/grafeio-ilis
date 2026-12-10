// biome-ignore-all format: dense test code, kept line for line as in main
// Shared parts of test/roster-unit.test.ts (reading) and test/roster-unit-write.test.ts (writing back): the settings, the loader of a
// generated unit roster (mockgen.genUnitRoster), the profile a user would make, and the counters the report prints. Owner layer: test only.
import { Workbook } from '../src/main/xlsx';
import type { UnitRoster } from './mockgen';
import { DEFAULT_SETTINGS } from '../src/core/model/settings';
import type { AppState } from '../src/core/model/state';
import type { RawSheet } from '../src/core/excel-in/roster';
import { emptyRos } from '../src/core/excel-in/rosterUnit';
import type { RosterProfile } from '../src/core/model/tplStore';
import { phraseKey } from '../src/core/excel-in/lexicon';

export const N = Number(process.env.FUZZ_N || 30); export const TODAY = '2026-11-10';
export const settings = { ...DEFAULT_SETTINGS, mode: 'unit' } as AppState['settings'];
export const load = async (g: UnitRoster) => { const wb = await Workbook.open(g.buf); const sheets: RawSheet[] = []; for (const n of wb.sheetNames()) { const fx = new Set<string>(); sheets.push({ name: n, rows: await wb.values(n, 2000, 200, fx), fx }); } return { wb, sheets }; };
export const ctx = () => { let n = 0; return { today: TODAY, newId: () => 'x' + ++n }; };
export const stat = { fuzz: 0, people: 0, cadre: 0, soldier: 0, asks: 0, sureCols: 0, wrongSure: 0, words: 0, wordSure: 0, writes: 0, outside: 0, refused: 0, news: 0 };

// το προφίλ που θα έφτιαχνε ο χρήστης: σειρά ονόματος, απαντήσεις βαθμών, ΙΛΗ → Λόχοι/Ίλες, λέξεις
export function userProfile(g: UnitRoster): RosterProfile {
  const ros = emptyRos(g.master); if (g.mode === 'one') ros.order = 'last-first';
  for (const p of g.people) if (/ΔΝΕΑΣ/.test(p.rank) || /ΛΧΙΑΣ/.test(p.rank)) ros.ranks[p.rank.replace(/\(.*\)/, '').replace(/[^Α-Ω ]/g, ' ').replace(/\s+/g, ' ').trim()] = p.kind;
  for (const c of g.codes) ros.subs[phraseKey(c)] = 'ΙΛΗ ' + c.replace(/[^Α-Ω0-9]/g, '');
  for (const w of g.unknownWords) ros.status[phraseKey(w)] = 'ignore';
  return ros;
}
export const withSubs = (g: UnitRoster) => ({ ...settings, lists: { subUnits: { add: g.codes.map(c => ({ name: 'ΙΛΗ ' + c.replace(/[^Α-Ω0-9]/g, '') })) } } }) as AppState['settings'];
