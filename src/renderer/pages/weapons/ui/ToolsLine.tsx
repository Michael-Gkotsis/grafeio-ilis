// The tools line of «Όπλα ανά άτομο»: ONE search box, the platoon and room lists and «Περισσότερα ▾».
// Purpose: `ToolsLine`: the box filters the table as it is typed; when the text is a seat (Ε 23), a weapon number or an
//   ΑΣΜ, a line under it names the man, and Enter ticks him, empties the box and keeps the cursor there.
// Does NOT: hold state (`s` comes from model/useWeapons.ts) or decide who a text names (core `scanFind`).
// Owner layer: renderer/pages/weapons. Why: new look, step 1: the two old boxes (search and pick) are one.
// Covering test: test/weapons-look-screen.test.ts.
import type { ChangeEvent, KeyboardEvent } from 'react';
import { cx } from '../../../shared/lib/cx';
import { MoreMenu, Select, useMedia } from '../../../shared/ui';
import { roomLong, roomsOn, unitOf } from '../../../../shared/domain';
import { useWeaponMore } from '../model/useWeaponMore';
import type { WeaponsApi } from '../model/useWeapons';

/** The line under the box for the man the text names. */
function Hit({ s }: { s: WeaponsApi }) {
  const { hit, q, doScan, rows } = s;
  if (!hit || !q.trim()) return null;
  return (
    <button
      type="button"
      className="wtools__hit"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => doScan(!rows.length)}
    >
      {hit.seat && <span>{hit.seat}</span>}
      <b>{hit.weapon}</b>
      <span className="wtools__who">
        {hit.name}
        {hit.more > 0 ? ' και ' + hit.more + ' ακόμα' : ''}
      </span>
      {hit.note && <span className="wtools__note">{hit.note}</span>}
      <kbd>Enter</kbd>
    </button>
  );
}

/** The one search box. */
function SearchBox({ s }: { s: WeaponsApi }) {
  const { q, setQ, scanRef, doScan, rows, pickMsg, setPickMsg } = s;
  const narrow = useMedia('(max-width: 1100px)');
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      doScan(!rows.length);
    } else if (e.key === 'Escape' && (q || pickMsg)) {
      e.preventDefault();
      e.stopPropagation();
      setQ('');
      setPickMsg(null);
    }
  };
  return (
    <div className="wtools__find">
      <input
        ref={scanRef}
        type="search"
        className="ui-input wtools__search"
        aria-label="Αναζήτηση"
        placeholder={narrow ? 'Όνομα, όπλο, θέση ή ΑΣΜ' : 'Όνομα, αριθμός όπλου, θέση (Ε 23) ή ΑΣΜ'}
        value={q}
        spellCheck="false"
        autoComplete="off"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          setQ(e.target.value);
          setPickMsg(null);
        }}
        onKeyDown={onKey}
      />
      <Hit s={s} />
    </div>
  );
}

/** Platoon and room lists: only those the unit has. */
function PlaceLists({ s }: { s: WeaponsApi }) {
  const { unit, room, nav, state, UNITS, rooms } = s;
  return (
    <>
      {UNITS.length > 1 && (
        <Select
          className="ui-select wtools__unit"
          aria-label="Ουλαμός"
          value={unit}
          onChange={(e) => {
            const u = e.target.value;
            nav.set({
              unit: u,
              room: room != null && u !== 'all' && unitOf({ room }, state.settings) !== u ? null : room,
            });
          }}
        >
          {UNITS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </Select>
      )}
      {roomsOn(state.settings) && (
        <Select
          className="ui-select wtools__room"
          aria-label="Θάλαμος"
          value={room == null ? '' : String(room)}
          onChange={(e) => {
            const r = e.target.value ? +e.target.value : null;
            nav.set({
              room: r,
              unit: r != null && unit !== 'all' && unitOf({ room: r }, state.settings) !== unit ? 'all' : unit,
            });
          }}
        >
          <option value="">Όλοι οι θάλαμοι</option>
          {rooms.map(([r, n]) => (
            <option key={r} value={String(r)}>
              {roomLong(state.settings, r)} · {n}
            </option>
          ))}
        </Select>
      )}
    </>
  );
}

/** Search, platoon, room, the message of the last pick and «Περισσότερα ▾». */
export function ToolsLine({ s }: { s: WeaponsApi }) {
  const { types, noType, typeAll, write, setWrite, pickMsg } = s;
  const more = useWeaponMore({ types, noType: noType.length, typeAll, write, setWrite });
  return (
    <div className="wtools">
      <SearchBox s={s} />
      <PlaceLists s={s} />
      <span
        className={cx('wtools__msg', pickMsg && 'wtools__msg--' + pickMsg.tone)}
        role="status"
        data-tip={pickMsg?.text}
      >
        {pickMsg?.text}
      </span>
      <MoreMenu className="wtools__more" sections={more.sections} />
      {more.node}
    </div>
  );
}
