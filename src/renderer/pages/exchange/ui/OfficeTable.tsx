// The table «Γραφεία» of «Ανταλλαγή»: one row per office, the cells «Ήρθε τελευταίο», «Έφυγε τελευταίο», «Περιμένουν» and «Στείλε…».
// Purpose: `OfficeTable`. A row of the office above has «Στείλε…» (the package: the question «Πού;»); a row of an office below that sent a
//   position has «Στείλε…» with the menu «Σε USB» / «Σε αρχείο…» (the answer). An office with no offices below shows «Έφυγε» first.
// Does NOT: hold state (model/useExchange.ts), write anything (the callbacks do) or decide the words (model/cells.ts).
// Owner layer: renderer/pages/exchange. Why: ui/ExchangeScreen.tsx stays short (L2.8, mockups 5 and 6).
// Covering test: test/levels-exchange-cells.test.ts.
import { NOAPP_MARK } from '../../../features/noapp-office';
import { levelNoun } from '../../../features/org-send';
import { Badge, Button, Card, MoreMenu } from '../../../shared/ui';
import type { ExCell } from '../model/cells';
import type { ExLine } from '../model/view';

/** One cell: the main line, the chip, the small line. */
function Cell({ cell, cls }: { cell: ExCell; cls: string }) {
  return (
    <span className={cls}>
      {cell.main && <span>{cell.main}</span>}
      {cell.chip && (
        <Badge tone={cell.chip.tone} className="ex-cell__chip">
          {cell.chip.text}
        </Badge>
      )}
      {cell.small && <small>{cell.small}</small>}
    </span>
  );
}

/** The action of a row: «Στείλε…» for the package, or the menu of the answer. */
function RowAct({
  line,
  onSend,
  onAnswer,
  onForm,
}: {
  line: ExLine;
  onSend: () => void;
  onAnswer: (id: string, place: 'usb' | 'file') => void;
  onForm: (id: string) => void;
}) {
  if (line.noApp)
    return (
      <Button size="sm" variant="outline" onClick={() => onForm(line.id)}>
        Φτιάξε το Excel…
      </Button>
    );
  if (line.up)
    return (
      <Button size="sm" variant="outline" onClick={onSend}>
        Στείλε…
      </Button>
    );
  if (!line.answerable) return null;
  const pick = (place: 'usb' | 'file') => () => onAnswer(line.id, place);
  return (
    <MoreMenu
      label="Στείλε…"
      name={'Στείλε απάντηση: ' + line.name}
      sections={[
        {
          key: 'answer',
          title: 'Απάντηση στο ' + (line.name || 'γραφείο'),
          rows: [
            { key: 'usb', label: 'Σε USB', onClick: pick('usb') },
            { key: 'file', label: 'Σε αρχείο…', onClick: pick('file') },
          ],
        },
      ]}
    />
  );
}

/** The table; `wentFirst` puts «Έφυγε τελευταίο» before «Ήρθε τελευταίο» (the company, which mostly sends). */
export function OfficeTable({
  lines,
  wentFirst,
  onSend,
  onAnswer,
  withOrders = false,
  onOrders = () => {},
  onForm = () => {},
  differs = {},
  onDiff = () => {},
  noun = levelNoun,
}: {
  lines: ExLine[];
  wentFirst: boolean;
  onSend: () => void;
  onAnswer: (id: string, place: 'usb' | 'file') => void;
  /** L3.5b: the column «Εντολές» (only for an office with offices below). */
  withOrders?: boolean;
  onOrders?: (id: string) => void;
  /** L6.3: «Φτιάξε το Excel…» of an office with no app. */
  onForm?: (id: string) => void;
  /** «διαφέρει: …» by office id, and its «Δες…». */
  differs?: Record<string, string>;
  onDiff?: (id: string) => void;
  /** The noun of an office below, by its unit kind (`useOfficeNoun`). */
  noun?: (office: ExLine) => string;
}) {
  const withExt = lines.some((l) => !!l.ext); // L4.5: only when some company has a man in a seat of this unit
  const rowCls = (extra: string) =>
    'ex-row' + extra + (withOrders ? ' ex-row--ord' : '') + (withExt ? ' ex-row--ext' : '');
  const heads = wentFirst ? ['Έφυγε τελευταίο', 'Ήρθε τελευταίο'] : ['Ήρθε τελευταίο', 'Έφυγε τελευταίο'];
  return (
    <Card flush={true} title="Γραφεία">
      <ul className="ex-list">
        <li className={rowCls(' ex-row--head')} aria-hidden="true">
          <span>Γραφείο</span>
          <span>{heads[0]}</span>
          <span>{heads[1]}</span>
          <span>Περιμένουν</span>
          {withOrders && <span>Εντολές</span>}
          {withExt && <span>Υπηρεσίες</span>}
          <span />
        </li>
        {lines.map((l) => {
          const [a, b] = wentFirst ? [l.cells.went, l.cells.came] : [l.cells.came, l.cells.went];
          return (
            <li key={l.id} className={rowCls('')}>
              <span className="ex-row__name">
                <b>{l.name || 'Γραφείο χωρίς όνομα'}</b>
                <small>
                  {(l.up ? levelNoun(l) : noun(l)) + (l.up ? ' · πάνω από εσένα' : ' · κάτω από εσένα') + (l.noApp ? ' · ' + NOAPP_MARK : '')}
                </small>
                {l.bad && <small className="ex-row__bad">{l.bad}</small>}
                {differs[l.id] && (
                  <span className="ex-row__diff">
                    <small>{differs[l.id]}</small>
                    <Button size="sm" variant="outline" onClick={() => onDiff(l.id)}>
                      Δες…
                    </Button>
                  </span>
                )}
              </span>
              <Cell cell={a} cls="ex-cell" />
              <Cell cell={b} cls="ex-cell" />
              <Cell cell={l.cells.waits} cls="ex-cell" />
              {withOrders &&
                (l.noApp ? (
                  <span className="ex-cell">—</span>
                ) : l.orders && !l.up ? (
                  <button
                    type="button"
                    className="ex-cell ex-cell--btn"
                    onClick={() => onOrders(l.id)}
                    aria-label={'Εντολές για «' + l.name + '»'}
                  >
                    <Cell cell={l.orders} cls="ex-cell" />
                  </button>
                ) : (
                  <span />
                ))}
              {withExt && (l.ext ? <Cell cell={l.ext} cls="ex-cell" /> : <span />)}
              <span className="ex-row__act">
                <RowAct line={l} onSend={onSend} onAnswer={onAnswer} onForm={onForm} />
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
