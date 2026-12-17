// «Τέλος ΕΣΣΟ…» of a hosted series: the draft, the counts, the lines of the check and the command, as pure functions (PD.2d).
//
// Purpose: `seriesMen` (the men in strength of the series), `endDay` (the proposed day), `endDraft`, `endLeavers`,
//   `endLines` (the lines of step 3, each with the step that changes it), `endMiss` (why the red button is closed),
//   `endCmd` (the ONE command `leaveStrength` with the `esso` field) and `endedLine` (the card says it ended).
// Does NOT: draw anything, call `window.api` or move a man (core/commands/handlers/essoEnd.ts does it).
// Owner layer: renderer/pages/settings. Why: PD.2d (Michael 15/12, mockup A28): the words and the gate are tested without a render.
// Covering test: test/pd2d-wizard.test.ts.
import { dmy, dm, addDays, dow, type ISODate } from '../../../../core/lib/dates';
import { guestWord, guestOf } from '../../../../core/esso/guests';
import { parseEsso } from '../../../../core/esso/esso';
import { hhmm, hkOutDay, leaveImpact, type LeaveImpact } from '../../../../core/people/leaveGroup';
import { dutyStartOf } from '../../../../core/model/settingsAccess';
import { DEFAULT_HK_TIME } from '../../../../shared/rules';
import { HK } from '../../../../core/model/unit';
import type { GuestEsso } from '../../../../core/model/documents';
import type { Person } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import type { Command } from '../../../../core/commands/types';

/** The reason every leaver gets; the command writes it in capitals. */
export const END_WHY = 'Τέλος ΕΣΣΟ';

/** The three steps: id and the Greek name in the step line. */
export const END_STEPS = [
  { id: 'stay', label: 'Ποιοι μένουν στην οργανική' },
  { id: 'when', label: 'Θέσεις και έξοδοι' },
  { id: 'check', label: 'Έλεγχος' },
] as const;

/** What the user chose. */
export interface EndDraft {
  step: 1 | 2 | 3;
  on: ISODate;
  at: string;
  stay: ReadonlySet<number>;
  query: string;
  unassign: boolean;
  ack: boolean;
}

/** The men in strength whose ΕΣΣΟ is the series (also the ones who already stay: they are in the entry's `stay`). */
export function seriesMen(people: readonly Person[], g: Pick<GuestEsso, 's' | 'y'>): Person[] {
  return people.filter((p) => {
    if (!p.active || !p.essos) return false;
    const e = parseEsso(p.essos);
    return !!e && e.s === g.s && e.y === g.y;
  });
}

/** The day proposed: the last day of the series when it is set and not past, else tomorrow. */
export const endDay = (g: Pick<GuestEsso, 'to'>, today: ISODate): ISODate =>
  g.to && g.to > today ? g.to : addDays(today, 1);

/** The draft at the start: nobody stays, the day above, the hour of the duty change, the weapons handed in. */
export function endDraft(s: Pick<AppState, 'settings'>, g: GuestEsso, today: ISODate): EndDraft {
  return {
    step: 1,
    on: endDay(g, today),
    at: dutyStartOf(s.settings),
    stay: new Set(g.stay ?? []),
    query: '',
    unassign: true,
    ack: false,
  };
}

/** The men who leave: the men of the series that are not ticked. */
export const endLeavers = (men: readonly Person[], stay: ReadonlySet<number>): number[] =>
  men.filter((p) => !stay.has(p.id)).map((p) => p.id);

/** One line of the check: the word, the value and the step that changes it (0 = no «Άλλαξε»). */
export interface EndLine {
  key: 'when' | 'leave' | 'stay' | 'seats' | 'exits' | 'organic' | 'after';
  label: string;
  value: string;
  step: 0 | 1 | 2;
}

const plural = (n: number, one: string, many: string): string => n + ' ' + (n === 1 ? one : many);

/** «Παρ 05/02/2027 στις 13:00». */
export const endWhen = (on: ISODate, at: string): string => dow(on) + ' ' + dmy(on) + ' στις ' + at;

/**
 * The lines of the check step. The organic strength counts the men who are not guests now; after the end it also has the
 * men who stay. The next ΗΚΑΛ is the day `hkOutDay` gives a man who leaves at that hour.
 * @param organic the organic strength today (before the end)
 * @see test/pd2d-wizard.test.ts
 */
export function endLines(a: {
  g: GuestEsso;
  d: Pick<EndDraft, 'on' | 'at' | 'stay'>;
  men: readonly Person[];
  impact: LeaveImpact;
  organic: number;
  hkTime?: string;
  dutyStart: string;
  today: ISODate;
}): EndLine[] {
  const { g, d, men, impact, organic } = a;
  const out = men.length - men.filter((p) => d.stay.has(p.id)).length;
  const stayers = men.filter((p) => d.stay.has(p.id));
  const exits = impact.exits.drop.length + impact.exits.trim.length;
  const from = d.on > a.today ? d.on : a.today;
  const names = stayers.slice(0, 3).map((p) => [p.rank, p.last, p.first.slice(0, 1) + '.'].join(' '));
  return [
    {
      key: 'when',
      label: 'Πότε',
      value: endWhen(d.on, d.at) + (d.at === a.dutyStart ? ' (ώρα αλλαγής)' : ''),
      step: 2,
    },
    {
      key: 'leave',
      label: 'Φεύγουν',
      value:
        plural(out, 'στρατιώτης', 'στρατιώτες') +
        ' της ' +
        guestWord(g) +
        ' · βγαίνουν εκτός δύναμης με λόγο «' +
        END_WHY +
        '»',
      step: 0,
    },
    {
      key: 'stay',
      label: 'Μένουν στην οργανική',
      value: stayers.length
        ? names.join(', ') +
          (stayers.length > 3 ? ' και ' + (stayers.length - 3) + ' ακόμα' : '') +
          ' · κρατούν θάλαμο, όπλο και υπηρεσίες'
        : 'κανείς',
      step: 1,
    },
    {
      key: 'seats',
      label: 'Θέσεις',
      value: impact.seats.length
        ? 'Αδειάζουν ' + impact.seats.length + ' θέσεις από ' + dm(from) + '. «Συμπλήρωσε τον μήνα…» μετά.'
        : 'Δεν αδειάζει καμία θέση',
      step: 2,
    },
    {
      key: 'exits',
      label: 'Έξοδοι',
      value: exits ? 'Σβήνουν ' + exits + ' έξοδοι μετά τις ' + dm(from) : 'Δεν σβήνει καμία έξοδος',
      step: 0,
    },
    {
      key: 'organic',
      label: 'Οργανική δύναμη',
      value: organic + ' → ' + (organic + stayers.length) + ' · δεν αλλάζει τίποτα άλλο',
      step: 0,
    },
    {
      key: 'after',
      label: 'Μετά το τέλος',
      value:
        'Το «Λειτουργεί και ως Κέντρο» μένει ανοιχτό, χωρίς ΕΣΣΟ. Τα φίλτρα «Οργανική / ΕΣΣΟ / Όλοι» κρύβονται ώσπου να έρθει η επόμενη. Η ' +
        HK() +
        ' της ' +
        dm(hkOutDay({ outOn: d.on, outAt: d.at }, a.hkTime || DEFAULT_HK_TIME) ?? d.on) +
        ' γράφει τους ' +
        out +
        ' στις «2. ΔΙΑΓΡΑΦΕΣ».',
      step: 0,
    },
  ];
}

/** The words of the tick box. */
export const endAckText = (n: number, on: ISODate): string =>
  'Κατάλαβα: φεύγουν ' + plural(n, 'στρατιώτης', 'στρατιώτες') + ' στις ' + dm(on) + ' και η ΕΣΣΟ κλείνει.';

/** The text of the red button. */
export const endButton = (on: ISODate): string => 'Τέλος ΕΣΣΟ στις ' + dm(on);

/** Why the red button is closed, or ''. */
export function endMiss(d: Pick<EndDraft, 'on' | 'at' | 'ack'>, leaving: number): string {
  if (!d.on) return 'Λείπει: Ημερομηνία';
  if (!hhmm(d.at)) return 'Λείπει: Ώρα (π.χ. 13:00)';
  if (!leaving) return 'Δεν φεύγει κανείς: όλοι μένουν στην οργανική';
  return d.ack ? '' : 'Τσέκαρε πρώτα το κουτάκι';
}

/** The ONE command: `leaveStrength` with the series. Weapons are handed in only when the day has come. */
export function endCmd(g: Pick<GuestEsso, 's' | 'y'>, d: EndDraft, leaving: number[], today: ISODate): Command {
  return {
    t: 'leaveStrength',
    pids: leaving,
    on: d.on,
    at: hhmm(d.at),
    why: END_WHY,
    unassign: d.on <= today && d.unassign,
    esso: { s: g.s, y: g.y, stay: [...d.stay] },
  };
}

/** The line of the box after the end: «Τέλος 05/02 · μένουν 2». '' while the series has no `stay` list (not ended by the wizard). */
export function endedLine(g: Pick<GuestEsso, 'to' | 'stay'>): string {
  return g.to && g.stay ? 'Τέλος ' + dm(g.to) + ' · μένουν ' + g.stay.length : '';
}

/** The organic strength now: the men in strength who are not guests of a hosted series. */
export const organicNow = (s: Pick<AppState, 'people' | 'settings'>): number =>
  s.people.filter((p) => p.active && !guestOf(s.settings, p)).length;

/** The impact of the leave on the state (seats, exits, weapons) for the draft. */
export const endImpact = (
  s: AppState,
  men: readonly Person[],
  d: Pick<EndDraft, 'on' | 'at' | 'stay'>,
  today: ISODate,
): LeaveImpact => leaveImpact(s, endLeavers(men, d.stay), d.on, hhmm(d.at), today);
