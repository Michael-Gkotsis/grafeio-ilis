// «Στρατόπεδο»: who is at each place of the camp on one duty day.
//
// Purpose: `CampDay`: the head row with the day, the hours strip, the sketch with the names and the side panel.
// Does NOT: draw or change the sketch, or write a seat (the page gives `onPick`, `onSeats`, `onPlace`).
// Owner layer: renderer/widgets/camp. Why: the whole day of the camp is on one screen with no page scroll.
// Covering test: test/camp-day-screen.test.ts.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { CampChoice } from '../../../../core/camp/links';
import type { CampPlan } from '../../../../core/camp/types';
import { addDays, DOW_FULL, weekday, type ISODate } from '../../../../core/lib/dates';
import { officeLabelOf } from '../../../../core/org/poolView';
import { usePool, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui/Button';
import { DateField } from '../../../shared/ui/DateField';
import { Segmented } from '../../../shared/ui/Tabs';
import { useCampDay, type DayMode } from '../model/useCampDay';
import { DaySide } from './day/DaySide';
import { HourSide } from './day/HourSide';
import { HourStrip } from './day/HourStrip';
import { PlaceSide } from './day/PlaceSide';
import { PlanPicture } from './day/PlanPicture';

export interface CampDayProps {
  plan: CampPlan;
  /** Every sketch, so a service placed on another one is not listed as missing. */
  plans: CampPlan[];
  date: ISODate;
  onDate: (d: ISODate) => void;
  /** Buttons at the right end of the head row. */
  actions: ReactNode;
  /** «Βάλε άτομο»; missing = no such button. */
  onPick?: (seat: string) => void;
  /** «Άνοιξε στις Θέσεις». */
  onSeats: () => void;
  /** «Βάλ' το». */
  onPlace: (choice: CampChoice) => void;
}

const MODES: { value: DayMode; label: string }[] = [
  { value: 'hour', label: 'Ανά ώρα' },
  { value: 'day', label: 'Όλη η μέρα' },
];

// The height the window has left under the top of the view, so only the panel scrolls.
function useRestHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const main = el.closest('main');
    const under = main ? Number.parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
    const rest = Math.floor(window.innerHeight - el.getBoundingClientRect().top - window.scrollY - under);
    // why the floor: in a very small window the page scrolls, which is better than a picture of no height
    const next = rest > 0 ? Math.max(360, rest) : null;
    setHeight((old) => (old !== null && next !== null && Math.abs(old - next) <= 1 ? old : next));
  };
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const style = height === null ? undefined : ({ '--campday-h': `${height}px` } as CSSProperties);
  return { ref, style };
}

export function CampDay({ plan, plans, date, onDate, actions, onPick, onSeats, onPlace }: CampDayProps) {
  const day = useCampDay(plan, plans, date);
  const { ref, style } = useRestHeight();
  const cut = day.mode === 'hour' ? day.cut : null;
  const { state } = useStore();
  const { pools } = usePool();
  // a company has no pools, so no man has an office here
  const officeOf = (seat: string) => officeLabelOf(pools, state.guards[date]?.[seat] ?? 0);
  return (
    <div className="campday" ref={ref} style={style}>
      <div className="campday__bar">
        <Button variant="outline" size="icon" aria-label="Προηγούμενη μέρα" onClick={() => onDate(addDays(date, -1))}>
          ‹
        </Button>
        <span className="campday__dow">{DOW_FULL[weekday(date)]}</span>
        <DateField value={date} aria-label="Ημέρα" onChange={(e) => onDate(e.target.value)} />
        <Button variant="outline" size="icon" aria-label="Επόμενη μέρα" onClick={() => onDate(addDays(date, 1))}>
          ›
        </Button>
        {date !== day.running && (
          <Button variant="ghost" size="sm" onClick={() => onDate(day.running)}>
            Σήμερα
          </Button>
        )}
        <Segmented value={day.mode} onChange={day.setMode} items={MODES} label="Προβολή" />
        <div className="campday__actions">{actions}</div>
      </div>
      {cut && <HourStrip cuts={day.data.cuts} cut={cut} now={day.nowCut} empty={day.data.empty} onCut={day.pickCut} />}
      <div className="campday__main">
        <PlanPicture
          plan={plan}
          places={day.data.places}
          cut={cut}
          selected={day.place?.item.id ?? null}
          onPress={day.press}
        />
        <aside className="campday__side" aria-label={day.place ? day.place.name : 'Η μέρα'}>
          {day.place ? (
            <PlaceSide
              place={day.place}
              cut={cut}
              officeOf={officeOf}
              onPick={onPick}
              onSeats={onSeats}
              onClose={day.clear}
            />
          ) : cut ? (
            <HourSide data={day.data} cut={cut} officeOf={officeOf} onPress={day.press} onPlace={onPlace} />
          ) : (
            <DaySide data={day.data} onPick={onPick} onPlace={onPlace} />
          )}
        </aside>
      </div>
    </div>
  );
}
