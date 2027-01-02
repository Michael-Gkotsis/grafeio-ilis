// Λ/Υ and Δ/Υ as two services.
//
// Purpose: `splitLy` reads the old joint block «Λ/Υ και Δ/Υ» (one block, two posts) as two blocks `ly1` and `dy1`;
//   `svcIds` reads the old block id `ly`, wherever it is stored, as both of them.
// Does NOT: migrate stored data (the split list is stored at the first change of the services, by `withBlocks`).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: each of the two has its own settings, like every other service. Post keys `ly` / `dy` never change.
// Covering test: test/ly-dy-split.test.ts.
import { shiftGroups, groupKey } from './blocks';
import { DEFAULT_DUTY_START, hasShift, shiftList } from './shifts';
import type { ShiftDef } from './shifts';
import type { BlockDef, PostDef } from './duty';

/** The id of the old joint block. Stored data may still name it (Σ.Ι. cells, caps, camp links, ΗΚΑΙ parts). */
export const JOINT_LY = 'ly';
/** The ids of the two services, in the order of the lists. */
export const LY_IDS = ['ly1', 'dy1'] as const;

/** The services a stored block id stands for: the old `ly` = both; every other id = itself. */
export const svcIds = (id: string): string[] => (id === JOINT_LY ? [...LY_IDS] : [id]);
/** True for the id of one of the two services. */
export const isLyId = (id: string): boolean => (LY_IDS as readonly string[]).includes(id);

/**
 * The value a stored record (caps of a person, a Σ.Ι. row) has for a service of `ids` (a version first, then its first
 * service): its own key, else the joint key `ly` of old data. The joint key counts only while neither service has a
 * key of its own: after that it is only what an older version of the app reads.
 */
export function lyPick<T>(rec: Partial<Record<string, T>> | undefined, ...ids: string[]): T | undefined {
  if (!rec) return undefined;
  for (const id of ids) if (rec[id] !== undefined) return rec[id];
  const root = ids[ids.length - 1];
  const joint = root === JOINT_LY || (isLyId(root) && LY_IDS.every((id) => rec[id] === undefined));
  return joint ? rec[JOINT_LY] : undefined;
}

/**
 * The record after a write of `value` (undefined = back to the default) to the service `id` (`ly` = both). The joint key
 * is first spread to both services, then stays written for an older app: the stricter of the two (`bars` = the value
 * that keeps a man out); no joint key when neither says anything that the default does not.
 */
export function lyWrite<T>(
  rec: Readonly<Record<string, T>>,
  id: string,
  value: T | undefined,
  bars: (v: T) => boolean,
): Record<string, T> {
  const out: Record<string, T> = { ...rec };
  if (out[JOINT_LY] !== undefined && LY_IDS.every((x) => out[x] === undefined))
    for (const x of LY_IDS) out[x] = out[JOINT_LY];
  for (const x of svcIds(id)) {
    if (value === undefined) delete out[x];
    else out[x] = value;
  }
  const own = LY_IDS.map((x) => out[x]);
  const bar = own.find((v) => v !== undefined && bars(v));
  const joint = bar !== undefined ? bar : own.every((v) => v !== undefined) ? own[0] : undefined;
  if (joint === undefined) delete out[JOINT_LY];
  else out[JOINT_LY] = joint;
  return out;
}

// The shifts of number `i` of the joint block for its own block. Without own shifts the numbers took the shifts in
// turn, so they are written out as own shifts first (the start of the duty is not known here: «Από», else 14:00).
function shiftOf(b: BlockDef, i: number, count: number): ShiftDef | null {
  const sh = hasShift(b.shift) ? b.shift : null;
  if (!sh) return null;
  const all = sh.list?.length ? sh.list : shiftList(DEFAULT_DUTY_START, sh, count);
  const list = all.filter((x) => Math.floor(x.n) === i).map((x) => ({ ...x, n: 0 }));
  return list.length ? { ...sh, list } : null;
}

function halves(b: BlockDef): BlockDef[] {
  const groups = shiftGroups(b);
  return LY_IDS.flatMap((id) => {
    const key = id === 'ly1' ? 'ly' : 'dy';
    const posts = b.posts.filter((p: PostDef) => (p.k.startsWith('dy') ? 'dy' : 'ly') === key);
    if (!posts.length) return [];
    const { shift, ...rest } = b;
    const gone = b.gone ?? posts[0].gone;
    const hidden = b.hidden || posts[0].hidden || !!gone;
    const own = shift ? shiftOf(b, groups.indexOf(groupKey(posts[0])), groups.length) : null;
    return [
      {
        ...rest,
        id,
        name: posts[0].label || (key === 'ly' ? 'Λ/Υ' : 'Δ/Υ'),
        posts,
        ...(hidden ? { hidden: true } : {}),
        ...(gone ? { gone } : {}),
        ...(own ? { shift: own } : {}),
      },
    ];
  });
}

const isJoint = (b: BlockDef) => b.id === JOINT_LY && b.kind === 'ly';
// The post lists are cached by the identity of the block list, so the same input list must give the same output list.
const split = new WeakMap<BlockDef[], BlockDef[]>();

/**
 * The block list with the joint block as two blocks, in its place. A list with no joint block comes back as it is
 * (the same array).
 */
export function splitLy(list: BlockDef[]): BlockDef[] {
  if (!list?.some(isJoint)) return list;
  let out = split.get(list);
  if (!out) {
    out = list.flatMap((b) => (isJoint(b) ? halves(b) : [b]));
    split.set(list, out);
  }
  return out;
}
