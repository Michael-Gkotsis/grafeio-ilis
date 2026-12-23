// The window «Εξαγωγή καρτέλας»: what goes in at the left, the paper at the right, the three ways out at the bottom.
//
// Purpose: `CardExportDialog` = a full-window dialog over the person's card.
// Does NOT: hold state (model/useCardExport.ts) or make any file (main does).
// Owner layer: renderer/features/card-export. Why: a lazy chunk, loaded when the button is pressed.
// Covering test: test/card-export-ui.test.ts.
import type { CardWho } from '../../../../core/card';
import { Button, Dialog } from '../../../shared/ui';
import { useCardExport } from '../model/useCardExport';
import { CardPaper } from './CardPaper';
import { PickSide } from './PickSide';
import './cardExport.css';

export default function CardExportDialog({ who, name, onClose }: { who: CardWho; name: string; onClose(): void }) {
  const m = useCardExport(who);
  const off = m.blocked || m.busy;
  const why = m.days.wrong ? 'Διόρθωσε τις μέρες' : m.blocked ? 'Δεν έχεις διαλέξει τίποτα' : undefined;
  return (
    <Dialog
      size="full"
      title={'Εξαγωγή καρτέλας: ' + name}
      onClose={onClose}
      dirty={false}
      footer={
        <>
          {m.names.length > 0 && <span className="cardx__in">Μπαίνουν και: {m.names.join(', ')}</span>}
          <Button variant="outline" disabled={off} data-tip={why} onClick={() => m.run('xlsx')}>
            Αποθήκευση σε Excel
          </Button>
          <Button variant="outline" disabled={off} data-tip={why} onClick={() => m.run('pdf')}>
            Αποθήκευση PDF…
          </Button>
          <Button disabled={off} data-tip={why} onClick={() => m.run('print')}>
            Εκτύπωση…
          </Button>
        </>
      }
    >
      <div className="cardx">
        <PickSide m={m} />
        <CardPaper {...m.preview} />
      </div>
    </Dialog>
  );
}
