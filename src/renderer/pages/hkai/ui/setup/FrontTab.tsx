// The tab «Μπροστά σελίδα» of «ΗΚΑΙ › Στήσιμο»: the parts of the front page as the same kind of list as «Πίσω σελίδα».
// Purpose: `FrontTab` has a row for «Επικεφαλίδα» (opens the card of the header lines), «Τίτλος και ημερομηνία» (words only: the app
//   writes them), «Προβλέπονται από τη σύνθεση» (switch + numbers) and «Υπογραφές» (a link to the signatures of the ΗΚΑΙ).
// Does NOT: add a setting: everything saves with the command the old card used. The row «Επικεφαλίδα» is open at first.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): «Η καρτέλα «Μπροστά σελίδα» δουλεύει με τον ίδιο τρόπο».
// Covering test: test/pc6c-parts-screen.test.ts.
import { useState } from 'react';
import { HkHeadCard } from '../../../../features/hk-rows';
import { hkOn } from '../../../../../shared/domain';
import { requestLeave } from '../../../../shared/lib/pending';
import { GoLink } from '../../../../shared/ui';
import { useStore } from '../../../../shared/model';
import { FRONT_ROWS, rowSource } from '../../model/backView';
import { useHkaiSections } from '../../model/useHkaiSections';
import { PartList, PartRow } from './PartRow';
import { ProvPanel } from './ProvPanel';

/** The panel of the row that is open. */
function FrontPanel({ id, sec }: { id: string; sec: ReturnType<typeof useHkaiSections> }) {
  if (id === 'head') return <HkHeadCard />;
  if (id === 'prov') return <ProvPanel sec={sec} />;
  const row = FRONT_ROWS.find((r) => r.id === id);
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">{row?.title}</h3>
      <p className="note">{rowSource(id, sec.state.settings)}</p>
      {id === 'sigs' && (
        <GoLink view="templates" params={{ tab: 'sigs', sform: 'hkai' }}>
          Άνοιξε τις υπογραφές της ΗΚΑΙ
        </GoLink>
      )}
    </div>
  );
}

/** The tab. */
export function FrontTab() {
  const { state } = useStore();
  const sec = useHkaiSections();
  const [sel, setSel] = useState<string | null>('head');
  const st = state.settings;
  return (
    <div className="hkback">
      <div className="hkstates__grid">
        <div className="hkstates__main">
          <PartList label="Ενότητες της πρώτης σελίδας">
            {FRONT_ROWS.map((r) => (
              <PartRow
                key={r.id}
                title={r.title}
                source={rowSource(r.id, st)}
                sw={r.sw ? { checked: hkOn(st, r.sw), onChange: (on) => sec.toggle(r.sw!, on) } : undefined}
                open={sel === r.id}
                onOpen={() => requestLeave(() => setSel(sel === r.id ? null : r.id))}
              />
            ))}
          </PartList>
        </div>
        <div className="hkstates__side hkback__side">{sel && <FrontPanel key={sel} id={sel} sec={sec} />}</div>
      </div>
    </div>
  );
}
