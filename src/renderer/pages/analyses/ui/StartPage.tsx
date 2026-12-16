// The start page «Τι θέλεις να μάθεις;»: six kinds, the kept and frequent questions, the ready analyses and a search (mockup b1).
//
// Purpose: `StartPage` puts the six kind cards, `StartBoxes`, the six ready analyses (`ReadyCards`, L25.5) and «Βρες ερώτηση…»
//   together. A kind opens the steps; a kept or ready question opens its answer.
// Does NOT: run any question (the start page asks nothing: no small pictures).
// Owner layer: renderer/pages/analyses. Why: the first thing a new user sees must open at once, so it holds plain data only.
// Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import { Button, PageHeader } from '../../../shared/ui';
import { useKeptView } from '../model/keptView';
import { searchRows, type QRow } from '../model/startView';
import type { AnalysisModel } from '../model/useAnalysis';
import { KindCards } from './KindCards';
import { ReadyCards } from './ReadyCards';
import { FoundBox, StartBoxes } from './StartLists';

/** The page. */
export function StartPage({ m }: { m: AnalysisModel }) {
  const view = useKeptView();
  const [text, setText] = useState('');
  const kept = view.list;
  const go = (r: QRow) => (r.go.kind === 'ready' ? m.startFrom(r.go.q) : m.open(r.go.a));
  const found = searchRows(text, kept, undefined, view.mark);
  return (
    <div className="an__main an__start">
      <PageHeader
        title="Τι θέλεις να μάθεις;"
        sub="Διάλεξε το είδος της ερώτησης. Μετά απαντάς 3–4 μικρές ερωτήσεις και βλέπεις την απάντηση με κάθε βήμα."
      >
        <Button variant="ghost" onClick={m.home}>
          ‹ Δείκτες
        </Button>
        <input
          type="search"
          className="an__msearch"
          placeholder="Βρες ερώτηση…"
          aria-label="Βρες ερώτηση"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </PageHeader>
      {text.trim() ? (
        <FoundBox rows={found} onGo={go} />
      ) : (
        <>
          <KindCards onPick={m.startKind} />
          <StartBoxes kept={kept} onGo={go} mark={view.mark} />
          <ReadyCards onOpen={m.openReady} />
        </>
      )}
    </div>
  );
}
