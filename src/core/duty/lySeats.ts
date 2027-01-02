// The seats of Λ/Υ and Δ/Υ as the papers read them.
//
// Purpose: `lyKeys` (every seat of the service, its versions and extra seats), `lyName` (its name on a line), `paperSvcName`
//   (the name of the service in a column of services).
// Does NOT: say who is on a seat (core/hkai/hkOrgans.ts) or write a paper.
// Owner layer: core/duty (no fs, no Electron, no React); imports core/model.
// Why: Λ/Υ and Δ/Υ are two services with post keys `ly` / `dy`; an office may add seats and versions, which have other keys.
//   An office that changed nothing must read as before.
// Covering test: test/ly-dy-papers.test.ts.
import type { ISODate } from '../lib/dates';
import type { BlockDef, Phase } from '../model/duty';
import type { Settings } from '../model/settings';
import { blockOn, blocksOf, everyBlock } from '../model/settingsAccess';
import { isLyId, JOINT_LY } from '../model/splitLy';

/** The key of the first seat of Λ/Υ or Δ/Υ: it also names the service on the papers. */
export type LyKey = 'ly' | 'dy';
/** The names of the two services until the user changes them. */
export const LY_NAMES: Record<LyKey, string> = { ly: 'Λ/Υ', dy: 'Δ/Υ' };
const rootOfKey = (k: LyKey) => (k === 'ly' ? 'ly1' : 'dy1');
const rootOfBlock = (b: Pick<BlockDef, 'id' | 'of'>) => b.of || b.id;

/** True for a seat of Δ/Υ (any seat of the service, of a version too): the papers write «ΔΥ» for it. */
export const isDyPost = (p: { kind?: string; block: string; of?: string } | undefined): boolean =>
  p?.kind === 'ly' && (p.of || p.block) === 'dy1';

/** The post keys of the service, of every set of services; the first seat first, even when no set has it. */
export function lyKeys(st: Settings, k: LyKey): string[] {
  const own = everyBlock(st).filter((b) => b.kind === 'ly' && rootOfBlock(b) === rootOfKey(k));
  return [...new Set([k, ...own.flatMap((b) => b.posts.map((p) => p.k))])];
}

/** The name of the service on `day` (the version in force, else the last one) of the set `phase`. */
export function lyName(st: Settings, k: LyKey, day?: ISODate, phase: Phase = st.phase || 'sven'): string {
  const own = (blocksOf(st, phase) || []).filter((b) => b.kind === 'ly' && rootOfBlock(b) === rootOfKey(k));
  const b = own.find((x) => !day || blockOn(x, day)) ?? own[own.length - 1];
  return b?.name || LY_NAMES[k];
}

/** True while neither service has a name of its own or a second seat, in the set `phase`. */
export function lyAsBefore(st: Settings, phase: Phase): boolean {
  return (blocksOf(st, phase) || [])
    .filter((b) => b.kind === 'ly' && !b.gone)
    .every((b) => {
      const k: LyKey = rootOfBlock(b) === 'dy1' ? 'dy' : 'ly';
      return b.name === LY_NAMES[k] && b.posts.filter((p) => !p.gone && !p.hidden).length <= 1;
    });
}

/**
 * The name a column of services writes for the service of `block`: «Λ/Υ και Δ/Υ» for Λ/Υ and Δ/Υ while the office has not
 * changed their names or seats (as it was when they were one service); else the name of the block.
 */
export function paperSvcName(st: Settings, block: BlockDef, phase: Phase = st.phase || 'sven'): string {
  const root = rootOfBlock(block);
  const ly = block.kind === 'ly' && (isLyId(root) || root === JOINT_LY);
  return ly && lyAsBefore(st, phase) ? 'Λ/Υ και Δ/Υ' : block.name;
}

/** A service as a number or a column counts it: its id in the column, its name and the blocks it takes seats from. */
export interface CountedService {
  id: string;
  name: string;
  blocks: ReadonlySet<string>;
}
/**
 * The services of the set in force, for numbers and columns. Before Λ/Υ and Δ/Υ there is one more entry, the two together,
 * under the old id `ly`: forms, saved views and cards that name it keep their number.
 */
export function countedServices(st: Settings): CountedService[] {
  const list = (blocksOf(st) || st.blocks).filter((b) => !b.hidden);
  const organs = list.filter((b) => b.kind === 'ly');
  return list.flatMap((b) => {
    const own: CountedService = { id: b.id, name: b.name, blocks: new Set([b.id]) };
    if (b !== organs[0] || b.id === JOINT_LY) return [own];
    return [{ id: JOINT_LY, name: 'Λ/Υ και Δ/Υ', blocks: new Set(organs.map((x) => x.id)) }, own];
  });
}

/**
 * The picks of a day with Δ/Υ right after Λ/Υ: the people of the two come in the order they had as one service.
 * Lists with at most one of them keep their order.
 */
export function lyTogether<T extends { block: string }>(picks: T[]): T[] {
  const first = picks.findIndex((x) => isLyId(x.block));
  if (first < 0) return picks;
  const rank = (x: T) => (isLyId(x.block) ? first : picks.indexOf(x));
  return [...picks].sort((a, b) => rank(a) - rank(b));
}
