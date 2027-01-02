// Handlers: own duty forms (phases) and their blocks (services).
//
// Purpose: The handlers of `setPhase`, `addPhase`, `renamePhase`, `addBlock`, `editBlock`, `setBlock` (delete and hide:
//   blockDelete.ts).
//   Each one is the old `case` body of `run`, unchanged.
// Does NOT: handle the other settings (settings.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Phase 2.7 split of the old 3100-line commands.ts: the `switch` of `run` became a typed handler map, one
//   function per command type, grouped by topic, so every command can be read and tested on its own. The bodies are
//   the old `case` bodies, unchanged.
// Covering tests: test/own-phases.test.ts, test/own-kind.test.ts, test/shifts.test.ts, test/golden-outputs.test.ts,
//   test/rules.test.ts, test/duty-fuzz*.test.ts.
import { dm, dow } from '../../lib/dates';
import type { BlockDef, PostDef } from '../../model/duty';
import { shortName } from '../../model/person';
import { codeKey } from '../../model/codes';
import { blocksOf, everyBlock, phaseBase, phaseList, phaseName, withBlocks } from '../../model/settingsAccess';
import { blockGroups, blockShape, MAX_NUMS, MAX_PER, reshapeBlock, shiftGroups } from '../../model/blocks';
import { hasShift } from '../../model/shifts';
import type { AppState } from '../../model/state';
import { codeErrors } from '../../duty/dutyCodes';
import { namedRange } from '../../duty/stayPut';
import type { CommandOf, Result, Ctx } from '../types';
import { phaseNameOk } from '../phases';
import {
  blockShift,
  cadreOnlyFor,
  dropEdited,
  editPosts,
  hkColFor,
  needFor,
  setBlockFlags,
  usedKeys,
  fillCodes,
  lyHidden,
  lyMarks,
  shapeTxt,
} from '../blocks';
import { dropFutureGuards } from '../guards';
import { editJointLy } from './editJointLy';
import { JOINT_LY } from '../../model/splitLy';
import { mapsForCopy } from '../phaseMaps';
import { svcFromForCopy } from '../../forms/svcSource';

/** Handler of the command `setPhase`. */
export function handleSetPhase(s: AppState, c: CommandOf<'setPhase'>): Result {
  if (c.phase === s.settings.phase) return { state: s, text: '', files: [] };
  if (!phaseList(s.settings).some((x) => x.id === c.phase)) throw new Error('Δεν βρέθηκε το σετ υπηρεσιών');
  return {
    // a form chosen by hand is the user's: `unitSpen` goes, so the way back to centre mode does not change it
    state: { ...s, settings: (({ unitSpen: _unitSpen, ...rest }) => ({ ...rest, phase: c.phase }))(s.settings) },
    text: 'Σετ υπηρεσιών: ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase),
    files: [],
  };
}
/**
 * Handler of the command `addPhase`. Your own duty forms (Michael, 22/10): they start as a copy of another, with the
 * same services and posts (same keys = same history and fairness), and come out in the Excel with the form of that
 * one (ΣΒΕΝ or ΣΠΕΝ)
 */
export function handleAddPhase(s: AppState, c: CommandOf<'addPhase'>, ctx: Ctx): Result {
  const name = phaseNameOk(s.settings, c.name);
  // a hidden ΣΒΕΝ/ΣΠΕΝ («Κρύψε») can still be the base of a new form; deleted duties are not copied
  if (!phaseList(s.settings, true).some((x) => x.id === c.from)) throw new Error('Δεν βρέθηκε το σετ υπηρεσιών');
  const id =
    'f' +
    ctx
      .newId()
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 8);
  const phases = [
    ...(s.settings.phases || []),
    {
      id,
      name,
      base: phaseBase(s.settings, c.from),
      blocks: blocksOf(s.settings, c.from)
        .filter((b) => !b.gone)
        .map((b) => ({ ...b, posts: b.posts.map((p) => ({ ...p })) })),
    },
  ];
  // the map of the unit's form goes with the copy, in the same command (one undo): the copy keeps the seat keys (P-192)
  const extra = mapsForCopy(s.settings.cellMaps, c.from, id, ctx.newId);
  const cellMaps = extra.length ? [...(s.settings.cellMaps || []), ...extra] : s.settings.cellMaps;
  // PC.5a (Q18): the copy comes out from the same file as the set it was copied from (its maps are on that file already)
  const svcFrom = svcFromForCopy(s.settings, c.from, id);
  return {
    state: {
      ...s,
      settings: { ...s.settings, phases, ...(cellMaps ? { cellMaps } : {}), ...(svcFrom ? { svcFrom } : {}) },
    },
    text: 'Νέο σετ υπηρεσιών: ΦΡΟΥΡΑ ' + name + ' (αντίγραφο της ΦΡΟΥΡΑ ' + phaseName(s.settings, c.from) + ')',
    files: [],
  };
}
/** Handler of the command `renamePhase`. */
export function handleRenamePhase(s: AppState, c: CommandOf<'renamePhase'>): Result {
  const f = (s.settings.phases || []).find((x) => x.id === c.id);
  if (!f) throw new Error('Η ΣΒΕΝ και η ΣΠΕΝ δεν αλλάζουν όνομα');
  const name = phaseNameOk(s.settings, c.name, c.id);
  if (name === f.name) return { state: s, text: '', files: [] };
  return {
    state: {
      ...s,
      settings: { ...s.settings, phases: s.settings.phases!.map((x) => (x.id === c.id ? { ...x, name } : x)) },
    },
    text: 'ΦΡΟΥΡΑ ' + f.name + ': λέγεται πια ΦΡΟΥΡΑ ' + name,
    files: [],
  };
}
/** P-016: the codes the user saw go to the posts in order, but only the ones no other post has (the rest get the next free). */
function withNewCodes(s: AppState, b: BlockDef, codes?: string[]): BlockDef {
  if (!codes?.length) return b;
  const used = new Set(
    everyBlock(s.settings).flatMap((x) => x.posts.flatMap((p) => (p.code ? [codeKey(p.code)] : []))),
  );
  const fresh = codes.map((x) => x.trim()).filter((x) => x && !used.has(codeKey(x)));
  if (fresh.length !== codes.length) return b;
  return { ...b, posts: b.posts.map((p, i) => (codes[i] ? { ...p, code: codes[i].trim() } : p)) };
}
/** PD.1: the unarmed seats of an armed new service (`unarmedAt`: indexes in the order of the seats). */
function newUnarmed(posts: PostDef[], c: CommandOf<'addBlock'>): PostDef[] {
  if (!c.armed || c.who === 'cadre' || !c.unarmedAt?.length) return posts;
  const at = new Set(c.unarmedAt);
  return posts.map((p, i) => (at.has(i) ? { ...p, unarmed: true } : p));
}
/** Handler of the command `addBlock`. */
export function handleAddBlock(s: AppState, c: CommandOf<'addBlock'>, ctx: Ctx): Result {
  const name = c.name.trim();
  if (!name) throw new Error('Γράψε όνομα για τη νέα υπηρεσία');
  const n = Math.min(MAX_NUMS, Math.max(1, Math.floor(c.n) || 1));
  const per = Math.min(MAX_PER, Math.max(1, Math.floor(c.per || 1) || 1));
  const id =
    'x' +
    ctx
      .newId()
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 8);
  const sh = blockShift(c.shift, n);
  // a copy of Λ/Υ or Δ/Υ is an ordinary own service: there is no third one of them
  const kind = c.kind === 'ly' ? 'other' : c.kind || 'other';
  // every own service counts as its own (Michael, 22/10): kind «άλλη», with its own column in the check and in the
  // order numbers × people (Michael, 4/11): same shape as the edit (reshapeBlock)
  const seed: BlockDef = {
    id,
    kind,
    name,
    armed: c.armed,
    custom: true,
    ...(c.armed && c.armWeapon === 'post' ? { armWeapon: 'post' as const } : {}),
    ...(!c.armed && c.only === 'unarmed' && c.who !== 'cadre' ? { only: 'unarmed' as const } : {}),
    // PD.2a: «Μοιράζεται με την ΕΣΣΟ»
    ...(c.essoShare && c.who !== 'cadre' ? { essoShare: true as const } : {}),
    // PD.1: «Χαλαρά» armed seats and «Αυστηρά» unarmed seats of an armed duty of soldiers
    ...(c.armed && c.armLoose && c.who !== 'cadre' ? { armLoose: true as const } : {}),
    ...(c.armed && c.unarmedStrict && c.unarmedAt?.length && c.who !== 'cadre'
      ? { unarmedStrict: true as const }
      : {}),
    ...(hkColFor(kind, c.hkCol, s.settings.lists)
      ? { hkCol: hkColFor(kind, c.hkCol, s.settings.lists) }
      : {}),
    posts: [{ k: id + '_1', label: name, short: name, hrs: c.hrs.trim() || 'ημέρα' }],
  };
  const need = needFor(s, c.need);
  const b: BlockDef = {
    ...seed,
    ...(need ? { need } : {}),
    ...(c.off ? { hidden: true } : {}),
    ...(c.from && /^\d{4}-\d{2}-\d{2}$/.test(c.from) ? { from: c.from } : {}),
    ...(sh ? { shift: sh } : {}),
    ...(cadreOnlyFor(s, c.who, c.cadreGroup, c.cadreAs) || {}),
    posts: newUnarmed(reshapeBlock(seed, n, per, name, usedKeys(s.settings)), c),
  };
  const before = blocksOf(s.settings, c.phase);
  // PC.4a: `at` puts the service in the place the clerk chose; without it the service goes last, as always
  const want = typeof c.at === 'number' && Number.isFinite(c.at) ? Math.floor(c.at) : before.length;
  const at = Math.max(0, Math.min(before.length, want));
  const list = [...before.slice(0, at), withNewCodes(s, b, c.codes), ...before.slice(at)];
  return {
    state: {
      ...s,
      settings: fillCodes(withBlocks(s.settings, c.phase, list), c.phase, id),
    },
    text:
      'Νέα υπηρεσία στη ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ': ' +
      name +
      ' (' +
      shapeTxt(n, per) +
      (c.armed ? ', ένοπλη' : c.only === 'unarmed' && b.only ? ', αυστηρά άοπλη' : '') +
      (c.off ? ', ανενεργή' : '') +
      (b.from ? ', από ' + dow(b.from) + ' ' + dm(b.from) : '') +
      ')',
    files: [],
  };
}
/** Handler of the command `editBlock`. */
export function handleEditBlock(s: AppState, c: CommandOf<'editBlock'>, ctx: Ctx): Result {
  // Edit of a service (Michael, 4/11; Λ/Υ and Δ/Υ too, 2/1/2027): name, numbers, people per number, hours, codes, shifts,
  // armed, active, weapon
  const list = [...blocksOf(s.settings, c.phase)];
  const i = list.findIndex((x) => x.id === c.id);
  if (i < 0 && c.id === JOINT_LY) return editJointLy(s, c);
  if (i < 0 || list[i].gone) throw new Error(i < 0 ? 'Δεν βρέθηκε η υπηρεσία' : 'Η υπηρεσία έχει διαγραφεί');
  const b = list[i];
  if (c.move) {
    const j = i + c.move;
    if (j < 0 || j >= list.length) return { state: s, text: '', files: [] };
    [list[i], list[j]] = [list[j], list[i]];
    return {
      state: { ...s, settings: withBlocks(s.settings, c.phase, list) },
      text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + b.name + ': άλλαξε σειρά',
      files: [],
    };
  }
  const name = c.name.trim() || b.name;
  let posts = b.posts.map((p) =>
    p.rot == null && c.hrs[p.k] != null ? { ...p, hrs: c.hrs[p.k].trim() || 'ημέρα' } : p,
  );
  const was = blockShape(b);
  // the posts that are left over are hidden (not deleted), so that their history is not lost; growing again, the same
  // ones come back
  posts = reshapeBlock(
    { ...b, posts },
    c.nums ?? (c.n && c.n > 0 ? c.n : was.nums),
    c.per ?? was.per,
    name,
    usedKeys(s.settings),
  );
  // hours per number (Michael, 4/11): all people of the number have the same, and new numbers get their own
  if (c.hrsNum) {
    const hs = blockGroups(posts).flatMap((g, i) =>
      g[0].rot == null && c.hrsNum![i] != null ? g.map((p) => [p.k, c.hrsNum![i].trim() || 'ημέρα'] as const) : [],
    );
    const m = new Map(hs);
    posts = posts.map((p) => (m.has(p.k) ? { ...p, hrs: m.get(p.k) } : p));
  }
  posts = editPosts(posts, c.codes, c.unarmed); // codes, and the unarmed seats (main #431)
  const nb: BlockDef = { ...b, name, posts };
  if (c.armed != null) nb.armed = c.armed;
  if (c.armWeapon != null) {
    if (c.armWeapon === 'post') nb.armWeapon = 'post';
    else delete nb.armWeapon;
  }
  setBlockFlags(s, nb, c, list);
  // shifts (Michael, 20/10): null = as before (the 2-hour shifts of the form, or the hours of each post); own shifts
  // (Michael, 24/10): the number of each shift inside the numbers of the service
  if (c.shift !== undefined) {
    const sh = blockShift(c.shift, shiftGroups(nb).length);
    if (sh) nb.shift = sh;
    else delete nb.shift;
  }
  // the form has hours only for 4 numbers (ROT): with another count and without own shifts, every 2 hours so that all
  // have hours (Michael, 4/11)
  if (nb.posts.some((p) => p.rot != null) && shiftGroups(nb).length !== 4 && !hasShift(nb.shift))
    nb.shift = { every: 120 };
  list[i] = lyMarks(nb); // «Ενεργή» of the edit form: the first seat of Λ/Υ or Δ/Υ carries the mark too
  const settings = fillCodes(withBlocks(s.settings, c.phase, list), c.phase, b.id);
  const errs = codeErrors(settings, { phase: c.phase, id: b.id });
  if (errs.length) throw new Error(errs[0]);
  // fewer people (Michael): hidden posts cannot stay filled from tomorrow (they would count unseen); as in setBlock,
  // today's stays and only in the form in force
  const nowHidden = new Set(posts.filter((p) => p.hidden && !b.posts.find((o) => o.k === p.k)?.hidden).map((p) => p.k));
  const { guards, gone, who } = dropEdited(s, ctx, c.phase, b, nb, nowHidden);
  return {
    state: { ...s, guards, settings },
    text:
      'ΦΡΟΥΡΑ ' +
      phaseName(s.settings, c.phase) +
      ', ' +
      name +
      ': άλλαξαν τα στοιχεία' +
      goneText(s, gone, who) +
      newStayNote(s, b, nb, ctx),
    files: [],
  };
}
/** «, βγήκαν 7 υπηρεσίες από αύριο και μετά (ΑΒΓ, … και 2 ακόμα)»; '' when nothing left. */
function goneText(s: AppState, gone: number, who: number[]): string {
  if (!gone) return '';
  return ', βγήκαν ' + gone + (gone === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' από αύριο και μετά' + leftNames(s, who);
}
/** P-143: « (ΑΒΓ, ΔΕΖ και 3 ακόμα» = the men who left the seats (up to 5), like the text of `refillBroken`. '' = nobody. */
function leftNames(s: AppState, who: number[]): string {
  const names = who.flatMap((id) => {
    const p = s.people.find((x) => x.id === id);
    return p ? [shortName(p)] : [];
  });
  if (!names.length) return '';
  return ' (' + names.slice(0, 5).join(', ') + (names.length > 5 ? ' και ' + (names.length - 5) + ' ακόμα' : '') + ')';
}
/**
 * P-196 (a): «Ίδια άτομα» turned on or changed on a service whose days from today already have names. Nothing changes:
 * the text says that no teams were made and how to make them. '' in every other case.
 */
function newStayNote(s: AppState, b: BlockDef, nb: BlockDef, ctx: Ctx): string {
  const st = nb.stay;
  if (!st || (b.stay?.days === st.days && b.stay.from === st.from)) return '';
  const r = namedRange(
    s,
    nb.posts.filter((p) => !p.hidden).map((p) => p.k),
    st.from > ctx.today ? st.from : ctx.today,
  );
  if (!r) return '';
  return (
    '. ' +
    (r[0] === r[1] ? 'Η μέρα ' + dm(r[0]) + ' έχει' : 'Οι μέρες ' + dm(r[0]) + '–' + dm(r[1]) + ' έχουν') +
    ' ήδη άλλα ονόματα: δεν έγιναν ομάδες. Βάλε την ομάδα με «Ως το τέλος της περιόδου».'
  );
}
/** Handler of the command `setBlock`. */
export function handleSetBlock(s: AppState, c: CommandOf<'setBlock'>, ctx: Ctx): Result {
  const list = blocksOf(s.settings, c.phase);
  const b = list.find((x) => x.id === c.id);
  if (!b && c.id === JOINT_LY) throw new Error('Ο Λ/Υ και ο Δ/Υ αλλάζουν ένας-ένας (ανενεργός ή διαγραφή)');
  if (!b) throw new Error('Δεν βρέθηκε η υπηρεσία');
  // «Active» (Michael, 20/10): inactive = hidden, not deleted. It does not enter the posts, the auto-fill or the form;
  // the services that were done stay in the duty check, in fairness and on the card. Those entered for tomorrow and
  // later go away (otherwise they would count without being seen); today's stays, it may have been done already. Only
  // in the form in force: the posts of the other form may have the same keys (θαλαμοφύλακες, μαγειρεία).
  // a deleted duty does not change (Michael 1/12)
  if (b.gone) throw new Error('Η υπηρεσία έχει διαγραφεί');
  const { guards, gone } =
    c.patch.hidden && !b.hidden
      ? dropFutureGuards(s, ctx, c.phase, new Set(b.posts.map((p) => p.k)))
      : { guards: s.guards, gone: 0 };
  const what =
    c.patch.keep != null && c.patch.hidden == null
      ? c.patch.keep
        ? 'ανενεργή, μένει στο έντυπο'
        : 'ανενεργή, φεύγει από το έντυπο'
      : c.patch.hidden != null
        ? c.patch.hidden
          ? 'ανενεργή' +
            (gone ? ', βγήκαν ' + gone + (gone === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' από αύριο και μετά' : '')
          : 'ενεργή'
        : c.patch.armed != null
          ? c.patch.armed
            ? 'ένοπλη'
            : 'άοπλη'
          : c.patch.armWeapon != null
            ? c.patch.armWeapon === 'post'
              ? 'το όπλο είναι της θέσης (περνά από χέρι σε χέρι)'
              : 'το κάθε άτομο βγάζει το δικό του όπλο'
            : 'άλλαξε';
  // «own» is the default: it is not written in the settings
  const nb = (x: BlockDef): BlockDef => {
    const y = { ...x, ...c.patch };
    if (y.armWeapon !== 'post') delete y.armWeapon;
    if (y.armed) delete y.only;
    // keep only means something for an inactive duty; the app's paper has one fixed line for Λ/Υ and Δ/Υ
    if (!y.keep || !y.hidden || y.kind === 'ly') delete y.keep;
    // an older version reads the mark of Λ/Υ and Δ/Υ on the seat
    return c.patch.hidden != null && y.kind === 'ly' ? lyHidden(y, c.patch.hidden) : y;
  };
  return {
    state: {
      ...s,
      guards,
      settings: withBlocks(
        s.settings,
        c.phase,
        list.map((x) => (x.id === c.id ? nb(x) : x)),
      ),
    },
    text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + b.name + ': ' + what,
    files: [],
  };
}
