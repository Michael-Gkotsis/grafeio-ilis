// The paper of the designer: three boxes with the pieces of the header, which you click, drag and drop.
// Purpose: `HeadPaper` draws the boxes of one header with the faded sample of a form under them. A piece is selected
//   with a click or Enter; it moves by drag and drop (the mouse), or by the buttons of the side panel.
// Does NOT: save (it calls `edit.move` and `edit.edit`). «Όπως σήμερα» is shown read-only.
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts DesignTab, `zoneView`).
// Covering test: test/screens-settings-guide.test.ts.
import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { TODAY, ZONE_NAMES, type DocHead, type HeadItem } from '../../../../core/forms/docHead';
import type { SigForm } from '../../../../core/forms/sigs';
import { dropIndex } from '../model/headsView';
import type { HeadEdit } from '../model/useZonesEdit';
import { ItemView } from './ItemView';
import { Sample } from './Sample';

/** Props of `HeadPaper`. */
export interface HeadPaperProps {
  head: DocHead;
  edit: HeadEdit;
  sample: SigForm;
  /** The place for the date line (missing = the saved one). */
  place?: string;
}

type At = [number, number];

/** The drag state: where the piece comes from and where it would fall. */
function useDrag(edit: HeadEdit) {
  const [drop, setDrop] = useState<At | null>(null);
  const drag = useRef<At | null>(null);
  const start = (at: At) => (e: DragEvent) => {
    drag.current = at;
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', '');
    } catch {
      /* old Chromium: dragging works without data */
    }
  };
  const end = () => {
    drag.current = null;
    setDrop(null);
  };
  // where it falls: before the piece that is lower than the pointer
  const over = (zi: number) => (e: DragEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    e.preventDefault();
    const kids = [...e.currentTarget.querySelectorAll(':scope > .hd-fx > .hd-it')];
    const mid = kids.map((k) => k.getBoundingClientRect()).map((r) => r.top + r.height / 2);
    const at: At = [zi, dropIndex(mid, e.clientY)];
    if (!drop || drop[0] !== at[0] || drop[1] !== at[1]) setDrop(at);
  };
  const drops = (e: DragEvent) => {
    e.preventDefault();
    const from = drag.current;
    const to = drop;
    end();
    if (from && to) edit.move(from, to);
  };
  return { drop, setDrop, start, end, over, drops };
}

/** Props of `Zone`. */
interface ZoneProps {
  zi: number;
  head: DocHead;
  edit: HeadEdit;
  dr: ReturnType<typeof useDrag>;
  place?: string;
}

/** One box with its pieces. */
function Zone({ zi, head, edit, dr, place }: ZoneProps) {
  const isToday = head.id === TODAY;
  const { pick, setPick } = edit;
  const { drop } = dr;
  const keySelect = (i: number) => (e: KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setPick([zi, i]);
    }
  };
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a click on the empty paper only clears the selection; the pieces have keys
    // biome-ignore lint/a11y/noStaticElementInteractions: a drop zone for the dragged pieces; the pieces inside have keys
    <div
      className={'hd-zone' + (drop && drop[0] === zi ? ' is-over' : '')}
      data-zone={zi}
      onDragOver={isToday ? undefined : dr.over(zi)}
      onDrop={isToday ? undefined : dr.drops}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dr.setDrop((d) => (d && d[0] === zi ? null : d));
      }}
      onClick={() => setPick(null)}
    >
      <span className="hd-zone__lbl">{ZONE_NAMES[zi].toLocaleUpperCase('el-GR')}</span>
      {head.z[zi].map((it, i) => {
        const on = !!pick && pick[0] === zi && pick[1] === i;
        const inl = on && it.k === 'text';
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces have no id; the place is the identity
          <div key={i} className="hd-fx">
            {drop && drop[0] === zi && drop[1] === i && <div className="hd-drop" />}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: a button only while the header can be edited (not «Όπως σήμερα») */}
            {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: aria-pressed goes with role=button, which is set in the same cases */}
            <div
              className={'hd-it' + (on ? ' is-sel' : '')}
              draggable={!isToday && !inl}
              tabIndex={isToday ? undefined : 0}
              role={isToday ? undefined : 'button'}
              aria-pressed={isToday ? undefined : on}
              aria-label={isToday ? undefined : 'Κομμάτι ' + (i + 1) + ' στο κουτί ' + ZONE_NAMES[zi]}
              onClick={(e) => {
                e.stopPropagation();
                if (!isToday) setPick([zi, i]);
              }}
              onKeyDown={keySelect(i)}
              onDragStart={dr.start([zi, i])}
              onDragEnd={dr.end}
            >
              {inl && (
                <span
                  className="hd-grip"
                  draggable={true}
                  aria-hidden="true"
                  data-tip="Σύρε"
                  onDragStart={(e) => {
                    dr.start([zi, i])(e);
                    // the whole piece, not only the grip, is the picture of the drag
                    const piece = e.currentTarget.parentElement;
                    if (piece) e.dataTransfer.setDragImage(piece, 8, 8);
                  }}
                  onDragEnd={dr.end}
                >
                  ⠿
                </span>
              )}
              <ItemView
                it={it}
                sel={on}
                place={place}
                onText={(t) => edit.edit({ t } as Partial<HeadItem>, 'κείμενο')}
              />
            </div>
          </div>
        );
      })}
      {drop && drop[0] === zi && drop[1] === head.z[zi].length && <div className="hd-drop" />}
      {!head.z[zi].length && <span className="hd-zone__empty">{isToday ? '' : 'σύρε κάτι εδώ'}</span>}
    </div>
  );
}

/** The paper with its three boxes and the sample. */
export function HeadPaper({ head, edit, sample, place }: HeadPaperProps) {
  const dr = useDrag(edit);
  const isToday = head.id === TODAY;
  return (
    <div className="hd-stage">
      <div className={'hd-paper' + (isToday ? ' is-ro' : '')}>
        <div className="hd-zones">
          {[0, 1, 2].map((zi) => (
            <Zone key={zi} zi={zi} head={head} edit={edit} dr={dr} place={place} />
          ))}
        </div>
        <Sample form={sample} />
      </div>
      <p className="note hd-hint">
        {isToday
          ? 'Έτσι βγαίνει σήμερα.'
          : 'Πάτα ένα κομμάτι για να το αλλάξεις. Για να το μετακινήσεις, χρησιμοποίησε τα βελάκια «Μετακίνηση» στο πλαίσιο δεξιά ή σύρε το.'}
      </p>
    </div>
  );
}
