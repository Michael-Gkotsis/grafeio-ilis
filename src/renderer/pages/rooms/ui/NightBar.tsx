// The bar above the drawing of one θάλαμος: «Ποιος μένει / Απόψε», the day and the keys of the colours.
//
// Purpose: `NightBar`. In «Απόψε» the keys show only the states that this drawing has.
// Does NOT: colour the beds (model/faces.ts, pieces.css).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-cover.test.ts.
import type { RoomPlan } from '../../../../core/model/roomPlan';
import { roomIndex } from '../../../../core/rooms/roomIndex';
import { useNav, useStore } from '../../../shared/model';
import { DateField, Segmented } from '../../../shared/ui';
import { NIGHT_KEYS, nightState } from '../model/night';
import { useNight, useRoomDay } from '../model/useNight';
import { Legend } from './Legend';

function NightLegend({ plan, night }: { plan: RoomPlan; night: NonNullable<ReturnType<typeof useNight>> }) {
  const { state } = useStore();
  const here = new Set(
    roomIndex(state, { day: night.day, settings: state.settings })
      .slots.filter((at) => at.bed && at.plan.id === plan.id)
      .map((at) => {
        if (at.live.length) return nightState(night.at(at.live[0]));
        return at.item.slots![at.i].st ? undefined : 'free';
      }),
  );
  return (
    <ul className="rooms__legend">
      {NIGHT_KEYS.filter(([k]) => here.has(k)).map(([k, word]) => (
        <li key={k}>
          <svg width="16" height="16" aria-hidden="true">
            <rect className={`rp__bed rp__bed--${k}`} x="1" y="1" width="14" height="14" />
          </svg>
          {word}
        </li>
      ))}
    </ul>
  );
}

export function NightBar({ plan }: { plan: RoomPlan }) {
  const nav = useNav();
  const night = useNight();
  const [day, setDay] = useRoomDay();
  return (
    <div className="rooms__night">
      <Segmented
        small
        label="Τι δείχνει το σχέδιο"
        value={night ? '1' : '0'}
        onChange={(v) => nav.set({ rmN: v === '1' ? v : undefined })}
        items={[
          { value: '0', label: 'Ποιος μένει' },
          { value: '1', label: 'Απόψε' },
        ]}
      />
      {night && (
        <DateField
          className="ui-input rooms__day"
          aria-label="Μέρα"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
      )}
      {night ? <NightLegend plan={plan} night={night} /> : <Legend cadre={plan.kind === 's'} />}
    </div>
  );
}
