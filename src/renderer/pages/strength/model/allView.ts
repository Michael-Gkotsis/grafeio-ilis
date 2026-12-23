// The view «Όλοι» of «Δύναμη» (PA.3): soldiers and cadre side by side, each as groups of names by reason.
// Purpose: `allGroups` (the groups of a column: first 3 names, «+ n ακόμα»), `cadreGroups`, `soldierGroups`,
//   `allLine` (the bottom line «ΗΚΑΙ: 142 + 24 = 166 · …») and `ALL_ROWS`.
// Does NOT: filter (the screen filters first: `filterStrength` for soldiers, `filterMembers` for cadre), count the ΗΚΑΙ
//   or draw anything.
// Owner layer: renderer/pages/strength (pure: no React, no store).
// Why: @decision Michael 15/12 (PA.3, B11): the same search and counters act on both columns. Without a pressed counter
//   only Κωλυόμενοι and Απόντες are listed (Παρόντες are most of the unit and would bury the reasons).
// Covering test: test/pa3-cadre-strength.test.ts.
import type { Cadre, Person } from '../../../../shared/domain';
import type { SvCat } from '../../../../shared/strengthView';
import { HK } from '../../../../shared/unit';
import { memberName, type CadreCounts, type CadreMember, type Reason } from './cadreStrength';
import type { ShownCat } from './view';

/** How many names of a group show before «+ n ακόμα». */
export const ALL_ROWS = 3;

/** One name line of a group: a soldier or a cadre member, what he has and until when. */
export interface NameRow {
  key: string;
  p?: Person;
  c?: Cadre;
  name: string;
  what: string;
  range: string;
}

/** A group of «Όλοι»: the reason, how many people have it, the first names and how many more there are. */
export interface NameGroup {
  key: string;
  label: string;
  n: number;
  rows: NameRow[];
  more: number;
}

const cut = (key: string, label: string, all: NameRow[]): NameGroup => ({
  key,
  label,
  n: all.length,
  rows: all.slice(0, ALL_ROWS),
  more: Math.max(0, all.length - ALL_ROWS),
});

/** Which cards «Όλοι» lists: the pressed counter, else Κωλυόμενοι and Απόντες. */
export const listedCats = (cat: SvCat | ''): SvCat[] => (cat ? [cat] : ['kol', 'away']);

/** The groups of the soldiers' column: the groups of `strengthView` of the listed cards, cut to the first names. */
export function soldierGroups(shown: ShownCat[], cat: SvCat | ''): NameGroup[] {
  const want = listedCats(cat);
  return shown
    .filter((g) => want.includes(g.cat))
    .flatMap((g) =>
      g.groups.map((x) =>
        cut(
          g.cat + ':' + x.key,
          x.label,
          x.rows.map((r) => ({
            key: String(r.p.id),
            p: r.p,
            name: r.p.last + ' ' + r.p.first,
            what: r.what,
            range: r.range,
          })),
        ),
      ),
    );
}

/** The groups of the cadre column: one per reason, absent first; with `cat` present one group «Παρόντες». */
export function cadreGroups(ms: CadreMember[], cat: SvCat | ''): NameGroup[] {
  const row = (m: CadreMember): NameRow => ({
    key: m.c.id,
    c: m.c,
    name: memberName(m.c),
    what: m.reason,
    range: m.range,
  });
  if (cat === 'present') {
    const here = ms.filter((m) => m.kind === 'present' || m.kind === 'ey');
    return here.length ? [cut('present', 'Παρόντες', here.map(row))] : [];
  }
  const kinds = cat === 'kol' ? ['kol'] : cat === 'away' ? ['away'] : ['away', 'kol'];
  return kinds.flatMap((k) => {
    const mine = ms.filter((m) => m.kind === k);
    const reasons = [...new Set(mine.map((m) => m.reason))];
    return reasons.map((r) => cut(k + ':' + r, r, mine.filter((m) => m.reason === r).map(row)));
  });
}

/** The numbers of the soldiers' column (the ones of `strengthView`). */
export interface SoldierCounts {
  total: number;
  present: number;
  kol: number;
  absent: number;
}

/**
 * The line under «Όλοι»: «ΗΚΑΙ: 142 + 24 = 166 · Παρόντες 134 · Κωλυόμενοι 7 · Απόντες 25 · ίδια με τη Δύναμη ✓».
 * @param hkaiTotal the total of the full ΗΚΑΙ count, null while it is not made yet (no verdict is written then)
 * @param hkai false = ΗΚΑΙ is closed: the sum alone, without its name and without the verdict
 */
export function allLine(
  sold: SoldierCounts,
  cadre: CadreCounts,
  hkaiTotal: number | null,
  hkai = true,
): { text: string; ok: boolean | null } {
  const total = sold.total + cadre.total;
  const text =
    (hkai ? HK() + ': ' : '') +
    sold.total +
    ' + ' +
    cadre.total +
    ' = ' +
    total +
    ' · Παρόντες ' +
    (sold.present + cadre.present) +
    ' · Κωλυόμενοι ' +
    (sold.kol + cadre.kol) +
    ' · Απόντες ' +
    (sold.absent + cadre.away);
  if (!hkai || hkaiTotal == null) return { text, ok: null };
  const ok = hkaiTotal === total;
  return { text: text + (ok ? ' · ίδια με τη Δύναμη ✓' : ' · η ' + HK() + ' έχει ' + hkaiTotal + ' ≠'), ok };
}

/** A reason with its share of the biggest one, for the small bars (0–100). */
export const barWidth = (r: Reason, all: Reason[]): number =>
  Math.round((r.n / Math.max(1, ...all.map((x) => x.n))) * 100);
