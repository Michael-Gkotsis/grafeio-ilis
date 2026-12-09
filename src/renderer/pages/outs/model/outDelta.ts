// «Παρόντες απόψε» after the changes of the Εξοδούχοι: how many more men are away.
// Purpose: `awayDeltaOf`, the number the confirm dialog subtracts from the present count.
// Does NOT: read the store or draw; `useOuts` passes the changes and the men who are away tonight.
// Owner layer: renderer/pages/outs. Why: P-237 b: a man who is away tonight is not in the present count with or without his out.
// Covering test: test/pr25-absence-core.test.ts.

/** One change of one man's out: `from` = what was saved, `to` = what it becomes (null = none). */
export interface OutDiff {
  pid: number;
  from: string | null;
  to: string | null;
}

/**
 * More men away (+1 for a new out, -1 for an out that goes), not counting a man who is away tonight (leave, hospital,
 * secondment…): he is not present either way.
 * @param diffs - the changes against what is saved
 * @param aways - the men away at the time of going out (a Map keyed by person id)
 */
export const awayDeltaOf = (diffs: OutDiff[], aways: ReadonlyMap<number, unknown>): number =>
  diffs.filter((c) => !aways.has(c.pid)).reduce((a, c) => a + (c.to ? 1 : 0) - (c.from ? 1 : 0), 0);
