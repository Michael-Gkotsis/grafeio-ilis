// The seat words of a text cell of the template map: the name of the service, the number of the seat, the shift, the hours.
//
// Purpose: `SEAT_WORDS` (the five words), `seatFacts` (what the settings say about one seat), `seatText` (the text of a
//   text cell for its seat: the words filled, in the form of the hours the cell has).
// Does NOT: know the day (the shifts of a service are the same every day; the day words `fillWords` fill afterwards),
//   change a file, or live in the general list `TEXT_WORDS`.
// Owner layer: core/excel-in (pure).
// Why: these words need a SEAT (`HoursFields.k` of the text cell). The general list is shown on every paper text (headers,
//   titles of Έντυπα), where no seat exists, so the words are a second list that only the «Κείμενο» of a services map offers
//   (`ValueText` `words`). A word that is typed without a seat stays as it is, like any unknown word.
// Covering test: test/pc2-hours.test.ts.
import { isDyPost, lyAsBefore, paperSvcName } from '../duty/lySeats';
import type { TextWord } from '../forms/textWords';
import { postsOf, slotSpans } from '../duty/posts';
import type { Phase, Post } from '../model/duty';
import type { Settings } from '../model/settings';
import { blocksOf, dutyStartOf } from '../model/settingsAccess';
import { toMin } from '../model/shifts';
import { formatShifts, parseShift, type Shift } from './cellMapHours';
import type { HoursFields } from './cellMapTypes';

/** The words of a seat, as the list of a text cell shows them. */
export const SEAT_WORDS: readonly TextWord[] = [
  { w: '{svc}', label: 'Όνομα υπηρεσίας', group: 'Υπηρεσία', alt: ['υπηρεσία', 'θέση'] },
  { w: '{seatNo}', label: 'Νούμερο θέσης (1ος)', group: 'Υπηρεσία', alt: ['α/α', 'αριθμός'] },
  { w: '{shift}', label: 'Βάρδια (Φ / Κ)', group: 'Υπηρεσία', alt: ['φ', 'κ'] },
  { w: '{hours}', label: 'Ώρες βαρδιών', group: 'Ώρες', alt: ['βάρδιες', 'ωράριο'] },
  { w: '{svcHours}', label: 'Ώρες υπηρεσίας', group: 'Ώρες', alt: ['13:00-13:00'] },
];

const WORD = /\{(svc|seatNo|shift|hours|svcHours)\}/g;
const SHIFT_LETTERS = ['Φ', 'Κ', 'Ν', 'Π'];

/** True when the text holds a seat word. */
export const hasSeatWord = (text: string): boolean => new RegExp(WORD.source).test(text);

/** What the settings say about one seat. `slots` = the shifts as the post has them («14:00-16:00»). */
export interface SeatFacts {
  svc: string;
  no: string;
  shift: string;
  slots: string[];
  hours: string;
  post: Post;
}

/**
 * The facts of seat `k` of the form `phase`: the name of its duty, its number («1ος»: its group when the duty has people in
 * the same number, else its place in the duty), its shift letter (Φ, Κ… = the place inside a number of 2+ people, else
 * none), its shifts and the hours of the duty.
 * @returns null when the form has no such seat
 */
export function seatFacts(settings: Settings, phase: Phase, k: string): SeatFacts | null {
  const own = settings.phase === phase ? settings : { ...settings, phase };
  const posts = postsOf(own);
  const post = posts.find((x) => x.k === k);
  if (!post) return null;
  const inBlock = posts.filter((x) => x.block === post.block);
  const mates = post.grp != null ? inBlock.filter((x) => x.grp === post.grp) : [post];
  const block = blocksOf(own, phase).find((b) => b.id === post.block);
  // as when Λ/Υ and Δ/Υ were one service: the Δ/Υ is its second seat
  const second = isDyPost(post) && lyAsBefore(own, phase) && posts.some((x) => x.kind === 'ly' && !isDyPost(x));
  const no = (post.grp ?? inBlock.indexOf(post)) + (second ? 2 : 1);
  return {
    svc: block ? paperSvcName(own, block, phase) : '',
    no: no + 'ος',
    shift: mates.length > 1 ? (SHIFT_LETTERS[mates.indexOf(post)] ?? '') : '',
    slots: post.slots ?? [],
    hours: post.hours || '',
    post,
  };
}

/**
 * The shifts of a seat. Without shifts the hours of the duty count as one shift when they are two times («13:00-13:00»).
 * `onlyDay` keeps the shifts that start inside the duty day: before the change hour of the NEXT day.
 */
export function seatShifts(facts: SeatFacts, settings: Settings, onlyDay: boolean): Shift[] {
  const parsed = facts.slots.map(parseShift);
  const spans = onlyDay ? slotSpans(facts.post) : [];
  const change = toMin(dutyStartOf(settings)) + 1440;
  const kept = parsed.filter((_s, i) => !onlyDay || spans.length !== parsed.length || spans[i].start < change);
  const shifts = kept.filter((s): s is Shift => !!s);
  const whole = parseShift(facts.hours);
  return shifts.length || !whole ? shifts : [whole];
}

/**
 * The text of a text cell for its seat: every seat word becomes its value (the hours in the form of the cell, `hf` `hs`
 * `hn`). A cell with no seat (`k`), or a seat the form does not have, writes the text as it is.
 * @param phase the form the map is for
 */
export function seatText(slot: { text: string } & HoursFields, settings: Settings, phase: Phase): string {
  if (!slot.k || !hasSeatWord(slot.text)) return slot.text;
  const facts = seatFacts(settings, phase, slot.k);
  if (!facts) return slot.text;
  const all = seatShifts(facts, settings, false);
  const hours = formatShifts(slot.hn === true ? seatShifts(facts, settings, true) : all, slot.hf, slot.hs);
  const value: Record<string, string> = {
    svc: facts.svc,
    seatNo: facts.no,
    shift: facts.shift,
    hours,
    // the whole duty: from the start of its first shift to the end of its last («14:00-08:00»); no shifts and no times = as the form has it
    svcHours: all.length ? all[0].a + '-' + all[all.length - 1].b : facts.hours,
  };
  return slot.text.replace(WORD, (_m, word: string) => value[word]);
}
