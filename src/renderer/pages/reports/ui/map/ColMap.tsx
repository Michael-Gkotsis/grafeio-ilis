// Έντυπα › form page, step 3 with a file of the user: which column (heading) of a table takes what.
// Purpose: `ColMap`.
// Does NOT: read the headings (main: IPC `repInspect`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/rep-page.test.ts.
import type { TplInspect } from '../../../../../shared/api';
import { DEF_COMBO, type RepCol, type RepKind } from '../../../../../shared/reports';
import { cx } from '../../../../shared/lib/cx';
import { Alert, Select } from '../../../../shared/ui';
import { ColOptsEditor } from '../build/ColFmt';
import { fieldOpts } from '../build/ColsEditor';

/** Props of `ColMap`. `headers` missing = the table is still being read. */
export interface ColMapProps {
  kind: RepKind;
  headers?: TplInspect['headers'];
  cols: RepCol[];
  setCols: (cols: RepCol[]) => void;
  stNew?: boolean;
}

/** One row per heading of the file, with the item that fills its column. */
export function ColMap({ kind, headers, cols, setCols, stNew }: ColMapProps) {
  const colOf = (c: number) => cols.find((x) => x.c === c);
  const setCol = (h: TplInspect['headers'][number], f: string, x: Partial<RepCol> = {}) => {
    const rest = cols.filter((y) => y.c !== h.c);
    const cur = colOf(h.c);
    const o = f === cur?.f ? cur?.o : f === 'combo' ? { ...DEF_COMBO } : undefined;
    setCols(
      f
        ? [
            ...rest,
            { c: h.c, f, h: h.text, ...(o ? { o } : {}), ...(f === 'text' ? { text: cur?.text ?? '' } : {}), ...x },
          ].sort((a, b) => a.c - b.c)
        : rest,
    );
  };
  if (!headers) return <div className="empty">Διαβάζεται ο πίνακας…</div>;
  return headers.length ? (
    <table className="rep-table rep-table--map">
      <tbody>
        {headers.map((h) => {
          const c = colOf(h.c);
          return (
            <tr key={h.c}>
              <td className="nw">
                <span className="rep-cols__l">
                  {String.fromCharCode(64 + Math.min(h.c, 26))}
                  {h.c > 26 ? '…' : ''}
                </span>{' '}
                {h.text}
              </td>
              <td>
                <Select
                  className={cx('ui-select', !c && 'is-off')}
                  aria-label={'Στοιχείο για «' + h.text + '»'}
                  value={c?.f || ''}
                  onChange={(e) => setCol(h, e.target.value)}
                >
                  <option value="">— δεν γεμίζει —</option>
                  {fieldOpts(kind)}
                </Select>
                {c?.f === 'text' && (
                  <input
                    className="ui-input rep-map__txt"
                    aria-label="Κείμενο σε κάθε γραμμή"
                    placeholder="Κείμενο σε κάθε γραμμή"
                    value={c.text || ''}
                    onChange={(e) => setCol(h, 'text', { text: e.target.value })}
                  />
                )}
                {c && (
                  <ColOptsEditor kind={kind} c={{ ...c, h: '' }} stNew={stNew} set={(o) => setCol(h, c.f, { o })} />
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  ) : (
    <Alert tone="warn">
      Δεν βρέθηκαν επικεφαλίδες. Πάτα «Άλλη γραμμή…» και κάνε κλικ στη γραμμή με τις επικεφαλίδες του πίνακα.
    </Alert>
  );
}
