// The keyboard shortcuts as the code legend (Shift+F1) lists them.
//
// Purpose: `shortcuts` = [keys, what they do], without the screens and words of a closed function.
// Does NOT: bind any key (app/shortcuts.ts does).
// Owner layer: renderer/shared/lib (pure). Why: a closed function is not named (@decision Michael 23/12).
// Covering test: test/closed-inside.test.ts.
import type { Settings } from '../../../shared/domain';
import { HK } from '../../../shared/unit';
import { dutyShows } from './dutyShows';
import { screenShown } from './functions';
import { joinWords } from './joinWords';
import { isShown } from './shown';

// The screens of Alt+1 … Alt+9, in the order of the menu (app/routes.ts).
const ALT_SCREENS = (): [view: string, name: string][] => [
  ['today', 'Σήμερα'],
  ['people', 'Στρατιώτες'],
  ['cadre', 'Στελέχη'],
  ['guard', 'Υπηρεσίες'],
  ['outs', 'Εξοδούχοι'],
  ['records', 'Ιατρικά'],
  ['strength', 'Δύναμη'],
  ['hkai', HK()],
  ['weapons', 'Οπλισμός'],
];

/** The rows of the legend, for the open functions. */
export function shortcuts(st: Pick<Settings, 'hide'>): [string, string][] {
  const shows = dutyShows(st);
  const declared = joinWords(
    [shows.med && 'ιατρικό', shows.leave && 'άδεια', shows.outs && 'έξοδος', shows.pun && 'ποινή'],
    ',',
  ).replace(' , ', ', ');
  const screens = ALT_SCREENS();
  const open = screens.filter(([v]) => (v === 'records' ? shows.med : isShown(st, v)));
  const also = joinWords(
    [shows.pun && 'Ποινές', shows.leave && 'Άδειες', isShown(st, 'records', 'req') && 'Αιτήσεις'],
    ',',
  ).replace(' , ', ', ');
  const all = open.length === screens.length && shows.pun && shows.leave;
  const names = all
    ? open.map(([v, n]) => (v === 'hkai' ? n + ' (με Ποινές, Άδειες, Αιτήσεις)' : n)).join(', ')
    : open.map(([v, n]) => screens.findIndex((x) => x[0] === v) + 1 + ' ' + n).join(', ') +
      (also ? ' · στα Ιατρικά και: ' + also : '');
  const rows: [string, string][] = [
    ['Ctrl K', 'Αναζήτηση προσώπου ή ενέργειας από οπουδήποτε'],
    ['Ctrl F', 'Αναζήτηση στη λίστα της οθόνης'],
    ['Ctrl N', 'Δήλωσε κατάσταση' + (declared ? ' (' + declared + ')' : '')],
    ['Ctrl Z', 'Αναίρεση της τελευταίας ενέργειας'],
    ['Alt 1 … 9', names],
    ['Alt 0', 'Ρυθμίσεις'],
    ['Ctrl E', 'Έντυπα (τα χαρτιά της μέρας και τα έντυπά μου)'],
    ['Alt ←', 'Πίσω στην προηγούμενη οθόνη (και το πλαϊνό κουμπί του ποντικιού)'],
    ['Ctrl B', 'Μενού πλήρες ή μόνο εικονίδια'],
    ['F1', 'Οδηγός χρήσης για την οθόνη που βλέπεις'],
    ['Shift F1', 'Αυτό το υπόμνημα'],
    ['Esc', 'Κλείσιμο παραθύρου ή καρτέλας'],
  ];
  // a key of a closed function does nothing, so it is not listed
  const dead = [
    !(screenShown(st, 'records') && (isShown(st, 'people') || isShown(st, 'cadre'))) && 'Ctrl N',
    !screenShown(st, 'reports') && 'Ctrl E',
  ];
  return rows.filter(([k]) => !dead.includes(k));
}
