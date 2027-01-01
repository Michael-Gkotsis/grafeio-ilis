// The words and the small rules of the page «Λήξεις» (B19, B20).
//
// Purpose: the day words («Έληξε χθες», «Αύριο», «Σε 5 μέρες»), the «Ποιος» and «Τι» columns, the kind chips with counts,
//   the filter by soldiers / cadre, the ready text and dates of «Θύμισέ μου», and what a row button does (`rowAction`).
// Does NOT: read the store, open a window or write anything (useEnds.ts and the ui do).
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): every text is pure and has a test.
// Covering test: test/pe1-ends-view.test.ts.
import { addDays, dayName, dm, dow, type ISODate } from '../../../../core/lib/dates';
import { END_KIND_ROW, END_KIND_WORD, END_KINDS, daysBefore } from '../../../../core/ends/endDays';
import type { EndRow } from '../../../../core/ends/types';
import type { EndKind } from '../../../../core/model/endDays';
import { roomName, type RoomsIn } from '../../../../core/model/roomNames';
import { screenShown } from '../../../shared/lib/functions';
import { isShown } from '../../../shared/lib/shown';

/** Who the page shows: soldiers, cadre or both. */
export type EndScope = 'sol' | 'cad' | 'all';
/** The filter by kind: one kind or all. */
export type EndKindFilter = EndKind | 'all';

/** The sentence under the title. */
export const ENDS_SENTENCE =
  'Ό,τι λήγει τις επόμενες μέρες, από όλες τις καταστάσεις. Το χρώμα δυναμώνει όσο πλησιάζει η λήξη.';
/** The words of the colour line. */
export const LEGEND = {
  ramp: 'από την πρώτη μέρα της ειδοποίησης ως την τελευταία μέρα',
  late: 'έληξε και θέλει απάντηση',
} as const;

/** «Έληξε χθες», «Έληξε Δευ 14/12», «Σήμερα», «Αύριο», «Σε 5 μέρες» (the first line of the «Λήγει» column). */
export function dayWord(r: Pick<EndRow, 'day' | 'daysLeft'>, today: ISODate): string {
  if (r.daysLeft < 0) return 'Έληξε ' + (r.daysLeft === -1 ? 'χθες' : dayText(r.day));
  if (r.daysLeft <= 1) return dayName(r.day, today);
  return 'Σε ' + r.daysLeft + ' μέρες';
}
/** «Δευ 14/12» (the second line of the «Λήγει» column). */
export const dayText = (day: ISODate): string => dow(day) + ' ' + dm(day);
/** The «Ειδοποίηση» column: «3 μέρες πριν», or «Θέλει απάντηση» for a late row. */
export const warnText = (r: Pick<EndRow, 'late' | 'warnDays'>): string =>
  r.late ? 'Θέλει απάντηση' : daysBefore(r.warnDays);

/**
 * The «Ποιος» column: the names (or the series of a ΕΣΣΟ row) and a small second line (room, «στέλεχος»).
 * @param st - the room settings: the room is «Θ3» or its own name (PR 2.29)
 * @param mark - false when only the cadre is open: then «στέλεχος» says nothing
 */
export function whoCell(r: Pick<EndRow, 'who' | 'whoText'>, st?: RoomsIn, mark = true): { text: string; sub: string } {
  if (r.whoText) return { text: r.whoText, sub: '' };
  const text = r.who.map((w) => w.name).join(', ');
  const one = r.who.length === 1 ? r.who[0] : null;
  const sub = one
    ? one.cadre
      ? mark
        ? 'στέλεχος'
        : ''
      : one.room == null
        ? ''
        : roomName(st, one.room)
    : mark && r.who.every((w) => w.cadre)
      ? 'στελέχη'
      : '';
  return { text, sub };
}
/** The «Τι» column: «Ιατρικό · ΕΥ». A late row already says what is wrong; an ΕΣΣΟ row says only the discharge. */
export const whatText = (r: Pick<EndRow, 'kind' | 'what' | 'late' | 'plain'>): string =>
  // a ready measure says «Ευεργετικό μέτρο» only: not twice
  r.late || r.plain || r.kind === 'esso' || r.what === END_KIND_ROW[r.kind]
    ? r.what
    : END_KIND_ROW[r.kind] + ' · ' + r.what;

/** The rows of the chosen people: soldiers, cadre, or all. A row of both keeps the side that matches. */
export function scopeRows(rows: readonly EndRow[], scope: EndScope): EndRow[] {
  if (scope === 'all') return [...rows];
  const cadre = scope === 'cad';
  return rows.flatMap((r) => {
    const who = r.who.filter((w) => w.cadre === cadre);
    return who.length ? [who.length === r.who.length ? r : { ...r, who }] : [];
  });
}

/** A chip of the kind row: «Όλα 9», «Άδειες 1». Kinds with no row are not shown. */
export interface KindChip {
  id: EndKindFilter;
  label: string;
  n: number;
}
/** The chips of the kinds that have rows, after «Όλα». */
export function kindChips(rows: readonly EndRow[]): KindChip[] {
  const n = (k: EndKind) => rows.filter((r) => r.kind === k).length;
  return [
    { id: 'all', label: 'Όλα', n: rows.length },
    ...END_KINDS.filter((k) => n(k) > 0).map((k) => ({ id: k, label: END_KIND_WORD[k], n: n(k) })),
  ];
}
/** The rows of one kind (or all). */
export const kindRows = (rows: readonly EndRow[], k: EndKindFilter): EndRow[] =>
  k === 'all' ? [...rows] : rows.filter((r) => r.kind === k);

/** The two range buttons: «Ως 7 μέρες (8)» and «Ως 30 μέρες (17)». */
export const rangeLabel = (days: number, n: number): string => 'Ως ' + days + ' μέρες (' + n + ')';

/** The note text of «Θύμισέ μου»: ready, the user may change it. */
export function remindText(r: EndRow): string {
  const names = r.whoText ?? r.who.map((w) => w.name).join(', ');
  const day = dayText(r.day);
  // a limit of the law (απόσπαση, διάθεση, absence): the words are whole
  if (r.plain) return r.what + ': ' + names + ' (' + day + ').';
  if (r.kind === 'apal') return 'Απαλλαγή του ' + names + ': ' + r.what + '.';
  if (r.late)
    return 'Έληξε ' + r.what.replace(/ · δεν γράφτηκε επιστροφή$/, '') + ' του ' + names + ' (' + day + '). Τι έγινε;';
  const ask = r.kind === 'tap' ? '' : r.kind === 'leave' || r.kind === 'move' || r.kind === 'cadre' ? ' Γύρισε;' : '';
  return 'Λήγει ' + r.what + (r.who.length > 1 ? ' των ' : ' του ') + names + ' την ' + day + '.' + ask;
}
/** The two quick choices added to the reminder picker: the day of the end and one day before (only days that are not past). */
export function endQuicks(r: Pick<EndRow, 'day'>, today: ISODate): { id: string; label: string; date: ISODate }[] {
  const before = addDays(r.day, -1);
  return [
    ...(r.day >= today ? [{ id: 'end', label: 'Τη μέρα της λήξης', date: r.day }] : []),
    ...(before >= today ? [{ id: 'before', label: 'Μια μέρα πριν', date: before }] : []),
  ];
}
/** The day a reminder starts on: the day of the end, or today when it is past. */
export const remindStart = (r: Pick<EndRow, 'day'>, today: ISODate): ISODate => (r.day >= today ? r.day : today);
/** The hour a reminder starts with. */
export const REMIND_AT = '09:00';

/** What a row button does: a window of the record's own «Παράταση…», or opening where the record lives. */
export type RowAction =
  | { t: 'extend'; id: string; label: 'Παράταση…' }
  | { t: 'person'; id: number; label: 'Άνοιξε' }
  | { t: 'cadre'; id: string; tab?: 'leave'; label: 'Άνοιξε' }
  | { t: 'declare'; pid: number; label: 'Δώσε ΤΑΠ…' }
  | { t: 'go'; view: string; params: Record<string, string>; label: 'Άνοιξε' | 'Παράταση…' }
  /** The end of an απόσπαση or διάθεση that reaches the limit: the window of «Κινήσεις». */
  | { t: 'return'; pid: number; id: string; label: 'Επιστροφή…' };

/**
 * The button of a row. A record of ONE soldier (a leave, a medical record, a penalty, a secondment) has the existing
 * «Παράταση…» of the declaration window; a late secondment too. Everything else has no extend flow, so it opens its page.
 */
export function rowAction(r: EndRow): RowAction {
  const one = r.refs.length === 1 ? r.refs[0] : null;
  // an own date field: the card of the (first) person; useEnds opens it on the tab of the field
  if (r.refs[0]?.t === 'own' && r.who[0]) {
    const w = r.who[0];
    return w.cadre
      ? { t: 'cadre', id: String(w.id), label: 'Άνοιξε' }
      : { t: 'person', id: Number(w.id), label: 'Άνοιξε' };
  }
  // ΤΑΠ (G1): the declaration window opens on a leave of kind ΤΑΠ for the man (more men in one row: the first)
  const tap = r.refs.find((x) => x.t === 'tap');
  if (tap?.t === 'tap') return { t: 'declare', pid: tap.pid, label: 'Δώσε ΤΑΠ…' };
  if (one?.t === 'away' && one.now) return { t: 'return', pid: one.pid, id: one.id, label: 'Επιστροφή…' };
  if (one?.t === 'away' || one?.t === 'absence') return { t: 'person', id: one.pid, label: 'Άνοιξε' };
  if (one?.t === 'status') return { t: 'extend', id: one.id, label: 'Παράταση…' };
  if (one?.t === 'apal') return { t: 'cadre', id: one.cid, tab: 'leave', label: 'Άνοιξε' };
  if (one?.t === 'cadreOut') return { t: 'cadre', id: one.cid, label: 'Άνοιξε' };
  if (one?.t === 'skip') return { t: 'person', id: one.pid, label: 'Άνοιξε' };
  // a benefit measure (PA.4): «Παράταση…» opens the member's measure in Στελέχη › Ευεργετικά Μέτρα (route params `mid`, `mcid`)
  const meas = r.refs.find((x) => x.t === 'measure');
  if (meas?.t === 'measure')
    return {
      t: 'go',
      view: 'cadre',
      params: { cview: 'measures', mid: meas.mid, ...(one ? { mcid: meas.cid } : {}) },
      label: 'Παράταση…',
    };
  if (r.kind === 'cadre') return { t: 'go', view: 'cadre', params: { cview: 'plan' }, label: 'Άνοιξε' };
  if (r.kind === 'esso' || r.kind === 'move')
    return { t: 'go', view: 'templates', params: { tab: 'esso' }, label: 'Άνοιξε' };
  const first = r.who[0];
  return first && !first.cadre
    ? { t: 'person', id: Number(first.id), label: 'Άνοιξε' }
    : { t: 'go', view: 'records', params: {}, label: 'Άνοιξε' };
}

/** The card of the first person of a row is on an open page. */
export const cardShown = (settings: Parameters<typeof isShown>[0], cadre: boolean): boolean =>
  isShown(settings, cadre ? 'cadre' : 'people', 'list');

/** The button leads to a page that is open (the declaration window always is). */
export function actionShown(settings: Parameters<typeof isShown>[0], a: RowAction): boolean {
  if (a.t === 'person' || a.t === 'cadre') return cardShown(settings, a.t === 'cadre');
  if (a.t !== 'go') return true;
  if (a.view === 'records') return screenShown(settings, a.view);
  return isShown(settings, a.view, a.params.cview);
}

/**
 * The button of a row while another office's records are shown (a total or an office below). `orderable` = the view of the
 * office directly below, where the declaration window sends an order: «Παράταση…» and «Δώσε ΤΑΠ…» stay. Everything else
 * opens the card of the one man of the row, and a row of many men has no button.
 */
export function readOnlyAction(
  r: Pick<EndRow, 'who'>,
  a: RowAction,
  orderable: boolean,
): RowAction | { t: 'card'; label: 'Άνοιξε' } | null {
  if (orderable && (a.t === 'extend' || a.t === 'declare')) return a;
  return r.who.length === 1 ? { t: 'card', label: 'Άνοιξε' } : null;
}
