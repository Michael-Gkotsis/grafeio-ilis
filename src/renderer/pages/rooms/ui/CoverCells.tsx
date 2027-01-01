// The cells of one line of «Πίνακας»: the coverage bar, the numbers and who sleeps tonight; and the headings.
//
// Purpose: `coverHeads` and `Cells`, shared by the table of one office (CoverTab) and of a total (TotalCover).
// Does NOT: count (model/cover.ts) or draw the name cell.
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-cover.test.ts, test/rooms-total.test.ts.
import { useNav } from '../../../shared/model';
import { type CoverLine, type CoverTable, coverPercent } from '../model/cover';

/** Which of the columns of broken and kept beds show. */
export type Columns = Pick<CoverTable, 'off' | 'hold'>;

/** The headings after the name. */
export const coverHeads = (t: Columns): string[] => [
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

/** The cells after the name: the numbers, or why there are none (`none`). */
export function Cells({ line, t, none = 'Δεν έχει κάτοψη' }: { line: CoverLine; t: Columns; none?: string }) {
  const columns = 10 + Number(t.off) + Number(t.hold);
  if (!line.drawn)
    return (
      <td className="cover__none" colSpan={columns}>
        {none}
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
