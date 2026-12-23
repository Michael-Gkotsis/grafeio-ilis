// The left column of «Εξαγωγή καρτέλας»: the days, what goes in, and the sensitive rows.
//
// Purpose: `PickSide` draws the model's ticks as real checkboxes.
// Does NOT: hold state (model/useCardExport.ts) or the rules (model/pick.ts).
// Owner layer: renderer/features/card-export.
// Covering test: test/card-export-ui.test.ts.
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { CardMenuSection, CardPrivate, CardRange } from '../../../../core/card';
import { cx } from '../../../shared/lib/cx';
import { DateRangeField, Segmented } from '../../../shared/ui';
import { isOn, sectionCount, sectionState, setAll, setItems, toggleSection } from '../model/pick';
import type { CardExportModel } from '../model/useCardExport';

const PERIODS: { value: CardRange['k']; label: string }[] = [
  { value: 'all', label: 'Όλες' },
  { value: 'year', label: 'Φέτος' },
  { value: 'span', label: 'Από – έως' },
];

/** A real checkbox inside its label; it can also be half ticked. */
function Tick(x: {
  on: boolean;
  half?: boolean;
  disabled?: boolean;
  off?: boolean;
  onChange(): void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!x.half;
  }, [x.half]);
  return (
    <label className={cx('cardx__opt', x.off && 'cardx__off')}>
      <input
        ref={ref}
        type="checkbox"
        className="cardx__tick"
        checked={x.on}
        disabled={x.disabled}
        onChange={x.onChange}
      />
      {x.children}
    </label>
  );
}

function Section({ m, s, open, flip }: { m: CardExportModel; s: CardMenuSection; open: boolean; flip(): void }) {
  const state = sectionState(m.ticks, s);
  const count = sectionCount(m.ticks, s, m.signatures);
  const shown = open && count.open;
  // short labels sit side by side
  const two = s.items.every((i) => i.label.length <= 14);
  return (
    <li className="cardx__sec">
      <div className="cardx__row">
        <Tick on={state === 'all'} half={state === 'some'} onChange={() => m.setTicks(toggleSection(m.ticks, s))}>
          <span>{s.label}</span>
        </Tick>
        <span className="cardx__n">{count.text}</span>
        {count.open ? (
          <button type="button" className="cardx__more" aria-expanded={shown} aria-label={s.label} onClick={flip}>
            {shown ? '▾' : '▸'}
          </button>
        ) : (
          <span />
        )}
      </div>
      {shown && (
        <div className={cx('cardx__sub', two && 'cardx__sub--2')}>
          {s.items.map((i) => (
            <Tick
              key={i.id}
              on={isOn(m.ticks, i)}
              onChange={() => m.setTicks(setItems(m.ticks, [i], !isOn(m.ticks, i)))}
            >
              {i.label}
            </Tick>
          ))}
        </div>
      )}
    </li>
  );
}

function Secret({ m, row }: { m: CardExportModel; row: CardPrivate }) {
  const flip = () => {
    const next = new Set(m.secret);
    if (!next.delete(row.id)) next.add(row.id);
    m.setSecret(next);
  };
  return (
    <Tick on={!row.empty && m.secret.has(row.id)} disabled={row.empty} off={row.empty} onChange={flip}>
      {row.label + (row.empty ? ' (κενό)' : row.count ? ' (' + row.count + ')' : '')}
    </Tick>
  );
}

export function PickSide({ m }: { m: CardExportModel }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const flip = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const { days, menu } = m;
  const secrets = menu.sections.flatMap((s) => s.private);
  const all = (value: boolean) => {
    m.setTicks(setAll(m.ticks, menu, value));
    if (!value) m.setSecret(new Set());
  };
  return (
    <div className="cardx__side">
      <h3 className="cardx__lbl">Μέρες</h3>
      <Segmented value={days.kind} onChange={days.setKind} items={PERIODS} label="Μέρες" />
      {days.kind === 'span' && (
        <div className="cardx__span">
          <DateRangeField
            from={days.span.from}
            to={days.span.to}
            onChange={(from, to) => days.setSpan({ from, to })}
            onBad={days.setBad}
          />
        </div>
      )}
      <div className="cardx__lbl">
        <h3>Τι μπαίνει</h3>
        <span>
          <button type="button" className="cardx__link" onClick={() => all(true)}>
            Όλα
          </button>
          <button type="button" className="cardx__link" onClick={() => all(false)}>
            Κανένα
          </button>
        </span>
      </div>
      <ul className="cardx__list">
        {menu.sections
          .filter((s) => s.items.length)
          .map((s) => (
            <Section key={s.id} m={m} s={s} open={open.has(s.id)} flip={() => flip(s.id)} />
          ))}
      </ul>
      {secrets.length > 0 && (
        <>
          <h3 className="cardx__lbl cardx__lbl--secret">Ευαίσθητα στοιχεία</h3>
          <p className="cardx__note">Τα διαλέγεις κάθε φορά. Το «Όλα» δεν τα βάζει.</p>
          <div className="cardx__secret">
            {secrets.map((r) => (
              <Secret key={r.id} m={m} row={r} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
