// «Λειτουργεί και ως Κέντρο»: the words, the rows and the commands of the card (PD.2a, mockup A26).
//
// Purpose: the texts of the card, the series that can be chosen, the line «N στρατιώτες της ΕΣΣΟ …», the rows of the table
//   «Υπηρεσίες: ποιες μοιράζονται με την ΕΣΣΟ» and the commands each press runs (ONE `setSettings` or ONE `editBlock`).
// Does NOT: draw anything (ui/sections/CentreCard.tsx), call `window.api` or judge the duty rules (core/duty/whoDoes.ts).
// Owner layer: renderer/pages/settings (pure, tested).
// Why: the card is only markup; every rule and word is here so a test can read it.
// Covering test: test/pd2a-card.test.ts.
import { currentEsso, essoName, type Esso } from '../../../../core/esso/esso';
import { guestOf, guestWord, MAX_GUESTS, readGuests } from '../../../../core/esso/guests';
import { essoChoices } from '../../../../core/esso/nextSeries';
import { personMap } from '../../../../core/duty/indexes';
import { capBlock } from '../../../../core/duty/whoDoes';
import { HK } from '../../../../core/model/unit';
import type { Command } from '../../../../core/commands/types';
import type { ISODate } from '../../../../core/lib/dates';
import type { BlockDef } from '../../../../core/model/duty';
import type { GuestEsso } from '../../../../core/model/documents';
import type { Person } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import { blocksOf } from '../../../../core/model/settingsAccess';
import { buildPosts } from '../../../../core/model/blocks';

export const CENTRE_TITLE = 'Λειτουργεί και ως Κέντρο';
export const CENTRE_HELP =
  'Η μονάδα δέχεται μια ΕΣΣΟ για λίγο καιρό. Οι στρατιώτες της ΕΣΣΟ μετρούν χωριστά από την οργανική δύναμη.';
export const SHARE_TITLE = 'Υπηρεσίες: ποιες μοιράζονται με την ΕΣΣΟ';
export const WHO_WORDS = {
  organic: 'Μόνο οργανική',
  both: 'Οργανική και ΕΣΣΟ, με μία σειρά δικαιοσύνης',
  esso: 'Μόνο ΕΣΣΟ (από «Ποιος κάνει τι»)',
} as const;
export type WhoKey = keyof typeof WHO_WORDS;

/** The id of a series in a select and in a list: «2026Δ». */
export const guestKey = (g: Pick<GuestEsso, 's' | 'y'>): string => g.y + g.s;

/** The command of the main switch: `centreToo` on or off. The series stay in the settings when it goes off. */
export const centreCmd = (on: boolean): Command => ({
  t: 'setSettings',
  settings: { centreToo: on ? true : undefined },
  text: on ? 'Λειτουργεί και ως Κέντρο: ναι' : 'Λειτουργεί και ως Κέντρο: όχι',
});

/** The switch «Χωριστή ΗΚΑΙ για την ΕΣΣΟ» (PD.2c2): the word of the report follows the unit kind, so these are functions. */
export const apartTitle = (): string => 'Χωριστή ' + HK() + ' για την ΕΣΣΟ';
/** The line under that switch. */
export const apartHelp = (): string => 'Η ' + HK() + ' βγαίνει σε δύο χαρτιά στο ίδιο αρχείο: της μονάδας και της ΕΣΣΟ.';
/** The command of that switch: `essoApart` on or off (ONE `setSettings`, one undo). */
export const apartCmd = (on: boolean): Command => ({
  t: 'setSettings',
  settings: { essoApart: on ? true : undefined },
  text: apartTitle() + (on ? ': ναι' : ': όχι'),
});

/** The command that saves the list of guest series (an empty list removes the key). */
export const guestsCmd = (list: GuestEsso[], text: string): Command => ({
  t: 'setSettings',
  settings: { guests: list.length ? list : undefined },
  text,
});

/**
 * The series a box can show, each as `{ key, label, esso }`: the running one, the next ones and the series the box has now.
 * A series that another box has is left out.
 */
export function seriesOptions(
  s: Pick<AppState, 'people' | 'settings' | 'cadreList'>,
  today: ISODate,
  own: GuestEsso | null,
): { key: string; label: string; esso: Esso }[] {
  const c = essoChoices(s, currentEsso(s), today);
  const all: Esso[] = [...(c.now ? [c.now] : []), ...c.next];
  if (own && !all.some((e) => e.s === own.s && e.y === own.y)) all.unshift({ s: own.s, y: own.y });
  const taken = new Set(
    readGuests(s.settings.guests)
      .filter((g) => !own || guestKey(g) !== guestKey(own))
      .map(guestKey),
  );
  return all
    .filter((e) => !taken.has(guestKey(e)))
    .map((e) => ({ key: guestKey(e), label: essoName(e), esso: { s: e.s, y: e.y } }));
}

/**
 * The next series to put in a new box: the first choice that no box has and no soldier in strength has yet (a unit's own
 * men are often of the running series, and a guest series with them would take them all out of the organic strength);
 * when every choice has men, the first choice; null with two boxes or no choice.
 */
export function nextGuest(s: Pick<AppState, 'people' | 'settings' | 'cadreList'>, today: ISODate): GuestEsso | null {
  const list = readGuests(s.settings.guests);
  if (list.length >= MAX_GUESTS) return null;
  const all = seriesOptions(s, today, null).map((o): GuestEsso => ({ s: o.esso.s, y: o.esso.y, from: today }));
  const nobody = (g: GuestEsso) =>
    !guestCount({ people: s.people, settings: { ...s.settings, centreToo: true, guests: [g] } }, g);
  return all.find(nobody) ?? all[0] ?? null;
}

/** How many men in strength have the series of the box. */
export const guestCount = (s: Pick<AppState, 'people' | 'settings'>, g: GuestEsso): number =>
  s.people.filter((p) => guestOf(s.settings, p)?.s === g.s && guestOf(s.settings, p)?.y === g.y).length;

/** «64 στρατιώτες της ΕΣΣΟ 2026 Δ΄ στην εφαρμογή.» */
export function guestLine(n: number, g: Pick<GuestEsso, 's' | 'y'>): string {
  const w = n === 1 ? 'στρατιώτης' : 'στρατιώτες';
  return n + ' ' + w + ' της ' + guestWord(g) + ' στην εφαρμογή.';
}

/** The button and the title of the window that says who of the same series is organic from the start. */
export const OWN_BUTTON = 'Ποιοι είναι οργανικοί…';

/** «3 της ίδιας ΕΣΣΟ είναι οργανικοί.»; '' when the box has none in the strength. */
export function ownLine(people: readonly Person[], g: Pick<GuestEsso, 'own'>): string {
  const n = people.filter((p) => p.active && g.own?.includes(p.id)).length;
  if (!n) return '';
  return n + (n === 1 ? ' της ίδιας ΕΣΣΟ είναι οργανικός.' : ' της ίδιας ΕΣΣΟ είναι οργανικοί.');
}

/** The command of that window: the ids of the organic men of box `i` (nobody = no list). ONE `setSettings`. */
export function ownCmd(list: GuestEsso[], i: number, ids: readonly number[]): Command {
  const { own: _old, ...rest } = list[i];
  const own = [...ids].sort((a, b) => a - b);
  const g: GuestEsso = own.length ? { ...rest, own } : rest;
  return guestsCmd(
    list.map((x, j) => (j === i ? g : x)),
    'Οργανικοί της ' + guestWord(rest) + ': ' + own.length,
  );
}

/** The answer line after «Φέρε κι άλλους…» picked a file: what will go in and what stays as it is. */
export function pickLine(added: number, known: number): string {
  if (!added) return 'Δεν βρέθηκαν νέοι στρατιώτες στο αρχείο: όσοι υπάρχουν ήδη στην εφαρμογή δεν αλλάζουν.';
  return (
    added +
    (added === 1 ? ' νέος στρατιώτης θα μπει' : ' νέοι στρατιώτες θα μπουν') +
    ' στην ΕΣΣΟ. ' +
    (known ? known + ' υπάρχουν ήδη και δεν αλλάζουν. ' : '') +
    'Κανένας οργανικός δεν βγαίνει από τη δύναμη και το Δυναμολόγιο της μονάδας δεν αλλάζει.'
  );
}

/** One row of the table «ποιες μοιράζονται με την ΕΣΣΟ». */
export interface ShareRow {
  id: string;
  name: string;
  shared: boolean;
  who: WhoKey;
}

// The services of soldiers that the table lists: not Λ/Υ-Δ/Υ, not «Μόνο στελέχη», not the hidden ones.
const listed = (b: BlockDef): boolean => !b.hidden && b.kind !== 'ly' && b.who !== 'cadre';

/**
 * «Μόνο ΕΣΣΟ»: the service is shared and, by «Ποιος κάνει τι», no organic soldier can do it but a guest can.
 * Judged on the first seat of the service and on `today`.
 */
function onlyEsso(s: AppState, b: BlockDef, today: ISODate): boolean {
  const post = buildPosts([b])[0];
  if (!post) return false;
  const can = (pid: number) => !capBlock(s, today, pid, post);
  const men = s.people.filter((p) => p.active);
  const byId = personMap(s.people);
  const isGuest = (id: number) => !!guestOf(s.settings, byId.get(id));
  return men.some((p) => isGuest(p.id) && can(p.id)) && !men.some((p) => !isGuest(p.id) && can(p.id));
}

/** The rows of the services of the set in force. */
export function shareRows(s: AppState, today: ISODate): ShareRow[] {
  return blocksOf(s.settings)
    .filter(listed)
    .map((b) => {
      const shared = !!b.essoShare;
      return { id: b.id, name: b.name, shared, who: !shared ? 'organic' : onlyEsso(s, b, today) ? 'esso' : 'both' };
    });
}

/** The command of one switch of the table: ONE `editBlock` that changes only `essoShare`. */
export function shareCmd(s: Pick<AppState, 'settings'>, id: string, on: boolean): Command | null {
  const b = blocksOf(s.settings).find((x) => x.id === id);
  if (!b || !listed(b)) return null;
  return { t: 'editBlock', phase: s.settings.phase, id, name: b.name, hrs: {}, essoShare: on ? true : null };
}
