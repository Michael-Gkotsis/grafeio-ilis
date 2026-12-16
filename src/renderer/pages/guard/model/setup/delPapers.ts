// Words of the question «Διαγραφή της υπηρεσίας…»: what happens on each paper (PC.4b, mockup C9).
//
// Purpose: `delView` = the lines of the question (the day the service leaves, the seats with people from tomorrow, and a
//   table «Χαρτί | Τι γίνεται» with the app's ΦΡΟΥΡΑ and each done services map of the set).
// Does NOT: delete anything or draw (ui/setup/DelServiceDialog.tsx); the map change itself is `dropServiceRows`.
// Owner layer: renderer/pages/guard (pure; the numbers come from core/excel-in/cellMapDrop.ts).
// Why: the user must see before the press that rows of the app go away, rows of the unit's file are only hidden, or (with
//   «Κράτα τις γραμμές κενές») nothing leaves the papers. The «Πριν / Μετά» picture of the mockup is not drawn.
// Covering test: test/pc4b-delete-screen.test.ts.
import { dm, parseD, addDays, DOW, type ISODate } from '../../../../../core/lib/dates';
import { dropPapers, svcRefOf, type DropPaper } from '../../../../../core/excel-in/cellMapDrop';
import { shortName } from '../../../../../core/model/person';
import { blocksOf, phaseName } from '../../../../../core/model/settingsAccess';
import type { Phase } from '../../../../../core/model/duty';
import type { AppState } from '../../../../../core/model/state';

/** One line of the table «Χαρτί | Τι γίνεται». */
export interface PaperLine {
  paper: string;
  what: string;
}

/** What the question says. `canKeep` = the choice «Κράτα τις γραμμές κενές» exists (a whole service, not a version). */
export interface DelView {
  line: string;
  seats: string;
  rows: PaperLine[];
  canKeep: boolean;
}

const day = (d: ISODate) => DOW[parseD(d).getDay()] + ' ' + dm(d);
const many = (n: number, one: string, more: string) => n + ' ' + (n === 1 ? one : more);

/** «Γραμμές 14–16 είναι του αρχείου: κρύβονται, δεν σβήνονται» for the runs of rows the delete hides. */
export function hiddenWords(runs: { r: number; n: number }[]): string {
  const text = runs.map((x) => (x.n === 1 ? String(x.r) : x.r + '–' + (x.r + x.n - 1))).join(', ');
  const rows = runs.reduce((sum, x) => sum + x.n, 0);
  return rows === 1
    ? 'Η γραμμή ' + text + ' είναι του αρχείου: κρύβεται, δεν σβήνεται'
    : 'Γραμμές ' + text + ' είναι του αρχείου: κρύβονται, δεν σβήνονται';
}

function mapLines(p: DropPaper, keep: boolean): PaperLine[] {
  const paper = p.name + ' · Excel της μονάδας';
  if (keep) return [{ paper, what: 'Οι γραμμές μένουν κενές στο χαρτί' }];
  const out: PaperLine[] = [];
  if (p.copied)
    out.push({ paper, what: many(p.copied, 'γραμμή φεύγει', 'γραμμές φεύγουν') + ' (τις είχε βάλει η εφαρμογή)' });
  if (p.kept)
    out.push({ paper, what: many(p.kept, 'γραμμή κρύβεται', 'γραμμές κρύβονται') + ' (τις είχε βάλει η εφαρμογή)' });
  if (p.hidden.length) out.push({ paper, what: hiddenWords(p.hidden) });
  return out;
}

/**
 * The question for deleting the service `id` of the set `phase`.
 * @param keep the choice «Κράτα τις γραμμές κενές στο χαρτί»
 */
export function delView(s: AppState, phase: Phase, id: string, today: ISODate, keep: boolean): DelView {
  const list = blocksOf(s.settings, phase) || [];
  const b = list.find((x) => x.id === id);
  const ref = svcRefOf(list, id);
  const keys = new Set(ref?.keys || []);
  const ahead =
    phase === (s.settings.phase || 'sven')
      ? Object.entries(s.guards)
          .filter(([d]) => d > today)
          .sort(([a], [z]) => a.localeCompare(z))
          .flatMap(([d, g]) =>
            Object.entries(g)
              .filter(([k, pid]) => keys.has(k) && pid)
              .map(([, pid]) => ({ d, pid })),
          )
      : [];
  const names = ahead.slice(0, 4).map(({ d, pid }) => {
    const p = s.people.find((x) => x.id === pid);
    return (p ? shortName(p) : '?') + ' (' + day(d) + ')';
  });
  const more = ahead.length - names.length;
  const seats = ahead.length
    ? 'Από αύριο έχουν μπει άτομα ' +
      many(ahead.length, 'φορά', 'φορές') +
      ': ' +
      names.join(', ') +
      (more > 0 ? ' και ' + more + ' ακόμα' : '') +
      '. Φεύγουν από τις θέσεις.'
    : '';
  const lines = (b?.posts || []).filter((p) => !p.gone).length;
  const app: PaperLine = {
    paper: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, phase) + ' · έντυπο της εφαρμογής',
    what: keep ? 'Οι γραμμές μένουν κενές στο χαρτί' : many(lines, 'γραμμή φεύγει', 'γραμμές φεύγουν'),
  };
  const papers = ref ? dropPapers(s.settings.cellMaps, phase, ref) : [];
  return {
    line:
      'Από αύριο ' +
      day(addDays(today, 1)) +
      ' η υπηρεσία φεύγει. Οι υπηρεσίες ως σήμερα μένουν στο Ιστορικό και στα χαρτιά που βγήκαν.',
    seats,
    rows: [app, ...papers.flatMap((p) => mapLines(p, keep))],
    canKeep: !!ref && b?.kind !== 'ly',
  };
}
