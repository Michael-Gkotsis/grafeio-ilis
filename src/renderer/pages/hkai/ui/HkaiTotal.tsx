// The body of «ΗΚΑΙ» of a total: the strip, the line of each office and where each number comes from.
//
// Purpose: `HkaiTotal`. A total has no paper, so there are no sheets, no dock and no card that writes.
// Does NOT: show what belongs to one office only (the sheets, «Προβλέπονται», setup, hand numbers).
// Owner layer: renderer/pages/hkai. Why: the screen of one office keeps its own body.
// Covering test: test/office-table.test.ts.
import { RequestsLink } from '../../../widgets/requests';
import type { useHkai } from '../model/useHkai';
import { HkaiCheck } from './HkaiCheck';
import { HkaiNumbersCard } from './HkaiNumbersCard';
import { HkaiOffices } from './HkaiOffices';
import { hkaiStrip } from './HkaiStrip';

export function HkaiTotal({ s }: { s: ReturnType<typeof useHkai> }) {
  const { date, h } = s;
  return (
    <>
      <HkaiCheck h={h} />
      {hkaiStrip(s)}
      <HkaiOffices date={date} total={[h.total, h.kol, h.apo, h.avail]} />
      <div className="hkai__stack">
        <HkaiNumbersCard s={s} />
        <RequestsLink date={date} />
      </div>
    </>
  );
}
