// Which tiles «Κάνε κάτι τώρα» shows.
//
// Purpose: `tileKeys` (the first four open tiles, in a fixed order), `dailyPapers` (the words of «Τα χαρτιά της μέρας»).
// Does NOT: draw them or hold the actions (ui/TodayTiles.tsx).
// Owner layer: renderer/pages/today. Why: a tile of a closed function leaves and the next one takes its place
//   (@decision Michael 23/12). With everything open the four tiles are as before.
// Covering test: test/closed-today.test.ts.
import type { AppState } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { fnShown, sideShown, type Fn } from '../../../shared/lib/functions';
import { isShown } from '../../../shared/lib/shown';

/** A tile. */
export type TileKey = 'declare' | 'forms' | 'outs' | 'hkai' | 'guard' | 'arms' | 'cduty';

/** «Δήλωσε…» has something to declare: a status page of an open side, or an exit of a soldier. */
function canDeclare(st: AppState['settings']): boolean {
  const pages: Fn[] = ['records.med', 'records.pun', 'records.leave', 'records.kin'];
  const pageOpen = pages.some((f) => fnShown(st, f, 'p') || fnShown(st, f, 'c'));
  return pageOpen || (sideShown(st, 'p') && fnShown(st, 'outs'));
}

/** «Δήλωσε άδεια, ιατρικό ή ποινή»: only what has an open status page; a tip with the same rule. */
export function declareWords(st: AppState['settings']): [label: string, tip: string] {
  const open = (f: Fn) => fnShown(st, f, 'p') || fnShown(st, f, 'c');
  const [leave, med, pun] = [open('records.leave'), open('records.med'), open('records.pun')];
  const out = sideShown(st, 'p') && fnShown(st, 'outs');
  const named = [...(leave ? ['άδεια'] : []), ...(med ? ['ιατρικό'] : []), ...(pun ? ['ποινή'] : [])];
  const tip = [...(med ? ['Ιατρικό'] : []), ...(leave ? ['άδεια'] : []), ...(out ? ['έξοδος', 'ΔΝ'] : [])];
  const all = [...tip, ...(pun ? ['ποινή'] : [])];
  return [
    'Δήλωσε ' + (named.length ? orList(named) : 'κατάσταση'),
    all.length ? capital(orList(all)) + ', για έναν ή πολλούς' : '',
  ];
}
const orList = (w: string[]): string =>
  w.length < 2 ? w.join('') : w.slice(0, -1).join(', ') + ' ή ' + w[w.length - 1];
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * The tiles of the section, at most four.
 * @param papers - the open papers of the day (`dayItems`), for «Τα χαρτιά της μέρας»
 * @param readOnly - a child office: nothing that declares or makes papers
 */
export function tileKeys(st: AppState['settings'], papers: number, readOnly: boolean): TileKey[] {
  const open: [TileKey, boolean][] = [
    ['declare', !readOnly && canDeclare(st)],
    ['forms', !readOnly && fnShown(st, 'reports') && papers > 0],
    ['outs', isShown(st, 'outs')],
    ['hkai', isShown(st, 'hkai')],
    ['guard', !readOnly && fnShown(st, 'guard')],
    ['arms', !readOnly && fnShown(st, 'weapons', 'p') && fnShown(st, 'weapons.moves')],
    ['cduty', !readOnly && sideShown(st, 'c') && fnShown(st, 'cadre.duty')],
  ];
  return open
    .filter(([, on]) => on)
    .map(([k]) => k)
    .slice(0, 4);
}

/** «Αυριανή ΦΡΟΥΡΑ, σημερινή ΗΚΑΙ και Εξοδούχοι»: the papers that are open. */
export function paperWords(st: AppState['settings']): string {
  const parts = [
    ...(fnShown(st, 'guard') ? ['Αυριανή ΦΡΟΥΡΑ'] : []),
    ...(fnShown(st, 'hkai') ? ['σημερινή ' + HK()] : []),
    ...(fnShown(st, 'outs') ? ['Εξοδούχοι'] : []),
  ];
  const head = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' και ' + parts[parts.length - 1] : parts[0];
  return (head ? head + ': ' : '') + 'ένας έλεγχος για όλα, μετά «Αποθήκευση όλων σε Excel» ή «Τύπωσε όλα»';
}
