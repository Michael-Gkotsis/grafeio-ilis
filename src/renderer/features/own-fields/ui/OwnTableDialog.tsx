// biome-ignore-all lint/a11y/useSemanticElements: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/useFocusableInteractive: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/noStaticElementInteractions: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// «Συμπλήρωση σε πίνακα…»: a full window with one row for each person and one column for each own field of this desk.
//
// Purpose: `OwnTableDialog`: the table, its bar, the two small windows and ONE `setOwnMany` = one undo.
// Does NOT: make or change a field (OwnFieldsDialog.tsx) or hold the rules of a cell (model/table.ts).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { typeOf } from '../../../../core/people/ownFields';
import { useCapsInput } from '../../../shared/model';
import { Button, Dialog, DiscardAsk, VirtualList } from '../../../shared/ui';
import type { TableRow } from '../model/table';
import { type OwnTableModel, useOwnTable } from '../model/useOwnTable';
import { TABLE, useTableKeys } from '../model/useTableKeys';
import { CellPanel, FillAllDialog } from './OwnTableAsks';
import { OwnTableBar } from './OwnTableBar';
import { ActiveEditor } from './OwnTableCell';
import { OwnTableRow } from './OwnTableRow';

// The height the table may take: what the window leaves under the bar.
function useHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(420);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => el.clientHeight && setHeight(el.clientHeight));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, height };
}

function Grid({ m, leave, onFill }: { m: OwnTableModel; leave: () => void; onFill: (f: OwnField) => void }) {
  const caps = useCapsInput();
  const { box, onKeyDown, onPaste } = useTableKeys(m, leave);
  const { ref, height } = useHeight();
  const { rows, cols, cur, draft } = m;
  const pick = useRef(m.go);
  pick.current = m.go;
  // why: one function for the life of the table, else every row redraws at every key
  const [onPick] = useState(() => (r: number, c: number) => pick.current({ r, c }));
  const editor = (row: TableRow) =>
    cur && (
      <ActiveEditor
        key={row.ref + cols[cur.c].id}
        f={cols[cur.c]}
        personKey={row.ref}
        name={row.name}
        raw={m.rawOf(cols[cur.c], row)}
        typed={draft[row.ref]?.[cols[cur.c].id]}
        cur={cur}
        caps={caps}
        onWrite={(raw) => m.write(cols[cur.c], row.ref, raw)}
        onCur={m.setCur}
      />
    );
  const head = (
    <div className="owtb__head" role="row">
      <span className="owtb__name" role="columnheader">
        Ονοματεπώνυμο
      </span>
      {cols.map((f) => (
        <span className="owtb__th" role="columnheader" key={f.id}>
          <span title={f.name}>{f.name}</span>
          <Button variant="link" size="sm" onClick={() => onFill(f)}>
            Βάλε σε όλους…
          </Button>
        </span>
      ))}
    </div>
  );
  return (
    <div
      ref={ref}
      className="owtb__box"
      onKeyDown={onKeyDown}
      onPaste={onPaste}
      role="grid"
      aria-rowcount={rows.length}
    >
      <VirtualList
        items={rows}
        rowHeight={TABLE.row}
        height={height}
        head={head}
        headHeight={TABLE.head}
        minWidth={TABLE.name + cols.length * TABLE.col}
        resetKey={`${m.filter.q}|${m.filter.room}|${m.filter.empty}`}
        scrollRef={box}
        className="owtb__list-box"
        renderRow={(row, i, style: CSSProperties) => (
          <OwnTableRow
            key={row.ref}
            row={row}
            index={i}
            style={style}
            cols={cols}
            typed={draft[row.ref]}
            active={cur?.r === i ? cur.c : -1}
            editor={cur?.r === i ? editor(row) : null}
            onPick={onPick}
          />
        )}
      />
      {rows.length === 0 && <p className="note">{m.all.length ? 'Κανένας δεν ταιριάζει' : 'Δεν υπάρχουν άτομα'}</p>}
    </div>
  );
}

// Why «Αποθήκευση» is gray.
const whyNot = (m: OwnTableModel): string => {
  const { errors, rows } = m.changes;
  if (errors) return errors === 1 ? '1 τιμή δεν διαβάζεται' : errors + ' τιμές δεν διαβάζονται';
  return rows.length ? '' : 'Δεν άλλαξε τίποτα';
};

// The panel of the active `many` or `long` cell.
function Panel({ m }: { m: OwnTableModel }) {
  const { cur, at } = m;
  if (!cur?.open || !at || !['many', 'long'].includes(typeOf(at.f))) return null;
  return (
    <CellPanel
      f={at.f}
      name={at.row.name}
      raw={m.rawOf(at.f, at.row)}
      onDone={(raw) => m.write(at.f, at.row.ref, raw)}
      onClose={() => m.setCur({ ...cur, open: false })}
    />
  );
}

/** Props of `OwnTableDialog`. `who` 'p' = soldiers, 'c' = cadre. */
export interface OwnTableDialogProps {
  who: 'p' | 'c';
  onClose: () => void;
}

export function OwnTableDialog({ who, onClose }: OwnTableDialogProps) {
  const m = useOwnTable(who);
  const search = useRef<HTMLInputElement>(null);
  const [fillOf, setFill] = useState<OwnField | null>(null);
  const [asking, setAsking] = useState(false);
  const why = whyNot(m);
  const save = async () => {
    if (await m.save()) onClose();
  };
  return (
    <Dialog
      size="full"
      title={'Συμπλήρωση σε πίνακα: ' + (who === 'p' ? 'Στρατιώτες' : 'Στελέχη')}
      onClose={onClose}
      dirty={m.dirty}
      footer={
        <>
          <Button variant="outline" onClick={() => (m.dirty ? setAsking(true) : onClose())}>
            Άκυρο
          </Button>
          <Button disabled={!!why} why={why} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="owtb">
        <OwnTableBar m={m} search={search} />
        <Grid m={m} leave={() => search.current?.focus()} onFill={setFill} />
      </div>
      {fillOf && (
        <FillAllDialog
          f={fillOf}
          count={m.rows.length}
          onDone={(raw, onlyEmpty) => m.fill(fillOf, raw, onlyEmpty)}
          onClose={() => setFill(null)}
        />
      )}
      <Panel m={m} />
      {asking && (
        <DiscardAsk
          text="Όσα έγραψες εδώ δεν έχουν αποθηκευτεί. Αν κλείσεις, χάνονται."
          onStay={() => setAsking(false)}
          onLeave={onClose}
        />
      )}
    </Dialog>
  );
}
