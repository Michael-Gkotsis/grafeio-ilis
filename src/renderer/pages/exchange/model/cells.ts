// The cells «Ήρθε τελευταίο», «Έφυγε τελευταίο» and «Περιμένουν» of «Ανταλλαγή» (L2.8), for an office below and for the office above.
//
// Purpose: `childCells` (a unit's row for one company: the package that came, the answer that left, what it waits for),
//   `parentCells` (the company's row for the office above: the package that left, the answer that came, the next package),
//   `folderNote` (the line of the shared folder card), `answerHint` of a take is in core/org/takeWords.ts.
// Does NOT: call the api, draw anything or read the clock (the caller gives the org file, the line of `orgRows` and `orgNext`).
// Owner layer: renderer/pages/exchange. Why: the rules are testable without a render.
// Covering test: test/levels-exchange-cells.test.ts.
import { dm, type ISODate } from '../../../../core/lib/dates';
import type { AppState } from '../../../../core/model/state';
import {
  aboveWord,
  extToChild,
  extSig,
  extWindow,
  officeDataWords,
  sentCovered,
  waitCell,
  withSlots,
  waitingOf,
  type ChildOffice,
  type NextPack,
  type OrgFile,
} from '../../../../core/org';
import type { OrgRowLine } from '../../../../shared/ipc/org';
import { cameWords } from '../../../features/noapp-office';

/** A small coloured word inside a cell. */
export interface Chip {
  tone: 'ok' | 'warn' | 'bad';
  text: string;
}

/** One cell: a main line, a chip, and a small quiet line under them. */
export interface ExCell {
  main?: string;
  chip?: Chip;
  small?: string;
}

/** The three cells of a row. */
export interface Cells {
  came: ExCell;
  went: ExCell;
  waits: ExCell;
}

const stamp = (at: string): string => dm(at.slice(0, 10)) + ' ' + at.slice(11, 16);
const changes = (n: number): string => (n === 1 ? '1 αλλαγή' : n + ' αλλαγές');
const PLACE = { folder: 'μέσω κοινού φακέλου', usb: 'USB', file: 'αρχείο' } as const;

/** What the package was: «23 αλλαγές» or «πλήρες πακέτο» (nothing for a package of an older app that wrote no count). */
const kindWord = (x?: { rows?: number; full?: true }): string | undefined =>
  x?.full ? 'πλήρες πακέτο' : x?.rows !== undefined ? changes(x.rows) : undefined;

/** «6 μέρες πίσω» for a late office, else nothing. */
const lateWord = (fresh?: OrgRowLine['fresh']): string | undefined =>
  fresh && !fresh.ok && fresh.late > 0 ? fresh.late + (fresh.late === 1 ? ' μέρα' : ' μέρες') + ' πίσω' : undefined;

const joined = (...parts: (string | undefined)[]): string | undefined => parts.filter(Boolean).join(' · ') || undefined;

/** «Ήρθε τελευταίο» of a company below: the time of its package, in a chip (ok, warn when late, bad when it did not fit). */
function cameOf(c: ChildOffice, line?: OrgRowLine): ExCell {
  const last = line?.last ?? c.last;
  if (!last) return { chip: { tone: 'bad', text: 'ποτέ' } };
  // a copy that differs was updated: its own words, not «κράτησα το αντίγραφο»
  if (c.needFull && c.check?.state !== 'differ')
    return {
      chip: { tone: 'bad', text: 'δεν ταιριάζει' },
      small: 'κράτησα το αντίγραφο της ' + dm(last.at.slice(0, 10)),
    };
  const tone = line?.fresh && !line.fresh.ok ? 'warn' : 'ok';
  const small = joined(kindWord(last), lateWord(line?.fresh), officeDataWords(c.check));
  return { chip: { tone, text: stamp(last.at) }, small };
}

/** «Περιμένουν» of a company below: a full package, one answer, or nothing. */
function waitsOf(c: ChildOffice): ExCell {
  const w = waitingOf(c);
  if (w === 'full') return { chip: { tone: 'warn', text: 'ζητά πλήρες πακέτο' } };
  return { main: w === 'answer' ? '1 απάντηση' : 'τίποτα' };
}

/** L6.3: an office with no app sends numbers from an Excel form: «από Excel 09/12 10:05»; it gets no answer and waits for nothing. */
function noAppCells(c: ChildOffice, line?: OrgRowLine): Cells {
  const last = line?.last ?? c.last;
  const tone = line?.fresh && !line.fresh.ok ? 'warn' : 'ok';
  return {
    came: last
      ? { chip: { tone, text: cameWords(last.at, last.list) }, small: lateWord(line?.fresh) }
      : { chip: { tone: 'bad', text: 'ποτέ' } },
    went: { main: '—' },
    waits: { main: '—' },
  };
}

/** The cells of the row of a company below (the unit's table). */
export function childCells(c: ChildOffice, line?: OrgRowLine): Cells {
  if (c.noApp) return noAppCells(c, line);
  const a = c.answered;
  return {
    came: cameOf(c, line),
    went: a ? { main: stamp(a.at) + ' · απάντηση', small: PLACE[a.place] } : { main: 'δεν έφυγε ακόμα' },
    waits: waitsOf(c),
  };
}

/** The package that left for the office above and whether it confirmed it: `acked` covers `sent.seq`. */
function wentOf(org: OrgFile): ExCell {
  const { sent, parent } = org;
  const covered = sentCovered(org);
  if (!sent || !parent || covered === null) return { main: 'δεν έφυγε ακόμα' };
  const who = aboveWord(parent);
  return {
    main: stamp(sent.at),
    small: joined(kindWord(sent), sent.auto && 'αυτόματα'),
    chip: covered ? { tone: 'ok', text: who + ' το πήρε\u00a0✓' } : { tone: 'warn', text: who + ' δεν απάντησε ακόμα' },
  };
}

/** The cells of the row of the office above (the company's table). `next` = `orgNext`, null while it loads. */
export function parentCells(org: OrgFile, next: NextPack | null): Cells {
  return {
    went: wentOf(org),
    came: org.ackedAt
      ? { main: stamp(org.ackedAt) + ' · απάντηση', small: org.askedFull ? 'ζήτησε πλήρες πακέτο' : undefined }
      : { main: 'τίποτα ακόμα' },
    waits: next ? { main: waitCell(next) } : {},
  };
}

/** The line of the shared folder card: how often it is read, and (for an office with offices below) that answers go by themselves. */
export const folderNote = (hasChildren: boolean): string =>
  'ελέγχεται κάθε 5 λεπτά' + (hasChildren ? ' · οι απαντήσεις φεύγουν μόνες τους' : '');

/**
 * The cell «Υπηρεσίες» of a company below (L4.5): how many of its men hold a seat of this unit from `today` on, and whether the
 * answer it got carries those seats (`answered.ext` = `extSig` of the window). Nothing when no man is in such a seat.
 * @param index - the place of the company in `org.children` (the same as `extRows` in main)
 */
export function extCell(state: AppState, org: OrgFile, index: number, today: ISODate): ExCell | undefined {
  const { from, to } = extWindow(today);
  const child = org.children[index];
  // L5.6: the same rows as the answer: the child's men, the offices below it, and the rows forwarded from above (`o` tells the offices apart)
  const all = child ? (extToChild(withSlots(org), state, child.id, from, to)?.rows ?? []) : [];
  const men = new Set(all.filter((r) => r.d >= today).map((r) => (r.o ?? '') + ':' + r.pid)).size;
  if (!men) return undefined;
  const sent = (child?.answered?.ext ?? '') === extSig(all);
  return { main: men + (men === 1 ? ' άτομο' : ' άτομα') + ' · ' + (sent ? 'στάλθηκαν' : 'περιμένουν την απάντηση') };
}
