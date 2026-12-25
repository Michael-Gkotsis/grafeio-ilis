// The personal card: the rows of the window and the paper as plain data.
//
// Purpose: `cardMenu`, `cardDoc`, `defaultPick`, the private ids of each card.
// Does NOT: write a file (main/excelCard) or hide what `settings.hide` closed (the window passes `closed`).
// Owner layer: core/card (pure: no fs, no Electron, no React).
// Why: the window and the paper read the same builders, so a ticked row is exactly a block of the paper. A private row is
//   written only when its id is in `pick.private`.
// Covering test: test/person-card-core.test.ts.
import { unitNominative } from '../reports/unitNom';
import type { ISODate } from '../lib/dates';
import { fullName, type Person } from '../model/person';
import { roomLong, roomsOn } from '../model/roomNames';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { rankTxt } from '../people/ranks';
import { cadreApal, cadreLeave, cadreMeasures, cadreMed, cadreOther, cadrePun } from './cadreLists';
import { cadreInfo, cadreNotes, cadrePrivate } from './cadreInfo';
import { cadreDuty } from './dutyCadre';
import { dutySection } from './duty';
import { soldierDuty } from './dutySoldier';
import { soldierInfo, soldierNotes, soldierPrivate } from './soldierInfo';
import {
  soldierLeave,
  soldierMed,
  soldierMoves,
  soldierOuts,
  soldierPun,
  soldierRequests,
  soldierSkips,
  soldierWeapons,
} from './soldierLists';
import { caps, rangeOf } from './text';
import type { CardDoc, CardMenu, CardPick, CardRange, CardWho, SectionDef } from './types';

/** The private rows of a soldier's card: none of them is written unless it is ticked. */
export const SOLDIER_PRIVATE: readonly string[] = [
  'priv.amka',
  'priv.afm',
  'priv.iban',
  'priv.blood',
  'priv.religion',
  'priv.resid',
  'priv.parents',
  'priv.email',
  'med.list',
  'notes.health',
  'notes.notes',
];
/** The private rows of a cadre member's card. */
export const CADRE_PRIVATE: readonly string[] = [
  'priv.amka',
  'priv.afm',
  'priv.iban',
  'priv.religion',
  'med.list',
  'notes.notes',
];

const SIGNATURES: SectionDef = {
  id: 'sig',
  label: 'Υπογραφές',
  items: [{ id: 'sig.sig', label: 'Υπογραφές', on: true }],
  private: [],
  blocks: () => [],
};

const soldierOf = (s: AppState, id: number): Person => {
  const p = s.people.find((x) => x.id === id) || (s.gone || []).find((x) => x.id === id);
  if (!p) throw new Error('Δεν βρέθηκε ο στρατιώτης');
  return p;
};

const cadreOf = (s: AppState, id: string): Cadre => {
  const c = (s.cadreList || []).find((x) => x.id === id);
  if (!c) throw new Error('Δεν βρέθηκε το στέλεχος');
  return c;
};

/** The year of the balances: the current one, or the last year of a span. */
const yearOf = (r: CardRange, today: ISODate): number => +(r.k === 'span' ? r.to : today).slice(0, 4);

function soldierSections(s: AppState, p: Person, range: CardRange, today: ISODate): (SectionDef | null)[] {
  const days = rangeOf(range, today);
  return [
    soldierInfo(s, p),
    soldierPrivate(p),
    soldierLeave(s, p, today, days),
    dutySection(soldierDuty(s, p.id, days, range.k === 'all'), 'ΘΕΣΗ'),
    soldierPun(s, p, days),
    soldierMed(s, p, days),
    soldierMoves(s, p, days),
    soldierOuts(s, p, days),
    soldierRequests(s, p, days),
    soldierSkips(s, p, days),
    soldierWeapons(s, p, days),
    soldierNotes(s, p, days),
  ];
}

function cadreSections(s: AppState, c: Cadre, range: CardRange, today: ISODate): (SectionDef | null)[] {
  const days = rangeOf(range, today);
  const year = yearOf(range, today);
  return [
    cadreInfo(s, c, today),
    cadrePrivate(c),
    cadreLeave(s, c, today, year, days),
    cadreApal(s, c, today, year, days),
    dutySection(cadreDuty(s, c.id, days), 'ΥΠΗΡΕΣΙΑ'),
    cadrePun(s, c, days, range.k === 'year' ? year : undefined),
    cadreMed(s, c, days),
    cadreMeasures(s, c, today, days),
    cadreOther(s, c, days),
    cadreNotes(s, c, days),
  ];
}

function sectionsOf(s: AppState, who: CardWho, range: CardRange, today: ISODate, closed: string[]): SectionDef[] {
  const all =
    who.k === 'p'
      ? soldierSections(s, soldierOf(s, who.id), range, today)
      : cadreSections(s, cadreOf(s, who.id), range, today);
  return [...all, SIGNATURES].filter((x): x is SectionDef => !!x && !closed.includes(x.id));
}

/** The rows of the window, in paper order. `closed` = ids of sections or rows to leave out. */
export function cardMenu(s: AppState, who: CardWho, range: CardRange, today: ISODate, closed: string[] = []): CardMenu {
  return {
    sections: sectionsOf(s, who, range, today, closed).map(({ id, label, items, private: priv }) => ({
      id,
      label,
      items: items.filter((i) => !closed.includes(i.id)),
      private: priv.filter((i) => !closed.includes(i.id)),
    })),
  };
}

/** What is ticked when the window opens: every row that is on by default; nothing private. */
export function defaultPick(menu: CardMenu, range: CardRange, closed: string[] = []): CardPick {
  return {
    range,
    items: menu.sections.flatMap((x) => x.items.filter((i) => i.on).map((i) => i.id)),
    private: [],
    closed,
  };
}

/** Name line and second line of the paper. */
function heading(s: AppState, who: CardWho): { title: string; name: string; sub: string; person: string } {
  const unit = (sub?: string) => sub || unitNominative(s.settings.unitName || '');
  const spec = (t: string | undefined) => (t ? ' (' + t + ')' : '');
  if (who.k === 'c') {
    const c = cadreOf(s, who.id);
    return {
      title: 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ ΣΤΕΛΕΧΟΥΣ',
      name: caps([rankTxt(c) + spec(c.spec), c.last, c.first].filter(Boolean).join(' ')),
      sub: caps([c.am && 'ΑΜ ' + c.am, c.role].filter(Boolean).join('  ·  ')),
      person: caps(c.last + ' ' + c.first),
    };
  }
  const p = soldierOf(s, who.id);
  const room = p.room != null && roomsOn(s.settings) ? roomLong(s.settings, p.room) : '';
  const place = [unit(p.sub), room].filter(Boolean).join(', ');
  const name = [rankTxt(p) + spec(p.spec), fullName({ ...p, father: '' }), p.father && 'ΤΟΥ ' + p.father];
  return {
    title: 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ ΣΤΡΑΤΙΩΤΗ',
    name: caps(name.filter(Boolean).join(' ')),
    sub: caps([p.asm && 'ΑΣΜ ' + p.asm, place, p.essos && 'ΕΣΣΟ ' + p.essos].filter(Boolean).join('  ·  ')),
    person: caps(p.last + ' ' + p.first),
  };
}

/** The paper for the ticked rows. Private rows come only from `pick.private`, ordinary ones only from `pick.items`. */
export function cardDoc(s: AppState, who: CardWho, pick: CardPick, today: ISODate): CardDoc {
  const secret = who.k === 'p' ? SOLDIER_PRIVATE : CADRE_PRIVATE;
  const has = (id: string) =>
    (secret.includes(id) ? pick.private : pick.items).includes(id) && !pick.closed?.includes(id);
  const sections = sectionsOf(s, who, pick.range, today, pick.closed || []);
  return {
    ...heading(s, who),
    blocks: sections.flatMap((x) => x.blocks(has)),
    signed: sections.some((x) => x.id === 'sig') && has('sig.sig'),
  };
}
