// The page «Λήξεις» (B19): what ends in the next days, from every status page, with the colour that grows as the end comes.
// Purpose: `EndsScreen` = title, who (Στρατιώτες / Στελέχη / Όλοι), «Μέρες ειδοποίησης…», the kind chips, the two ranges, the
//   colour line, the list and the two windows («Θύμισέ μου», «Μέρες ειδοποίησης»).
// Does NOT: find the ends (core/ends), save anything itself (the windows run one command each).
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): a lazy page (route `ends`), read only in another office
//   (it is not in SCOPE_SCREENS). The menu row comes later with the group «Καταστάσεις» (PA.1).
// Covering test: test/pe1-ends-screen.test.ts.
import { ReturnDialog } from '../../../widgets/moves-list';
import { Button, PageHeader, Segmented } from '../../../shared/ui';
import { useEnds } from '../model/useEnds';
import { ENDS_SENTENCE, LEGEND, rangeLabel, type EndScope } from '../model/view';
import { DaysDialog } from './DaysDialog';
import { EndsList } from './EndsList';
import { RemindDialog } from './RemindDialog';

const SCOPES = [
  { value: 'sol', label: 'Στρατιώτες' },
  { value: 'cad', label: 'Στελέχη' },
  { value: 'all', label: 'Όλοι' },
] as const;

/** The colour line: five steps and the red one. */
function Legend() {
  return (
    <p className="ends__legend">
      <span>Το χρώμα:</span>
      <span className="ends__ramp" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => (
          <i key={i} className={'ends__swatch ends__swatch--s' + i} />
        ))}
      </span>
      <span>{LEGEND.ramp}</span>
      <i className="ends__swatch ends__swatch--late" aria-hidden="true" />
      <span>{LEGEND.late}</span>
    </p>
  );
}

/** The «Λήξεις» page. */
export function EndsScreen() {
  const e = useEnds();
  return (
    <div className="ends">
      <PageHeader title="Λήξεις" sub={ENDS_SENTENCE}>
        {e.sides === 'all' && (
          <Segmented<EndScope> label="Ποιοι" value={e.scope} onChange={e.setScope} items={[...SCOPES]} />
        )}
        <Button variant="outline" onClick={() => e.setAsk({ t: 'days' })}>
          Μέρες ειδοποίησης…
        </Button>
      </PageHeader>
      <div className="ends__chips">
        {e.chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className="ui-chip"
            aria-pressed={e.kind === c.id}
            onClick={() => e.setKind(c.id)}
          >
            {c.label} <span className="cnt">{c.n}</span>
          </button>
        ))}
      </div>
      <div className="ends__ranges">
        {([7, 30] as const).map((days) => (
          <Button
            key={days}
            size="sm"
            variant={e.range === days ? 'default' : 'outline'}
            aria-pressed={e.range === days}
            onClick={() => e.setRange(days)}
          >
            {rangeLabel(days, e.counts[days])}
          </Button>
        ))}
      </div>
      <Legend />
      {e.rows.length ? (
        <EndsList
          rows={e.rows}
          today={e.today}
          onRemind={(row) => e.setAsk({ t: 'remind', row })}
          onOpen={e.open}
          onCard={e.card}
        />
      ) : (
        <div className="empty">Τίποτα δεν λήγει τις επόμενες {e.range} μέρες.</div>
      )}
      {e.ask?.t === 'remind' && <RemindDialog row={e.ask.row} onClose={() => e.setAsk(null)} />}
      {e.ask?.t === 'return' && <ReturnDialog pid={e.ask.pid} id={e.ask.id} onClose={() => e.setAsk(null)} />}
      {e.ask?.t === 'days' && <DaysDialog rows={e.rows} onClose={() => e.setAsk(null)} />}
    </div>
  );
}
