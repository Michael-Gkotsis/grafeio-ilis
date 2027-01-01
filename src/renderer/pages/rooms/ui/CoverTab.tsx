// The tab «Πίνακας» of «Θάλαμοι»: one line for each θάλαμος or ουλαμός, for a chosen night.
//
// Purpose: `CoverTab` = the day and «Ανά θάλαμο / Ανά ουλαμό», then the table. A name opens its drawing, «Χωρίς
//   κρεβάτι» opens that list.
// Does NOT: count (model/cover.ts) or change anything.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-cover.test.ts.
import { Fragment, useMemo } from 'react';
import { roomCfg } from '../../../../core/model/settingsAccess';
import { screenShown } from '../../../shared/lib/functions';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button, DateField, Select } from '../../../shared/ui';
import { type CoverLine, type CoverTable, coverPercent, coverTable, hasPlatoons, type Kind } from '../model/cover';
import { useRoomDay } from '../model/useNight';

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

function Bar({ line }: { line: CoverLine }) {
  const pct = coverPercent(line);
  const words = `${pct}%: ${line.taken} από ${line.beds - line.off} κρεβάτια`;
  return (
    <span className="cover__bar" role="img" aria-label={`Κάλυψη ${words}`} data-tip={words}>
      <i style={{ '--fill': `${pct}%` } as React.CSSProperties} />
    </span>
  );
}

const Num = ({ n, warn }: { n: number; warn?: boolean }) => (
  <td className={warn && n > 0 ? 'cover__num is-warn' : 'cover__num'}>{n}</td>
);

function NoBed({ n }: { n: number }) {
  const nav = useNav();
  if (!n) return <Num n={0} />;
  return (
    <td className="cover__num is-warn">
      <button type="button" className="cover__go" onClick={() => nav.set({ rmTab: 'nobed' })}>
        {n}
      </button>
    </td>
  );
}

// The cells after the name: the numbers, or why there are none.
function Cells({ line, t }: { line: CoverLine; t: CoverTable }) {
  const columns = 10 + Number(t.off) + Number(t.hold);
  if (!line.drawn)
    return (
      <td className="cover__none" colSpan={columns}>
        Δεν έχει κάτοψη
      </td>
    );
  const blank = line.rest;
  const num = (n: number) => (blank ? <td /> : <Num n={n} />);
  return (
    <>
      <td>{!blank && <Bar line={line} />}</td>
      {num(line.beds)}
      {num(line.taken)}
      {num(line.free)}
      {t.off && num(line.off)}
      {t.hold && num(line.hold)}
      <NoBed n={line.noBed} />
      {num(line.lockers)}
      {num(line.shared)}
      <Num n={line.noLocker} warn />
      <td className="cover__night">{!blank && `${line.tonight.in} από ${line.tonight.of}`}</td>
    </>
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
  const heads = [
    'Κάλυψη',
    'Κρεβάτια',
    'Πιασμένα',
    'Ελεύθερα',
    ...(t.off ? ['Χαλασμένα'] : []),
    ...(t.hold ? ['Κρατημένα'] : []),
    'Χωρίς κρεβάτι',
    'Φοριαμοί',
    'Κοινοί',
    'Χωρίς φορ.',
    'Απόψε στον θάλαμο',
  ];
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

/** @param kind - only this side; undefined = both */
export function CoverTab({ kind }: { kind: Kind }) {
  const { state } = useStore();
  const nav = useNav();
  const [day, setDay] = useRoomDay();
  const platoons = hasPlatoons(state) && kind !== 'c';
  const platoon = platoons && nav.params.rmBy === 'u';
  const table = useMemo(() => coverTable(state, day, { kind, platoon }), [state, day, kind, platoon]);
  if (!state.roomPlans?.length) return <NoPlans />;
  return (
    <div className="cover">
      <div className="cover__tools">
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
        <DateField
          className="ui-input rooms__day"
          aria-label="Μέρα"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
        />
        {screenShown(state.settings, 'analyses') && (
          <button
            type="button"
            className="rooms__link cover__open"
            onClick={() => nav.go('analyses', { tvrooms: '1' })}
          >
            Άνοιξέ το στις Αναλύσεις
          </button>
        )}
      </div>
      <Table t={table} first={platoon ? 'Ουλαμός' : 'Θάλαμος'} />
    </div>
  );
}
