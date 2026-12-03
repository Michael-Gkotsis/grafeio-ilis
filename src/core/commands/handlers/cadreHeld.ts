// Held items of a cadre member: the warning when he leaves the strength and the refusal to delete him.
//
// Purpose: `savedTail` (the end of the «Άλλαξαν τα στοιχεία στελέχους» text: the monthly limit and the held items) and
//   `heldDeleteError` (why a cadre member with held items or a vehicle he drives cannot be deleted).
// Does NOT: change the state or release an item: the office releases items from «Οπλισμός» or the register.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/assets and core/model.
// Why: ported from main (#401). Held items do not return by themselves (as with a soldier): without the warning they
//   stay on an unknown cadre member and his main weapon would leave the register.
// Covering test: test/elegxos-2611-p2-mitroo.test.ts.
import { heldBy, itemsTxt, registry, sameHolder } from '../../assets/assets';
import type { Cadre } from '../../model/cadreRecord';
import type { AppState } from '../../model/state';
import { rankTxt } from '../../people/ranks';

/**
 * The end of the text of `saveCadre`: ` (υπηρεσίες N τον μήνα)` and, when he just left the strength with items on him,
 * the warning with the items.
 * @param old the cadre member before the change (`undefined` for a new one)
 */
export function savedTail(s: AppState, old: Cadre | undefined, x: Cadre): string {
  const held = old?.active && !x.active ? heldBy(registry(s), { k: 'cadre', cid: x.id }) : [];
  return (
    (x.monthMax ? ' (υπηρεσίες ' + x.monthMax + ' τον μήνα)' : '') +
    (held.length
      ? ' · ΠΡΟΣΟΧΗ: χρεωμένα ' +
        itemsTxt(held) +
        '. Δεν παραδίδονται μόνα τους: ξεχρέωσέ τα από τον Οπλισμό ή το Μητρώο'
      : '')
  );
}

/** The refusal text when `x` holds items or drives a vehicle (they would stay on an unknown cadre member), else `null`. */
export function heldDeleteError(s: AppState, x: Cadre): string | null {
  const h = { k: 'cadre', cid: x.id } as const;
  const rows = registry(s);
  const held = heldBy(rows, h);
  const drives = rows.filter((r) => !r.a.gone && r.a.driver && sameHolder(r.a.driver, h));
  if (!held.length && !drives.length) return null;
  return (
    'Ο ' +
    rankTxt(x) +
    ' ' +
    x.last +
    ' έχει ' +
    [held.length && 'χρεωμένα: ' + itemsTxt(held), drives.length && 'οδηγός σε: ' + itemsTxt(drives)]
      .filter(Boolean)
      .join(' · ') +
    ". Ξεχρέωσέ τα από τον Οπλισμό ή το Μητρώο, ή βάλ' τον «εκτός δύναμης» από τα «Στοιχεία»."
  );
}
