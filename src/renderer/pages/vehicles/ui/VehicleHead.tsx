// The head of the «Οχήματα» screen, one line: title, the counts that filter, «+ Νέο όχημα».
// Purpose: `VehicleHead` draws one text button per count (number and word); on a narrow window the last ones are in «Άλλα ▾».
// Does NOT: count (model/view.ts) or hold state (model/useVehicles.tsx).
// Owner layer: renderer/pages/vehicles. Why: new look: the numbers were both in a sentence and in a strip of boxes. The
//   parts and class names are those of the head of «Οπλισμός» (weaponsHead.css, weaponsTools.css), so the two look alike.
// Covering test: test/oximata-redesign.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Button, MoreMenu } from '../../../shared/ui';
import type { VehiclesModel } from '../model/useVehicles';
import { countList, NARROW_COUNTS, type CountFilter } from '../model/view';

const toneClass = (c: CountFilter): string => (c.n ? c.tone && 'is-' + c.tone : 'is-zero') || '';

/** Picks a count: the same again goes back to «Όλα». */
const pick = (m: VehiclesModel, c: CountFilter) => m.setFilter(m.filter === c.key ? '' : c.key);

function Count({ m, c, extra }: { m: VehiclesModel; c: CountFilter; extra: boolean }) {
  return (
    <button
      type="button"
      className={cx('wcounts__f', extra && 'wcounts__f--extra', toneClass(c))}
      aria-pressed={m.filter === c.key}
      data-tip={c.tip}
      onClick={() => pick(m, c)}
    >
      <b>{c.n}</b>
      {' ' + c.label}
    </button>
  );
}

/** Title, counts and the main button. */
export function VehicleHead({ m }: { m: VehiclesModel }) {
  const counts = countList(m.kpis, m.cfg.warnDays);
  const more = counts.slice(NARROW_COUNTS);
  const picked = more.find((c) => c.key === m.filter);
  return (
    <header className="whead veh__head">
      <div className="whead__line">
        <h1 className="whead__title">Οχήματα</h1>
        {/* biome-ignore lint/a11y/useSemanticElements: a div with an ARIA role */}
        <div className="wcounts__line" role="group" aria-label="Φίλτρα οχημάτων">
          {counts.map((c, i) => (
            <Count key={c.key} m={m} c={c} extra={i >= NARROW_COUNTS} />
          ))}
          <MoreMenu
            small
            className={cx('wcounts__more', more.some((c) => c.tone === 'bad' && c.n) && 'is-bad')}
            label={picked ? picked.label : 'Άλλα'}
            name="Άλλα φίλτρα"
            sections={[
              {
                key: 'more',
                rows: more.map((c) => ({
                  key: c.key,
                  label: c.n + ' ' + c.label,
                  tick: m.filter === c.key,
                  onClick: () => pick(m, c),
                })),
              },
            ]}
          />
        </div>
        <Button className="veh__new" onClick={() => m.setDlg({ t: 'edit' })}>
          + Νέο όχημα
        </Button>
      </div>
    </header>
  );
}
