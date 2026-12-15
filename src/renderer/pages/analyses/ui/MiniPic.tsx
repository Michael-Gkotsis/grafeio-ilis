// The small picture of a card in the gallery: one big number, the top bars, a line or a month map of the user's own data.
//
// Purpose: `MiniPic` draws a `Mini` (model/gallery.ts) as a plain small SVG with the palette tokens `--chart-*`; no
//   picture yet = an empty box of the same size (the gallery paints at once); no data = «Χωρίς στοιχεία».
// Does NOT: make the numbers (`miniOf`), ask the worker (useGallery.ts) or use the chart kit (it has no small size).
// Owner layer: renderer/pages/analyses. Why: the box has a fixed height, so a picture that arrives never moves a card.
// Covering test: test/analyses-gallery.test.ts, test/analyses-screen.test.ts.
import { memo } from 'react';
import { MINI_H, MINI_W, type Mini, type MiniDay } from '../model/gallery';

const ROW = 18;
const LABEL_W = 92;
// 92 label + 6 + 80 bar + 6 leaves 56 px of the 240 for the number («100.700» at 11 px is about 42 px)
const BAR_W = 80;

const MAP_W = 24;
const MAP_H = 9;
const MAP_GAP = 3;
/** One day of the small month map: a box in its step colour; a day with no row is an outlined empty box. */
function DayBox({ d, first }: { d: MiniDay; first: number }) {
  const k = d.day - 1 + first;
  return (
    <rect
      className={d.step == null ? 'an__mini-day' : `an__mini-day an__mini-day--s${d.step + 1}`}
      x={(k % 7) * (MAP_W + MAP_GAP)}
      y={Math.floor(k / 7) * (MAP_H + MAP_GAP)}
      width={MAP_W}
      height={MAP_H}
      rx={2}
    />
  );
}

/**
 * The picture of one card; `mini` is undefined while it is being made. Memo: a new picture re-renders the gallery, and
 * only the card whose picture changed should draw again (the kept `Mini` objects keep their identity).
 */
export const MiniPic = memo(function MiniPic({ mini }: { mini: Mini | undefined }) {
  if (!mini) return <div className="an__mini an__mini--wait" aria-hidden="true" />;
  if (mini.kind === 'none')
    return (
      <div className="an__mini an__mini--none" role="img" aria-label="Χωρίς στοιχεία">
        Χωρίς στοιχεία
      </div>
    );
  if (mini.kind === 'number')
    return (
      <div className="an__mini an__mini--num" role="img" aria-label={'Σύνολο ' + mini.text}>
        {mini.text}
      </div>
    );
  if (mini.kind === 'line')
    return (
      <svg
        className="an__mini"
        viewBox={`0 0 ${MINI_W} ${MINI_H}`}
        role="img"
        aria-label={'Γραμμή, τελευταία τιμή ' + mini.last}
      >
        <line className="an__mini-base" x1={0} x2={MINI_W - 52} y1={mini.base} y2={mini.base} />
        <polyline className="an__mini-line" points={mini.points} fill="none" />
        <circle className="an__mini-dot" cx={mini.end.x} cy={mini.end.y} r={3.5} />
        <text className="an__mini-val" x={mini.end.x + 8} y={mini.end.y + 4}>
          {mini.last}
        </text>
        <text className="an__mini-lab" x={0} y={MINI_H - 4}>
          {mini.note}
        </text>
      </svg>
    );
  if (mini.kind === 'map')
    return (
      <svg className="an__mini" viewBox={`0 0 ${MINI_W} ${MINI_H}`} role="img" aria-label="Χάρτης μήνα">
        {mini.days.map((d) => (
          <DayBox key={d.day} d={d} first={mini.first} />
        ))}
      </svg>
    );
  return (
    <svg className="an__mini" viewBox={`0 0 ${MINI_W} ${MINI_H}`} role="img" aria-label="Οι πρώτες ράβδοι">
      {mini.rows.map((r, i) => (
        <g key={r.key}>
          <text className="an__mini-lab" x={LABEL_W} y={i * ROW + 13} textAnchor="end">
            {r.label}
          </text>
          <rect
            className="an__mini-bar"
            x={LABEL_W + 6}
            y={i * ROW + 3}
            width={(r.pct / 100) * BAR_W}
            height={12}
            rx={3}
          />
          <text className="an__mini-val" x={LABEL_W + 12 + (r.pct / 100) * BAR_W} y={i * ROW + 13}>
            {r.value}
          </text>
        </g>
      ))}
    </svg>
  );
});
