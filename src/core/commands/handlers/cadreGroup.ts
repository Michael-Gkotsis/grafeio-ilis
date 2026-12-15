// Handlers: the members of the groups of the cadre duties (PR 2.18, P-030; PR 2.35).
//
// Purpose: `handleSetCadreGroup` puts exactly the members `cids` in group `gid` (the others who were in it leave it) in ONE
//   command, so the list with tick boxes is one undo and not 5 presses a member; a member who joins MOVES to this group
//   (his other groups go). `handleSetCadreMember` (PR 2.35) adds or takes out ONE member of ONE group and keeps his other
//   groups (one member can be in many groups): the drag and the «×» of Στελέχη › Υπηρεσίες › Ομάδες.
// Does NOT: touch any other option of a member (limit, restrictions stay) or the group definition in the settings.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/cadre and core/model.
// Why: before, a member joined a group only from his own card (`setCadreDutyOf` one by one).
// Covering test: test/pr218-cadre-group.test.ts.
import { cleanPerson, dutyCfgOf, groupsOf, inGroup, withGroups } from '../../cadre/dutyCfg';
import { rankTxt } from '../../people/ranks';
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
    const isIn = inGroup(p, c.gid);
    if (want.has(x.id) === isIn) continue;
    const next = withGroups(p, want.has(x.id) ? [c.gid] : groupsOf(p).filter((id) => id !== c.gid));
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

/** Handler of the command `setCadreMember`: one member joins or leaves one group; his other groups stay. */
export function handleSetCadreMember(s: AppState, c: CommandOf<'setCadreMember'>): Result {
  const g = dutyCfgOf(s.settings).groups.find((x) => x.id === c.gid);
  if (!g) throw new Error('Δεν βρέθηκε η ομάδα (Στελέχη › Υπηρεσίες)');
  const m = s.cadreList.find((x) => x.id === c.cid);
  if (!m) throw new Error('Δεν βρέθηκε το στέλεχος');
  const p = (s.cadreDutyOf || {})[m.id] || {};
  if (inGroup(p, c.gid) === c.on) throw new Error('Δεν υπάρχει αλλαγή');
  const now = groupsOf(p);
  const clean = cleanPerson(withGroups(p, c.on ? [...now, c.gid] : now.filter((id) => id !== c.gid)));
  const rest = { ...(s.cadreDutyOf || {}) };
  if (clean) rest[m.id] = clean;
  else delete rest[m.id];
  return {
    state: { ...s, cadreDutyOf: rest },
    text: rankTxt(m) + ' ' + m.last + (c.on ? ': μπήκε στην ομάδα «' : ': βγήκε από την ομάδα «') + g.name + '»',
    files: [],
  };
}
