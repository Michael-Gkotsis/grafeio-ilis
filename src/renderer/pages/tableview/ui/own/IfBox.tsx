// The four parts of «Αν … τότε», under the line.
//
// Purpose: `IfBox` = a line for each part and the comparison. Only the part the user is in shows its keys.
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
  { id: 'b', label: 'Σύγκριση με' },
  { id: 'yes', label: 'τότε' },
  { id: 'no', label: 'αλλιώς' },
];

/** The line of one part; the parent draws it, so a part is written like the formula itself. */
export interface PartProps {
  label: string;
  lead: ReactNode;
  quiet: boolean;
  onActivate: () => void;
  line: Line;
  onChange: (line: Line) => void;
}

interface Props {
  tok: If;
  onChange: (tok: If) => void;
  draw: (p: PartProps) => ReactNode;
  /** True when the user has just added this «Αν» by its key; read once. */
  takeFocus: { current: boolean };
}

function PartLine({
  toks,
  onChange,
  draw,
  ...rest
}: Omit<PartProps, 'line' | 'onChange'> & { toks: Tok[]; onChange: (t: Tok[]) => void; draw: Props['draw'] }) {
  const [line, setLine] = useState<Line>(() => lineOf(toks));
  return draw({
    ...rest,
    line,
    onChange: (next) => {
      setLine(next);
      if (next.toks !== line.toks) onChange(next.toks);
    },
  });
}

/** The box. */
export function IfBox({ tok, onChange, draw, takeFocus }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>('a');
  useEffect(() => {
    // why: the key that added the «Αν» is gone with its pad, so the focus goes on to the first part
    if (takeFocus.current) box.current?.querySelector<HTMLElement>('.tv__fline')?.focus({ preventScroll: true });
    takeFocus.current = false;
    // why: it opens under the line, often below the edge of the panel
    box.current?.scrollIntoView?.({ block: 'nearest' });
  }, []);
  const compare = (
    <Select aria-label="Σύγκριση" value={tok.op} onChange={(e) => onChange({ ...tok, op: e.target.value as Compare })}>
      {Object.entries(COMPARE_TEXT).map(([id, words]) => (
        <option key={id} value={id}>
          {words}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="tv__ifbox" ref={box}>
      {PARTS.map((p) => (
        <div key={p.id} className="tv__ifpart">
          <PartLine
            label={p.label}
            lead={p.id === 'b' ? compare : <span className="tv__iflead">{p.label}</span>}
            quiet={part !== p.id}
            onActivate={() => setPart(p.id)}
            toks={tok[p.id]}
            draw={draw}
            onChange={(toks) => onChange({ ...tok, [p.id]: toks })}
          />
        </div>
      ))}
    </div>
  );
}
