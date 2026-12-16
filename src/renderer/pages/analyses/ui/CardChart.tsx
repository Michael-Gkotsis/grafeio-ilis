// The small chart of a card of «Τι παρακολουθώ»: a line, columns per month, or bars, from `cardChart`.
//
// Purpose: `CardChart` draws a `CardDraw` as plain SVG with the `--chart-*` tokens; no data says «Χωρίς στοιχεία»; the last
//   value of a line is written with its day («15/12: 87%»); a limit is a dashed line with its words.
// Does NOT: make the numbers (model/cardChart.ts) or use the chart kit (it has no small size).
// Owner layer: renderer/pages/analyses. Why: the box has a fixed height, so a chart that arrives moves no card.
// Covering test: test/analyses-home-screen.test.ts.
import type { CSSProperties } from 'react';
import { BOX, type CardDraw } from '../model/cardChart';

const AXIS_Y = BOX.h - BOX.bottom;

/** The chart. `wait` = the answers are not here yet: an empty box of the same size. `limitText` = «όριο 85%». */
export function CardChart({ draw, wait, limitText }: { draw: CardDraw | null; wait: boolean; limitText?: string }) {
  if (wait || !draw) return <div className="an__spark an__spark--wait" aria-hidden="true" />;
  if (draw.kind === 'none') return <div className="an__spark an__spark--none">{draw.note}</div>;
  if (draw.kind === 'one')
    return (
      <div className="an__spark an__spark--none" role="img" aria-label={draw.text}>
        {draw.text}
      </div>
    );
  if (draw.kind === 'bars')
    return (
      <ul className="an__sbars" aria-label="Οι πρώτες ράβδοι">
        {draw.rows.map((r) => (
          <li key={r.key} className="an__sbar">
            <span className="an__sbar-lab">{r.label}</span>
            <b className="an__sbar-fill" style={{ '--s': r.pct / 100 } as CSSProperties} />
            <span className="an__sbar-val">{r.value}</span>
          </li>
        ))}
      </ul>
    );
  return (
    <svg
      className="an__spark"
      viewBox={`0 0 ${BOX.w} ${BOX.h}`}
      role="img"
      aria-label={draw.kind === 'line' ? draw.last : 'Στήλες ανά μήνα'}
    >
      {draw.ticks.map((t) => (
        <g key={t.y}>
          <line className="an__spark-grid" x1={BOX.left} x2={BOX.w - BOX.right} y1={t.y} y2={t.y} />
          <text className="an__spark-tick" x={BOX.left - 4} y={t.y + 3} textAnchor="end">
            {t.text}
          </text>
        </g>
      ))}
      {draw.kind === 'line' ? (
        <>
          {draw.limitY != null && (
            <>
              <line
                className="an__spark-limit"
                x1={BOX.left}
                x2={BOX.w - BOX.right}
                y1={draw.limitY}
                y2={draw.limitY}
              />
              <text className="an__spark-tick" x={BOX.left + 4} y={draw.limitY + 11}>
                {limitText}
              </text>
            </>
          )}
          <polyline className="an__spark-line" points={draw.points} fill="none" />
          <circle className="an__spark-dot" cx={draw.end.x} cy={draw.end.y} r={3.5} />
          <text className="an__spark-tick" x={BOX.left} y={BOX.h - 4}>
            {draw.from}
          </text>
          <text className="an__spark-last" x={BOX.w - BOX.right} y={BOX.h - 4} textAnchor="end">
            {draw.last}
          </text>
        </>
      ) : (
        draw.cols.map((c) => (
          <g key={c.key}>
            <rect
              className="an__spark-col"
              x={c.x - draw.w / 2}
              y={c.y}
              width={draw.w}
              height={Math.max(1, c.h)}
              rx={3}
            />
            <text className="an__spark-val" x={c.x} y={Math.max(10, c.y - 3)} textAnchor="middle">
              {c.value}
            </text>
            <text className="an__spark-tick" x={c.x} y={AXIS_Y + 14} textAnchor="middle">
              {c.label}
            </text>
          </g>
        ))
      )}
    </svg>
  );
}
