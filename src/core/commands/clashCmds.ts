// The shapes of the commands on a clash of two desks (improvement 1), part of the `Command` union in types.ts.
//
// Purpose: `ClashCmd` = `clashSeen` («Εντάξει») and `clashTake` («Βάλε του …»).
// Does NOT: contain logic (handlers/clash.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-desk-clash.test.ts.

/** `clashSeen`: the user read the clash. `clashTake`: the covered value is written again as a normal change of this desk. */
export type ClashCmd = { t: 'clashSeen'; id: string } | { t: 'clashTake'; id: string };
