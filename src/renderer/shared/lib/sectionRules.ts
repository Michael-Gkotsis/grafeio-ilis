// Which sections of «Ρυθμίσεις», which papers and which Excel kinds belong to an open function.
//
// Purpose: `settingShown` (a section of «Ρυθμίσεις»), `roomsShown`, `paperShown` (a paper the app makes, by its signature
//   form, file id or template key) and `kindShown` (a kind of «Αρχεία Excel»).
// Does NOT: change a stored value or an output (a hidden paper keeps its header, signatures and file name); draw anything.
// Owner layer: renderer/shared/lib. Why: the settings screen, its search, Ctrl+K, the guide and the duty setup must give the
//   same answer, so the rule is in one place (@decision Michael 23/12, «κλειστές λειτουργίες»).
// Covering test: test/closed-settings-screen.test.ts, test/shown.test.ts.
import type { ListKind } from '../../../core/model/bindings';
import type { Settings } from '../../../core/model/settings';
import { fnShown, screenShown, sideShown, tabShown, type Fn, type Side } from './functions';

type Hide = Pick<Settings, 'hide'>;
/** A function, with the side of the people it is about when it is on a mixed screen. */
type Need = Fn | { fn: Fn; side: Side };

const has = (st: Hide, need: Need): boolean =>
  typeof need === 'string' ? fnShown(st, need) : fnShown(st, need.fn, need.side);

const REC_SOLDIERS = (tab: string): Need => ({ fn: 'records.' + tab, side: 'p' });

/** The rooms serve the soldiers, the duties, the exits and the weapons. */
export const roomsShown = (st: Hide): boolean =>
  sideShown(st, 'p') || ['guard', 'outs', 'weapons'].some((f) => fnShown(st, f));

const SECTION: Record<string, (st: Hide) => boolean> = {
  rooms: roomsShown,
  esso: (st) => sideShown(st, 'p'),
  import: (st) => sideShown(st, 'p'),
  duty: (st) => fnShown(st, 'guard'),
  cadreDuty: (st) => fnShown(st, 'cadre.duty'),
  hkrows: (st) => fnShown(st, 'outs') || fnShown(st, 'hkai'),
  assets: (st) => fnShown(st, 'weapons.mitroo') || fnShown(st, 'weapons.yliko') || fnShown(st, 'vehicles'),
};

/**
 * Settings sections that serve only closed functions hide with them. «Λίστες» always shows: origins, specialties and
 * religions belong to every set-up.
 * @param key - section key of «Ρυθμίσεις» (an unknown one always shows)
 */
export const settingShown = (st: Hide, key: string): boolean => SECTION[key]?.(st) ?? true;

/**
 * Paper → the functions that make it (any of them): `SigForm`, `FileId` and template keys. A key that is not listed
 * (`unitSum`) is made with every set-up.
 */
const PAPER: Record<string, Need[]> = {
  froura: ['guard'],
  frouraSpen: ['guard'],
  frouraPsk: ['guard'],
  check: ['guard'],
  dutyTotals: ['guard'],
  dutySoldiers: ['guard'],
  dutyCadre: ['cadre.duty'],
  outs: ['outs'],
  hkai: ['hkai'],
  hd: ['hd'],
  weapons: ['weapons'],
  assets: ['weapons'],
  vehicles: ['vehicles'],
  cadre: ['cadre'],
  cadreLeave: ['cadre'],
  cadrePlan: ['cadre.plan'],
  cadreDuty: ['cadre.duty'],
  roster: ['people'],
  lists: ['people'],
  imer: ['people.imer'],
  monthCal: ['people.cal'],
  personCard: ['people', 'cadre'],
  roomPlans: ['people', 'cadre'],
  weaponPlans: ['weapons'],
  campPlan: ['guard.camp'],
  reports: ['reports'],
  report: ['reports'],
};

/** The paper is made by an open function. */
export const paperShown = (st: Hide, key: string): boolean => PAPER[key]?.some((n) => has(st, n)) ?? true;

const KIND_NEEDS: Record<ListKind, Need[]> = {
  people: ['people'],
  punish: [REC_SOLDIERS('pun')],
  medical: [REC_SOLDIERS('med')],
  hospital: [REC_SOLDIERS('med')],
  step: [REC_SOLDIERS('med')],
  leave: [REC_SOLDIERS('leave')],
  dn: ['outs'],
  posts: ['people', 'guard'],
  outside: ['people'],
  caps: ['guard'],
  duties: ['guard'],
  cadres: ['cadre'],
  cadreAbs: ['cadre'],
};

/** A kind of «Αρχεία Excel» is listed. A linked file of a hidden kind is read and written as before. */
export const kindShown = (st: Hide, kind: ListKind): boolean => KIND_NEEDS[kind].some((n) => has(st, n));

/** The route param that holds the tab of a screen with tabs (the tab ids of shown.ts). */
const TAB_PARAM: Record<string, string> = {
  people: 'ptab',
  cadre: 'cview',
  guard: 'gopen',
  records: 'stTab',
  weapons: 'wtab',
};

/** A link to a place of another screen leads somewhere: the screen shows, and its tab when the route names one. */
export function placeShown(st: Hide, view: string, params?: Record<string, string>): boolean {
  const tab = params?.[TAB_PARAM[view] ?? ''];
  return screenShown(st, view) && (!tab || tabShown(st, view, tab));
}
