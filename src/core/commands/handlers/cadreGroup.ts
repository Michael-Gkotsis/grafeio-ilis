// Handler: the members of one group of the cadre duties, set from one list (PR 2.18, P-030).
//
// Purpose: `handleSetCadreGroup` puts exactly the members `cids` in group `gid` (the others who were in it leave it) in ONE
//   command, so the list with tick boxes in «Ρυθμίσεις › Υπηρεσίες στελεχών» is one undo and not 5 presses a member.
// Does NOT: touch any other option of a member (limit, restrictions stay) or the group definition in the settings.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/cadre and core/model.
// Why: before, a member joined a group only from his own card (`setCadreDutyOf` one by one).
// Covering test: test/pr218-cadre-group.test.ts.
import { cleanPerson, dutyCfgOf } from '../../cadre/dutyCfg';
import type { AppState } from '../../model/state';
import type { CommandOf, Result } from '../types';

/** Handler of the command `setCadreGroup`: the group `gid` has exactly the members `cids` after it. */
export function handleSetCadreGroup(s: AppState, c: CommandOf<'setCadreGroup'>): Result {
  const g = dutyCfgOf(s.settings).groups.find((x) => x.id === c.gid);
  if (!g) throw new Error('Δεν βρέθηκε η ομάδα (Ρυθμίσεις › Υπηρεσίες στελεχών)');
  const want = new Set(c.cids);
  const known = new Set(s.cadreList.map((x) => x.id));
  if ([...want].some((id) => !known.has(id))) throw new Error('Δεν βρέθηκε το στέλεχος');
  const before = s.cadreDutyOf || {};
  const rest = { ...before };
  let joined = 0;
  let left = 0;
  for (const x of s.cadreList) {
    const p = before[x.id] || {};
    const isIn = p.group === c.gid;
    if (want.has(x.id) === isIn) continue;
    const next = want.has(x.id) ? { ...p, group: c.gid } : { ...p, group: undefined };
    const clean = cleanPerson(next);
    if (clean) rest[x.id] = clean;
    else delete rest[x.id];
    if (want.has(x.id)) joined++;
    else left++;
  }
  if (!joined && !left) throw new Error('Δεν υπάρχει αλλαγή');
  return {
    state: { ...s, cadreDutyOf: rest },
    text:
      'Ομάδα «' +
      g.name +
      '»: ' +
      [joined ? 'μπήκαν ' + joined : '', left ? 'βγήκαν ' + left : ''].filter(Boolean).join(', '),
    files: [],
  };
}
