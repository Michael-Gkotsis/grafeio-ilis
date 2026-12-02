// Handler: the saved mapping of the unit's own ΗΚΑΙ/ΗΚΑΛ template («Πρότυπο μονάδας»).
//
// Purpose: `handleAdaptTpl` for the command `adaptTpl`: stores the profile of the unit's file (settings.tplProfiles,
//   the same id replaces the old one) and what the user made with «Δημιουργία» (a new ΗΚΑΙ row, a new leave kind with its
//   column). One undo step for all of it.
// Does NOT: read the template or decide the mapping (core/excel-in/tplMap.ts builds the profile) or fill any file.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ported from main (#349–#351, «Μηχανή προσαρμογής»); ΗΚΑΙ rows and leave kinds are written with the same code
//   as the Ρυθμίσεις screen, so what exists already is never written twice.
// Covering test: test/tpl-map.test.ts.
import { HK } from '../../model/unit';
import type { AppState } from '../../model/state';
import { profilesOf, sanitizeProfiles } from '../../model/tplStore';
import type { HkRowDef } from '../../model/lists';
import { hkRowList } from '../../people/hkRows';
import { itemKey, listRows } from '../../people/ranks';
import type { CommandOf, Result } from '../types';
import { handleSetHkRows } from './settings';

type Create = NonNullable<CommandOf<'adaptTpl'>['create']>[number];

/** Adds the ΗΚΑΙ row of a «Δημιουργία»; a row that exists already is skipped (returns the same state). */
function addHkRow(s: AppState, m: Extract<Create, { k: 'hkRow' }>, name: string): AppState {
  if (hkRowList(s.settings.lists).some((x) => itemKey(x) === itemKey(name))) return s;
  const after = m.after && hkRowList(s.settings.lists).includes(m.after) ? { after: m.after } : {};
  const row: HkRowDef = { name, grp: m.grp, ...after, ...(m.ranks?.length ? { ranks: m.ranks } : {}) };
  const rows = [...(s.settings.lists?.hkRows || []), row];
  return handleSetHkRows(s, { t: 'setHkRows', rows, text: 'γραμμή ' + name }).state;
}

/** Adds the leave kind (with its ΗΚΑΙ column) of a «Δημιουργία»; a kind that exists already is skipped. */
function addLeaveKind(s: AppState, m: Extract<Create, { k: 'leaveKind' }>, name: string): AppState {
  if (listRows(s.settings.lists, 'leaveKinds').some((x) => itemKey(x.name) === itemKey(name))) return s;
  const cur = s.settings.lists?.leaveKinds?.add || [];
  const lists = {
    ...(s.settings.lists || {}),
    leaveKinds: { ...(s.settings.lists?.leaveKinds || {}), add: [...cur, { name, col: m.col }] },
  };
  return { ...s, settings: { ...s.settings, lists } };
}

/** Handler of the command `adaptTpl`. Throws when the profile has a wrong shape (the caller shows the error). */
export function handleAdaptTpl(s: AppState, c: CommandOf<'adaptTpl'>): Result {
  let st = s;
  const made: string[] = [];
  for (const m of c.create || []) {
    const name = (m.name || '').trim().replace(/\s+/g, ' ');
    if (!name) continue;
    const next = m.k === 'hkRow' ? addHkRow(st, m, name) : addLeaveKind(st, m, name);
    if (next !== st) made.push((m.k === 'hkRow' ? 'γραμμή «' : 'κατάσταση «') + name + '»');
    st = next;
  }
  const prof = sanitizeProfiles([c.profile])[0];
  if (!prof) throw new Error('Το πρότυπο δεν αποθηκεύεται (λάθος μορφή)');
  const all = profilesOf(st.settings);
  const at = all.findIndex((x) => x.id === prof.id);
  const tplProfiles = at >= 0 ? all.map((x, i) => (i === at ? prof : x)) : [...all, prof];
  return {
    state: { ...st, settings: { ...st.settings, tplProfiles } },
    text: 'Πρότυπο μονάδας: ' + c.text + (made.length ? ' (νέα: ' + made.join(', ') + ')' : ''),
    files: [HK()],
  };
}
