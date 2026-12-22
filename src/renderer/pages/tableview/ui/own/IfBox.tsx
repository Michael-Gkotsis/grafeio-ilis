// The four parts of «Αν … τότε», under the line.
//
// Purpose: `IfBox` = a line for each part and the comparison.
// Does NOT: read the parts (core/tableview does).
// Owner layer: renderer/pages/tableview.
// Why: each part is written like the formula itself, so there is one way to write.
// Covering test: test/tableview-own-screen.test.ts.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Compare, COMPARE_TEXT, type Tok } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import { type Line, lineOf } from '../../model/tokLine';

type If = Extract<Tok, { t: 'if' }>;
type Part = 'a' | 'b' | 'yes' | 'no';

const PARTS: { id: Part; label: string }[] = [
  { id: 'a', label: 'Αν' },
  { id: 'b', label: 'από' },
  { id: 'yes', label: 'τότε' },
  { id: 'no', label: 'αλλιώς' },
];

/** The line of one part; the parent draws it, so a part is written like the formula itself. */
export interface PartProps {
  label: string;
  line: Line;
  onChange: (line: Line) => void;
}

interface Props {
  tok: If;
  onChange: (tok: If) => void;
  draw: (p: PartProps) => ReactNode;
}

function PartLine({
  label,
  toks,
  onChange,
  draw,
}: {
  label: string;
  toks: Tok[];
  onChange: (t: Tok[]) => void;
  draw: Props['draw'];
}) {
  const [line, setLine] = useState<Line>(() => lineOf(toks));
  return draw({
    label,
    line,
    onChange: (next) => {
      setLine(next);
      if (next.toks !== line.toks) onChange(next.toks);
    },
  });
}

/** The box. */
export function IfBox({ tok, onChange, draw }: Props) {
  const box = useRef<HTMLDivElement>(null);
  // why: it opens under the keys, often below the edge of the panel
  useEffect(() => box.current?.scrollIntoView?.({ block: 'nearest' }), []);
  return (
    <div className="tv__ifbox" ref={box}>
      {PARTS.map((p) => (
        <div key={p.id} className="tv__ifpart">
          {p.id === 'b' ? (
            <Select
              aria-label="Σύγκριση"
              value={tok.op}
              onChange={(e) => onChange({ ...tok, op: e.target.value as Compare })}
            >
              {Object.entries(COMPARE_TEXT).map(([id, words]) => (
                <option key={id} value={id}>
                  {words}
                </option>
              ))}
            </Select>
          ) : (
            <p className="tv__own-between">{p.label}</p>
          )}
          <PartLine
            label={p.id === 'b' ? 'Σύγκριση με' : p.label}
            toks={tok[p.id]}
            draw={draw}
            onChange={(toks) => onChange({ ...tok, [p.id]: toks })}
          />
        </div>
      ))}
    </div>
  );
}
