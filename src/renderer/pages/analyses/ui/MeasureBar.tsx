// The bar of the page of a measure: period, «Δείξε ως», compare, and the limit (mockup A2).
//
// Purpose: `MeasureBar` has the select «Περίοδος», the buttons «Άτομα / % της δύναμης» (only for a measure that is a
//   share), the select «Σύγκρινε με» and the select «Όριο» (round values near the current one + «Χωρίς όριο»).
// Does NOT: ask or draw anything else. The limit is kept on the tile, so with the measure not followed «Όριο» is grey and
//   its tip says «Πάτα ★ για να κρατήσεις όριο».
// Owner layer: renderer/pages/analyses. Why: the compare and the limit exist only where they mean something (a compare
//   only for a per-day line; a limit only for the share view).
// Covering test: test/analyses-home-screen.test.ts.
import type { MeasureDef } from '../../../../core/analytics/defs';
import { Writable } from '../../../shared/model';
import { Button, Segmented, Select } from '../../../shared/ui';
import { limitChoices, limitText, SPANS } from '../model/measureView';
import type { MeasuresModel } from '../model/useMeasures';

const SHOW = [
  { value: 'pct', label: '% της δύναμης' },
  { value: 'n', label: 'Άτομα' },
];

/** The bar. `value` = the number now (for the choices of the limit); `unit` as in `unitMark`. */
export function MeasureBar({
  ms,
  def,
  value,
  unit,
}: {
  ms: MeasuresModel;
  def: MeasureDef;
  value: number | null;
  unit: '%' | '';
}) {
  const followed = ms.isFollowed(def.id);
  const stored = def.limit?.value;
  const numbers = ms.asNumbers && !!def.partOf;
  return (
    <div className="an__mbar">
      <div className="an__mbar-item">
        <span>Περίοδος</span>
        <Select value={ms.span} onChange={(e) => ms.setSpan(e.target.value as typeof ms.span)} aria-label="Περίοδος">
          {SPANS.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Select>
      </div>
      {def.partOf && (
        <div className="an__mbar-item">
          <span>Δείξε ως</span>
          <Segmented
            small
            label="Δείξε ως"
            value={numbers ? 'n' : 'pct'}
            onChange={(v) => ms.setAsNumbers(v === 'n')}
            items={SHOW}
          />
        </div>
      )}
      {def.per === 'day' && (
        <div className="an__mbar-item">
          <span>Σύγκρινε με</span>
          <Select
            value={ms.compare ? 'prev' : 'none'}
            onChange={(e) => ms.setCompare(e.target.value === 'prev')}
            aria-label="Σύγκρινε με"
          >
            <option value="prev">Τον προηγούμενο μήνα</option>
            <option value="none">Τίποτα</option>
          </Select>
        </div>
      )}
      {!numbers && (
        <div className="an__mbar-item" data-tip={followed ? undefined : 'Πάτα ★ για να κρατήσεις όριο'}>
          <span>Όριο</span>
          <Select
            value={stored == null ? 'none' : String(stored)}
            disabled={!followed || ms.readOnly}
            onChange={(e) => void ms.limit(def, e.target.value === 'none' ? undefined : Number(e.target.value))}
            aria-label="Όριο"
          >
            <option value="none">Χωρίς όριο</option>
            {limitChoices(value, unit, stored).map((v) => (
              <option key={v} value={String(v)}>
                {limitText(v, unit)}
              </option>
            ))}
          </Select>
        </div>
      )}
      {followed && (
        <Writable>
          <span className="an__mbar-item">
            <Button variant="ghost" size="sm" onClick={() => void ms.move(def, 'up')}>
              ◂ Πιο νωρίς στο «Τι παρακολουθώ»
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void ms.move(def, 'down')}>
              Πιο αργά ▸
            </Button>
          </span>
        </Writable>
      )}
    </div>
  );
}
