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
import { blocksOf } from '../../model/settingsAccess';
import { HK } from '../../model/unit';
import type { AppState } from '../../model/state';
import { profilesOf, sanitizeProfiles } from '../../model/tplStore';
import type { HkRowDef } from '../../model/lists';
import { hkRowList } from '../../people/hkRows';
import { itemKey, listRows } from '../../people/ranks';
import type { CommandOf, Ctx, Result } from '../types';
import { handleAddBlock } from './phases';
import { handleSetHkRows } from './settings';
import { addAssetCat, addAssetType, addPlaceWord, type Made } from './adaptAssets';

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

/** Adds the Λόχος / Ίλα of a roster of another unit to the list of Ρυθμίσεις; one that exists already is skipped. */
function addSubUnit(s: AppState, name: string): AppState {
  if (listRows(s.settings.lists, 'subUnits').some((x) => itemKey(x.name) === itemKey(name))) return s;
  const u = s.settings.lists?.subUnits || {};
  const lists = { ...(s.settings.lists || {}), subUnits: { ...u, add: [...(u.add || []), { name }] } };
  return { ...s, settings: { ...s.settings, lists } };
}

/** Adds the new service of a duty check: as from Ρυθμίσεις (its own column in the capabilities), inactive so that it does not enter the programme by itself. */
function addService(s: AppState, name: string, ctx: Ctx): AppState {
  const ph = s.settings.phase;
  if (blocksOf(s.settings, ph).some((b) => itemKey(b.name) === itemKey(name))) return s;
  return handleAddBlock(
    s,
    { t: 'addBlock', phase: ph, name, kind: 'other', armed: false, n: 1, per: 1, hrs: '', off: true },
    ctx,
  ).state;
}

/** The service list of a unit file («blk:@new:name») gets the id of the block that was just made; a service that was not made is ignored. */
function withNewBlocks(s: AppState, profile: CommandOf<'adaptTpl'>['profile']): CommandOf<'adaptTpl'>['profile'] {
  if (!profile.lst?.posts) return profile;
  const posts = Object.fromEntries(
    Object.entries(profile.lst.posts).map(([key, v]) => {
      if (!v.startsWith('blk:@new:')) return [key, v];
      const b = blocksOf(s.settings, s.settings.phase).find((x) => itemKey(x.name) === itemKey(v.slice(9)));
      return [key, b ? 'blk:' + b.id : 'ignore'];
    }),
  );
  return { ...profile, lst: { ...profile.lst, posts } };
}

/** The post of a new service goes into the profile in place of «@new:name»; if the service was not made, the code is ignored. */
function withNewPosts(s: AppState, profile: CommandOf<'adaptTpl'>['profile']): CommandOf<'adaptTpl'>['profile'] {
  if (!profile.duty) return profile;
  const codes = Object.fromEntries(
    Object.entries(profile.duty.codes).map(([key, m]) => {
      if (m.t !== 'seat' || !m.k.startsWith('@new:')) return [key, m];
      const b = blocksOf(s.settings, s.settings.phase).find((x) => itemKey(x.name) === itemKey(m.k.slice(5)));
      return [key, b?.posts[0] ? { ...m, k: b.posts[0].k } : { t: 'ignore' as const, text: m.text }];
    }),
  );
  return { ...profile, duty: { ...profile.duty, codes } };
}

/** One «Δημιουργία»: the new state and the history text, or null when the thing exists already. */
function applyCreate(st: AppState, m: Create, name: string, ctx: Ctx): Made | null {
  const done = (next: AppState, what: string): Made | null =>
    next === st ? null : { state: next, made: what + name + '»' };
  if (m.k === 'hkRow') return done(addHkRow(st, m, name), 'γραμμή «');
  if (m.k === 'service') return done(addService(st, name, ctx), 'υπηρεσία «');
  if (m.k === 'subUnit') return done(addSubUnit(st, name), 'Λόχος / Ίλα «');
  if (m.k === 'placeWord') return addPlaceWord(st, m, name);
  if (m.k === 'assetCat') return addAssetCat(st, m, name);
  if (m.k === 'assetType') return addAssetType(st, m, name);
  return done(addLeaveKind(st, m, name), 'κατάσταση «');
}

/** Handler of the command `adaptTpl`. Throws when the profile has a wrong shape (the caller shows the error). */
export function handleAdaptTpl(s: AppState, c: CommandOf<'adaptTpl'>, ctx: Ctx): Result {
  let st = s;
  const made: string[] = [];
  for (const m of c.create || []) {
    const name = (m.name || '').trim().replace(/\s+/g, ' ');
    if (!name) continue;
    const r = applyCreate(st, m, name, ctx);
    if (r) {
      made.push(r.made);
      st = r.state;
    }
  }
  const prof = sanitizeProfiles([withNewBlocks(st, withNewPosts(st, c.profile))])[0];
  if (!prof) throw new Error('Το πρότυπο δεν αποθηκεύεται (λάθος μορφή)');
  const all = profilesOf(st.settings);
  const at = all.findIndex((x) => x.id === prof.id);
  const tplProfiles = at >= 0 ? all.map((x, i) => (i === at ? prof : x)) : [...all, prof];
  return {
    state: { ...st, settings: { ...st.settings, tplProfiles } },
    text: 'Πρότυπο μονάδας: ' + c.text + (made.length ? ' (νέα: ' + made.join(', ') + ')' : ''),
    files: ['duties', 'services', 'outs', 'rooms'].includes(prof.kind) ? [] : [HK()],
  };
}
