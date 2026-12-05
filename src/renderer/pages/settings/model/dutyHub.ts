// Pure texts of the hub «Ρυθμίσεις › Υπηρεσίες»: the 7 rows and what is set now in each (UX v2 plan section 9).
// Purpose: `HUB_ROWS` (what each row opens) and `hubNow` (the «Τώρα: …» sentence of a row, from the state).
// Does NOT: render anything, navigate or write a setting (ui/sections/DutyHub.tsx does the first two; nothing writes).
// Owner layer: renderer/pages/settings. Why: rule R12, each setting shows its value; testable without a render.
// Covering test: test/ux-duty-hub.test.ts.
import { DEFAULT_HK_TIME } from '../../../../shared/rules';
import { dutyCfgOf } from '../../../../shared/cadreDuty';
import { blocksOf, type AppState } from '../../../../shared/domain';
import { postsWord, shownPosts } from './blocksView';

/** Where a row goes: a part of this screen (`tab` and `dsub`), or a dialog of «Υπηρεσίες» (`gopen`). */
export type HubGo = { tab: string; dsub?: string } | { view: 'guard'; gopen: string };

/** One row of the hub. */
export interface HubRow {
  key: string;
  title: string;
  text: string;
  go: HubGo;
}

/** The seven rows, in the order of the plan. */
export const HUB_ROWS: HubRow[] = [
  {
    key: 'blocks',
    title: 'Οι υπηρεσίες της μονάδας',
    text: 'Ποιες υπηρεσίες υπάρχουν, πόσες θέσεις έχουν, ώρες, όπλο και κωδικοί.',
    go: { tab: 'duty', dsub: 'blocks' },
  },
  {
    key: 'rules',
    title: 'Κανόνες υπηρεσιών',
    text: 'Ανάπαυση, όριο υπηρεσιών και πώς διαλέγει η εφαρμογή ποιος μπαίνει.',
    go: { view: 'guard', gopen: 'rules' },
  },
  {
    key: 'hours',
    title: 'Ώρες',
    text: 'Ο κύκλος των υπηρεσιών, η ώρα της ΗΚΑΙ, οι ώρες εξόδου και πότε βγαίνει το όπλο.',
    go: { view: 'guard', gopen: 'hours' },
  },
  {
    key: 'si',
    title: 'Ποιος μπαίνει πού: Σ.Ι.',
    text: 'Ποιες υπηρεσίες δεν κάνει όποιος έχει Σ.Ι.',
    go: { tab: 'duty', dsub: 'si' },
  },
  {
    key: 'stat',
    title: 'Ποιος μπαίνει πού: ιατρικά και ποινές',
    text: 'Ποιες υπηρεσίες δεν κάνει όποιος έχει κάποια κατάσταση, ιατρικό ή ποινή.',
    go: { tab: 'duty', dsub: 'stat' },
  },
  {
    key: 'hol',
    title: 'Αργίες',
    text: 'Οι επίσημες αργίες και οι δικές σας.',
    go: { tab: 'duty', dsub: 'hol' },
  },
  {
    key: 'cadre',
    title: 'Υπηρεσίες στελεχών',
    text: 'Ομάδες και υπηρεσίες των στελεχών και τα όριά τους.',
    go: { tab: 'cadreDuty' },
  },
];

const cellCount = (c?: Record<string, Record<string, unknown>>): number =>
  Object.values(c || {}).reduce((n, row) => n + Object.keys(row).length, 0);

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/**
 * The value of a row now, in one short sentence.
 * @param key - a `HubRow.key`
 * @returns `''` when the row has nothing to say (the page shows no «Τώρα:»)
 */
export function hubNow(key: string, state: Pick<AppState, 'settings' | 'rules'>): string {
  const st = state.settings;
  const r = state.rules;
  if (key === 'blocks') {
    const on = blocksOf(st).filter((b) => !b.hidden);
    const posts = on.reduce((n, b) => n + shownPosts(b).length, 0);
    return `${plural(on.length, 'υπηρεσία', 'υπηρεσίες')} · ${posts} ${postsWord(posts)}`;
  }
  if (key === 'rules') {
    const rest = plural(r.restDays, 'μέρα ανάπαυση', 'μέρες ανάπαυση');
    const max = r.dutyMax ? `όριο ${r.dutyMax} ${r.dutyMaxPer === 'month' ? 'τον μήνα' : 'συνολικά'}` : 'χωρίς όριο';
    return `${rest} · ${max}`;
  }
  if (key === 'hours') return `ΗΚΑΙ στις ${r.hkTime || DEFAULT_HK_TIME}`;
  if (key === 'si') return plural(cellCount(st.lists?.si?.cells), 'αλλαγή', 'αλλαγές') + ' από την προεπιλογή';
  if (key === 'stat') return plural(cellCount(st.lists?.stat?.cells), 'αλλαγή', 'αλλαγές') + ' από την προεπιλογή';
  if (key === 'hol') {
    const own = Object.keys(st.holidays || {}).length;
    return own ? plural(own, 'δική σας αργία', 'δικές σας αργίες') : 'μόνο οι επίσημες';
  }
  if (key === 'cadre') {
    const groups = dutyCfgOf(st).groups;
    return `${plural(groups.length, 'ομάδα', 'ομάδες')} · ${groups.reduce((n, g) => n + g.services.length, 0)} υπηρεσίες`;
  }
  return '';
}
