// The rows, cells and words of Στελέχη › Υπηρεσίες στελεχών › «Ποιος κάνει τι» (PA.5, Michael 15/12, mockup B12). Pure.
//
// Purpose: `whoTable` makes the sections (one per group, members × services) with the cell of each service, the
//   measure texts, the days and the limit; `whoFindOf` reads the route params `cwq`, `cwg`, `cwm`; `cellWord`, `cellTip`,
//   `flipTo`, `daysAfter`, `sectionTitle` and `WHO_NOTE` are the words and the small rules the screen uses.
// Does NOT: read the store, run a command or draw (useCadreWho.ts and ui/CadreWho*.tsx do). The rules of a cell are in
//   core/cadre/whoCadre.ts (the same as the eligibility).
// Owner layer: renderer/pages/cadre (model). Why: every text and every filter is pure and has a test.
// @decision Michael 15/12: a member in many groups shows in each of them (`inGroup`, never `group` / `more` alone); the filters
//   are route params (kept while the app is open, nothing saved) and cut only the rows drawn.
// Covering test: test/pa5-who-view.test.ts.
import { orderedCadre, cadreSearch } from '../../../../core/cadre/cadre';
import { dutyCfgOf, personOf, live } from '../../../../core/cadre/dutyCfg';
import { inGroup } from '../../../../core/cadre/groupsOf';
import {
  limitShort,
  memberChips,
  serviceCell,
  type MemberChip,
  type ServiceCell,
} from '../../../../core/cadre/whoCadre';
import type { ISODate } from '../../../../core/lib/dates';
import type { Cadre, CadreService } from '../../../../core/model/cadreRecord';
import type { AppState } from '../../../../core/model/state';

/** The search and the two filters; '' / false = off. */
export interface WhoFind {
  q: string;
  /** A duty group id; '' = all. */
  grp: string;
  /** «Μόνο με μέτρα»: only members who have a measure today or later. */
  only: boolean;
}

/** One member row. `days` = the weekdays he does NOT want (0 = Sunday); `none` = «Καμία» is on today. */
export interface WhoMember {
  c: Cadre;
  none: boolean;
  chips: MemberChip[];
  cells: ServiceCell[];
  limit: string;
  ownLimit: boolean;
  days: number[];
}

/** One group: its name, its name and its rows (after the filters) and the rows. */
export interface WhoSection {
  id: string;
  name: string;
  members: WhoMember[];
}

/** The whole table: the columns (services of every group, in the order of the groups) and the sections. */
export interface WhoTable {
  services: CadreService[];
  sections: WhoSection[];
  /** Members of all groups before the filters (for the empty-table words). */
  total: number;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** The filters from the route params; a wrong value is the same as no value. */
export const whoFindOf = (params: Record<string, unknown>): WhoFind => ({
  q: str(params.cwq),
  grp: str(params.cwg),
  only: params.cwm === '1' || params.cwm === 1 || params.cwm === true,
});

/** Is any filter on? */
export const whoFindOn = (f: WhoFind): boolean => !!(f.q.trim() || f.grp || f.only);

/** The band over the rows of a group: «Αξιωματικοί υπηρεσίας · 4». */
export const sectionTitle = (s: WhoSection): string => s.name + ' · ' + s.members.length;

/** The footer note under the table. */
export const WHO_NOTE =
  'Πάτα ένα κελί: Ναι / Όχι. Ένα κελί «μέτρο» (όχι, λόγω μέτρου) αλλάζει μόνο από το μέτρο: πάτα το για να το ανοίξεις. «—» = δεν είναι σε αυτή την ομάδα.';

/** The word of a cell. */
export const cellWord = (c: ServiceCell): string =>
  c.kind === 'none'
    ? '—'
    : c.kind === 'measure'
      ? 'μέτρο'
      : c.kind === 'si'
        ? 'Σ.Ι.'
        : c.kind === 'side'
          ? 'Αξκοί'
          : c.kind === 'need'
          ? 'δεν έχει'
          : c.kind === 'no'
            ? 'Όχι'
            : 'Ναι';

/** The tip of a cell: the reason of a measure, what a press does for the others, nothing for «—». */
export const cellTip = (c: ServiceCell, canWrite: boolean): string | undefined =>
  c.kind === 'measure'
    ? c.text + ' · πάτα για να το ανοίξεις'
    : c.kind === 'si' || c.kind === 'need' || c.kind === 'side'
      ? c.text
      : c.kind === 'none'
        ? 'Δεν είναι σε ομάδα με αυτή την υπηρεσία'
        : canWrite
          ? c.kind === 'yes'
            ? 'Πάτα για να μη την κάνει ποτέ'
            : 'Πάτα για να την κάνει ξανά'
          : undefined;

/** What a press on a «Ναι» / «Όχι» cell writes: `on` = he does NOT do it after the press; null for a cell that is not flipped here. */
export const flipTo = (c: ServiceCell): boolean | null => (c.kind === 'yes' ? true : c.kind === 'no' ? false : null);

/** The weekdays he does not want after a press on `day`; empty = the measure is taken off. */
export const daysAfter = (days: number[], day: number): number[] =>
  days.includes(day) ? days.filter((x) => x !== day) : [...days, day];

/**
 * The table for today. Members are the active cadre in the order of the hierarchy; a section is a duty group with at least one
 * member left after the filters. The cell of a member is made once, even when he is in many groups.
 * @param s - the state
 * @param today - ISODate, local app time
 */
export function whoTable(s: AppState, today: ISODate, f: WhoFind): WhoTable {
  const cfg = dutyCfgOf(s.settings);
  const groups = f.grp ? cfg.groups.filter((g) => g.id === f.grp) : cfg.groups;
  const services = cfg.groups.flatMap((g) => g.services);
  const people = orderedCadre(s.cadreList || []).filter((c) => c.active);
  const chips = memberChips(s, today);
  const made = new Map<string, WhoMember>();
  const memberOf = (c: Cadre): WhoMember => {
    let m = made.get(c.id);
    if (!m) {
      const p = personOf(s, c.id);
      const lim = limitShort(s, c, today);
      m = {
        c,
        none: !!p.none && live(p.none, today),
        chips: chips.get(c.id) || [],
        cells: services.map((v) => serviceCell(s, c, v, today)),
        limit: lim.text,
        ownLimit: lim.own,
        days: [...(p.noDow || [])],
      };
      made.set(c.id, m);
    }
    return m;
  };
  const keep = (c: Cadre) =>
    (!f.q.trim() || cadreSearch(c, f.q, s.ownFields)) && (!f.only || (chips.get(c.id)?.length ?? 0) > 0);
  const sections = groups
    .map(
      (g): WhoSection => ({
        id: g.id,
        name: g.name,
        members: people.filter((c) => inGroup(personOf(s, c.id), g.id) && keep(c)).map(memberOf),
      }),
    )
    .filter((x) => x.members.length > 0);
  const total = people.filter((c) => cfg.groups.some((g) => inGroup(personOf(s, c.id), g.id))).length;
  return { services, sections, total };
}
