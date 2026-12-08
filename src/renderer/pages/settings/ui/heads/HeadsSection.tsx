// «Ρυθμίσεις › Επικεφαλίδες εγγράφων» (Michael, 13/11): your headers, the design of each (three boxes with text lines,
// pictures, place and date) and the table «Πού μπαίνει».
// Purpose: `HeadsSection` is the card with its two tabs. Every change is written at once (`setSettings`), so the history can undo it.
// Does NOT: hold the rules (core/forms/docHead.ts) or the drawing (the files next to it).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts), same texts, same order.
// @decision Michael 13/11: document headers with pictures.
// Covering test: test/screens-settings-guide.test.ts.
import { useState } from 'react';
import { TODAY, headById } from '../../../../../shared/docHead';
import { useStore } from '../../../../shared/model';
import { Badge, Card, Tabs } from '../../../../shared/ui';
import { DesignTab } from './DesignTab';
import { WhereTab } from './WhereTab';

/** The section. */
export function HeadsSection() {
  const { state } = useStore();
  const [tab, setTab] = useState<'design' | 'where'>('design');
  const [sel, setSel] = useState<string>(TODAY);
  const cur = headById(state.settings, sel) ? sel : TODAY;
  return (
    <Card
      title={
        <span style={{ display: 'inline-flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          Επικεφαλίδες εγγράφων <Badge tone="ok">Νέο</Badge>
        </span>
      }
    >
      <Tabs
        value={tab}
        onChange={(v: string) => setTab(v as 'design' | 'where')}
        items={[
          { value: 'design', label: 'Σχέδιο' },
          { value: 'where', label: 'Πού μπαίνει' },
        ]}
      />
      <div style={{ marginTop: '14px' }}>
        {tab === 'design' ? <DesignTab sel={cur} setSel={setSel} /> : <WhereTab />}
      </div>
    </Card>
  );
}
