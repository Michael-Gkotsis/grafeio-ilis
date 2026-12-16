// The three small live papers of step 5 (mockup A5): ΗΚΑΙ/ΗΚΑΛ, ΦΡΟΥΡΑ and Ημερήσια Διαταγή with the header being made.
//
// Purpose: `HeadLive` draws the header boxes of each paper as a picture from the draft; the piece the user edits is marked.
// Does NOT: render a real form, read the saved headers or write anything. A picture only.
// Owner layer: renderer/features/first-start. Why: PB.1b; the user sees every press on the papers. The pictures come from
//   `useHeadImg` (entities/doc-head), the same reader the designer uses.
// Covering test: test/pb1-first-start-ui.test.ts.
import type { CSSProperties } from 'react';
import { dmy } from '../../../../core/lib/dates';
import { upper } from '../../../../core/lib/text';
import type { HeadItem } from '../../../../core/forms/docHead';
import { useHeadImg, type HeadPickAt } from '../../../entities/doc-head';
import { useStore } from '../../../shared/model';
import type { FirstDraft } from '../model/draft';
import { liveZones, livePapers, pieceWord, type LivePaper } from '../model/headLive';

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const ALIGN = { l: 'left', c: 'center', r: 'right' } as const;

/** A picture piece: the stored picture, or a grey box. */
function Img({ it }: { it: Extract<HeadItem, { k: 'img' }> }) {
  const src = useHeadImg(it.id);
  const style: Vars = { '--ih': it.h, filter: it.gray ? 'grayscale(1)' : undefined };
  return src ? (
    <img className="fs-mini__img" src={src} alt="" style={style} />
  ) : (
    <span className="fs-mini__img fs-mini__img--none" style={style} />
  );
}

/** One piece of a box. */
function Piece({ it, word, on }: { it: HeadItem; word: string; on: boolean }) {
  const style: CSSProperties = {
    textAlign: ALIGN[('al' in it && it.al) || 'l'],
    fontWeight: it.k === 'text' && it.b ? 700 : undefined,
    textDecoration: it.k === 'text' && it.u ? 'underline' : undefined,
  };
  return (
    <span className={'fs-mini__piece' + (on ? ' is-edit' : '')} style={style}>
      {it.k === 'img' ? <Img it={it} /> : it.k === 'gap' ? <i className="fs-mini__gap" /> : upper(word) || ' '}
    </span>
  );
}

/** One small paper. */
function Mini({ d, p, mark }: { d: FirstDraft; p: LivePaper; mark: HeadPickAt }) {
  const { today } = useStore();
  const own = d.heads === 'own' && d.headForms.includes(p.form);
  return (
    <figure className="fs-mini" data-own={own}>
      <div className="fs-mini__head">
        {liveZones(d, p.form).map((box, zi) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: three fixed boxes, the place is the identity
            key={zi}
            className="fs-mini__zone"
          >
            {box.map((it, i) => (
              <Piece
                // biome-ignore lint/suspicious/noArrayIndexKey: the pieces have no id; the place is the identity
                key={i}
                it={it}
                word={pieceWord(it, d.place, dmy(today))}
                on={own && !!mark && mark[0] === zi && mark[1] === i}
              />
            ))}
          </span>
        ))}
      </div>
      <div className="fs-mini__ttl">{p.title}</div>
      <div className="fs-mini__body" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={p.body === 'text' ? 'fs-mini__txt' : 'fs-mini__row'} />
        ))}
      </div>
      <figcaption className="fs-mini__cap">{own ? 'Με τη δική σου' : 'Όπως σήμερα'}</figcaption>
    </figure>
  );
}

/** The three papers; `mark` = the piece being edited [box, place]. */
export function HeadLive({ d, mark }: { d: FirstDraft; mark: HeadPickAt }) {
  return (
    <div className="fs-live">
      {livePapers(d).map((p) => (
        <Mini key={p.form} d={d} p={p} mark={mark} />
      ))}
    </div>
  );
}
