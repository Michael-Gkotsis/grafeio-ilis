// The declaration while functions are closed («Ρυθμίσεις › Λειτουργίες»): the statuses it offers and their words.
//
// Purpose: `openPicks` (only kinds of open functions, each with a help line that names no closed one), `noteWords` (the
//   «Μόνο σημείωση» sentence), `tileList` (the large choices that still hold a kind) and `searchHint`.
// Does NOT: change what a declaration does: the command does all of it, also in the closed functions.
// Owner layer: renderer/features/declare-status. Why: pure, so the dialog and its steps say the same.
// Covering test: test/closed-cards.test.ts.
import type { Settings } from '../../../../core/model/settings';
import type { Status } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { fnShown, statusFn } from '../../../shared/lib/functions';
import { joinWords } from '../../../shared/lib/joinWords';
import { openLong } from '../../../shared/lib/openSide';
import type { StatusPick } from './statusPicks';
import { STATUS_TILES, type StatusTile } from './tiles';

/** One part of a help line («α · β · γ») with no word of a closed function; '' = the part goes. */
function openPart(st: Settings, part: string): string {
  const guard = fnShown(st, 'guard');
  const outs = fnShown(st, 'outs');
  if (/^(Καμία υπηρεσία|Όχι: |Όχι σε ένοπλη|Όχι μαγειρεία|Μόνο αν|Μπαίνει σε υπηρεσίες|Χωρίς περιορισμούς)/.test(part))
    return guard ? part : '';
  if (part.startsWith('προειδοποίηση όταν μπαίνει')) return guard ? part : '';
  if (part === 'Δεν βγαίνει έξοδο' || part === 'Βγαίνει έξοδο') return outs ? part : '';
  if (fnShown(st, 'hkai')) return part;
  if (part.startsWith('ισχύει αμέσως')) return 'ισχύει αμέσως';
  if (part.startsWith('Έξοδος και ')) return outs ? 'Έξοδος όπως τη ορίζεις στη δήλωση' : '';
  return part.replace(/ \((ΗΚΑ.: .*|δεν μετρά σε στήλη της ΗΚΑ.)\)$/, '');
}

/** The help of «Κωλυόμενος»: its sentence names our duties and the ΗΚΑΙ. */
function kolHelp(st: Settings): string {
  const guard = fnShown(st, 'guard');
  return (
    (guard ? 'Υπηρεσία εκτός δικών μας (π.χ. ΣΤΕΠ): δεν μπαίνει στις υπηρεσίες μας· ' : 'π.χ. ΣΤΕΠ: ') +
    'φαίνεται στη Δύναμη και στο Σήμερα' +
    (fnShown(st, 'hkai') ? ', και προαιρετικά στην ' + HK() : '')
  );
}

/** «α, β, γ και δ» of what a «note only» medical kind does not change. */
export function noteWords(st: Settings): string {
  const changes = joinWords(
    [fnShown(st, 'guard') && 'υπηρεσίες', fnShown(st, 'outs') && 'έξοδο', fnShown(st, 'hkai') && 'ΗΚΑΙ', 'Δύναμη'],
    'και',
  );
  return 'Μόνο σημείωση: δεν αλλάζει ' + changes + '. Φαίνεται στην καρτέλα του και στα Ιατρικά › Σημειώσεις.';
}

function openHelp(st: Settings, x: StatusPick): string {
  if (x.type === 'KOL') return kolHelp(st);
  if (x.long === 'Μόνο σημείωση') {
    const changes = joinWords(
      [fnShown(st, 'guard') && 'υπηρεσίες', fnShown(st, 'outs') && 'έξοδο', fnShown(st, 'hkai') && 'ΗΚΑΙ', 'Δύναμη'],
      'και',
    );
    return 'Δεν αλλάζει ' + changes;
  }
  return x.help
    .split(' · ')
    .map((part) => openPart(st, part))
    .filter(Boolean)
    .join(' · ');
}

/** The statuses of open functions; the kind of the record being corrected (`keep`) always stays. */
export function openPicks(st: Settings, picks: StatusPick[], keep?: Pick<Status, 'type' | 'kind'>): StatusPick[] {
  const kept = (x: StatusPick) => !!keep && x.type === keep.type && (x.kind || '') === (keep.kind || '');
  return picks
    .filter((x) => kept(x) || fnShown(st, statusFn({ type: x.type, kind: x.kind }, st.lists)))
    .map((x) => ({ ...x, long: openLong(st, x.long), help: openHelp(st, x) }));
}

/** The words of «Κάτι άλλο», by the type they stand for. */
const OTHER_WORDS: [string, string][] = [
  ['APS', 'Απόσπαση'],
  ['AGN', 'άγνοια'],
  ['LIP', 'λιποταξία'],
  ['ADK', 'αδικαιολόγητη απουσία'],
];

function tileHelp(st: Settings, tile: StatusTile, picks: StatusPick[]): string {
  if (tile.cat === 'kol') return fnShown(st, 'guard') ? tile.help : 'π.χ. ΣΤΕΠ';
  if (tile.cat !== 'other') return tile.help;
  const words = OTHER_WORDS.filter(([type]) => picks.some((x) => x.type === type)).map(([, w]) => w);
  if (words.length === OTHER_WORDS.length) return tile.help;
  const text = words.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The large choices that still hold a kind; with one left there is nothing to choose, so none. */
export function tileList(st: Settings, picks: StatusPick[]): StatusTile[] {
  const tiles = STATUS_TILES.filter((t) => picks.some((x) => x.cat === t.cat)).map((t) => ({
    ...t,
    help: tileHelp(st, t, picks),
  }));
  return tiles.length > 1 ? tiles : [];
}

/** «Αναζήτηση, π.χ. ΕΥ, κανονική, κράτηση», with examples of open functions only. */
export function searchHint(st: Settings): string {
  const examples = [
    fnShown(st, 'records.med') && 'ΕΥ',
    fnShown(st, 'records.leave') && 'κανονική',
    fnShown(st, 'records.pun') && 'κράτηση',
  ].filter(Boolean);
  return examples.length ? 'Αναζήτηση, π.χ. ' + examples.join(', ') : 'Αναζήτηση';
}
