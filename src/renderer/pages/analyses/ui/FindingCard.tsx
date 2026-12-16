// One finding of «Η εικόνα της Ίλης»: the badge of its tone, the sentence, a small chart or a short list, and its actions.
//
// Purpose: `FindingCard` draws a finding with «<action> ›», «Γιατί;» and «Κρύψε» (the last one only where a change is allowed).
//   `FindingChart` draws its bars (they start at 0; the mean is a line).
// Does NOT: ask the worker or save (the model gives `onAct`, `onWhy`, `onHide`).
// Owner layer: renderer/pages/analyses. Why: the same card is the strip on the home and the list page, so a finding looks the same
//   and says its rule the same way. Colour is never alone: the badge has a word («⚠ Προσοχή», «Να το ξέρεις»).
// Covering test: test/analyses-findings-screen.test.ts.
import type { Finding } from '../../../../core/analytics/findingTypes';
import { cx } from '../../../shared/lib/cx';
import { Writable } from '../../../shared/model';
import { Badge } from '../../../shared/ui';
import { BarList } from '../../../shared/ui/charts';
import { toneBadge } from '../model/findingsView';

/** The bars of a finding (none = nothing is drawn). The first row keeps the key of its label. */
export function FindingChart({ f }: { f: Finding }) {
  if (!f.bars || f.bars.length === 0) return null;
  return (
    <div className="an__fchart">
      <BarList
        rows={f.bars.map((b, i) => ({ key: i + ':' + b.label, label: b.label, value: b.value }))}
        average={f.mean}
        unit={f.unit}
        width={420}
        labelWidth={110}
      />
    </div>
  );
}

/** Props of `FindingCard`. */
export interface FindingCardProps {
  f: Finding;
  onAct: () => void;
  onWhy: () => void;
  /** Missing = no «Κρύψε» (a read-only office). */
  onHide?: () => void;
  /** `false` = no chart (the strip of a narrow window). Default true. */
  chart?: boolean;
}

/** The card of a finding. */
export function FindingCard({ f, onAct, onWhy, onHide, chart = true }: FindingCardProps) {
  return (
    <li className={cx('an__finding', 'an__finding--' + f.tone)} data-finding={f.key}>
      <Badge tone={f.tone}>{toneBadge(f.tone)}</Badge>
      <p className="an__finding-sentence">{f.sentence}</p>
      {chart && <FindingChart f={f} />}
      {f.lines && f.lines.length > 0 && (
        <ul className="an__finding-lines">
          {f.lines.map((l) => (
            <li key={l} className="an__finding-line">
              {l}
            </li>
          ))}
        </ul>
      )}
      <div className="an__finding-acts">
        <button type="button" className="an__flink" onClick={onAct}>
          {f.actLabel}
        </button>
        <button type="button" className="an__flink" onClick={onWhy}>
          Γιατί;
        </button>
        {onHide && (
          <Writable>
            <button type="button" className="an__flink an__flink--quiet" onClick={onHide}>
              Κρύψε
            </button>
          </Writable>
        )}
      </div>
    </li>
  );
}
