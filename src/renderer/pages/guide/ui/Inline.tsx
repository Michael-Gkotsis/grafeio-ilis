// Inline markup of a guide line: bold, key caps and links to other topics, plus the search highlight.
// Purpose: `Inline` (a component, as before) and `Mark` (a plain function, as before).
// Does NOT: split lines into blocks (model/view.ts) or know the open topic.
// Owner layer: renderer/pages/guide. Why: moved verbatim from screens/guide.ts (Phase 6).
// Covering test: test/screens-settings-guide.test.ts, test/guide.test.ts.
import { Fragment, type ReactNode } from 'react';
import { fekRule } from '../../../../core/fek/rules';
import { normGreek } from '../../../../shared/text';
import type { GuideView } from '../../../guideShown';
import { useNav } from '../../../shared/model';
import { Kbd } from '../../../shared/ui';
import { byId, hk, INLINE, titleOf } from '../model/view';

interface PlaceLinkProps {
  id: string;
  label: string;
  place: GuideView['place'];
}

/** A link to the place where a rule of a ΦΕΚ changes; a plain label when that page is closed. */
function PlaceLink({ id, label, place }: PlaceLinkProps) {
  const nav = useNav();
  const go = fekRule(id)?.go;
  if (!go || !place(go.view, go.params)) return <>{label}</>;
  return (
    <button type="button" className="guide__link" onClick={() => nav.go(go.view, go.params)}>
      {label}
    </button>
  );
}

interface InlineProps {
  text: string;
  open: (id: string) => void;
  shows?: (id: string) => boolean;
  place?: GuideView['place'];
}

/**
 * One line of guide text with its markup drawn.
 * @param text - the raw line (`**bold**`, `` `key` ``, `[[id]]`, `[[id|label]]`)
 * @param open - opens another topic (a link click)
 * @param shows - false for a topic of a closed function: its link is a plain label; missing = every topic shows
 * @param place - false for a page of a closed function: its link is a plain label; missing = every page shows
 */
export function Inline({ text, open, shows = () => true, place = () => true }: InlineProps) {
  const parts: ReactNode[] = [];
  let i = 0;
  const txt = hk;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > i) parts.push(txt(text.slice(i, m.index)));
    // A link may sit inside bold («**[[today|Σήμερα]]**»): draw the bold text with the same markup.
    if (m[1] != null) parts.push(<b>{m[1].includes('[[') ? <Inline text={m[1]} open={open} shows={shows} place={place} /> : txt(m[1])}</b>);
    else if (m[2] != null) parts.push(<Kbd>{m[2]}</Kbd>);
    else if (m[5] != null) parts.push(<PlaceLink id={m[5]} label={hk(m[6])} place={place} />);
    else {
      const id = m[3];
      parts.push(
        byId.has(id) && shows(id) ? (
          <button type="button" className="guide__link" onClick={() => open(id)}>
            {m[4] ? hk(m[4]) : titleOf(id)}
          </button>
        ) : (
          (m[4] ? hk(m[4]) : titleOf(id))
        ),
      );
    }
    i = m.index! + m[0].length;
  }
  if (i < text.length) parts.push(txt(text.slice(i)));
  return (
    <>
      {parts.map((p, k) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts are rebuilt from one string, their order is the key
        <Fragment key={k}>{p}</Fragment>
      ))}
    </>
  );
}

/**
 * Highlights the search word inside a line (accents ignored: the position is found in the normalised text, which
 * has the same length).
 * @param s - the line
 * @param q - the first search word, already normalised
 * @returns the line unchanged when the word is not found or the lengths differ
 */
export function Mark(s: string, q: string) {
  const n = normGreek(s).replace(/\s/g, ' ');
  const at = n.indexOf(q);
  if (at < 0 || n.length !== s.length) return s;
  return (
    <>
      {s.slice(0, at)}
      <mark>{s.slice(at, at + q.length)}</mark>
      {s.slice(at + q.length)}
    </>
  );
}
