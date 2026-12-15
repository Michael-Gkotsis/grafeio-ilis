// One piece of a header on the paper of the designer: a text line, a picture, the place/date line or a gap.
// Purpose: `ItemView` draws the piece as it will look; a selected text line becomes a field you type in.
// Does NOT: select, drag or save (HeadPaper.tsx and the edit hook do).
// Owner layer: renderer/entities/doc-head. Why: ported from main (screens/docHeads.ts ItemView).
// Covering test: test/screens-settings-guide.test.ts.
import type { CSSProperties } from 'react';
import { dmy } from '../../../../core/lib/dates';
import type { HeadAl, HeadItem } from '../../../../core/forms/docHead';
import { useStore } from '../../../shared/model';
import { useHeadImg } from '../model/useHeadImg';
import { Commit } from './Commit';

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const ALIGN: Record<HeadAl, 'left' | 'center' | 'right'> = { l: 'left', c: 'center', r: 'right' };

/** A picture piece: the picture, or a grey box saying why there is none. */
function PictureView({ it }: { it: Extract<HeadItem, { k: 'img' }> }) {
  const src = useHeadImg(it.id);
  const style: Vars = { '--ih': it.h, textAlign: ALIGN[it.al || 'l'] };
  if (it.side) {
    style.float = it.al === 'r' ? 'right' : 'left';
    style.margin = '0 6px 2px';
  }
  return (
    <div style={style}>
      {src ? (
        <img
          className="hd-img"
          src={src}
          alt=""
          draggable={false}
          style={{ filter: it.gray ? 'grayscale(1)' : undefined }}
        />
      ) : (
        <span className="hd-img hd-img--none" style={{ width: 'calc(var(--ih) * 100cqw / 21)' }}>
          {it.id ? (src === null ? 'λείπει το αρχείο' : '…') : 'εικόνα'}
        </span>
      )}
    </div>
  );
}

/** Props of `ItemView`: `sel` + `onText` turn a text line into a field. */
export interface ItemViewProps {
  it: HeadItem;
  sel?: boolean;
  onText?: (t: string) => void;
  /** The place of the «Τόπος και ημερομηνία» line; missing = the saved `settings.place` (the wizard passes the typed one). */
  place?: string;
}

/** The piece. */
export function ItemView({ it, sel, onText, place }: ItemViewProps) {
  const { state, today } = useStore();
  if (it.k === 'gap') return <div className="hd-gap" aria-hidden="true" />;
  if (it.k === 'date')
    return (
      <div className="hd-t">
        {(place ?? state.settings.place) || 'Τόπος'}, {dmy(today)}
      </div>
    );
  if (it.k === 'img') return <PictureView it={it} />;
  const style: Vars = {
    textAlign: ALIGN[it.al || 'l'],
    fontWeight: it.b ? 700 : undefined,
    fontStyle: it.i ? 'italic' : undefined,
    textDecoration: it.u ? 'underline' : undefined,
  };
  if (it.sz) style['--sz'] = it.sz;
  if (sel && onText)
    return (
      <Commit
        className="hd-t hd-inl"
        style={style}
        value={it.t}
        onCommit={onText}
        placeholder="γράψε εδώ"
        autoFocus={!it.t}
        aria-label="Κείμενο της γραμμής"
      />
    );
  return (
    <div className={'hd-t' + (it.t ? '' : ' hd-t--empty')} style={style}>
      {it.t || '(κενή γραμμή κειμένου)'}
    </div>
  );
}
