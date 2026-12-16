// The picture of the columns of «Στήσιμο › Στήλες»: the ΗΚΑΙ as a table with today's numbers (mockup C13).
// Purpose: `ColsPicture` draws the group bands, the headings (each one a button) and a row for every ΗΚΑΙ row with the
//   ΣΥΝΟΛΟ row; the column that was pressed is marked.
// Does NOT: count (props), keep the choice (the tab does) or show the Excel: it is a table the screen builds, not the paper.
// Owner layer: renderer/pages/hkai. Why: PC.6b (Michael 15/12, mockup C13): see the columns and their numbers before changing one.
// Covering test: test/pc6b-cols-screen.test.ts.
import { type PicBand, type PicCol, type PicNums, bandWord, cellText, picBands } from '../../model/colsView';
import { upper } from '../../../../../shared/text';

/** Props of {@link ColsPicture}. */
export interface ColsPictureProps {
  cols: PicCol[];
  /** null until the numbers are made after the first paint. */
  nums: PicNums | null;
  sel: string | null;
  onPick: (key: string) => void;
}

const cellClass = (c: PicCol, sel: string | null) =>
  'hkcols__td hkcols__td--' +
  c.grp +
  (c.kind === 'total' || c.kind === 'sum' ? ' hkcols__td--tot' : '') +
  (sel === c.key ? ' hkcols__td--on' : '');

/** The band row. */
function Bands({ bands }: { bands: PicBand[] }) {
  return (
    <tr>
      <th className="hkcols__th hkcols__th--rank" />
      {bands.map((b) => (
        <th key={b.key} colSpan={b.span} className={'hkcols__th hkcols__band hkcols__band--' + b.grp}>
          {bandWord(b.grp)}
        </th>
      ))}
    </tr>
  );
}

/** The table. */
export function ColsPicture({ cols, nums, sel, onPick }: ColsPictureProps) {
  return (
    <div className="hkcols__scroll">
      <table className="hkcols__table" aria-label="Οι στήλες της ΗΚΑΙ">
        <thead>
          <Bands bands={picBands(cols)} />
          <tr>
            <th className="hkcols__th hkcols__th--rank">ΒΑΘΜΟΣ</th>
            {cols.map((c) => (
              <th key={c.key} className={'hkcols__th hkcols__th--' + c.grp + (sel === c.key ? ' hkcols__th--on' : '')}>
                <button
                  type="button"
                  className="hkcols__head"
                  aria-pressed={sel === c.key}
                  onClick={() => onPick(c.key)}
                >
                  {upper(c.head)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...(nums?.rows ?? []), ...(nums ? [{ name: 'ΣΥΝΟΛΟ', n: nums.total }] : [])].map((r, i, all) => (
            <tr key={r.name} className={i === all.length - 1 ? 'hkcols__tr hkcols__tr--total' : 'hkcols__tr'}>
              <th className="hkcols__th hkcols__th--rank">{r.name}</th>
              {cols.map((c) => (
                <td key={c.key} className={cellClass(c, sel)}>
                  {cellText(r.n[c.key])}
                </td>
              ))}
            </tr>
          ))}
          {!nums && (
            <tr>
              <td className="hkcols__td hkcols__td--wait" colSpan={cols.length + 1}>
                Φέρνω τους αριθμούς της μέρας…
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
