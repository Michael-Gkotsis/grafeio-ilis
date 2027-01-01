// The choices of a list field in its form: one row each, with ▲ ▼, «Κρύψε» / «Δείξε» and «+ Επιλογή».
//
// Purpose: `ChoiceRows`: Enter in the last row adds a row; several pasted lines become several rows.
// Does NOT: check the names (model/view.ts). A choice somebody has is only hidden, never removed («×» is not there).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-types-ui.test.ts.
import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { OWN_MAX } from '../../../../core/people/ownFields';
import { capsText } from '../../../shared/lib/capsInput';
import type { CapsInput } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { added, moved, pasted, removed, renamed, toggled } from '../model/choices';
import type { ChoiceRow } from '../model/view';

/** Props of `ChoiceRows`. */
export interface ChoiceRowsProps {
  rows: ChoiceRow[];
  caps: CapsInput;
  onChange: (rows: ChoiceRow[]) => void;
}

/** The buttons of one row: order, hide or show, and take out a choice nobody has. */
function ChoiceButtons({ rows, i, onChange }: Omit<ChoiceRowsProps, 'caps'> & { i: number }) {
  return (
    <>
      <Button
        variant="outline"
        size="icon"
        aria-label="Πιο πάνω"
        disabled={i === 0}
        onClick={() => onChange(moved(rows, i, -1))}
      >
        ▲
      </Button>
      <Button
        variant="outline"
        size="icon"
        aria-label="Πιο κάτω"
        disabled={i === rows.length - 1}
        onClick={() => onChange(moved(rows, i, 1))}
      >
        ▼
      </Button>
      <Button variant="ghost" onClick={() => onChange(toggled(rows, i))}>
        {rows[i].off ? 'Δείξε' : 'Κρύψε'}
      </Button>
      <span className="ownf__drop">
        {!rows[i].used && (
          <Button variant="ghost" size="icon" aria-label="Βγάλ' την" onClick={() => onChange(removed(rows, i))}>
            ×
          </Button>
        )}
      </span>
    </>
  );
}

export function ChoiceRows({ rows, caps, onChange }: ChoiceRowsProps) {
  const list = useRef<HTMLDivElement>(null);
  const grown = useRef(false);
  useEffect(() => {
    if (!grown.current) return;
    grown.current = false;
    const inputs = list.current?.querySelectorAll('input');
    inputs?.[inputs.length - 1]?.focus();
  }, [rows.length]);
  const add = () => {
    grown.current = true;
    onChange(added(rows));
  };
  const key = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || i !== rows.length - 1 || !rows[i].name.trim()) return;
    e.preventDefault();
    add();
  };
  const paste = (i: number) => (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\n')) return;
    e.preventDefault();
    const el = e.currentTarget;
    const end = el.value.length;
    onChange(pasted(rows, i, capsText(caps.on, text), el.selectionStart ?? end, el.selectionEnd ?? end));
  };
  return (
    <div className="field" ref={list}>
      <span className="field__label">Επιλογές</span>
      {rows.map((r, i) => (
        <div className="ownf__choice" key={r.key}>
          <input
            className={r.off ? 'ui-input ownf__off' : 'ui-input'}
            aria-label={`Επιλογή ${i + 1}`}
            maxLength={OWN_MAX.item}
            value={r.name}
            onChange={(e) => onChange(renamed(rows, i, caps.text(e)))}
            onKeyDown={key(i)}
            onPaste={paste(i)}
          />
          <ChoiceButtons rows={rows} i={i} onChange={onChange} />
        </div>
      ))}
      <div>
        <Button
          variant="outline"
          disabled={rows.length >= OWN_MAX.items}
          why={rows.length >= OWN_MAX.items ? `Ως ${OWN_MAX.items} επιλογές` : undefined}
          onClick={add}
        >
          + Επιλογή
        </Button>
      </div>
    </div>
  );
}
