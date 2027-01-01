// Έντυπα › form page, «Πού γράφει» of a form on a file of the user: the words of a row of a column of the file, how
// many columns want an answer, the sentence of the bottom bar, the summary of the items in cells, and which columns
// the user answered in this visit.
// Purpose: `sheetLetter`, `colAt`, `MapRow`, `mapRows`, `readSay`, `mapFoot`, `cellsSay`, `openHeads`, `mapSay`,
//   `useMapAsks`, `MapAsks`.
// Does NOT: read the file (main, IPC `repInspect`), change the columns (ui/map/ColMap.tsx) or save an answer: a
//   column with no item is saved as before (it is not in `Report.cols`), so «Θέλει απάντηση» is only a hint of a new
//   form and never closes the save.
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign step G (plan section 4.8, picture 15): a column the app
//   could not read says so, and the user answers it or says that it stays empty.
// Covering test: test/reports-map-rows.test.ts.
import { useState } from 'react';
import type { Settings } from '../../../../core/model/settings';
import type { TplInspect } from '../../../../shared/api';
import { cellOf, type RepCol, type RepKind, type Report, type FieldDef } from '../../../../shared/reports';
import { colShows } from './colRows';
import { nStl } from './text';

/** The letters of the column `c` of a sheet (1 = A, 27 = AA). */
export function sheetLetter(c: number): string {
  let n = c;
  let out = '';
  while (n > 0) {
    out = String.fromCharCode(65 + ((n - 1) % 26)) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** The column number of a cell address («C7» = 3; 0 for a text that is not an address). */
export const colAt = (addr: string): number =>
  [...(/^[A-Z]+/.exec(addr)?.[0] || '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

/** A column of the file as the list shows it. */
export interface MapRow {
  /** The column number in the sheet, from 1. */
  c: number;
  letter: string;
  /** The heading the file has. */
  head: string;
  /** The item that fills it ('' = none). */
  f: string;
  /** «γράφει: Επώνυμο Όνομα», «μένει κενή», «δεν ξέρω τι μπαίνει εδώ». */
  say: string;
  /** The app could not read the heading and the user has not answered yet. */
  ask: boolean;
}

/**
 * The rows of a table of the file. `answered(c)` = the user gave an answer for the column `c` in this visit (or the
 * form is a saved one: every column has the answer it was saved with).
 */
export const mapRows = (
  kind: RepKind,
  headers: TplInspect['headers'],
  cols: RepCol[],
  answered: (c: number) => boolean,
  st: Pick<Settings, 'hide'> = {},
  own: readonly FieldDef[] = [],
): MapRow[] =>
  headers.map((h) => {
    const col = cols.find((x) => x.c === h.c);
    const ask = !col && !h.f && !answered(h.c);
    return {
      c: h.c,
      letter: sheetLetter(h.c),
      head: h.text,
      f: col?.f || '',
      say: col ? 'γράφει: ' + colShows(kind, col, own, st) : ask ? 'δεν ξέρω τι μπαίνει εδώ' : 'μένει κενή',
      ask,
    };
  });

/** The banner above the rows: «Διάβασα 5 στήλες. Μία θέλει απάντηση.» and one quiet sentence. */
export function readSay(rows: MapRow[]): { title: string; text: string; asks: number } {
  const asks = rows.filter((x) => x.ask).length;
  const rest =
    asks === 0 ? 'Όλες έχουν απάντηση.' : asks === 1 ? 'Μία θέλει απάντηση.' : 'Οι ' + asks + ' θέλουν απάντηση.';
  return {
    title: 'Διάβασα ' + nStl(rows.length) + '. ' + rest,
    text:
      asks === rows.length
        ? 'Άνοιξε κάθε στήλη και πες τι μπαίνει, ή ότι μένει κενή.'
        : (asks ? 'Τις άλλες τις' : 'Τις') + ' βρήκα από την επικεφαλίδα τους. Δες αν είναι σωστές.',
    asks,
  };
}

/** The sentence of the bottom bar: «4 από 5 στήλες έτοιμες. Η «ΒΟΛΕΣ» θέλει απάντηση ή «Μένει κενή».» */
export function mapFoot(rows: MapRow[]): string {
  const asks = rows.filter((x) => x.ask);
  const n = rows.length;
  if (!n) return 'Δεν βρέθηκαν επικεφαλίδες.';
  if (!asks.length) return n === 1 ? 'Η στήλη είναι έτοιμη.' : 'Και οι ' + n + ' στήλες είναι έτοιμες.';
  return (
    n -
    asks.length +
    ' από ' +
    nStl(n) +
    ' έτοιμες. ' +
    (asks.length === 1
      ? 'Η «' + asks[0].head + '» θέλει απάντηση ή «Μένει κενή».'
      : asks.length + ' θέλουν απάντηση ή «Μένει κενή».')
  );
}

// the name of an item in a cell without the example in the brackets
const cellName = (k: string): string => (cellOf(k)?.label || '').replace(/ \(.*$/, '');

/** The closed line of «Στοιχεία σε κελιά έξω από τον πίνακα»: «2 κελιά: Κεφαλίδα εγγράφων, Ημερομηνία». */
export function cellsSay(keys: string[]): string {
  const names = keys.map(cellName).filter(Boolean);
  if (!names.length) return 'κανένα ακόμα';
  const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
  return (names.length === 1 ? '1 κελί' : names.length + ' κελιά') + ': ' + shown;
}

/** Which columns of which table the user answered in this visit. */
export interface MapAsks {
  /** `table` = '' for the first table, else the id of the table 2, 3… */
  answered: (table: string, c: number) => boolean;
  answer: (table: string, c: number) => void;
}

/**
 * The answers of this visit (they are not saved: an answer is «an item» or «stays empty», and both are already in
 * the form). `all` = a saved form is open: every column counts as answered.
 */
export function useMapAsks(all: boolean): MapAsks {
  const [keys, setKeys] = useState<string[]>([]);
  return {
    answered: (table, c) => all || keys.includes(table + ':' + c),
    answer: (table, c) => setKeys((o) => (o.includes(table + ':' + c) ? o : [...o, table + ':' + c])),
  };
}

/** What `openHeads` and `mapSay` read from the page. */
export interface MapIn {
  mode: 'upload' | 'build' | null;
  r: Report;
  insp: TplInspect | null;
  subInsp: Record<string, TplInspect>;
}

/**
 * The table of the file the step speaks about (`cti`: 0 = the first): its id ('' for the first), kind, columns, the
 * row of its headings and the headings main read (missing while the file is being read).
 */
export function openHeads({ r, insp, subInsp }: MapIn, cti: number) {
  const m = cti > 0 ? r.more?.[cti - 1] : undefined;
  return m
    ? { id: m.id, kind: m.kind, cols: m.cols, head: m.head, headers: subInsp[m.id]?.headers }
    : { id: '', kind: r.kind, cols: r.cols, head: r.head, headers: insp?.headers };
}

/** The sentence of the bottom bar on «Πού γράφει»; nothing for a form the app makes or while the file is read. */
export function mapSay(a: MapIn, cti: number, asks: MapAsks): string | undefined {
  if (a.mode !== 'upload') return undefined;
  const t = openHeads(a, cti);
  return t.headers && mapFoot(mapRows(t.kind, t.headers, t.cols, (c) => asks.answered(t.id, c)));
}
