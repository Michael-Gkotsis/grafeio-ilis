// The text picture «ΠΙΣΩ ΣΕΛΙΔΑ · <ημέρα>»: the lines of the day, part by part, with the part that is open marked.
// Purpose: `BackPicture` draws what `backPicture` made for the day; the numbers wait for the first paint («…»).
// Does NOT: make the lines (core/hkai/backPicture.ts) or write a paper.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14, right side): the user sees what the page will say.
// Covering test: test/pc6c-parts-screen.test.ts.
import type { PicPart } from '../../../../../core/hkai/backPicture';
import { hkDate, type ISODate } from '../../../../../shared/dates';

/** Props of {@link BackPicture}. */
export interface BackPictureProps {
  parts: PicPart[] | null;
  day: ISODate;
  /** Id of the part whose panel is open. */
  sel: string | null;
}

/** The picture. */
export function BackPicture({ parts, day, sel }: BackPictureProps) {
  return (
    <section className="hkback__pic" aria-label="Η πίσω σελίδα της μέρας">
      <h3 className="hkback__pic-title">ΠΙΣΩ ΣΕΛΙΔΑ · {hkDate(day)}</h3>
      {!parts && <p className="note">…</p>}
      {parts?.map((p) => (
        <div
          key={p.id}
          className={
            'hkback__pic-part' + (p.own ? ' hkback__pic-part--own' : '') + (p.id === sel ? ' hkback__pic-part--on' : '')
          }
        >
          <div className="hkback__pic-head">{p.title}</div>
          {p.lines.length ? (
            p.lines.map((l, i) => (
              // why: two people can have the same line; the key counts the earlier equal ones
              <div key={l + '#' + p.lines.slice(0, i).filter((x) => x === l).length} className="hkback__pic-line">
                {l}
              </div>
            ))
          ) : (
            <div className="hkback__pic-line hkback__pic-line--none">—</div>
          )}
        </div>
      ))}
    </section>
  );
}
