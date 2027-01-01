// «Θάλαμοι» of several offices: the drawings, the table and who has no bed, office by office. Read only; its one paper is «Κάλυψη».
//
// Purpose: `RoomsTotal` = the title with the tabs and the switch, the office buttons and the chosen tab.
// Does NOT: count (model/total.ts), draw a card of its own (Overview) or change anything.
// Owner layer: renderer/pages/rooms. Why: a lazy chunk; `coverageOf` works on ONE office, so the normal page cannot
//   read the joined state. A total opens on «Πίνακας».
// Covering test: test/rooms-total.test.ts.
import { useMemo, useState } from 'react';
import { roomStates } from '../../../../core/rooms/offices';
import { useNav, useStore } from '../../../shared/model';
import { PageHeader, Segmented, Tabs } from '../../../shared/ui';
import { RoomPrintButton } from '../../../features/room-print';
import { OfficeRow } from '../../../widgets/office-row';
import { oneKind } from '../model/kinds';
import { paperSvg } from '../model/paperSvg';
import { noBedTotal, officeCovers, totalView } from '../model/total';
import { useBedCounts } from '../model/useBedCounts';
import { useRoomDay } from '../model/useNight';
import { TotalCover } from './TotalCover';
import { TotalNoBedTab } from './TotalNoBed';
import { TotalPlans } from './TotalPlans';

const SWITCH = [
  { value: 's', label: 'Στρατιώτες' },
  { value: 'c', label: 'Στελέχη' },
  { value: '', label: 'Όλοι' },
];

export default function RoomsTotal() {
  const { state } = useStore();
  const nav = useNav();
  const [day] = useRoomDay();
  const offices = useMemo(() => roomStates(state), [state]);
  const pick = (nav.params.rmK as string | undefined) ?? '';
  const { kinds, choice } = totalView(offices, pick);
  const kind = oneKind(kinds);
  const covers = useMemo(() => officeCovers(offices, day, kind), [offices, day, kind]);
  const [query, setQuery] = useState('');
  const count = useBedCounts(kind);
  const tab = nav.params.rmTab === 'nobed' || nav.params.rmTab === 'plan' ? nav.params.rmTab : 'table';
  return (
    <>
      <PageHeader title="Θάλαμοι">
        {choice && (
          <span className="rooms__switch">
            <Segmented
              label="Ποιοι θάλαμοι"
              value={pick === 's' || pick === 'c' ? pick : ''}
              onChange={(k) => nav.set({ rmK: k || undefined })}
              items={SWITCH}
            />
          </span>
        )}
        <div className="rooms__bar">
          <Tabs
            value={tab}
            onChange={(t) => nav.set({ rmTab: t })}
            items={[
              { value: 'plan', label: 'Σχέδιο' },
              { value: 'table', label: 'Πίνακας' },
              { value: 'nobed', label: `Χωρίς κρεβάτι (${noBedTotal(covers)})` },
            ]}
          />
          {offices.some((o) => covers.get(o.id)?.drawn) && (
            <span className="rooms__end">
              <RoomPrintButton draw={paperSvg} only={kind} />
            </span>
          )}
        </div>
      </PageHeader>
      <OfficeRow count={count} />
      {tab === 'table' ? (
        <TotalCover covers={covers} />
      ) : tab === 'nobed' ? (
        <TotalNoBedTab offices={offices} kinds={kinds} query={query} onQuery={setQuery} />
      ) : (
        <TotalPlans offices={offices} kinds={kinds} />
      )}
    </>
  );
}
