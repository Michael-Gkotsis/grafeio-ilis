// The side panel of «Στήσιμο › Στήλες»: the column that was pressed (mockup C13, right column).
// Purpose: `ColsPanel` shows «Στήλη N · «ΠΑΛΙΟ» → «ΝΕΟ»», the heading on the paper, «Τι μετρά», the group with its sentence,
//   ◀ ▶ and «+ Νέα στήλη δεξιά», «Αποθήκευση» and «Βγάλε τη στήλη» (own columns only, with the question).
// Does NOT: count, build a command (`model/colsDraft.ts`) or save more than ONE command for each press.
// Owner layer: renderer/pages/hkai. Why: PC.6b (Michael 15/12): a column of the form can change its heading only; the other things
//   (value, sum, order, delete) are for the unit's own columns, so the paper changes only where the user changes something.
// Covering test: test/pc6b-cols-screen.test.ts.
import { useState } from 'react';
import { HK_HEAD_MAX } from '../../../../../core/people/hkInfoCols';
import { useMapOpen, useStore } from '../../../../shared/model';
import { Alert, Button, Segmented } from '../../../../shared/ui';
import { HK } from '../../../../../shared/unit';
import { type PicCol, groupSentence, groupWord, panelTitle } from '../../model/colsView';
import { useColsEdit } from '../../model/useColsEdit';
import { ColsWhat } from './ColsWhat';

/** Props of {@link ColsPanel}. */
export interface ColsPanelProps {
  col: PicCol;
  cols: PicCol[];
  onOpen: (key: string) => void;
  onClose: () => void;
}

/** The question before a column is taken out. */
function DropAsk({ name, onYes, onNo }: { name: string; onYes: () => void; onNo: () => void }) {
  return (
    <Alert tone="warn">
      <span>
        Θα βγει η στήλη «{name}». Ό,τι τη χρησιμοποιούσε (υπηρεσίες, είδη άδειας, δηλώσεις) γυρνά στην προεπιλογή του
        και το Ιστορικό το γράφει· κανείς δεν χάνεται από την {HK()}.
      </span>
      <Button size="sm" onClick={onYes}>
        Βγάλ’ τη
      </Button>
      <Button size="sm" variant="ghost" onClick={onNo}>
        Άκυρο
      </Button>
    </Alert>
  );
}

/** The buttons under the group: ◀ ▶ and the new column. */
function MoveRow({ col, edit }: { col: PicCol; edit: ReturnType<typeof useColsEdit> }) {
  const mine = col.kind === 'own' || col.kind === 'info';
  return (
    <div className="hkcols__row">
      {mine && (
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={!edit.canMove(-1) || edit.dirty}
            why={edit.dirty ? 'Αποθήκευσε πρώτα' : 'Είναι ήδη πρώτη'}
            onClick={() => edit.move(-1)}
          >
            ◀ Αριστερά
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!edit.canMove(1) || edit.dirty}
            why={edit.dirty ? 'Αποθήκευσε πρώτα' : 'Είναι ήδη τελευταία'}
            onClick={() => edit.move(1)}
          >
            Δεξιά ▶
          </Button>
        </>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={!!edit.addWhy || edit.dirty}
        why={edit.addWhy || 'Αποθήκευσε πρώτα'}
        onClick={() => edit.add()}
      >
        + Νέα στήλη δεξιά
      </Button>
    </div>
  );
}

/** The panel. */
export function ColsPanel({ col, cols, onOpen, onClose }: ColsPanelProps) {
  const { state } = useStore();
  const openMap = useMapOpen();
  const edit = useColsEdit(col, onOpen, onClose);
  const [ask, setAsk] = useState(false);
  const d = edit.draft;
  const mine = col.kind === 'own' || col.kind === 'info';
  const ownFile = !!state.settings.forms?.hkai?.file;
  return (
    <aside className="hkstates__panel hkcols__panel">
      <h3 className="hkstates__title">{panelTitle(cols, col.key, state.settings, d.head)}</h3>
      <label className="field">
        <span className="field__label">Επικεφαλίδα στο χαρτί</span>
        <input
          className="ui-input"
          maxLength={HK_HEAD_MAX}
          value={d.head}
          onChange={(e) => edit.patch({ head: e.target.value })}
        />
      </label>
      <ColsWhat col={col} cols={cols} edit={edit} />
      <div className="hkcols__box">
        <span className="field__label">Ομάδα</span>
        {col.kind === 'own' ? (
          <Segmented
            value={d.grp}
            onChange={(grp) => edit.patch({ grp })}
            items={[
              { value: 'kol', label: 'Κωλυόμενοι' },
              { value: 'abs', label: 'Απόντες' },
            ]}
          />
        ) : (
          <span className="hkcols__fixed">{groupWord(col.grp)}</span>
        )}
        <p className="note">{groupSentence({ ...col, grp: col.kind === 'own' ? d.grp : col.grp }, state.settings)}</p>
        {(col.kind === 'own' || col.kind === 'state') && (
          <p className="note">Η νέα στήλη μπαίνει στο τέλος της ομάδας, πριν από το σύνολο.</p>
        )}
      </div>
      <MoveRow col={col} edit={edit} />
      <div className="hkcols__row">
        <Button
          size="sm"
          disabled={!edit.dirty || !d.head.trim() || (d.what === 'sum' && d.sum.length < 2)}
          why="Δεν άλλαξε κάτι ή λείπει όνομα ή στήλες"
          onClick={() => edit.save()}
        >
          Αποθήκευση
        </Button>
        {mine && (
          <Button size="sm" variant="ghost" onClick={() => setAsk(true)}>
            Βγάλε τη στήλη
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={onClose}>
          Κλείσε
        </Button>
      </div>
      {ask && <DropAsk name={col.head} onYes={() => edit.drop()} onNo={() => setAsk(false)} />}
      {!mine && (
        <p className="note">
          Οι στήλες του εντύπου της εφαρμογής δεν βγαίνουν· άλλαξε την επικεφαλίδα ή πέρασε τις καταστάσεις της αλλού.
        </p>
      )}
      {ownFile && (
        <p className="note">
          Στο Excel της μονάδας το ίδιο γίνεται στον «Χάρτη…» της {HK()}.{' '}
          <Button size="sm" variant="ghost" onClick={() => openMap('hkai')}>
            Άνοιξε τον χάρτη…
          </Button>
        </p>
      )}
    </aside>
  );
}
