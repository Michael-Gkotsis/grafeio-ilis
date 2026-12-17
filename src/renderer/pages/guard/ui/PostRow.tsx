// One seat of the posts table: the seat with its hours, who is in it (and «Γιατί»), the count, and the buttons.
// Purpose: `PostRow`, a line of the «Θέσεις» tab: locked (read only), empty («Βάλε άτομο») or filled («Άλλαξε»); both open the
//   picker «Ποιος μπαίνει στη θέση;» (ui/SeatPickDialog.tsx).
// Does NOT: place anybody (the picker does) or decide the warning (`ruleWarn` comes in).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); a plain function component
//   (not memo) as it always was, so the render count is unchanged. @decision Michael 20/10: the hours of a shift are
//   one under the other, as on the form; Michael 4/11: a second member of a pair does not repeat the hours.
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts.
import type { ReactNode } from 'react';
import { dutyBlock } from '../../../../shared/rules';
import { fullName, type Person, type Post, type Settings, type Status } from '../../../../shared/domain';
import { RkName, rkFull } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { Button } from '../../../shared/ui';
import { OfficeChip } from './PoolParts';

/** Props of {@link PostRow}. */
export interface PostRowProps {
  x: Post;
  /** The short name of the first member of the pair, when this is the second (its hours are the same). */
  same: string;
  pid: number | null | undefined;
  date: string;
  statuses: Status[];
  lists: Settings['lists'];
  /** «Υπηρεσίες αυτού του είδους / σύνολο». */
  duty: string;
  ruleWarn: string | null | undefined | false;
  why: string;
  /** PR 2.19: «Σ.Ι. Ι3 · 3 υπηρεσίες τον μήνα» (`seatMeta`), the same count as in the picker. */
  meta?: string;
  /** L4.3: the office below the man comes from (a chip after the name). */
  office?: string;
  /** «Βάλε άτομο» / «Άλλαξε»: opens the picker «Ποιος μπαίνει στη θέση;» for the seat `k`. */
  onPick: (k: string) => void;
  pm: Map<number, Person>;
  locked: boolean;
  onOpen: (pid: number) => void;
}

// Hours in a narrow form («14-16 · 22-00») when they are whole hours; else as they are.
const hrs = (x: Post) =>
  x.slots
    ? x.slots.map((t, i, all) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the hours of a seat have no identity: position is the key, as before
        <span key={i} className="nw">
          {t.replace(/:00/g, '') + (i < all.length - 1 ? ' ·' : '')}
        </span>
      ))
    : x.hours;

function head(x: Post, same: string) {
  if (same)
    return (
      <div className="post__pos">
        <b>{x.short}</b>
        <span className="post__hrs">
          ίδιες ώρες με {/^\d+η/.test(same) ? 'την' : 'τον'} {same.replace('ος', 'ο')}
        </span>
      </div>
    );
  // biome-ignore lint/complexity/useOptionalChain: kept as it was
  if (x.slots && x.slots.length)
    return (
      <div className="post__pos is-slots">
        <b>{x.short}</b>
        <span className="post__slots">
          {x.slots.map((t, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the hours of a seat have no identity: position is the key, as before
            <span key={i}>{t}</span>
          ))}
        </span>
      </div>
    );
  return (
    <div className="post__pos">
      <b>{x.short}</b>
      <span className="post__hrs">{hrs(x)}</span>
    </div>
  );
}

// The reason a person passed against a rule, as a full line under the name (main #561): a round «!» and the text,
// which wraps. `bad` on a past day, where it can no longer be changed.
function wrLine(r: ReactNode, bad: boolean, tip?: string) {
  return (
    <span className={cx('post__wr', bad && 'is-bad')} role="note" data-tip={tip}>
      <i aria-hidden="true">!</i>
      <span>{r}</span>
    </span>
  );
}

// The line of a past (locked) day: the name only opens the card.
function lockedRow(
  p: Person | null,
  hd: ReactNode,
  kenh: ReactNode,
  r: ReactNode,
  duty: string,
  onOpen: (pid: number) => void,
  office?: string,
) {
  return (
    <li className={cx('post', !p && 'is-empty', r && 'has-wr')}>
      {hd}
      {p ? (
        <span className="post__who">
          <button
            type="button"
            className="post__name linkish"
            data-tip={rkFull(p) + ' · άνοιξε την καρτέλα'}
            onClick={() => onOpen(p.id)}
          >
            <RkName p={p} fn={fullName} />
          </button>
          {office && <OfficeChip name={office} />}
          {r && wrLine(r, true)}
        </span>
      ) : (
        kenh
      )}
      <span className="duty">{duty}</span>
      <span />
    </li>
  );
}

/** The line. */
export function PostRow(props: PostRowProps) {
  const { x, same, pid, date, statuses, lists, duty, ruleWarn, why, meta, onPick, office } = props;
  const { pm, locked, onOpen } = props;
  const p = pid && pm.get(pid);
  const r = pid && (dutyBlock(statuses, date, pid, x, lists) || ruleWarn);
  const hd = head(x, same);
  const kenh = (
    <span className="post__who">
      <span className="kenh-tag">Κενή</span>
    </span>
  );
  if (locked) return lockedRow(p || null, hd, kenh, r, duty, onOpen, office);
  if (!p)
    return (
      <li className="post is-empty">
        {hd}
        {kenh}
        <span />
        <span className="post__acts">
          <Button id={'gp-' + x.k} onClick={() => onPick(x.k)}>
            Βάλε άτομο
          </Button>
        </span>
      </li>
    );
  return (
    <li className={cx('post', r && 'has-wr')}>
      {hd}
      <span className="post__who">
        <span className="post__name">
          <button
            type="button"
            className="linkish"
            data-tip={rkFull(p) + ' · άνοιξε την καρτέλα'}
            onClick={() => onOpen(p.id)}
          >
            <RkName p={p} fn={fullName} />
          </button>
          {office && <OfficeChip name={office} />}
        </span>
        {meta && <small className="post__meta">{meta}</small>}
        {r && wrLine(r, false, 'Πέρασε παρά τον κανόνα')}
        {why && (
          <small className="post__why" data-tip="Γιατί αυτός; Η σειρά δικαιοσύνης είναι στο κουμπί «Κανόνες»">
            Γιατί: {why}
          </small>
        )}
      </span>
      <span className="duty" data-tip="Υπηρεσίες αυτού του είδους / σύνολο" data-tip-side="left">
        {duty}
      </span>
      <span className="post__acts">
        <Button
          variant="outline"
          size="sm"
          data-tip="Άλλαξε: διάλεξε άλλον, τον επόμενο στη σειρά, ανταλλαγή ή άδειασμα της θέσης"
          data-tip-side="left"
          onClick={() => onPick(x.k)}
        >
          Άλλαξε
        </Button>
      </span>
    </li>
  );
}
