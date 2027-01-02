// The right column of a duty place or patrol route: name, phone, note and the services that are there.
//
// Purpose: `PlaceLead` (what the piece is; the name of a route, which the tool does not ask) and `PlaceFields`.
// Does NOT: keep the draft (model/useCampDraw.ts) or know the seats of a day.
// Owner layer: renderer/widgets/camp. Covering test: test/camp-screen.test.ts.
import { useState } from 'react';
import { campChoices, sameLink, type CampChoice } from '../../../../core/camp/links';
import { PLACE } from '../../../../core/camp/pieces';
import type { CampItem, CampLink, CampPlan } from '../../../../core/camp/types';
import type { Settings } from '../../../../core/model/settings';
import { fnShown } from '../../../shared/lib/functions';
import { Button } from '../../../shared/ui';
import { PanelField } from '../../../shared/ui/plan';
import { hasPlace, patchItem, PLACE_NAME, serviceSeats, toggleLink, withSeats } from '../model/draw';
import { SeatsDialog } from './SeatsDialog';

interface Props {
  item: CampItem;
  plan: CampPlan;
  settings: Settings;
  onChange: (plan: CampPlan) => void;
}

/** What the selected piece is, and the name of a patrol route. */
export function PlaceLead({ item, plan, onChange }: Omit<Props, 'settings'>) {
  const kind = item.k === PLACE ? PLACE_NAME : 'Διαδρομή';
  return (
    <>
      {/* the title of the column is the name: the kind is said only once the piece has another one */}
      {!!item.label && item.label !== kind && <p className="campdraw__kind">{kind}</p>}
      {item.k !== PLACE && (
        <PanelField
          label="Όνομα"
          name="label"
          value={item.label ?? ''}
          onCommit={(label) => {
            onChange(patchItem(plan, item.id, { label: label.slice(0, 60) || undefined }));
            return true;
          }}
        />
      )}
    </>
  );
}

interface RowProps {
  name: string;
  checked: boolean;
  side?: string;
  under?: string;
  onToggle: () => void;
}

function ServiceRow({ name, checked, side, under, onToggle }: RowProps) {
  return (
    <label className="campdraw__svc">
      <input type="checkbox" checked={checked} onChange={onToggle} />
      <span className="campdraw__svcname">
        {name}
        {under && <small>{under}</small>}
      </span>
      {side && <span className="campdraw__svcside">{side}</span>}
    </label>
  );
}

// The ticks: services of soldiers, then the duties of cadre, then links to services that are gone.
function Services({ item, plan, settings, onChange }: Props) {
  const all = campChoices(settings);
  const links = item.links ?? [];
  const row = (choice: CampChoice) => {
    const checked = links.some((l) => sameLink(l, choice));
    return (
      <ServiceRow
        key={choice.t + choice.id}
        name={choice.name}
        checked={checked}
        under={choice.set}
        side={checked ? undefined : hasPlace(plan, choice) ? 'έχει σημείο' : 'χωρίς σημείο'}
        onToggle={() => onChange(toggleLink(plan, item.id, choice))}
      />
    );
  };
  const gone = links.filter((l: CampLink) => (l.t === 'svc' || l.t === 'cadre') && !all.some((c) => sameLink(l, c)));
  const cadre = fnShown(settings, 'cadre') ? all.filter((c) => c.t === 'cadre') : [];
  return (
    <div className="campdraw__services">
      <h3>Ποια υπηρεσία είναι εδώ;</h3>
      {all.filter((c) => c.t === 'svc').map(row)}
      {cadre.length > 0 && <h4>Στελέχη</h4>}
      {cadre.map(row)}
      {gone.map((l) => (
        <ServiceRow
          key={l.t + l.id}
          name={l.name}
          under="δεν υπάρχει πια"
          checked
          onToggle={() => onChange(toggleLink(plan, item.id, { t: l.t, id: l.id, name: l.name }))}
        />
      ))}
    </div>
  );
}

/** Phone, note, the services and «Μόνο κάποιες θέσεις…». */
export function PlaceFields(p: Props) {
  const { item, plan, settings, onChange } = p;
  const [seats, setSeats] = useState(false);
  const patch = (change: Partial<CampItem>) => onChange(patchItem(plan, item.id, change));
  const split = (item.links ?? []).some((l) => l.t === 'svc' && serviceSeats(settings, l.id).length > 1);
  return (
    <>
      <PanelField
        label="Τηλέφωνο"
        value={item.phone ?? ''}
        onCommit={(phone) => {
          patch({ phone: phone.slice(0, 30) || undefined });
          return true;
        }}
      />
      <label className="campdraw__note">
        <span className="field__label">Σημείωση</span>
        <textarea
          key={item.note ?? ''}
          className="ui-input"
          rows={3}
          maxLength={200}
          defaultValue={item.note ?? ''}
          onBlur={(e) => {
            const note = e.currentTarget.value.trim();
            if (note !== (item.note ?? '')) patch({ note: note || undefined });
          }}
        />
      </label>
      <Services {...p} />
      {split && (
        <Button variant="outline" size="sm" onClick={() => setSeats(true)}>
          Μόνο κάποιες θέσεις…
        </Button>
      )}
      {seats && (
        <SeatsDialog
          links={item.links ?? []}
          settings={settings}
          onClose={() => setSeats(false)}
          onSave={(chosen) => {
            onChange(withSeats(plan, item.id, chosen, settings));
            setSeats(false);
          }}
        />
      )}
    </>
  );
}
