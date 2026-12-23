// The sections «Στοιχεία», «Προσωπικά στοιχεία» and «Σημειώσεις» of a cadre member's card.
//
// Purpose: `cadreInfo`, `cadrePrivate`, `cadreNotes`.
// Does NOT: decide what is ticked.
// Owner layer: core/card (pure).
// Why: every value is the one the card of the screen shows (groups and the month limit of the app).
// Covering test: test/person-card-core.test.ts.
import { dutyCfgOf, inGroup, personOf } from '../cadre/dutyCfg';
import { limitShort } from '../cadre/whoCadre';
import type { ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { kvSection, privateSection, type Field } from './sections';
import { generalNotes, heldTexts, ownFieldRows } from './soldierInfo';
import { caps } from './text';
import type { SectionDef } from './types';

/** «Στοιχεία». */
export function cadreInfo(s: AppState, c: Cadre, today: ISODate): SectionDef | null {
  const held = heldTexts(s, { cid: c.id }, [c.wtype, c.weapon].filter(Boolean).join(' '));
  const dp = personOf(s, c.id);
  const groups = dutyCfgOf(s.settings)
    .groups.filter((g) => inGroup(dp, g.id))
    .map((g) => caps(g.name));
  const limited = c.active && (groups.length > 0 || dp.limit != null || !!c.monthMax);
  const f = (id: string, label: string, head: string, value: string): Field => ({
    id: 'info.' + id,
    label,
    head,
    value,
  });
  return kvSection('info', 'Στοιχεία', 'ΣΤΟΙΧΕΙΑ', [
    f('origin', 'Προέλευση', 'ΠΡΟΕΛΕΥΣΗ', caps(c.origin)),
    f('phone', 'Τηλέφωνο', 'ΤΗΛΕΦΩΝΟ', caps(c.phone)),
    f('eid', 'Ειδικότητα', 'ΕΙΔΙΚΟΤΗΤΑ', caps(c.eid)),
    f('weapon', 'Όπλο', 'ΟΠΛΟ', held.weapon),
    f('material', 'Υλικό', 'ΥΛΙΚΟ', held.material),
    f('vehicle', 'Όχημα', 'ΟΧΗΜΑ', held.vehicle),
    f('group', 'Ομάδα', 'ΟΜΑΔΑ', groups.join(', ')),
    f('limit', 'Όριο τον μήνα', 'ΟΡΙΟ ΤΟΝ ΜΗΝΑ', limited ? limitShort(s, c, today).text + ' ΥΠΗΡΕΣΙΕΣ' : ''),
    f('si', 'Σ.Ι.', 'Σ.Ι.', caps(c.si)),
    ...ownFieldRows(s, 'c', 'c:' + c.id),
  ]);
}

/** «Προσωπικά στοιχεία»: every row is private. */
export function cadrePrivate(c: Cadre): SectionDef {
  const f = (id: string, label: string, head: string, value: string) => ({ id: 'priv.' + id, label, head, value });
  return privateSection('priv', 'Προσωπικά στοιχεία', 'ΠΡΟΣΩΠΙΚΑ ΣΤΟΙΧΕΙΑ', [
    f('amka', 'ΑΜΚΑ', 'ΑΜΚΑ', caps(c.amka)),
    f('afm', 'ΑΦΜ', 'ΑΦΜ', caps(c.afm)),
    f('iban', 'IBAN', 'IBAN', caps(c.iban)),
    f('religion', 'Θρήσκευμα', 'ΘΡΗΣΚΕΥΜΑ', caps(c.religion)),
  ]);
}

/** «Σημειώσεις» (private). */
export function cadreNotes(s: AppState, c: Cadre, range: [ISODate, ISODate]): SectionDef {
  const general = generalNotes(s, { cid: c.id }, '', range);
  return {
    id: 'notes',
    label: 'Σημειώσεις',
    items: [],
    private: [{ id: 'notes.notes', label: 'Σημειώσεις', empty: general.empty, count: general.count }],
    blocks: (has) => (has('notes.notes') && !general.empty ? general.blocks() : []),
  };
}
