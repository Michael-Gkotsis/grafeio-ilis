// «Εντολή για «<γραφείο>»»: the dialog that sends a command of the view of one office below as an order (L3.5c).
// Purpose: `OrderDialog` shows the sentence «Δεν αλλάζει τώρα…», asks an optional «Γιατί» and calls `orgOrder`.
// Does NOT: run the command (main tries it on the copy and keeps it in `ordersOut`) or change the copy shown.
// Owner layer: renderer/features/order-send. Covering test: test/levels-scope-orders.test.ts.
import { useState } from 'react';
import { useScope, type OrderAsk } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { useToast } from '../../../ui';
import { orderDone, orderIntro, orderSendError, orderTitle } from '../model/words';

/** `onClose` runs after the answer (the ask is resolved before). */
export function OrderDialog({ ask, onClose }: { ask: OrderAsk; onClose: () => void }) {
  const toast = useToast();
  const { noteOrder } = useScope();
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { name, id } = ask.office;
  const cancel = () => {
    ask.resolve(null);
    onClose();
  };
  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await window.api.orgOrder(id, ask.cmd, why.trim() || undefined);
      if (!r.ok) {
        setError(orderSendError(r.error));
        return;
      }
      toast({ text: orderDone(name, r.text) });
      noteOrder?.(); // main kept it in the own database; the own store is read again after the switch (guard off)
      ask.resolve(ask.copy);
      onClose();
    } catch (e) {
      setError(orderSendError(e instanceof Error ? e.message : ''));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={orderTitle(name)}
      description={orderIntro(name)}
      onClose={cancel}
      footer={
        <>
          <Button variant="outline" onClick={cancel}>
            Άκυρο
          </Button>
          <Button disabled={busy} onClick={send}>
            Στείλε εντολή
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="od-why">
          Γιατί
        </label>
        <textarea
          id="od-why"
          className="ui-input"
          data-autofocus=""
          rows={3}
          maxLength={300}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
      </div>
      {error && (
        <p role="alert" className="field__help">
          {error}
        </p>
      )}
    </Dialog>
  );
}
