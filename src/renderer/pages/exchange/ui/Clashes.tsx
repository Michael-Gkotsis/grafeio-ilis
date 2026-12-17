// The block «Συγκρούσεις» of «Ανταλλαγή» (L3.6): one ΑΣΜ in the strength of two offices below.
// Purpose: `Clashes` draws one line for each clash, with «Εκτός δύναμης στο γραφείο «…»…» for each office (a small dialog asks
//   before the order is sent) and «Δες τον» (the scope of that office).
// Does NOT: find the clashes (shared/model/useClashes.ts), run the command (the office below does, after the order comes down)
//   or show anything when there is no clash (the caller draws nothing then).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-clashes-ui.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import type { AsmClash, ClashRow } from '../../../../core/org';
import { pendingOf } from '../../../../core/org';
import { useNav, useOrg, useScope, useStore, Writable } from '../../../shared/model';
import { Button, Card, Dialog, useToast } from '../../../shared/ui';
import { CLASHES_TITLE, OUT_NOTE, clashRows, fixNote, isDirect, outButton, outWhy, rowKey, seeId, sendOut } from '../model/clashes';

interface Ask {
  clash: AsmClash;
  row: ClashRow;
}

/** The block; the caller gives the clashes and draws it only when there is at least one. */
export function Clashes({ clashes, today }: { clashes: readonly AsmClash[]; today: ISODate }) {
  const { setScope } = useScope();
  const nav = useNav();
  const toast = useToast();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentNow, setSent] = useState<readonly string[]>([]);
  const { state, refresh } = useStore();
  const { org } = useOrg();
  // an order sent earlier (also in another visit) that the office has not confirmed yet: kept in the own `ordersOut`
  const waits = (r: ClashRow): boolean => {
    const done = org?.children.find((c) => c.id === r.officeId)?.ordersDone ?? [];
    return pendingOf(state, r.officeId, done).some(
      (o) => o.cmd.t === 'leaveStrength' && Array.isArray(o.cmd.pids) && o.cmd.pids.includes(r.pid),
    );
  };
  const isSent = (r: ClashRow): boolean => sentNow.includes(rowKey(r)) || waits(r);
  const send = async () => {
    if (!ask) return;
    setBusy(true);
    try {
      const r = await sendOut(ask.clash, ask.row, today);
      if (!r.ok) return toast({ tone: 'bad', title: 'Δεν στάλθηκε η εντολή', text: r.error });
      setSent((s) => [...s, rowKey(ask.row)]);
      toast({ tone: 'ok', text: 'Η εντολή στάλθηκε: ' + r.text });
      setAsk(null);
      await refresh(); // the own `ordersOut` holds it now (the own office is shown here: the guard is off)
    } finally {
      setBusy(false);
    }
  };
  const see = (r: ClashRow) => {
    setScope(seeId(r));
    nav.go('people');
  };
  const views = clashRows(clashes);
  return (
    <Card title={CLASHES_TITLE}>
      <ul className="tasks ex__clashes">
        {views.map((v, i) => (
          <li key={v.asm}>
            <div>
              <b>{v.text}</b>
              <span className="ex__clash-acts">
                {v.rows.map((r) => (
                  <span key={rowKey(r)}>
                    {isDirect(r) ? (
                      <Writable>
                        <Button
                          variant="outline"
                          disabled={isSent(r)}
                          why={isSent(r) ? 'Η εντολή έχει σταλεί· περιμένει το γραφείο' : ''}
                          onClick={() => setAsk({ clash: clashes[i], row: r })}
                        >
                          {isSent(r) ? 'Η εντολή περιμένει' : outButton(r)}
                        </Button>
                      </Writable>
                    ) : (
                      <small className="field__help">{fixNote(r)}</small>
                    )}
                    {!r.noApp && (
                      <Button variant="ghost" onClick={() => see(r)}>
                        {r.own ? 'Δες τον στους Στρατιώτες' : 'Δες τον στο «' + ((isDirect(r) ? r.officeName : r.viaName) || 'χωρίς όνομα') + '»'}
                      </Button>
                    )}
                  </span>
                ))}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <small className="field__help">{OUT_NOTE}</small>
      {ask && (
        <Dialog
          title={outButton(ask.row).replace(/…$/, '')}
          onClose={() => setAsk(null)}
          footer={
            <>
              <Button variant="outline" onClick={() => setAsk(null)}>
                Άκυρο
              </Button>
              <Button disabled={busy} onClick={send}>
                Στείλε την εντολή
              </Button>
            </>
          }
        >
          <p>{ask.row.name + ': βγαίνει από τη δύναμη του γραφείου «' + ask.row.officeName + '» από σήμερα.'}</p>
          <small className="field__help">{'Γιατί: ' + outWhy(ask.clash, ask.row)}</small>
        </Dialog>
      )}
    </Card>
  );
}
