// «Πρόταση αλλαγής» (L3.4, pure): the record of a change one desk asks another desk to make, and its reader.
//
// Purpose: `Proposal`, `readProposals` (the reader of kv «proposals»: never throws, drops junk), `openFor`, `answersFor`,
//   `ownOpen` (the lists a desk sees on «Σήμερα»), `pruneProposals` (what a save keeps), `MAX_CMD_BYTES`, `tooBig`.
// Does NOT: run the proposed command (core/commands/handlers/proposals.ts), read org.json (the desk ids come from the
//   screen as command fields) or know which areas a command touches (main/app/deskGuard.ts).
// Owner layer: core/org (pure: no fs, no Electron, no React). It imports nothing, so `AppState` can name `Proposal`
//   without an import cycle; the command is stored as `StoredCmd` and the handler runs it as a `Command`.
// Why: a desk that does not own an area is refused by main (L3.2). The refusal offers «Στείλε ως πρόταση…»: the SAME command
//   goes to the owner desk, who says «Ναι» (it runs on the owner's data) or «Όχι» with a reason. The record is the kv key
//   `proposals` (desk area `'any'`: every desk writes it, and it travels with the other free rows).
// Covering test: test/levels-proposals.test.ts.

/** A command as stored: only its `t` is read here; the handler gives it to `run`, which refuses an unknown one. */
export type StoredCmd = { t: string } & Record<string, unknown>;

/** The answer of the owner desk. `text` = what the command said on the owner's data. */
export interface ProposalAnswer {
  yes: boolean;
  /** 'YYYY-MM-DDTHH:MM' */
  at: string;
  why?: string;
  text?: string;
}

/** One proposal. `id` is 'p' + a random id (like notes), so two desks never make the same id. */
export interface Proposal {
  id: string;
  /** 'YYYY-MM-DDTHH:MM' */
  at: string;
  from: string;
  fromName: string;
  to: string;
  toName: string;
  cmd: StoredCmd;
  /** What the command does, from a dry run on the proposer's data. */
  text: string;
  why: string;
  answer?: ProposalAnswer;
  /** The proposer closed the answer. */
  seen?: true;
}

/** The biggest command (as JSON) that can be proposed. */
export const MAX_CMD_BYTES = 50_000;
/** How many answered proposals a save keeps (every open one stays). */
export const KEEP_ANSWERED = 100;
/** The refusal of a command over `MAX_CMD_BYTES`. */
export const TOO_BIG = 'Η αλλαγή είναι πολύ μεγάλη για πρόταση.';

/** True when the command is too big to be proposed. */
export const tooBig = (cmd: unknown): boolean => JSON.stringify(cmd).length > MAX_CMD_BYTES;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string';
const AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function readAnswer(x: unknown): ProposalAnswer | undefined {
  if (!isObj(x) || typeof x.yes !== 'boolean' || !str(x.at) || !AT.test(x.at)) return undefined;
  const a: ProposalAnswer = { yes: x.yes, at: x.at };
  if (str(x.why)) a.why = x.why;
  if (str(x.text)) a.text = x.text;
  return a;
}

/** The stored list read safely: a value that is not a list gives []; an entry with the wrong shape is left out; unknown properties go. */
export function readProposals(x: unknown): Proposal[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((e): Proposal[] => {
    if (!isObj(e) || !str(e.id) || !e.id || !str(e.at) || !AT.test(e.at)) return [];
    if (!str(e.from) || !str(e.to) || !e.from || !e.to) return [];
    if (!isObj(e.cmd) || !str(e.cmd.t) || !e.cmd.t) return [];
    const p: Proposal = {
      id: e.id,
      at: e.at,
      from: e.from,
      fromName: str(e.fromName) ? e.fromName : e.from,
      to: e.to,
      toName: str(e.toName) ? e.toName : e.to,
      cmd: e.cmd as StoredCmd,
      text: str(e.text) ? e.text : '',
      why: str(e.why) ? e.why : '',
    };
    const answer = readAnswer(e.answer);
    if (answer) p.answer = answer;
    if (e.seen === true) p.seen = true;
    return [p];
  });
}

type Has = { proposals?: readonly Proposal[] };

/** The open proposals sent TO `desk`, oldest first. */
export const openFor = (s: Has, desk: string): Proposal[] =>
  (s.proposals || []).filter((p) => p.to === desk && !p.answer).sort((a, b) => a.at.localeCompare(b.at));

/** The answered proposals FROM `desk` that the desk has not closed, oldest first. */
export const answersFor = (s: Has, desk: string): Proposal[] =>
  (s.proposals || []).filter((p) => p.from === desk && p.answer && !p.seen).sort((a, b) => a.at.localeCompare(b.at));

/** The open proposals made BY `desk` and not answered yet, oldest first. */
export const ownOpen = (s: Has, desk: string): Proposal[] =>
  (s.proposals || []).filter((p) => p.from === desk && !p.answer).sort((a, b) => a.at.localeCompare(b.at));

/** Every open proposal stays; of the others (answered) the newest `KEEP_ANSWERED` stay. The order is kept. */
export function pruneProposals(list: readonly Proposal[]): Proposal[] {
  const done = list
    .filter((p) => p.answer)
    .sort((a, b) => (b.answer as ProposalAnswer).at.localeCompare((a.answer as ProposalAnswer).at));
  if (done.length <= KEEP_ANSWERED) return [...list];
  const drop = new Set(done.slice(KEEP_ANSWERED));
  return list.filter((p) => !drop.has(p));
}
