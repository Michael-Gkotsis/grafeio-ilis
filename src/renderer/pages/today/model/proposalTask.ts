// The «Σήμερα» job «N προτάσεις περιμένουν απάντηση» (L3.4).
//
// Purpose: `proposalTask` gives one job when open proposals wait for this desk; its button scrolls to the card.
// Does NOT: answer them (widgets/proposals) or show a job in a read-only office (the caller passes none).
// Owner layer: renderer/pages/today. Covering test: test/levels-proposals-ui.test.ts.
import { CARD_ID, jobTitle, type ProposalRows } from '../../../widgets/proposals';
import type { TodayTask } from './view';

/** One job for the proposals to this desk, or none. */
export function proposalTask(rows: ProposalRows, open: () => void = scrollToCard): TodayTask[] {
  const n = rows.incoming.length;
  if (!n) return [];
  return [
    {
      key: 'proposals',
      kind: 'offices',
      title: jobTitle(n),
      sub: 'Άλλο γραφείο ζητά να γίνει μια αλλαγή στα δικά σου στοιχεία· πες «Ναι» ή «Όχι»',
      btn: 'Δες τις προτάσεις',
      fn: open,
    },
  ];
}

/** Scrolls to the card; the card is on the same page. */
function scrollToCard(): void {
  document.getElementById(CARD_ID)?.scrollIntoView?.({ block: 'center' });
}
