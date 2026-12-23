// The penalty of a στέλεχος in the «Κατάσταση» dialog: the draft, the kinds it offers and what is stored.
//
// Purpose: `punDraftOf`, `cadrePunKinds`, `punOfDraft` (only the filled fields; nothing filled = no `pun`).
// Does NOT: draw (ui/CadrePunFields.tsx) or write the paper (core/hkai/hkaiCadreChanges.ts).
// Owner layer: renderer/features/cadre-edit (pure).
// Why: ΠΔ 48/2022, άρθρο 42: a στέλεχος gets Επίπληξη, Περιορισμός, Κράτηση or Φυλάκιση; the days are from–to.
// @decision Michael 23/12 (ΦΕΚ proposals 6 and 11)
// Covering test: test/cadre-pun.test.ts.
import type { CadrePun } from '../../../../core/model/cadreRecord';
import { punKindsOf } from '../../../../core/people/reprimand';
import { itemKey, type UserLists } from '../../../../shared/ranks';

/** All fields present; '' = not filled. `on` is kept from the saved record. */
export interface PunDraft {
  kind: string;
  by: string;
  lvl: string;
  reason: string;
  on: string;
}

export const punDraftOf = (p?: CadrePun): PunDraft => ({
  kind: p?.kind || '',
  by: p?.by || '',
  lvl: p?.lvl || '',
  reason: p?.reason || '',
  on: p?.on || '',
});

const ORDER = ['Επίπληξη', 'Περιορισμός', 'Κράτηση', 'Φυλάκιση'];
const SOLDIERS_ONLY = itemKey('Στέρηση εξόδου');

/** The kinds to pick: the four of the law first, then the user's own; a saved one stays even if it is hidden now. */
export function cadrePunKinds(lists: UserLists | undefined, current: string): string[] {
  const rank = (n: string) => (ORDER.includes(n) ? ORDER.indexOf(n) : ORDER.length);
  const kinds = punKindsOf(lists)
    .filter((n) => itemKey(n) !== SOLDIERS_ONLY)
    .sort((a, b) => rank(a) - rank(b));
  return current && !kinds.includes(current) ? [...kinds, current] : kinds;
}

/** What `addCadreAbs` gets, or undefined when nothing is filled. */
export function punOfDraft(d: PunDraft): CadrePun | undefined {
  const out: CadrePun = {};
  for (const k of ['kind', 'by', 'lvl', 'reason', 'on'] as const) if (d[k].trim()) out[k] = d[k].trim();
  return Object.keys(out).some((k) => k !== 'on') ? out : undefined;
}
