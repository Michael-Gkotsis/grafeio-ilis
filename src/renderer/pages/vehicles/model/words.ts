// The words of the list and of the card of «Οχήματα».
// Purpose: pure texts: the state of a vehicle, its next maintenance, the lines of «Τελευταία» and the day it went out.
// Does NOT: draw anything or decide when a vehicle is due (core/assets/vehicles.ts, vehicleDue.ts).
// Owner layer: renderer/pages/vehicles. Why: the row, the card and the test say the same words.
// Covering test: test/vehicle-words.test.ts.
import { EVENT_TXT, STATE_TXT } from '../../../../core/assets/assets';
import { maintBar, type NextMaint } from '../../../../core/assets/vehicleDue';
import { movedOn, numTxt, unitTxt, vehMaint, type VMaint } from '../../../../core/assets/vehicles';
import { dmy, type ISODate } from '../../../../core/lib/dates';
import type { Asset, AssetCat, AssetEvent } from '../../../../core/model/assets';

/** «09/01», or the whole date when it is of another year than today. */
export const shortDay = (d: ISODate, today: ISODate): string =>
  d.slice(0, 4) === today.slice(0, 4) ? dmy(d).slice(0, 5) : dmy(d);

/** «75.000 χλμ» / «1.500 ώρ.» */
const readingTxt = (n: number, c: AssetCat | undefined): string => numTxt(n) + ' ' + unitTxt(c);

/** The state word of a row and its tone: «Διαθέσιμο», «Σε κίνηση», «Προς επισκευή»… */
export function stateWord(a: Asset, log: AssetEvent[] | undefined, today: ISODate): { text: string; bad: boolean } {
  if (a.state === 'repair' || a.state === 'immobile') return { text: STATE_TXT[a.state], bad: true };
  if (a.state === 'writeoff') return { text: STATE_TXT.writeoff, bad: false };
  return { text: movedOn(a, log, today) ? 'Σε κίνηση' : 'Διαθέσιμο', bad: false };
}

/** The next maintenance in a row: the text, its colour, the bar and both ways in the tip. */
export interface NextCell {
  text: string;
  tone: 'ok' | 'warn' | 'bad';
  frac: number | null;
  tip: string;
}

const toneOf = (st: VMaint['st']): NextCell['tone'] => (st === 'overdue' ? 'bad' : st === 'soon' ? 'warn' : 'ok');

/** `null` = no next maintenance: the row shows «—». */
export function nextCell(a: Asset, c: AssetCat | undefined, today: ISODate, warn: number): NextCell | null {
  const b = maintBar(a, c, today, warn);
  if (!b) return null;
  const m = a.maint!;
  const text = b.basis === 'km' ? readingTxt(m.nextKm!, c) : shortDay(m.next!, today);
  const both = [m.next ? dmy(m.next) : '', m.nextKm != null ? 'στα ' + readingTxt(m.nextKm, c) : ''].filter(Boolean);
  const late = b.st === 'overdue' ? 'Καθυστέρηση συντήρησης. ' : '';
  return {
    text,
    tone: toneOf(b.st),
    frac: b.frac,
    tip: late + 'Επόμενη συντήρηση: ' + both.join(' ή ') + (both.length > 1 ? ', όποιο έρθει πρώτο' : ''),
  };
}

/** «σε 8 μέρες», «σήμερα», «σε 690 χλμ», «καθυστέρηση»; empty while it is not due. */
export function leftTxt(v: VMaint, c: AssetCat | undefined): string {
  if (v.st === 'overdue') return 'καθυστέρηση';
  if (v.st !== 'soon') return '';
  if (v.by === 'km') return 'σε ' + readingTxt(v.kmLeft!, c);
  return v.days === 0 ? 'σήμερα' : 'σε ' + v.days + (v.days === 1 ? ' μέρα' : ' μέρες');
}

/** The card's «Συντήρηση»: «ως 09/01/2027, σε 8 μέρες», «στα 75.000 χλμ», both with «ή». */
export function maintLine(a: Asset, c: AssetCat | undefined, today: ISODate, warn: number) {
  const m = a.maint;
  const v = vehMaint(a, c, today, warn);
  const date = m?.next ? 'ως ' + shortDay(m.next, today) : '';
  const km = m?.nextKm != null ? 'στα ' + readingTxt(m.nextKm, c) : '';
  const first = v.by === 'km' ? [km, date] : [date, km];
  const text = [first.filter(Boolean).join(' ή '), leftTxt(v, c)].filter(Boolean).join(', ');
  return { text, tone: toneOf(v.st), st: v.st, both: !!date && !!km };
}

/** The words on the button that stores the computed next maintenance: «Βάλε 14/04», «Βάλε στα 75.000 χλμ». */
export function putLabel(p: NextMaint, c: AssetCat | undefined, today: ISODate): string {
  if (p.next) return 'Βάλε ' + shortDay(p.next, today);
  return 'Βάλε στα ' + readingTxt(p.nextKm!, c);
}

/** One line of «Τελευταία»: «Γέμισμα 120 λίτρα, 70.512 χλμ», «Συντήρηση, 66.020 χλμ: λάδια». */
export function eventLine(e: AssetEvent, c: AssetCat | undefined): string {
  const km = e.km != null ? readingTxt(e.km, c) : '';
  if (e.what === 'fuel') return 'Γέμισμα ' + numTxt(e.litres || 0) + ' λίτρα' + (km ? ', ' + km : '');
  if (e.what === 'km') return 'Ένδειξη ' + km;
  const what = EVENT_TXT[e.what];
  const name = what.charAt(0).toUpperCase() + what.slice(1);
  return name + (e.what === 'maint' && km ? ', ' + km : '') + (e.text ? ': ' + e.text : '');
}

/** The day the vehicle went to repair or out of use, from its history (newest first); empty when unknown. */
export const sinceOf = (a: Asset, hist: AssetEvent[]): ISODate | '' => hist.find((e) => e.what === a.state)?.date || '';
