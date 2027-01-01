// Handler: «Πρόταση αλλαγής» between desks (L3.4): propose, answer, close, take back.
//
// Purpose: `handleProposal` runs `propose`, `answerProposal`, `seenProposal` and `cancelProposal`; each changes
//   `state.proposals` (kv «proposals»); `answerProposal` with yes also runs the proposed command in the SAME result.
// Does NOT: import the analytics engine, check which desk owns what (main's desk guard judges the result as for any command)
//   or send anything (the desk exchange carries the rows). A refusal is a thrown Greek error.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: one command = one undo. The answer «ναι» is the inner command plus the mark «answered», so one undo puts both back.
// Covering test: test/levels-proposals.test.ts.
import { nowHM } from '../../lib/dates';
import { deskFrom, deskNoun } from '../../org/officeWord';
import { TOO_BIG, pruneProposals, tooBig, type Proposal } from '../../org/proposals';
import type { AppState } from '../../model/state';
import { run } from '../run';
import type { Command, CommandOf, Ctx, Result } from '../types';

const NESTED = ['propose', 'answerProposal', 'seenProposal', 'cancelProposal', 'takeExt', 'takeSharedViews'];
const stamp = (ctx: Ctx): string => ctx.today + 'T' + nowHM();
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The dry run on the proposer's data: what the command would say; a refusal of the command is a refusal of the proposal. */
function dryRun(s: AppState, cmd: Command, ctx: Ctx): string {
  if (NESTED.includes(cmd.t)) throw new Error('Μια πρόταση δεν μπαίνει μέσα σε άλλη πρόταση.');
  if (tooBig(cmd)) throw new Error(TOO_BIG);
  const r = run(s, cmd, ctx);
  if (r.state === s) throw new Error('Η αλλαγή δεν αλλάζει τίποτα.');
  return r.text || 'Αλλαγή';
}

function propose(s: AppState, c: CommandOf<'propose'>, ctx: Ctx): Result {
  const why = (c.why || '').trim();
  if (!why) throw new Error('Γράψε γιατί');
  if (!c.to || c.to === c.from) throw new Error('Διάλεξε άλλο γραφείο');
  const text = dryRun(s, c.cmd as unknown as Command, ctx);
  const p: Proposal = {
    id: 'p' + ctx.newId(),
    at: stamp(ctx),
    from: c.from,
    fromName: c.fromName,
    to: c.to,
    toName: c.toName,
    cmd: c.cmd,
    text,
    why,
  };
  return {
    state: { ...s, proposals: pruneProposals([...(s.proposals || []), p]) },
    text: `Πρόταση στο ${deskNoun(c.toName)}: ${text}`,
    files: [],
  };
}

function answer(s: AppState, c: CommandOf<'answerProposal'>, p: Proposal, ctx: Ctx): Result {
  const list = s.proposals || [];
  const mark = (base: AppState, a: NonNullable<Proposal['answer']>): AppState => ({
    ...base,
    proposals: pruneProposals((base.proposals || list).map((x) => (x.id === p.id ? { ...x, answer: a } : x))),
  });
  if (!c.yes) {
    const why = (c.why || '').trim();
    if (!why) throw new Error('Γράψε γιατί όχι');
    return {
      state: mark(s, { yes: false, at: stamp(ctx), why }),
      text: `Πρόταση από ${deskFrom(p.fromName)}: όχι (${why})`,
      files: [],
    };
  }
  let r: Result;
  try {
    r = run(s, p.cmd as unknown as Command, ctx);
  } catch (e) {
    throw new Error('Δεν γίνεται πια: ' + msg(e));
  }
  const text = r.text || p.text;
  return {
    ...r,
    state: mark(r.state, { yes: true, at: stamp(ctx), text }),
    text: `Πρόταση από ${deskFrom(p.fromName)}: ναι — ${text}`,
  };
}

/** Handler of the four proposal commands. */
export function handleProposal(
  s: AppState,
  c: CommandOf<'propose' | 'answerProposal' | 'seenProposal' | 'cancelProposal'>,
  ctx: Ctx,
): Result {
  if (c.t === 'propose') return propose(s, c, ctx);
  const list = s.proposals || [];
  const p = list.find((x) => x.id === c.id);
  if (!p) throw new Error('Δεν βρέθηκε η πρόταση');
  if (c.t === 'answerProposal') {
    if (p.answer) throw new Error('Η πρόταση έχει ήδη απάντηση');
    return answer(s, c, p, ctx);
  }
  if (c.t === 'seenProposal') {
    if (!p.answer) throw new Error('Η πρόταση δεν έχει απάντηση ακόμα');
    return {
      state: { ...s, proposals: list.map((x) => (x === p ? { ...x, seen: true as const } : x)) },
      text: '',
      files: [],
    };
  }
  if (p.answer) throw new Error('Η πρόταση έχει ήδη απάντηση');
  return {
    state: { ...s, proposals: list.filter((x) => x !== p) },
    text: `Πήρες πίσω την πρόταση στο ${deskNoun(p.toName)}`,
    files: [],
  };
}
