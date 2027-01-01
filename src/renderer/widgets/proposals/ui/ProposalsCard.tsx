// The card «Προτάσεις» of «Σήμερα» (L3.4): proposals to this desk, answers to its own, and its open ones.
// Purpose: `ProposalsCard` draws only when the office has desks, this is the own office and there is a row; «Ναι» and «Όχι…»
//   (asks the reason) run `answerProposal`, «Κλείσε» runs `seenProposal`, «Πάρ' την πίσω» runs `cancelProposal`.
// Does NOT: judge the command (main's desk guard judges the result of «Ναι» like any command) or show a read-only office.
// Owner layer: renderer/widgets/proposals.
// Covering test: test/levels-proposals-ui.test.ts.
import { useState } from 'react';
import { deskFrom } from '../../../../core/org/officeWord';
import type { Proposal } from '../../../../core/org/proposals';
import { useOrg, useReadOnly, useStore } from '../../../shared/model';
import { Badge, Button, Card, Dialog } from '../../../shared/ui';
import { CARD_ID, answerLine, fromLine, hasRows, proposalRows, waitLine, whyLine } from '../model/view';

/** «Όχι» asks the reason first. */
function RefuseDialog({ p, onClose }: { p: Proposal; onClose: () => void }) {
  const { run } = useStore();
  const [why, setWhy] = useState('');
  const send = async () => {
    if (!why.trim()) return;
    if (await run({ t: 'answerProposal', id: p.id, yes: false, why: why.trim() })) onClose();
  };
  return (
    <Dialog
      title={`Όχι στην πρόταση από ${deskFrom(p.fromName)}`}
      description={p.text}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!why.trim()} why={why.trim() ? undefined : 'Γράψε γιατί όχι'} onClick={send}>
            Στείλε το «Όχι»
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="pr-no-why">
          Γιατί όχι
        </label>
        <textarea
          id="pr-no-why"
          className="ui-input"
          data-autofocus=""
          rows={3}
          maxLength={300}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
      </div>
    </Dialog>
  );
}

/** The card; null with one desk, in a read-only office, or with nothing to show. */
export function ProposalsCard() {
  const { state, run } = useStore();
  const { org } = useOrg();
  const ro = useReadOnly();
  const [no, setNo] = useState<Proposal | null>(null);
  const rows = proposalRows(state, ro ? null : org);
  if (!hasRows(rows)) return null;
  return (
    <div id={CARD_ID}>
      <Card title="Προτάσεις αλλαγής">
        <ul className="tasks">
          {rows.incoming.map((p) => (
            <li key={p.id}>
              <div>
                <b>{fromLine(p)}</b>
                <small>{p.text}</small>
                <small>{whyLine(p.why)}</small>
              </div>
              <span>
                <Button onClick={() => void run({ t: 'answerProposal', id: p.id, yes: true })}>Ναι</Button>{' '}
                <Button variant="outline" onClick={() => setNo(p)}>
                  Όχι…
                </Button>
              </span>
            </li>
          ))}
          {rows.answers.map((p) => (
            <li key={p.id}>
              <div>
                <Badge tone={p.answer?.yes ? 'ok' : 'warn'}>{p.answer?.yes ? 'Ναι' : 'Όχι'}</Badge>{' '}
                <b>{answerLine(p)}</b>
              </div>
              <Button variant="outline" onClick={() => void run({ t: 'seenProposal', id: p.id }, false)}>
                Κλείσε
              </Button>
            </li>
          ))}
          {rows.waiting.map((p) => (
            <li key={p.id}>
              <div>
                <b>{waitLine(p)}</b>
                <small>{p.text}</small>
              </div>
              <Button variant="outline" onClick={() => void run({ t: 'cancelProposal', id: p.id })}>
                Πάρ' την πίσω
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      {no && <RefuseDialog p={no} onClose={() => setNo(null)} />}
    </div>
  );
}
