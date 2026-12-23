// The table of the duty totals: headings that sort, the first rows (more on scroll) and the two sum lines.
//
// Purpose: `TotalsTable`.
// Does NOT: count duties; the sum lines add the rows of the search, also the ones not drawn yet.
// Owner layer: renderer/widgets/duty-totals. Why: a slow PC must not draw 150 rows at once.
// Covering test: test/duty-totals-screens.test.ts.
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type UIEvent } from 'react';
import type { ISODate } from '../../../../shared/dates';
import { holName } from '../../../../shared/rules';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import type { DutyTotalsModel } from '../model/useDutyTotals';
import { LEAD, meanText, sumOf, WHO_WORD, type TotalsWho } from '../model/totalsView';
import { TotalsRow } from './TotalsRow';

/** The room the box has in the window, so the sum lines show without a scroll of the page. */
function useBoxHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const measure = useCallback(() => {
    const box = ref.current;
    if (box) setHeight(Math.max(280, Math.round(window.innerHeight - box.getBoundingClientRect().top - 24)));
  }, []);
  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);
  return { ref, style: height ? ({ '--dtot-h': height + 'px' } as React.CSSProperties) : undefined };
}

function Head({ m, k, className, tip, children }: HeadProps) {
  const sorted = m.sort?.k === k ? m.sort.dir : 0;
  return (
    <th
      scope="col"
      className={'dtot__c dtot__h ' + className}
      aria-sort={sorted ? (sorted > 0 ? 'ascending' : 'descending') : 'none'}
    >
      <button type="button" className="chk__sort" data-tip={tip} onClick={() => m.onSort(k)}>
        {children}
        {sorted ? (sorted > 0 ? ' ▲' : ' ▼') : ''}
      </button>
    </th>
  );
}
interface HeadProps {
  m: DutyTotalsModel;
  k: string;
  className: string;
  tip?: string;
  children: ReactNode;
}

function Sums({ m, who }: { m: DutyTotalsModel; who: TotalsWho }) {
  const n = m.rows.length;
  const sums = [...LEAD, ...m.cols].map((c) => ({ id: c.id, n: sumOf(m.rows, c.id) }));
  const lines = ['Σύνολο · ' + n + ' ' + WHO_WORD[who], 'Μέσος όρος'];
  return (
    <tfoot>
      {lines.map((label, mean) => (
        <tr key={label}>
          <th scope="row" className="dtot__c dtot__name dtot__f">
            {label}
          </th>
          {sums.map(({ id, n: v }, i) => (
            <td key={id} className={'dtot__c dtot__f' + (i < LEAD.length ? ' dtot__l dtot__l' + i : '')}>
              {!mean ? v : m.by === 'd' && i >= LEAD.length ? '' : meanText(v, n)}
            </td>
          ))}
          {m.by === 's' && <td className="dtot__c dtot__f" colSpan={2} />}
        </tr>
      ))}
    </tfoot>
  );
}

export function TotalsTable({ m, who }: { m: DutyTotalsModel; who: TotalsWho }) {
  const { state } = useStore();
  const holiday = useCallback((d: ISODate) => holName(state.settings, d), [state.settings]);
  const box = useBoxHeight();
  const left = m.rows.length - m.drawn.n;
  const onScroll = (e: UIEvent<HTMLDivElement>) => {
    const b = e.currentTarget;
    if (left > 0 && b.scrollHeight - b.scrollTop - b.clientHeight < 200) m.drawn.more();
  };
  return (
    <div className="dtot__box" ref={box.ref} style={box.style} onScroll={onScroll}>
      <table className={'dtot__table dtot__table--' + m.by}>
        <thead>
          <tr>
            <Head m={m} k="_name" className="dtot__name">
              Ονοματεπώνυμο
            </Head>
            {LEAD.map((c, i) => (
              <Head key={c.id} m={m} k={c.id} className={'dtot__l dtot__l' + i}>
                {c.label}
              </Head>
            ))}
            {m.cols.map((c) => (
              <Head key={c.id} m={m} k={c.id} className={c.off ? 'dtot__we' : ''} tip={c.tip}>
                {c.label}
                {c.sub && <small>{c.sub}</small>}
              </Head>
            ))}
            {m.by === 's' && (
              <>
                <Head m={m} k="_l" className="">
                  Τελευταία
                </Head>
                <Head m={m} k="_n" className="">
                  Επόμενη
                </Head>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {m.rows.slice(0, m.drawn.n).map((r) => (
            <TotalsRow
              key={r.key}
              r={r}
              cols={m.cols}
              by={m.by}
              open={m.open === r.key}
              holiday={holiday}
              onOpen={m.onOpen}
            />
          ))}
        </tbody>
        <Sums m={m} who={who} />
      </table>
      {left > 0 && (
        <div className="dtot__more">
          <Button variant="outline" onClick={m.drawn.more}>
            Δείξε κι άλλους ({left})
          </Button>
        </div>
      )}
    </div>
  );
}
