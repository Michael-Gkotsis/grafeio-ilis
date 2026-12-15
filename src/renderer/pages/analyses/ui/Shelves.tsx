// The right part of the list of data: the same question as shelves of chips: «Μέτρα», «Ανά», «Μόνο», the days and «Πράξη».
//
// Purpose: `Shelves` shows the question the list builds: the source, the groups (a chip with × and, for a date, the cut
//   «μέρα / εβδομάδα / μήνα…»), the filters (the chips of the sentence), the days, and the operation (the list of words
//   of the sentence). It edits the same question as `Sentence`.
// Does NOT: build a filter (SentenceOnly opens its window) or draw the chart row and the result.
// Owner layer: renderer/pages/analyses. Why: the source has no × (a question always counts something): another
//   source is chosen in the list on the left. Covering test: test/analyses-screen.test.ts.
import type { ReactNode } from 'react';
import { SOURCES } from '../../../../core/analytics/sources';
import type { DateBy } from '../../../../core/analytics/types';
import { Select } from '../../../shared/ui';
import { byChips } from '../model/dataList';
import { numFieldOf, withDim, withDimBy, withNumField, withOp } from '../model/edit';
import type { AnalysisModel } from '../model/useAnalysis';
import { BY_ORDER, BY_WORDS, numberFields, opsFor, type OpId } from '../model/words';
import { SentenceDays } from './SentenceDays';
import { SentenceOnly } from './SentenceOnly';

/** A row of the shelves: its word and its chips. */
function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="an__shelf">
      <b className="an__shelf-title">{title}</b>
      <span className="an__shelf-chips">{children}</span>
    </div>
  );
}

/** «Πράξη»: the operation and, when it needs one, the number field. */
function Op({ m }: { m: AnalysisModel }) {
  const { q, setQ } = m;
  const num = numberFields(q.source);
  const field = numFieldOf(q.measure);
  return (
    <>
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
      )}
    </>
  );
}

/** The shelves. */
export function Shelves({ m }: { m: AnalysisModel }) {
  const { q, setQ } = m;
  return (
    <section className="an__shelves" aria-label="Η ερώτηση">
      <Shelf title="Μέτρα">
        <span className="an__chip">{SOURCES[q.source].label}</span>
      </Shelf>
      <Shelf title="Ανά">
        {byChips(q).map((c) => (
          <span key={c.i} className="an__chip">
            {c.text}
            {c.date && (
              <Select
                className="ui-select an__pill"
                aria-label="Πώς κόβεται η ημερομηνία"
                value={q.by?.[c.i]?.by ?? 'day'}
                onChange={(e) => setQ((x) => withDimBy(x, c.i, e.target.value as DateBy))}
              >
                {BY_ORDER.map((b) => (
                  <option key={b} value={b}>
                    {BY_WORDS[b]}
                  </option>
                ))}
              </Select>
            )}
            <button
              type="button"
              className="an__chip-x"
              aria-label={'Βγάλε την ομάδα: ' + c.text}
              onClick={() => setQ((x) => withDim(x, c.i, ''))}
            >
              ×
            </button>
          </span>
        ))}
        {(q.by ?? []).length === 0 && <span className="an__note">Καμία: ένα σύνολο</span>}
      </Shelf>
      <Shelf title="Μόνο">
        <SentenceOnly m={m} bare />
      </Shelf>
      <Shelf title="Μέρες">
        <SentenceDays q={q} setQ={setQ} bare />
      </Shelf>
      <Shelf title="Πράξη">
        <Op m={m} />
      </Shelf>
    </section>
  );
}
