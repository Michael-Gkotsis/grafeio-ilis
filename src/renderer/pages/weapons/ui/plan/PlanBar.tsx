// The line of counts over the κάτοψη, with the legend.
//
// Purpose: `PlanBar`: «Όπλα», «Εκτός», «Κενές θέσεις», «Χωρίς θέση», the other filters of the list in «Άλλα» and what
//   the colours mean. A filter marks places on the plan.
// Does NOT: count weapons (core/armory) or hold the marks (model/plan/marks.ts).
// Owner layer: renderer/pages/weapons. Why: the numbers are of weapons and places, not of soldiers as in the list.
// Covering test: test/weapon-plan-screen.test.ts.
import { cx } from '../../../../shared/lib/cx';
import { Button, MoreMenu } from '../../../../shared/ui';
import type { WeaponFilter } from '../../../../../shared/weapons';
import { COUNT_FILTERS } from '../../model/look';
import type { WeaponsApi } from '../../model/useWeapons';
import { ReasonLine } from '../CountLine';

const OTHERS: WeaponFilter[] = ['unarmed', 'dup', 'away', 'return'];
const LEGEND = [
  ['in', 'Εντός'],
  ['out', 'Εκτός'],
  ['free', 'Κενή θέση'],
  ['cadre', 'Στελέχους'],
] as const;

export interface PlanBarProps {
  s: WeaponsApi;
  counts: { all: number; out: number; free: number; noPlace: number };
  free: boolean;
  onFree: (on: boolean) => void;
  onNoPlace: () => void;
}

// One count: pressed = its places are marked.
function Count(p: { n: number; label: string; pressed?: boolean; warn?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={cx('wcounts__f', p.warn && p.n > 0 && 'is-warn')}
      aria-pressed={p.pressed}
      onClick={p.onClick}
    >
      <b>{p.n}</b> {p.label}
    </button>
  );
}

/** What the colours of the places mean. */
export function Legend() {
  return (
    <>
      {LEGEND.map(([k, word]) => (
        <span key={k}>
          <i className={'armory__key armory__key--' + k} aria-hidden="true" />
          {word}
        </span>
      ))}
    </>
  );
}

/** The counts and the legend. */
export function PlanBar(p: PlanBarProps) {
  const { s, counts, free } = p;
  const pick = (k: WeaponFilter) => {
    p.onFree(false);
    s.nav.set({ wfilter: s.filter === k ? 'all' : k, wreason: null });
  };
  const other = COUNT_FILTERS.find(([k]) => k === s.filter && OTHERS.includes(k));
  return (
    <div className="wcounts">
      {/* biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role */}
      <div className="wcounts__line armory__line" role="group" aria-label="Φίλτρα κάτοψης">
        <Count
          n={counts.all}
          label="Όπλα"
          pressed={!free && s.filter === 'all'}
          onClick={() => {
            p.onFree(false);
            s.clear();
          }}
        />
        <Count n={counts.out} label="Εκτός" warn pressed={!free && s.filter === 'out'} onClick={() => pick('out')} />
        <Count n={counts.free} label="Κενές θέσεις" pressed={free} onClick={() => p.onFree(!free)} />
        <Count n={counts.noPlace} label="Χωρίς θέση" onClick={p.onNoPlace} />
        <MoreMenu
          small
          className="armory__others"
          label={other ? other[1] : 'Άλλα'}
          name="Άλλα φίλτρα"
          sections={[
            {
              key: 'more',
              rows: COUNT_FILTERS.filter(([k]) => OTHERS.includes(k)).map(([k, label]) => ({
                key: k,
                label: (s.counts[k] || 0) + ' ' + label,
                tick: s.filter === k,
                onClick: () => pick(k),
              })),
            },
          ]}
        />
        <span className="armory__legend">
          <Legend />
          {(free || s.filter !== 'all' || !!s.dq.trim()) && (
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                p.onFree(false);
                s.clear();
              }}
            >
              Καθάρισε
            </Button>
          )}
        </span>
      </div>
      <ReasonLine s={s} />
    </div>
  );
}
