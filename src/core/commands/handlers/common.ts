// Handler: `takeCommon` (L3.5b): the common holidays, lists, duty rules and own fields of the office above, merged here.
//
// Purpose: `handleCommon` merges the payload into `settings` (holidays, lists), `rules` and `ownFields`; one result, one undo. The
//   history line (also what the office above reads after its dry run) names the fields left out, with the reason.
// Does NOT: send anything, run only as a menu command (it rides inside an order, `takeOrders`) or touch rooms, signers or forms.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the merge rules are in core/org/common.ts (the company keeps its own, the higher office wins on the same key).
// Covering test: test/levels-common.test.ts.
import { commonApply, commonChanges, commonParts, PART_NAMES, type CommonPayload } from '../../org/common';
import type { AppState } from '../../model/state';
import { takeFields, threeOf, type FieldsTaken } from '../../people/ownTake';
import type { CommandOf, Result } from '../types';

/** What of the sent fields did not go in as sent, or ''. */
function fieldNotes(taken: FieldsTaken | undefined): string {
  const left = (taken?.left ?? []).map((l) => `«${l.name}» (${l.why})`);
  const kept = (taken?.kept ?? []).map((n) => `«${n}»`);
  return [
    left.length ? 'δεν μπήκαν: ' + threeOf(left) : '',
    kept.length ? 'δεν άλλαξε το είδος, γιατί έχει τιμές: ' + threeOf(kept) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

const capital = (t: string): string => t.charAt(0).toLocaleUpperCase('el') + t.slice(1);

/** Handler of `takeCommon`. */
export function handleCommon(s: AppState, c: CommandOf<'takeCommon'>): Result {
  const { t: _t, fromName, ...payload } = c;
  const p: CommonPayload = payload;
  let parts = commonParts(p);
  if (!parts.length) throw new Error('Δεν ήρθαν κοινές ρυθμίσεις.');
  const taken = p.fields?.length ? takeFields(s.ownFields ?? [], p.fields, s) : undefined;
  const notes = fieldNotes(taken);
  if (!commonChanges(s, p)) throw new Error(notes ? capital(notes) : 'Οι κοινές ρυθμίσεις είναι ήδη ίδιες.');
  const next = commonApply(s, p);
  if (next.ownFields === s.ownFields) parts = parts.filter((x) => x !== 'fields');
  const names = parts.map((x) => PART_NAMES[x]).join(', ');
  return {
    state: {
      ...s,
      settings: next.settings,
      rules: next.rules,
      ...(next.ownFields !== s.ownFields && { ownFields: next.ownFields }),
    },
    text: `Κοινές ρυθμίσεις από ${fromName || 'το γραφείο από πάνω'}: ${names}${notes && ' · ' + notes}`,
    files: [],
  };
}
