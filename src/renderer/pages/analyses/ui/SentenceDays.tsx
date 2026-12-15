// «, από [μέρα] ως [μέρα]» of the sentence, with the quick choices «Αυτός ο μήνας», «Τελευταίοι 3 μήνες», «Φέτος».
//
// Purpose: `SentenceDays` = two `DateField`s and a short list of quick choices.
// Does NOT: check the length of the range (the engine says «Το διάστημα μπορεί να έχει ως 1100 μέρες» in the answer).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import type { Query } from '../../../../core/analytics/types';
import { DateField, Select } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { withRange } from '../model/edit';
import type { AnalysisModel } from '../model/useAnalysis';
import { QUICK, quickOf, quickRange } from '../model/words';

/** The days of the question; `bare` = no comma before «από» (the shelves of the list of data). */
export function SentenceDays({ q, setQ, bare }: { q: Query; setQ: AnalysisModel['setQ']; bare?: boolean }) {
  const { today } = useStore();
  const { from, to } = q.range;
  return (
    <>
      {bare ? '' : ', '}από{' '}
      <DateField
        className="an__date"
        aria-label="Από μέρα"
        value={from}
        max={to}
        onChange={(e) => e.target.value && setQ((x) => withRange(x, { from: e.target.value, to: x.range.to }))}
      />{' '}
      ως{' '}
      <DateField
        className="an__date"
        aria-label="Ως μέρα"
        value={to}
        min={from}
        onChange={(e) => e.target.value && setQ((x) => withRange(x, { from: x.range.from, to: e.target.value }))}
      />{' '}
      <Select
        className="ui-select an__pill"
        aria-label="Γρήγορη επιλογή ημερών"
        value={quickOf(q.range, today) ?? ''}
        onChange={(e) => e.target.value && setQ((x) => withRange(x, quickRange(e.target.value as 'month', today)))}
      >
        <option value="">Γρήγορα…</option>
        {QUICK.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </Select>
    </>
  );
}
