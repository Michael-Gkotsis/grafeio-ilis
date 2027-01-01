// One row of the «Στελέχη» table: drag handle, rank, names, ΑΜ, phone, role, the office («Όλη η Μονάδα» only), the
// status and the «Δήλωσε κατάσταση» button.
// Purpose: `cadreRow`, a plain function called by `CadreScreen` while it renders (not a component: render counts and
//   memo boundaries stay as they were).
// Does NOT: hold state: the drag state and the handlers come from `useCadre`.
// Owner layer: renderer/pages/cadre. Why: moved verbatim from screens/cadre.ts (Phase 6); the markup, keys and text
//   nodes are exactly what the htm version rendered.
// Covering test: test/screens-main.test.ts, test/cadre-page-view.test.ts, test/levels-17-readonly.test.ts.
import { Writable } from '../../../shared/model';
import type { DragEvent, KeyboardEvent, MouseEvent } from 'react';
import type { Cadre } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import { NoteDot } from '../../../entities/note';
import { cadreStatusBadge } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Badge, Button } from '../../../shared/ui';
import { cadreLeaving } from '../../../../core/people/leaveGroup';
import { daysTxt, type CadreSummary } from '../../../../shared/cadreBalance';
import type { useCadre } from '../model/useCadre';
import { ownRowCells } from './CadreOwn';
import { cadreShows } from '../model/cadreShows';

type CadreModel = ReturnType<typeof useCadre>;

// The first cell: the drag handle and the ▲ ▼ buttons (the same move as a drag, one step); empty in a read-only office.
function orderCell(m: CadreModel, c: Cadre, i: number) {
  if (m.readOnly) return <span />;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the span only stops the row click
    // biome-ignore lint/a11y/useKeyWithClickEvents: the buttons inside have their own keys
    <span className="cadre-ord" onClick={(e: MouseEvent<HTMLSpanElement>) => e.stopPropagation()}>
      <span className="drag-h" aria-hidden="true" data-tip="Σύρε για να αλλάξεις σειρά (ή Alt+↑/↓)">
        ⠿
      </span>
      <button
        type="button"
        className="cadre-ord__b"
        aria-label={'Πιο πάνω: ' + c.last}
        disabled={i === 0}
        onClick={() => m.move(c.id, m.rows[i - 1].id, false)}
      >
        ▲
      </button>
      <button
        type="button"
        className="cadre-ord__b"
        aria-label={'Πιο κάτω: ' + c.last}
        disabled={i === m.rows.length - 1}
        onClick={() => m.move(c.id, m.rows[i + 1].id, true)}
      >
        ▼
      </button>
    </span>
  );
}

// Drop target: the row under the pointer and whether the dragged one lands in its lower half.
function dragOver(e: DragEvent<HTMLDivElement>, m: CadreModel, id: string) {
  const { drag, over, setOver } = m;
  if (!drag) return;
  e.preventDefault();
  const r = e.currentTarget.getBoundingClientRect();
  const after = e.clientY > r.top + r.height / 2;
  if (over?.id !== id || over.after !== after) setOver({ id, after });
}

// Enter opens the card; Alt+↑/↓ moves the row one place (to the neighbour in the shown rows; not in a read-only office).
function keyDown(e: KeyboardEvent<HTMLDivElement>, m: CadreModel, c: Cadre, i: number) {
  if (e.key === 'Enter') m.openCard(c.id);
  else if (!m.readOnly && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault();
    const nb = m.rows[i + (e.key === 'ArrowUp' ? -1 : 1)];
    if (nb) m.move(c.id, nb.id, e.key === 'ArrowDown');
  }
}

// the chip says nothing of a closed ΗΚΑΙ (its third argument)
const statusChip: (
  st: Parameters<typeof cadreStatusBadge>[0],
  lists?: Parameters<typeof cadreStatusBadge>[1],
  hkai?: boolean,
) => ReturnType<typeof cadreStatusBadge> = cadreStatusBadge;

/** The narrow columns, one per kind of leave and «Απαλλ.»: what is left, red below 0; empty for a member who is out of strength. */
function leaveCells(sm: CadreSummary | undefined, lvCols: CadreModel['lvCols'], year: number) {
  return (
    <>
      {lvCols.map((q) => {
        const b = sm?.quotas.find((x) => x.quota.id === q.id);
        return (
          <span
            key={q.id}
            className="cadre-lv num"
            data-tip={
              b ? q.name + ': μένουν ' + daysTxt(b.left) + ' από ' + daysTxt(b.entitled) + ' το ' + year : undefined
            }
            style={b && b.left < 0 ? { color: 'var(--bad)' } : undefined}
          >
            {b ? daysTxt(b.left) + '/' + daysTxt(b.entitled) : ''}
          </span>
        );
      })}
      <span
        key="apal"
        className="cadre-lv num"
        data-tip={sm ? 'Απαλλαγές που μένουν' : undefined}
        style={sm && sm.apal < 0 ? { color: 'var(--bad)' } : undefined}
      >
        {sm ? daysTxt(sm.apal) : ''}
      </span>
    </>
  );
}

// The drag of a row (manual order); a read-only office gets none: its order is a copy that never changes here.
function dragProps(m: CadreModel, id: string) {
  const { drag, over, setDrag, end } = m;
  if (m.readOnly) return {};
  return {
    draggable: 'true' as const,
    onDragStart: (e: DragEvent<HTMLDivElement>) => {
      setDrag(id);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    },
    onDragEnd: end,
    onDragOver: (e: DragEvent<HTMLDivElement>) => dragOver(e, m, id),
    onDrop: (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (drag && over) m.move(drag, over.id, over.after);
      end();
    },
  };
}

/** The table row of member `c` at position `i` of the shown rows. */
export function cadreRow(c: Cadre, i: number, m: CadreModel) {
  const { stOf, marks, card, drag, over, sums, year, lvCols } = m;
  const st = stOf.get(c.id);
  const sm = c.active ? sums.get(c.id) : undefined;
  const leaving = cadreLeaving(c, m.today);
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, a div with role="row" as before
    <div
      key={c.id}
      className={cx(
        'ptable__row',
        i % 2 === 1 && 'is-odd',
        card === c.id && 'is-sel',
        drag === c.id && 'is-drag',
        over?.id === c.id && drag !== c.id && (over.after ? 'is-drop-after' : 'is-drop-before'),
      )}
      style={m.own.table.row}
      role="row"
      tabIndex={0}
      {...dragProps(m, c.id)}
      onClick={() => m.openCard(c.id)}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => keyDown(e, m, c, i)}
    >
      {orderCell(m, c, i)}
      <span className="num muted">{i + 1}</span>
      <span data-tip={rankTxt(c)}>{rankTxt(c)}</span>
      <span>{c.spec || ''}</span>
      <span data-tip={c.last}>
        <b>{c.last}</b>
        {marks.get('c' + c.id) && <NoteDot m={marks.get('c' + c.id)} />}
      </span>
      <span data-tip={c.first}>
        {c.first}
        {c.sex && (
          <small className="muted" data-cadre-sex="" data-tip={c.sex === 'Α' ? 'Φύλο: άνδρας' : 'Φύλο: γυναίκα'}>
            {' ' + c.sex}
          </small>
        )}
        {leaving && (
          <small className="muted" data-cadre-leaving="" data-tip={leaving.line}>
            {' · ' + leaving.mark}
          </small>
        )}
      </span>
      <span className="num">{c.am || ''}</span>
      <span className="num">{c.phone || ''}</span>
      <span data-tip={c.role || undefined}>{c.role || ''}</span>
      {ownRowCells(m, c.id)}
      {m.withOffice && <span data-tip={c.sub && c.sub.length > 12 ? c.sub : undefined}>{c.sub || ''}</span>}
      <span className="badges">
        {c.active ? statusChip(st, m.state.settings.lists, cadreShows(m.state.settings).hkai) : <Badge tone="outline">Εκτός δύναμης</Badge>}
      </span>
      {leaveCells(sm, lvCols, year)}
      {!m.withOffice && buttonCell(c, m)}
    </div>
  );
}

/** The last cell: «Δήλωσε κατάσταση» for an active member (own office only; read only scopes have no such column). */
function buttonCell(c: Cadre, m: CadreModel) {
  const hkai = cadreShows(m.state.settings).hkai;
  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: frozen DOM, the span only stops the row click */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: frozen DOM, the span only stops the row click */}
      <span onClick={(e: MouseEvent<HTMLSpanElement>) => e.stopPropagation()}>
        {c.active && (
          <Writable>
          <Button
            size="sm"
            variant="outline"
            aria-label={'Δήλωσε κατάσταση: ' + rankTxt(c) + ' ' + c.last}
            onClick={() => m.setStFor({ c })}
            data-tip={(hkai ? 'Κατάσταση της ' + HK() : 'Κατάσταση') + ': υπηρεσία, ΕΥ, άδεια, νοσοκομείο…'}
            data-tip-side="left"
          >
            {m.mid ? 'Δήλωσε' : 'Δήλωσε κατάσταση'}
          </Button>
          </Writable>
        )}
      </span>
    </>
  );
}
