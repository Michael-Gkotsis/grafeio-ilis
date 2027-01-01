// The words and rows of «Προτάσεις» on «Σήμερα» (L3.4): pure.
//
// Purpose: `proposalRows` (the three lists of this desk: to answer, answered, waiting), `fromLine`, `answerLine`, `waitLine`, `atText`,
//   `jobTitle` (the job «N προτάσεις περιμένουν απάντηση»).
// Does NOT: draw (ui/ProposalsCard.tsx) or change data (the commands are in core/commands/handlers/proposals.ts).
// Owner layer: renderer/widgets/proposals.
// Covering test: test/levels-proposals-ui.test.ts.
import { dmy } from '../../../../core/lib/dates';
import { deskFrom, deskNoun, hasDesks, selfDesk, type OrgFile } from '../../../../core/org';
import { answersFor, openFor, ownOpen, type Proposal } from '../../../../core/org/proposals';

/** The three lists of one desk. */
export interface ProposalRows {
  /** Open proposals TO this desk. */
  incoming: Proposal[];
  /** Answers to this desk's proposals, not closed yet. */
  answers: Proposal[];
  /** This desk's own proposals with no answer. */
  waiting: Proposal[];
}

const NONE: ProposalRows = { incoming: [], answers: [], waiting: [] };

/** The lists for the desk of this PC; empty when the office has one desk (nothing is drawn) or there is no org file. */
export function proposalRows(state: { proposals?: readonly Proposal[] }, org: OrgFile | null): ProposalRows {
  if (!org || !hasDesks(org) || !state.proposals?.length) return NONE;
  const me = selfDesk(org);
  return { incoming: openFor(state, me), answers: answersFor(state, me), waiting: ownOpen(state, me) };
}

/** True when any list has a row. */
export const hasRows = (r: ProposalRows): boolean => r.incoming.length + r.answers.length + r.waiting.length > 0;

/** «16/12 09:30» from 'YYYY-MM-DDTHH:MM'. */
export const atText = (at: string): string => dmy(at.slice(0, 10)).slice(0, 5) + ' ' + at.slice(11, 16);

/** «Από 2ο Γραφείο · 16/12 09:30». */
export const fromLine = (p: Proposal): string => `Από ${deskFrom(p.fromName)} · ${atText(p.at)}`;

/** «Γιατί: …» */
export const whyLine = (why: string): string => `Γιατί: ${why}`;

/** «Το 2ο Γραφείο είπε ναι: …» or «… είπε όχι: … (Γιατί: …)». */
export function answerLine(p: Proposal): string {
  const a = p.answer;
  if (!a) return '';
  if (a.yes) return `Το ${deskNoun(p.toName)} είπε ναι: ${a.text || p.text}`;
  return `Το ${deskNoun(p.toName)} είπε όχι: ${p.text}${a.why ? ' (' + whyLine(a.why) + ')' : ''}`;
}

/** «Περιμένει απάντηση από 2ο Γραφείο». */
export const waitLine = (p: Proposal): string => `Περιμένει απάντηση από ${deskFrom(p.toName)}`;

/** The job of «Σήμερα»: «1 πρόταση περιμένει απάντηση» / «N προτάσεις περιμένουν απάντηση». */
export const jobTitle = (n: number): string =>
  n === 1 ? '1 πρόταση περιμένει απάντηση' : `${n} προτάσεις περιμένουν απάντηση`;

/** The id of the card, so the job can scroll to it. */
export const CARD_ID = 'today-proposals';
