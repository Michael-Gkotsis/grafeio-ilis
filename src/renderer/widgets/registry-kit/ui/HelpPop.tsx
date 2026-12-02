// The «?» button of a registry screen and the window with the explanation.
// Purpose: `HelpPop` shows a round «?» button; a press opens a dialog with the title and the paragraphs it is given.
// Does NOT: know what the screen does (the caller writes the text).
// Owner layer: renderer/widgets/registry-kit. Why: ported from main (screens/assets.ts HelpPop, #383): the explanation of a
//   tab lives away from the screen, in one place for «Οπλισμός» and «Οχήματα».
// Covering test: test/oplismos-redesign.test.ts, test/oximata-redesign.test.ts.
import { useState, type ReactNode } from 'react';
import { Button, Dialog, Icon } from '../../../shared/ui';

/** Props of `HelpPop`. */
export interface HelpPopProps {
  title: string;
  children: ReactNode;
}

/** The «?» and its window. */
export function HelpPop({ title, children }: HelpPopProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="op__help"
        aria-label="Βοήθεια"
        data-tip="Τι δείχνει αυτή η καρτέλα"
        onClick={() => setOpen(true)}
      >
        {Icon.help}
      </button>
      {open && (
        <Dialog
          title={title}
          onClose={() => setOpen(false)}
          footer={<Button onClick={() => setOpen(false)}>Εντάξει</Button>}
        >
          <div className="stack">{children}</div>
        </Dialog>
      )}
    </>
  );
}
