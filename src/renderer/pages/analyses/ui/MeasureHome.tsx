// «Τα μεγέθη μου»: the measures the user follows as cards, with the period and what to compare with (mockup A1).
//
// Purpose: `MeasureHome` draws the header, the findings strip «Η εικόνα της Ίλης» (L25.16), the strip of small tiles with the editor or the people panel (L25.12b), the buttons «Νέα ερώτηση…» (the start page) and «+ Πρόσθεσε μέγεθος» (focuses
//   the search of the left list), the period chips, the compare note and one `MeasureCard` for each followed measure. It
//   queues the questions of the small tiles and then of ALL cards ONE AT A TIME, in the order of the cards; a new period drops the older queue.
// Does NOT: draw the left list (MeasureList.tsx) or the page of one measure (MeasurePage.tsx).
// Owner layer: renderer/pages/analyses. Why: the first paint shows the cards with «…», then the numbers come in order, so the
//   screen never waits for the slowest question.
// Covering test: test/analyses-home-screen.test.ts.
import { useEffect } from 'react';
import { sameDaysBefore } from '../../../../core/analytics/measureUse';
import { cx } from '../../../shared/lib/cx';
import { Button, PageHeader } from '../../../shared/ui';
import { cardJobs } from '../model/measureAsk';
import { SPANS } from '../model/measureView';
import type { AnalysisModel } from '../model/useAnalysis';
import type { FindingsModel } from '../model/useFindings';
import type { MeasuresModel } from '../model/useMeasures';
import { useTiles } from '../model/useTiles';
import { FindingsStrip } from './FindingsStrip';
import { MeasureCard } from './MeasureCard';
import { PressPanel } from './PressPanel';
import { TileEditor } from './TileEditor';
import { TileStrip } from './TileStrip';

const dm = (d: string): string => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);

/** The home. `focusSearch` puts the cursor in the search of the left list. */
export function MeasureHome({
  m,
  ms,
  fd,
  focusSearch,
}: {
  m: AnalysisModel;
  ms: MeasuresModel;
  fd: FindingsModel;
  focusSearch: () => void;
}) {
  const t = useTiles(m, ms);
  const ids = ms.cards.map((c) => c.def.id).join(',');
  const tileKeys = t.jobs.map((j) => j.key).join(',');
  const { ask } = ms.data;
  // the small tiles come first: they are cheap and the strip is the top of the screen
  useEffect(
    () => ask([...t.jobs, ...ms.cards.flatMap((c) => cardJobs(c.def, ms.range, m.all))]),
    [ask, ids, tileKeys, ms.range.from, ms.range.to, m.all],
  );
  const before = sameDaysBefore(ms.range);
  return (
    <div className="an__main an__home">
      <PageHeader
        title="Τα μεγέθη μου"
        sub="Ό,τι παρακολουθείς, με την αλλαγή του και τι σημαίνει. Πάτα ένα για όλη την εικόνα."
      >
        <Button variant="outline" onClick={m.fresh}>
          Νέα ερώτηση…
        </Button>
        <Button onClick={focusSearch}>+ Πρόσθεσε μέγεθος</Button>
      </PageHeader>
      <FindingsStrip m={m} ms={ms} fd={fd} />
      <TileStrip t={t} />
      {(t.editor || t.pressed) && (
        <div className="an__tpanels">
          <TileEditor t={t} />
          <PressPanel t={t} />
        </div>
      )}
      <div className="an__periods">
        {/* biome-ignore lint/a11y/useSemanticElements: a row of chips, like the other chip groups of the screen */}
        <div className="an__chips" role="group" aria-label="Περίοδος">
          {SPANS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={cx('an__gchip', ms.span === id && 'is-on')}
              aria-pressed={ms.span === id}
              onClick={() => ms.setSpan(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="an__note an__periods-note">
          Σύγκριση με: <b>τον προηγούμενο μήνα</b> · {dm(before.from)} ως {dm(before.to)}
        </p>
      </div>
      {ms.cards.length === 0 ? (
        <p className="an__note">Δεν παρακολουθείς κανένα μέγεθος. Πάτα ★ στη λίστα αριστερά.</p>
      ) : (
        <div className="an__mcards">
          {ms.cards.map((c, i) => (
            <MeasureCard key={c.def.id} ms={ms} i={i} />
          ))}
        </div>
      )}
    </div>
  );
}
