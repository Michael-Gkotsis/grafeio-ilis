// The guest ΕΣΣΟ rows of the app's own ΗΚΑΙ/ΗΚΑΛ form (PD.2c1, Michael 15/12, mockup A27, Q7).
//
// Purpose: `guestRowName` (the label of the row of a hosted series) and `withGuestRows` (the rows and the numbers the
//   writer of the app's form uses: one row under «Στρατιώτες» for each series that has men).
// Does NOT: count anybody (`hkaiCounts` fills `Hkai.guest`), write the paper (main `shared/forms/hkai.ts`), or touch a
//   unit's own form with a «Χάρτης…»: that form keeps the guests inside «Στρατιώτες».
// Owner layer: core/hkai (pure: no fs, no Electron, no React).
// Why: the paper changes ONLY while a guest series is in; without `Hkai.guest` the same objects come back, so every
//   byte of the form stays as it was.
// Covering test: test/pd2c-guest-row.test.ts.
import type { Hkai, HkaiRow } from '../duty/hkaiCount';
import { guestRowName } from '../esso/guestSplit';
import { HK_SOLDIERS_ROW, type HkRows } from '../people/hkRows';

export { guestRowName };

/** `a` minus `b` for each column (never below 0), without the columns that end at 0. */
export function minusRow(a: HkaiRow, b: HkaiRow): HkaiRow {
  const c: Record<string, number> = {};
  for (const [k, v] of Object.entries(a.c)) {
    const n = Math.max(0, v - (b.c[k] || 0));
    if (n) c[k] = n;
  }
  return { n: Math.max(0, a.n - b.n), attached: Math.max(0, a.attached - b.attached), c };
}

/**
 * The rows and the numbers of the app's form with the guest rows: a COPY of `R` with each guest row in `nco` right after
 * «Στρατιώτες» (and in `own`, so the form always gets it), and a COPY of `hk.rank` where «Στρατιώτες» has the guests
 * taken out and each guest row has its own numbers. `hk.guest` missing = the same objects back.
 * @see test/pd2c-guest-row.test.ts
 */
export function withGuestRows(
  R: HkRows,
  hk: Pick<Hkai, 'rank' | 'guest'>,
): { R: HkRows; rank: Record<string, HkaiRow> } {
  // a series with nobody in the strength that day gets no row (the paper skips an own row with 0 men too)
  const names = hk.guest ? Object.keys(hk.guest).filter((k) => hk.guest![k].n > 0) : [];
  const at = R.nco.indexOf(HK_SOLDIERS_ROW);
  if (!hk.guest || !names.length || at < 0) return { R, rank: hk.rank };
  const nco = [...R.nco];
  nco.splice(at + 1, 0, ...names);
  const rank: Record<string, HkaiRow> = { ...hk.rank };
  for (const k of names) rank[k] = hk.guest[k];
  rank[HK_SOLDIERS_ROW] = names.reduce((row, k) => minusRow(row, hk.guest![k]), hk.rank[HK_SOLDIERS_ROW]);
  return { R: { ...R, nco, own: new Set([...R.own, ...names]) }, rank };
}
