// The line under the posts of a service: who is the permanent person of each post, and the button to change them.
// Purpose: `FixedLine`, shown inside every block of soldiers in the «Θέσεις» tab.
// Does NOT: change anything (`onEdit` opens the FixedDialog).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardFixed.ts (port of main #393) with the screen (Phase 6);
//   same markup and text. Μόνιμος Λ/Υ και Δ/Υ (λοχίας, 10/10), then a permanent person for every post of every service.
// Covering test: test/fixed-seat.test.ts, test/screens-main.test.ts.
import { shortName, type Post } from '../../../../shared/domain';
import { personMap } from '../../../../shared/rules';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';

/** Props of {@link FixedLine}. */
export interface FixedLineProps {
  onEdit: () => void;
  /** The posts of the service. */
  posts: Post[];
  /** The Λ/Υ-Δ/Υ service: every post is listed, set or not. */
  ly?: boolean;
}

/** «Μόνιμοι: Λ/Υ … · Δ/Υ …» with «Άλλαξε» (or «Μόνιμο άτομο: κανένα» and «Όρισε μόνιμο» when none is set). */
export function FixedLine({ onEdit, posts, ly }: FixedLineProps) {
  const { state } = useStore();
  const pm = personMap(state.people);
  const f = state.settings.fixed || {};
  const nm = (id?: number) => (id && pm.get(id) ? shortName(pm.get(id)!) : '—');
  const set = posts.filter((x) => f[x.k] && pm.get(f[x.k]!));
  const txt = (ly ? posts : set).map((x) => ({ k: x.k, t: x.short + ' ' + nm(f[x.k]) }));
  return (
    <div className="fixedline">
      <span>
        {txt.length ? (
          <>Μόνιμοι: {txt.map((x, i) => [i ? ' · ' : '', <b key={x.k}>{x.t}</b>])}</>
        ) : (
          'Μόνιμο άτομο: κανένα'
        )}
      </span>
      <Button
        size="sm"
        variant="ghost"
        onClick={onEdit}
        data-tip="Μπαίνει μόνο του κάθε μέρα στη θέση, εκτός σειράς δικαιοσύνης. Για μία μέρα άλλαξέ τον με «Αλλαγή» στη θέση· ο αντικαταστάτης μετρά υπηρεσία κανονικά."
      >
        {set.length ? 'Άλλαξε' : 'Όρισε μόνιμο'}
      </Button>
    </div>
  );
}
