// Έντυπα: the list «Μπαίνουν» of a form (who is in it for the day), with the buttons of a row: «Ποτέ», «⟳» another
// random one, «✕» take him out this time.
// Purpose: `PickList`.
// Does NOT: decide who is in (model/usePick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts, test/screens-dialogs-forms.test.ts.
import { memo, useCallback, useMemo, useRef, type CSSProperties } from 'react';
import { dm } from '../../../../shared/dates';
import type { Person, Status } from '../../../../shared/domain';
import { rankTxt, statusLbl } from '../../../../shared/ranks';
import { rowNoun, type RepKind, type Row } from '../../../../shared/reports';
import { PersonPicker } from '../../../entities/person';
import { Button, Icon, VirtualList, useViewportHeight } from '../../../shared/ui';
import { nameOf } from '../model/text';
import type { PickModel } from '../model/usePick';

type Id = number | string;

// what a row of any kind may carry, for the small text next to the name
interface RowView {
  id: Id;
  rank?: string | null;
  origin?: string | null;
  room?: number | null;
  weapon?: string | null;
  st?: Status;
  seat?: { label: string };
  m?: { weapon: string; reason: string; outTime: string };
}

interface PickRowProps {
  x: Row;
  i: number;
  kind: RepKind;
  onSwap: ((id: Id) => void) | null;
  onX: ((id: Id) => void) | null;
  onNever: ((id: number) => void) | null;
  times: Record<string, number> | null;
  style: CSSProperties;
  /** The filter group the person passes (from 0), when the form has groups. */
  grp?: number | null;
}

const PickRow = memo(function PickRow({ x: row, i, kind, onSwap, onX, onNever, times, style, grp }: PickRowProps) {
  const x = row as RowView;
  const t = times ? times[x.id] || 0 : -1;
  const nm = nameOf(row);
  const info = [
    rankTxt(x),
    kind !== 'cadre' && x.room != null ? 'Θ' + x.room : '',
    kind === 'status' && x.st ? statusLbl(x.st) + ' ' + dm(x.st.from) + '–' + (x.st.open ? '…' : dm(x.st.to)) : '',
    kind === 'duty' && x.seat ? x.seat.label : '',
    kind === 'weapon' ? x.weapon || '' : '',
    kind === 'wmove' && x.m ? x.m.weapon + ' · ' + x.m.reason + ' ' + x.m.outTime : '',
    t >= 0 ? (t ? 'βγήκε ' + t + (t === 1 ? ' φορά' : ' φορές') : 'πρώτη φορά') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
    <div role="listitem" className="rep-picks__row" style={style}>
      <span className="rep-picks__n">{i + 1}</span>
      <b>{nm || '(κενή θέση)'}</b>
      {grp != null && grp >= 0 && (
        <span className={'rep-gb rep-gb--' + Math.min(grp + 1, 4)} data-tip={'Περνά την ομάδα ' + (grp + 1)}>
          {'Ομ. '}
          {grp + 1}
        </span>
      )}
      <small data-tip={info.length > 40 ? info : undefined}>{info}</small>
      <span className="rep-picks__acts">
        {onNever && (
          <button
            type="button"
            className="rep-picks__never"
            aria-label={'Ποτέ ο ' + nm}
            data-tip="Να μη μπαίνει ποτέ σε αυτό το έντυπο"
            onClick={() => onNever(x.id as number)}
          >
            Ποτέ
          </button>
        )}
        {onSwap && (
          <button
            type="button"
            className="rep-picks__x"
            aria-label={'Άλλος τυχαίος αντί για ' + nm}
            data-tip="Άλλος τυχαίος στη θέση του"
            onClick={() => onSwap(x.id)}
          >
            ⟳
          </button>
        )}
        {onX && (
          <button
            type="button"
            className="rep-picks__x"
            aria-label={'Βγάλε τον ' + nm}
            data-tip="Βγάλ' τον (αυτή τη φορά)"
            onClick={() => onX(x.id)}
          >
            {Icon.x}
          </button>
        )}
      </span>
    </div>
  );
});
const PICK_H = 30; // the height of a row (fixed: only the rows on view are drawn)

/** Props of `PickList`. `onNever` = «Ποτέ σε αυτό το έντυπο» (the caller keeps it in the form). */
export interface PickListProps {
  p: PickModel;
  kind: RepKind;
  onNever?: (id: number) => void;
}

/** The list «Μπαίνουν»: how many, from how many, «⟳ Ξανά τυχαία», the rows, and the field that adds one by name. */
export function PickList({ p, kind, onNever }: PickListProps) {
  const who = rowNoun(kind);
  const inList = useMemo(() => new Set<Id>(p.rows.map((x) => x.id)), [p.rows]);
  const na = useCallback((x: Person) => (inList.has(x.id) ? 'Είναι ήδη μέσα' : null), [inList]);
  // the same button functions for every row: when a filter changes, only the rows that changed are drawn again
  const cb = useRef({ p, onNever });
  cb.current = { p, onNever };
  const swap = useCallback((id: Id) => cb.current.p.replace(id), []);
  const out = useCallback((id: Id) => cb.current.p.remove(id), []);
  const never = useCallback((id: number) => cb.current.onNever?.(id), []);
  const height = Math.round(useViewportHeight(0) * 0.46);
  return (
    <div className="rep-picks">
      <div className="rep-picks__head">
        <b>
          {p.rows.length} {who}
        </b>
        <span className="muted">
          {p.random
            ? 'τυχαία από ' + p.pool.length + ' που περνούν τα φίλτρα'
            : p.rows.length < p.pool.length
              ? 'από ' + p.pool.length + ' που περνούν τα φίλτρα'
              : ''}
          {p.recent ? ' (εκτός ' + p.recent + ' που βγήκαν πρόσφατα)' : ''}
        </span>
        {p.random && (
          <Button
            size="sm"
            variant="outline"
            disabled={!p.pool.length}
            onClick={p.reroll}
            data-tip="Νέα κλήρωση για όλους"
          >
            ⟳ Ξανά τυχαία
          </Button>
        )}
      </div>
      {p.rows.length ? (
        // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
        <div role="list" aria-label={'Μπαίνουν: ' + p.rows.length}>
          <VirtualList
            className="rep-picks__list"
            items={p.rows}
            rowHeight={PICK_H}
            height={height}
            renderRow={(x, i, style) => (
              <PickRow
                key={x.id}
                x={x}
                i={i}
                kind={kind}
                times={p.times}
                style={style}
                grp={p.gm ? p.gm.get(x.id) : null}
                onSwap={p.random ? swap : null}
                onX={p.random || p.manual ? out : null}
                onNever={p.manual && onNever ? never : null}
              />
            )}
          />
        </div>
      ) : (
        <div className="empty">Κανείς δεν περνά τα φίλτρα.</div>
      )}
      {p.manual && (
        <div className="rep-picks__add">
          <PersonPicker
            placeholder="Βάλε συγκεκριμένο: επώνυμο, όνομα ή ΑΣΜ…"
            unavailable={na}
            onChange={(id) => p.add(id)}
          />
        </div>
      )}
    </div>
  );
}
