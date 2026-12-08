// «Αλλαγή…» of «Επόμενη ομάδα» (Michael 3/12; main #526): pick who takes a seat for the whole next period.
// Purpose: `StayPickDialog`: first whoever is free on all the days (fairness order), then whoever stays only part of
//   the period, then whoever does not enter (with the reason); a day strip shows the free days. «Βάλ' τον» runs
//   `assign` with `toEnd` (one undo).
// Does NOT: compute the order or the free days (core/duty/stayPick.ts, stayFree.ts).
// Owner layer: renderer/pages/guard. Why: new dialog of main #526 in the rewrite design (shared Dialog, Button,
//   RkName; BEM in stayNext.css).
// Covering test: test/stay-change.test.ts (the order), bench:screens.
import { type ReactNode, useMemo, useState } from 'react';
import { dm, dow, type ISODate } from '../../../../shared/dates';
import { type BlockDef, type Post, postTxt } from '../../../../shared/domain';
import { dutyStats, emptyStat, monthStats, personMap } from '../../../../shared/rules';
import { stayPick } from '../../../../core/duty/stayPick';
import type { StayFree } from '../../../../core/duty/stayFree';
import { RkName, rkShort } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { StayPutConfirm, stayEndText, stayPutNeedsAsk } from '../../../features/stay-put';
import { useStore } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';
import { periodTxt } from '../model/stayView';

/** Props of `StayPickDialog`. */
export interface StayPickDialogProps {
  b: BlockDef;
  /** The seat to change. */
  x: Post;
  /** The 1st day of the next period. */
  start: ISODate;
  onClose: () => void;
}

/** The free days of a person as a strip «Σάβ ✓ Κυρ ✕…», each day with its reason as a tip. */
const strip = (f: StayFree) => (
  <span className="stay-pick__days">
    {f.days.map((d, i) => (
      <span key={d} className={cx('stay-pick__day', !f.free[i] && 'is-off')} data-tip={f.why[i] || 'Ελεύθερος'}>
        {dow(d)} {f.free[i] ? '✓' : '✕'}
      </span>
    ))}
  </span>
);

/** A titled group of the list; nothing when it is empty. */
const group = (title: string, rows: ReactNode[]) =>
  rows.length > 0 && (
    <>
      <h3 className="minihd">
        {title} ({rows.length})
      </h3>
      <ul className="stay-pick__list">{rows}</ul>
    </>
  );

/** The picker of one seat of the next team. */
export function StayPickDialog({ b, x, start, onClose }: StayPickDialogProps) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const [sel, setSel] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const pick = useMemo(
    () => stayPick(state, start, x.k),
    [state.guards, state.statuses, state.people, state.caps, state.settings, state.rules, start, x.k],
  );
  const all = dutyStats(state);
  const ms = useMemo(() => monthStats(all, start.slice(0, 7)), [all, start]);
  const N = b.stay!.days;
  const full = pick.ord.filter((o) => o.f.n === N && !o.f.hol);
  const hol = pick.ord.filter((o) => o.f.n === N && o.f.hol);
  const part = pick.ord.filter((o) => o.f.n < N);
  const info = (pid: number) => {
    const m = ms.get(pid) || emptyStat();
    const l = (all.get(pid) || emptyStat()).last;
    return 'Μήνας: ' + m.total + (m.total === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' · τελευταία ' + (l ? dm(l) : '—');
  };
  const row = (pid: number, f: StayFree | null, txt: string, off?: boolean) => {
    const p = pm.get(pid);
    if (!p) return null;
    return (
      <li key={pid}>
        <button
          type="button"
          className={cx('stay-pick__opt', sel === pid && 'is-on', off && 'is-off')}
          disabled={off}
          aria-pressed={sel === pid}
          onClick={() => setSel(pid)}
        >
          <span className="stay-pick__who">
            <b>
              <RkName p={p} />
            </b>
            <small>{txt}</small>
          </span>
          {f && strip(f)}
        </button>
      </li>
    );
  };
  const ok = async () => {
    if (sel == null) return;
    const p = pm.get(sel)!;
    const endTxt = stayEndText(state, x, start, sel);
    const ns = await run({ t: 'assign', date: start, k: x.k, pid: sel, toEnd: true }, false);
    if (ns) {
      toast({ text: rkShort(p) + ' σε ' + postTxt(x) + ', ' + dm(start) + endTxt, actions: [undoMark()] });
      onClose();
    }
  };
  // P-196: the whole period changes, so the user first sees who goes out
  const press = () => (sel != null && stayPutNeedsAsk(state, x, start, sel) ? setAsking(true) : ok());
  if (asking && sel != null)
    return <StayPutConfirm x={x} pid={sel} from={start} onYes={ok} onNo={() => setAsking(false)} />;
  const was = state.guards[start]?.[x.k];
  const partTxt = (f: StayFree) => '⚠ ' + (f.until ? 'μένει ως ' + f.until : f.n + ' από ' + N + ' μέρες');
  return (
    <Dialog
      size="lg"
      title={'Επόμενη ομάδα · ' + x.short + ' · ' + b.name}
      description={
        'Περίοδος ' +
        periodTxt(b, start) +
        ' (' +
        N +
        ' μέρες). Πρώτα όσοι είναι ελεύθεροι όλες τις μέρες, με τη σειρά δικαιοσύνης.'
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            disabled={sel == null || sel === was}
            why={sel == null ? 'Διάλεξε πρώτα άτομο' : 'Είναι ήδη εκεί'}
            onClick={press}
          >
            Βάλ' τον για τις {N} μέρες
          </Button>
        </>
      }
    >
      {!pick.ord.length && (
        <p className="note">
          Κανείς δεν είναι ελεύθερος για αυτή τη θέση. Για ανταλλαγή με κάποιον που έχει ήδη θέση εκείνη τη μέρα, άνοιξε
          τις Θέσεις της {dow(start) + ' ' + dm(start)}.
        </p>
      )}
      {group(
        'Ελεύθεροι όλες τις ' + N + ' μέρες',
        full.map((o) => row(o.pid, o.f, info(o.pid))),
      )}
      {group(
        'Έκαναν αργία πρόσφατα (μόνο αν δεν υπάρχει άλλος)',
        hol.map((o) => row(o.pid, o.f, '⚠ ' + o.f.hol + ' · ' + info(o.pid))),
      )}
      {group(
        'Μόνο μέρος της περιόδου (μόνο αν δεν υπάρχει άλλος)',
        part.map((o) => row(o.pid, o.f, partTxt(o.f) + ' · ' + info(o.pid))),
      )}
      {group(
        'Δεν μπαίνουν',
        pick.out.map((o) => row(o.pid, null, '✕ ' + o.why, true)),
      )}
    </Dialog>
  );
}
