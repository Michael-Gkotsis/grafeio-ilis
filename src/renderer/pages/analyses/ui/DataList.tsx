// The list of data (B3), the left column of the editor: a search and the groups «ΤΙ ΜΕΤΡΑΣ», «ΑΝΑ…», «ΜΟΝΟ…».
//
// Purpose: `DataList` shows the sources and the fields of the current source; a press changes the question (`dataList.ts`
//   decides what it does): a source sets «τι», a field of «ΑΝΑ…» goes in as a group (or out, when it is in), a field of
//   «ΜΟΝΟ…» opens the filter window on that field. A short note says what a new source took away.
// Does NOT: hold the question (the model does) or build a filter (ui/FilterDialog.tsx).
// Owner layer: renderer/pages/analyses. Why: it takes the place of the kept list, so the left column keeps its width.
// Covering test: test/analyses-screen.test.ts, test/analyses-datalist.test.ts.
import { useState } from 'react';
import type { FieldDef } from '../../../../core/analytics/types';
import { cx } from '../../../shared/lib/cx';
import { dataGroups, onlyField, pressBy, pressSource, type DataGroup, type DataItem } from '../model/dataList';
import type { AnalysisModel } from '../model/useAnalysis';
import { FilterDialog } from './FilterDialog';

/** One group and its items. */
function Group({ g, onPress }: { g: DataGroup; onPress: (key: string) => void }) {
  return (
    <section className="an__dg" aria-label={g.title}>
      <h3 className="an__dg-title">{g.title}</h3>
      {g.items.map((it: DataItem) => (
        <button
          key={it.key}
          type="button"
          className={cx('an__f', it.on && 'is-on')}
          aria-pressed={it.on}
          onClick={() => onPress(it.key)}
        >
          <span className="an__field-ty" aria-hidden="true">
            {it.mark}
          </span>
          {it.label}
        </button>
      ))}
      {g.items.length === 0 && <p className="an__none">Τίποτα δεν ταιριάζει</p>}
    </section>
  );
}

/** The list of data. */
export function DataList({ m }: { m: AnalysisModel }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [only, setOnly] = useState<FieldDef | null>(null);
  const groups = dataGroups(m.q, m.all, text);
  const press = (id: DataGroup['id'], key: string) => {
    if (id === 'only') {
      setOnly(onlyField(m.q, key) ?? null);
      return;
    }
    const r = id === 'measure' ? pressSource(m.q, key as AnalysisModel['q']['source'], m.all) : pressBy(m.q, key);
    setNote(r.note);
    m.setQ(r.q);
  };
  return (
    <nav className="an__data" aria-label="Λίστα δεδομένων">
      <input
        className="ui-input"
        aria-label="Βρες στοιχείο"
        placeholder="Βρες στοιχείο…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {note && (
        <p className="an__note" role="status">
          {note}
        </p>
      )}
      {groups.map((g) => (
        <Group key={g.id} g={g} onPress={(key) => press(g.id, key)} />
      ))}
      {only && <FilterDialog m={m} start={only} onClose={() => setOnly(null)} />}
    </nav>
  );
}
