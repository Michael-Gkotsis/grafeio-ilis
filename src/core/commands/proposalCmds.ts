// The shapes of the proposal commands (L3.4), part of the `Command` union in types.ts.
//
// Purpose: `ProposalCmd` = `propose`, `answerProposal`, `seenProposal`, `cancelProposal`.
// Does NOT: contain logic (handlers/proposals.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit. `cmd` is typed `StoredCmd` (any command: it is stored as data)
//   so this file does not import types.ts, which would make an import cycle with the `Command` union.
// Covering test: test/levels-proposals.test.ts.
import type { StoredCmd } from '../org/proposals';

/**
 * `propose`: the command `cmd` goes to the desk `to` with a reason (`why`); `from` / `fromName` / `to` / `toName` come from the
 * org file on the screen. `answerProposal`: the owner says yes (runs the command) or no (`why` required). `seenProposal`: the proposer
 * closes an answer. `cancelProposal`: the proposer takes back an open one.
 */
export type ProposalCmd =
  | { t: 'propose'; cmd: StoredCmd; why: string; from: string; fromName: string; to: string; toName: string }
  | { t: 'answerProposal'; id: string; yes: boolean; why?: string }
  | { t: 'seenProposal'; id: string }
  | { t: 'cancelProposal'; id: string };
