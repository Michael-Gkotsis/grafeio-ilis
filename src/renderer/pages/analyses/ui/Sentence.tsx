// The sentence of «Αναλύσεις»: «Μέτρα [τι] ανά [ομάδα] και ανά [ομάδα], από [μέρα] ως [μέρα], μόνο [φίλτρο] + μόνο…».
//
// Purpose: `Sentence` draws the lists of the question (what, operation, groups) and puts `SentenceDays` and
//   `SentenceOnly` after them; every list is the shared `Select` and a change gives a new question at once.
// Does NOT: run the question (useAnalysis.ts), change it (model/edit.ts decides) or know the words (model/words.ts).
// Owner layer: renderer/pages/analyses. Why: the words are the same as in Έντυπα; a list with a long set (Βαθμός, Θάλαμος,
//   Σ.Ι.…) has a search from 10 options on (the `Select` does it).
// Covering test: test/analyses-screen.test.ts.
import type { DateBy, Dim, Query } from '../../../../core/analytics/types';
import { Select } from '../../../shared/ui';
import { withDim, withDimBy, withNumField, withOp, withSource } from '../model/edit';
import type { AnalysisModel } from '../model/useAnalysis';
import {
  BY_ORDER,
  BY_WORDS,
  fieldOf,
  groupFields,
  numberFields,
  opsFor,
  sourceChoices,
  type OpId,
} from '../model/words';
import { numFieldOf } from '../model/edit';
import { SentenceDays } from './SentenceDays';
import { SentenceOnly } from './SentenceOnly';

type SetQ = AnalysisModel['setQ'];

/** «Μέτρα [τι] [πράξη] [πεδίο]». */
function What({ q, setQ, all }: { q: Query; setQ: SetQ; all: boolean }) {
  const num = numberFields(q.source);
  const field = numFieldOf(q.measure);
  return (
    <>
      Μέτρα{' '}
      <Select
        className="ui-select an__pill"
        aria-label="Τι μετράς"
        value={q.source}
        onChange={(e) => setQ((x) => withSource(x, e.target.value as Query['source'], all))}
      >
        {sourceChoices().map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </Select>{' '}
      <Select
        className="ui-select an__pill"
        aria-label="Πράξη"
        value={q.measure.kind}
        onChange={(e) => setQ((x) => ({ ...x, measure: withOp(x.measure, e.target.value as OpId, x.source) }))}
      >
        {opsFor(q.source).map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
      {field && num.length > 0 && (
        <>
          :{' '}
          <Select
            className="ui-select an__pill"
            aria-label="Αριθμητικό πεδίο"
            value={field}
            onChange={(e) => setQ((x) => ({ ...x, measure: withNumField(x.measure, e.target.value) }))}
          >
            {num.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </Select>
        </>
      )}
    </>
  );
}

/** «ανά [ομάδα]» (and «μέρα / εβδομάδα / μήνα…» after a date field). */
function Group({ q, setQ, all, i }: { q: Query; setQ: SetQ; all: boolean; i: 0 | 1 }) {
  const d: Dim | undefined = q.by?.[i];
  const other = q.by?.[i === 0 ? 1 : 0]?.field;
  const def = d ? fieldOf(q.source, d.field) : undefined;
  return (
    <>
      {d ? (i === 0 ? ' ανά ' : ' και ανά ') : ' '}
      <Select
        className="ui-select an__pill"
        aria-label={i === 0 ? 'Πρώτη ομάδα' : 'Δεύτερη ομάδα'}
        value={d?.field ?? ''}
        onChange={(e) => setQ((x) => withDim(x, i, e.target.value))}
      >
        <option value="">{d ? '—' : i === 0 ? 'Χωρίς ομάδα' : '+ δεύτερη ομάδα'}</option>
        {groupFields(q.source, all)
          .filter((f) => f.key !== other)
          .map((f) => (
            <option key={f.key} value={f.key}>
              {f.key === 'day' ? 'Ημερομηνία' : f.label}
            </option>
          ))}
      </Select>
      {def?.type === 'date' && (
        <>
          {' '}
          <Select
            className="ui-select an__pill"
            aria-label="Πώς κόβεται η ημερομηνία"
            value={d?.by ?? 'day'}
            onChange={(e) => setQ((x) => withDimBy(x, i, e.target.value as DateBy))}
          >
            {BY_ORDER.map((b) => (
              <option key={b} value={b}>
                {BY_WORDS[b]}
              </option>
            ))}
          </Select>
        </>
      )}
    </>
  );
}

/** The whole sentence. */
export function Sentence({ m }: { m: AnalysisModel }) {
  const { q, setQ, all } = m;
  const n = q.by?.length ?? 0;
  return (
    <section className="an__sentence" aria-label="Η ερώτηση">
      <What q={q} setQ={setQ} all={all} />
      <Group q={q} setQ={setQ} all={all} i={0} />
      {n > 0 && <Group q={q} setQ={setQ} all={all} i={1} />}
      <SentenceDays q={q} setQ={setQ} />
      <SentenceOnly m={m} />
    </section>
  );
}
