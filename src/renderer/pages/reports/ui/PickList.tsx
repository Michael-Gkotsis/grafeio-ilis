// Έντυπα: the list «Μπαίνουν» of a form (who is in it for the day), with the word buttons of a row: «Άλλος» another
// random one, «Βγάλε» take him out this time, «Ποτέ» never in this form. It is the tab «Ποιοι μπαίνουν» of the form
// page and the list of «Βγάλε…».
// Purpose: `PickList`.
// Does NOT: decide who is in (model/usePick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; Έντυπα redesign step D (plan
//   `designs/entypa-ux-2026-12-05/sxedio.md` section 4.3, picture 05) gave the rows two lines and word buttons.
// Covering test: test/reports-pick-step.test.ts, test/rep-page.test.ts, test/screens-dialogs-forms.test.ts.
import { memo, useCallback, useMemo, useRef, type CSSProperties } from 'react';
import { dm } from '../../../../shared/dates';
import { roomWord, type Person, type Settings, type Status } from '../../../../shared/domain';
import { rankTxt, statusLbl } from '../../../../shared/ranks';
import { rowNoun, type RepKind, type Row } from '../../../../shared/reports';
import { PersonPicker } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Button, VirtualList, useViewportHeight } from '../../../shared/ui';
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
  /** The room settings (own room names, PR 2.29); a prop, so a command does not draw every row again. */
  rooms?: Settings['rooms'];
}

const PickRow = memo(function PickRow({ x: row, i, kind, onSwap, onX, onNever, times, style, grp, rooms }: PickRowProps) {
  const x = row as RowView;
  const t = times ? times[x.id] || 0 : -1;
  const nm = nameOf(row);
  const info = [
    rankTxt(x),
    kind !== 'cadre' && x.room != null ? roomWord({ rooms }, x.room) : '',
    kind === 'status' && x.st ? statusLbl(x.st) + ' ' + dm(x.st.from) + '–' + (x.st.open ? '…' : dm(x.st.to)) : '',
    kind === 'duty' && x.seat ? x.seat.label : '',
    kind === 'weapon' ? x.weapon || '' : '',
    kind === 'wmove' && x.m ? x.m.weapon + ' · ' + x.m.reason + ' ' + x.m.outTime : '',
    t >= 0 ? (t ? 'βγήκε ' + t + (t === 1 ? ' φορά' : ' φορές') : 'πρώτη φορά') : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of the virtual list is a div with an absolute place
    <div role="listitem" className="repwho__row" style={style}>
      <span className="repwho__n">{i + 1}</span>
      <span className="repwho__t">
        <span className="repwho__name">
          <b>{nm || '(κενή θέση)'}</b>
          {grp != null && grp >= 0 && (
            <span className={'rep-gb rep-gb--' + Math.min(grp + 1, 4)} data-tip={'Περνά την ομάδα ' + (grp + 1)}>
              {'Ομ. '}
              {grp + 1}
            </span>
          )}
        </span>
        <small data-tip={info.length > 40 ? info : undefined}>{info}</small>
      </span>
      <span className="repwho__acts">
        {onSwap && (
          <button
            type="button"
            className="repwho__b"
            aria-label={'Άλλος τυχαίος αντί για ' + nm}
            data-tip="Άλλος τυχαίος στη θέση του"
            onClick={() => onSwap(x.id)}
          >
            Άλλος
          </button>
        )}
        {onX && (
          <button
            type="button"
            className="repwho__b repwho__b--out"
            aria-label={'Βγάλε τον ' + nm}
            data-tip="Βγαίνει μόνο αυτή τη φορά"
            onClick={() => onX(x.id)}
          >
            Βγάλε
          </button>
        )}
        {onNever && (
          <button
            type="button"
            className="repwho__b repwho__b--out"
            aria-label={'Ποτέ ο ' + nm}
            data-tip="Να μη μπαίνει ποτέ σε αυτό το έντυπο"
            onClick={() => onNever(x.id as number)}
          >
            Ποτέ
          </button>
        )}
      </span>
    </div>
  );
});
const PICK_H = 44; // the height of a row (fixed: only the rows on view are drawn)

/**
 * Props of `PickList`. `onNever` = «Ποτέ σε αυτό το έντυπο» (the caller keeps it in the form). `fill` = the list is
 * the right column of the form page and takes the height of the window; else (a dialog) it takes less than half.
 */
export interface PickListProps {
  p: PickModel;
  kind: RepKind;
  onNever?: (id: number) => void;
  fill?: boolean;
}

// the px of the form page around the list: top bar, title line, line of steps, pane head, list head and foot, bottom bar
const PAGE_REST = 392;

/** The list «Μπαίνουν»: how many, from how many, the rows, «⟳ Τράβηξε ξανά» and the field that adds one by name. */
export function PickList({ p, kind, onNever, fill }: PickListProps) {
  const who = rowNoun(kind);
  const rooms = useStore().state.settings.rooms;
  const inList = useMemo(() => new Set<Id>(p.rows.map((x) => x.id)), [p.rows]);
  const na = useCallback((x: Person) => (inList.has(x.id) ? 'Είναι ήδη μέσα' : null), [inList]);
  // the same button functions for every row: when a filter changes, only the rows that changed are drawn again
  const cb = useRef({ p, onNever });
  cb.current = { p, onNever };
  const swap = useCallback((id: Id) => cb.current.p.replace(id), []);
  const out = useCallback((id: Id) => cb.current.p.remove(id), []);
  const never = useCallback((id: number) => cb.current.onNever?.(id), []);
  const tall = useViewportHeight(PAGE_REST);
  const half = Math.round(useViewportHeight(0) * 0.46);
  return (
    <div className="repwho">
      <div className="repwho__head">
        <b>
          {p.rows.length} {who}
        </b>
        <span className="muted">
          {p.random
            ? 'με κλήρωση από ' + p.pool.length + ' που περνούν τους όρους'
            : p.rows.length < p.pool.length
              ? 'από ' + p.pool.length + ' που περνούν τους όρους'
              : ''}
          {p.recent ? ' (εκτός ' + p.recent + ' που βγήκαν πρόσφατα)' : ''}
        </span>
      </div>
      {p.rows.length ? (
        // biome-ignore lint/a11y/useSemanticElements: the rows are divs of the virtual list
        <div role="list" aria-label={'Μπαίνουν: ' + p.rows.length}>
          <VirtualList
            className="repwho__list"
            items={p.rows}
            rowHeight={PICK_H}
            height={fill ? tall : half}
            renderRow={(x, i, style) => (
              <PickRow
                key={x.id}
                x={x}
                i={i}
                kind={kind}
                rooms={rooms}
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
        <div className="empty">Κανείς δεν περνά τους όρους.</div>
      )}
      {(p.random || p.manual) && (
        <div className="repwho__foot">
          {p.random && (
            <Button
              size="sm"
              variant="outline"
              disabled={!p.pool.length}
              why="Κανείς δεν περνά τους όρους"
              onClick={p.reroll}
              data-tip="Νέα κλήρωση για όλους"
            >
              ⟳ Τράβηξε ξανά
            </Button>
          )}
          {p.manual && (
            <PersonPicker
              placeholder="Βάλε συγκεκριμένο: επώνυμο, όνομα ή ΑΣΜ…"
              unavailable={na}
              onChange={(id) => p.add(id)}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** The rows of a table of records, by the name the paper gives each; nothing is picked here. */
export function RecList({ names, label }: { names: string[]; label: string }) {
  const tall = useViewportHeight(PAGE_REST);
  if (!names.length)
    return (
      <div className="repwho">
        <div className="empty">Καμία γραμμή.</div>
      </div>
    );
  return (
    <div className="repwho">
      {/* biome-ignore lint/a11y/useSemanticElements: the rows are divs of the virtual list */}
      <div role="list" aria-label={label}>
        <VirtualList
          className="repwho__list"
          items={names}
          rowHeight={PICK_H}
          height={tall}
          renderRow={(name, i, style) => (
            // biome-ignore lint/a11y/useSemanticElements: a row of the virtual list is placed by `style`, as PickRow
            <div key={i} role="listitem" className="repwho__row" style={style}>
              <span className="repwho__n">{i + 1}</span>
              <span className="repwho__t">{name}</span>
            </div>
          )}
        />
      </div>
    </div>
  );
}
