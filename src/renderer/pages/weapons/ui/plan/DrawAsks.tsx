// The small windows of the drawing mode: a new name, the delete of a room, and a save that loses places.
//
// Purpose: `DrawAsks`.
// Does NOT: run a command (model/plan/useDraw.ts).
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import { useState, type ReactNode } from 'react';
import { Button, Dialog } from '../../../../shared/ui';
import type { Draw } from '../../model/plan/useDraw';
import { weaponsWord } from '../../model/plan/words';

/** Which window is open. */
export type Ask = 'name' | 'delete' | 'lose';

interface AskProps {
  title: string;
  ok: string;
  onOk: () => void;
  onClose: () => void;
  disabled?: boolean;
  alert?: boolean;
  children: ReactNode;
}

function AskDialog(p: AskProps) {
  return (
    <Dialog
      role={p.alert ? 'alertdialog' : 'dialog'}
      title={p.title}
      onClose={p.onClose}
      footer={
        <>
          <Button variant="ghost" onClick={p.onClose}>
            Άκυρο
          </Button>
          <Button disabled={p.disabled} why="Γράψε όνομα" onClick={p.onOk}>
            {p.ok}
          </Button>
        </>
      }
    >
      {p.children}
    </Dialog>
  );
}

function NameDialog({ d, onClose }: { d: Draw; onClose: () => void }) {
  const [name, setName] = useState(d.plan.name);
  const ok = () => {
    d.rename(name.trim());
    onClose();
  };
  return (
    <AskDialog title="Μετονομασία" ok="Εντάξει" disabled={!name.trim()} onOk={ok} onClose={onClose}>
      <input
        className="ui-input"
        aria-label="Όνομα χώρου"
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && name.trim()) ok();
        }}
      />
    </AskDialog>
  );
}

/** The window `ask`, if any. */
export function DrawAsks({ d, ask, onClose }: { d: Draw; ask: Ask | null; onClose: () => void }) {
  if (ask === 'name') return <NameDialog d={d} onClose={onClose} />;
  if (ask === 'delete')
    return (
      <AskDialog
        alert
        title={`Σβήσε τον χώρο «${d.plan.name}»`}
        ok="Σβήσε τον χώρο"
        onClose={onClose}
        onOk={() => {
          onClose();
          void d.remove();
        }}
      >
        <p className="armory__note">Σβήνεται μόνο το σχέδιο. Τα όπλα κρατούν τις θέσεις τους.</p>
      </AskDialog>
    );
  if (ask !== 'lose') return null;
  const n = d.losing();
  return (
    <AskDialog
      alert
      title="Αποθήκευση της κάτοψης"
      ok="Αποθήκευση"
      onClose={onClose}
      onOk={() => {
        onClose();
        void d.saveAndClose();
      }}
    >
      <p className="armory__note">
        {weaponsWord(n)} {n === 1 ? 'μένει' : 'μένουν'} εκτός σχεδίου. Οι θέσεις των όπλων δεν αλλάζουν.
      </p>
    </AskDialog>
  );
}
