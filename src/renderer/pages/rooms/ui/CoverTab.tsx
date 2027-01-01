// The tab «Πίνακας» of «Θάλαμοι»: one line for each θάλαμος or ουλαμός, for a chosen night.
//
// Purpose: `CoverTab` = the day and «Ανά θάλαμο / Ανά ουλαμό», then the table. A name opens its drawing, «Χωρίς
//   κρεβάτι» opens that list.
// Does NOT: count (model/cover.ts) or change anything.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-cover.test.ts.
import { Fragment, type ReactNode, useMemo } from 'react';
import { roomCfg } from '../../../../core/model/settingsAccess';
import { screenShown } from '../../../shared/lib/functions';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, DateField, Select } from '../../../shared/ui';
import { type CoverLine, type CoverTable, coverTable, hasPlatoons, type Kind } from '../model/cover';
import { useRoomDay } from '../model/useNight';
import { Cells, coverHeads } from './CoverCells';

// No drawing at all: say so and offer to draw the first θάλαμος.
function NoPlans() {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly();
  return (
    <div className="rooms__nothing">
      <p>Κανένας θάλαμος δεν έχει κάτοψη.</p>
      {!ro && roomCfg(state.settings).n > 0 && (
        <Button onClick={() => nav.set({ rmId: 1, rmDraw: '1', rmTab: undefined })}>Σχεδίασε θάλαμο</Button>
      )}
    </div>
  );
}

function Line({ line, t }: { line: CoverLine; t: CoverTable }) {
  const nav = useNav();
  return (
    <tr>
      <th scope="row">
        {line.open === undefined ? (
          line.name
        ) : (
          <button type="button" className="rooms__link" onClick={() => nav.set({ rmId: line.open })}>
            {line.name}
          </button>
        )}
      </th>
      <Cells line={line} t={t} />
    </tr>
  );
}

function Table({ t, first }: { t: CoverTable; first: string }) {
  const heads = coverHeads(t);
  return (
    <div className="cover__box">
      <table className="cover__table">
        <thead>
          <tr>
            <th scope="col">{first}</th>
            {heads.map((h, i) => (
              <th key={h} scope="col" className={i && i < heads.length - 1 ? 'cover__num' : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.sections.map((s) => (
            <Fragment key={s.kind}>
              {s.title && (
                <tr className="cover__band">
                  <th colSpan={heads.length + 1} scope="rowgroup">
                    {s.title}
                  </th>
                </tr>
              )}
              {s.lines.map((line) => (
                <Line key={line.key} line={line} t={t} />
              ))}
            </Fragment>
          ))}
        </tbody>
        <tfoot>
          <Line line={t.total} t={t} />
        </tfoot>
      </table>
    </div>
  );
}

/** The line above the table: the choices of `children`, the night and «Άνοιξέ το στις Αναλύσεις». */
export function CoverTools({ children }: { children?: ReactNode }) {
  const { state } = useStore();
  const nav = useNav();
  const [day, setDay] = useRoomDay();
  return (
    <div className="cover__tools">
      {children}
      <DateField
        className="ui-input rooms__day"
        aria-label="Μέρα"
        value={day}
        onChange={(e) => e.target.value && setDay(e.target.value)}
      />
      {screenShown(state.settings, 'analyses') && (
        <button type="button" className="rooms__link cover__open" onClick={() => nav.go('analyses', { tvrooms: '1' })}>
          Άνοιξέ το στις Αναλύσεις
        </button>
      )}
    </div>
  );
}

/** @param kind - only this side; undefined = both */
export function CoverTab({ kind }: { kind: Kind }) {
  const { state } = useStore();
  const nav = useNav();
  const [day] = useRoomDay();
  const platoons = hasPlatoons(state) && kind !== 'c';
  const platoon = platoons && nav.params.rmBy === 'u';
  const table = useMemo(() => coverTable(state, day, { kind, platoon }), [state, day, kind, platoon]);
  if (!state.roomPlans?.length) return <NoPlans />;
  return (
    <div className="cover">
      <CoverTools>
        {platoons && (
          <Select
            aria-label="Γραμμές"
            value={platoon ? 'u' : 'r'}
            onChange={(e) => nav.set({ rmBy: e.target.value === 'u' ? 'u' : undefined })}
          >
            <option value="r">Ανά θάλαμο</option>
            <option value="u">Ανά ουλαμό</option>
          </Select>
        )}
      </CoverTools>
      <Table t={table} first={platoon ? 'Ουλαμός' : 'Θάλαμος'} />
    </div>
  );
}
