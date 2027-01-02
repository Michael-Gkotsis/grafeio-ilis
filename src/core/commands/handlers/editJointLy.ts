// Handler: `editBlock` of the old joint block «Λ/Υ και Δ/Υ», as an older version still sends it.
//
// Purpose: `editJointLy`: the hours, codes and shifts of the command go to the two services, each one its own seats.
//   Every other field of such a command is ignored, as the version that sends it ignores it.
// Does NOT: edit one service (`handleEditBlock` in phases.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: orders and proposals of an older office must stay valid.
// Covering test: test/ly-dy-commands.test.ts.
import type { BlockDef } from '../../model/duty';
import { blocksOf, phaseName, withBlocks } from '../../model/settingsAccess';
import { JOINT_LY, isLyId, splitLy } from '../../model/splitLy';
import type { AppState } from '../../model/state';
import { codeErrors } from '../../duty/dutyCodes';
import { blockShift, editPosts, fillCodes } from '../blocks';
import type { CommandOf, Result } from '../types';

// The shifts of the command (numbers 0 = Λ/Υ, 1 = Δ/Υ) as the shifts of each of the two.
function shiftsOf(list: BlockDef[], c: CommandOf<'editBlock'>): Map<string, BlockDef['shift']> {
  const sh = blockShift(c.shift, list.length);
  const posts = list.flatMap((b) => b.posts);
  const joint: BlockDef = { ...list[0], id: JOINT_LY, posts, ...(sh ? { shift: sh } : {}) };
  if (!sh) delete joint.shift;
  return new Map(splitLy([joint]).map((b) => [b.id, b.shift]));
}

/** The command `editBlock` with `id: 'ly'`: nothing when it only moves, or when there is no such block. */
export function editJointLy(s: AppState, c: CommandOf<'editBlock'>): Result {
  const list = blocksOf(s.settings, c.phase);
  const both = list.filter((b) => isLyId(b.id));
  if (c.move) return { state: s, text: '', files: [] };
  if (!both.length) throw new Error('Δεν βρέθηκε η υπηρεσία');
  const shifts = c.shift === undefined ? null : shiftsOf(both, c);
  const edited = (b: BlockDef): BlockDef => {
    const posts = b.posts.map((p) =>
      p.rot == null && c.hrs[p.k] != null ? { ...p, hrs: c.hrs[p.k].trim() || 'ημέρα' } : p,
    );
    const nb: BlockDef = { ...b, posts: editPosts(posts, c.codes, undefined) };
    if (!shifts) return nb;
    const sh = shifts.get(b.id);
    if (sh) nb.shift = sh;
    else delete nb.shift;
    return nb;
  };
  const next = list.map((b) => (isLyId(b.id) ? edited(b) : b));
  const settings = both.reduce((st, b) => fillCodes(st, c.phase, b.id), withBlocks(s.settings, c.phase, next));
  const errs = both.flatMap((b) => codeErrors(settings, { phase: c.phase, id: b.id }));
  if (errs.length) throw new Error(errs[0]);
  return {
    state: { ...s, settings },
    text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', Λ/Υ και Δ/Υ: άλλαξαν τα στοιχεία',
    files: [],
  };
}
