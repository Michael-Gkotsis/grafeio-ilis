// The drawing mode of «Στρατόπεδο»: a whole page with the drawing tool.
//
// Purpose: `CampDraw` = the title with the name of the plan, «Αναίρεση», «Άκυρο», «Αποθήκευση» and `PlanEditor`.
// Does NOT: hold the draft (model/useCampDraw.ts) or know how a piece moves (shared/ui/plan).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-screen.test.ts.
import { useEffect, useMemo } from 'react';
import { CAMP_PIECES, isPlace } from '../../../../core/camp/pieces';
import type { CampItem, CampPlan } from '../../../../core/camp/types';
import { useNav, useStore } from '../../../shared/model';
import { Button, PageHeader } from '../../../shared/ui';
import { PlanEditor } from '../../../shared/ui/plan';
import { PLAN_NAME_MAX } from '../model/draw';
import { useCamp } from '../model/useCamp';
import { useCampDraw } from '../model/useCampDraw';
import { useFontsReady } from './measure';
import { CAMP_LOOK, campIcon, campLand, campRender } from './pieces';
import { PlaceFields, PlaceLead } from './PlaceFields';

const label = (item: CampItem): string => item.label || (CAMP_PIECES.find((d) => d.k === item.k)?.name ?? item.k);

const nameLabel = (item: CampItem): string => (item.k === 'text' ? 'Κείμενο' : 'Όνομα');

interface PageProps {
  plans: CampPlan[];
  planId: string;
  error: string;
  save: (plans: CampPlan[]) => Promise<boolean>;
}

function DrawPage({ plans, planId, error, save }: PageProps) {
  const { state } = useStore();
  const d = useCampDraw(plans, planId, save);
  const fonts = useFontsReady();
  const inside = useMemo(() => campRender({ names: true, plan: d.plan }), [d.plan, fonts]);
  const why = d.problem || (d.idle ? 'Δεν υπάρχει αλλαγή' : '');
  const fields = (item: CampItem) => ({ item, plan: d.plan, onChange: d.change });
  return (
    <div className="campdraw">
      <PageHeader title="Σχεδίαση:">
        <input
          className="ui-input campdraw__name"
          aria-label="Όνομα σχεδίου"
          maxLength={PLAN_NAME_MAX}
          value={d.plan.name}
          onChange={(e) => d.rename(e.target.value)}
        />
        {(d.problem || error) && (
          <span className="camp__error" role="alert">
            {error || d.problem}
          </span>
        )}
        <Button size="sm" variant="outline" disabled={!d.canUndo} why="Δεν υπάρχει αλλαγή" onClick={d.undo}>
          Αναίρεση
        </Button>
        <Button size="sm" variant="outline" onClick={d.cancel}>
          Άκυρο
        </Button>
        <Button size="sm" disabled={!!why} why={why || undefined} onClick={d.saveAndClose}>
          Αποθήκευση
        </Button>
      </PageHeader>
      <PlanEditor<CampItem>
        sketch
        plan={d.plan}
        onChange={(p) => d.change(p as CampPlan)}
        onUndo={d.undo}
        pieces={CAMP_PIECES}
        make={d.make}
        selected={d.selected}
        onSelect={d.setSelected}
        look={CAMP_LOOK}
        renderItem={inside}
        under={campLand}
        icon={campIcon}
        label={label}
        nameLabel={nameLabel}
        lead={(item) => (isPlace(item) ? <PlaceLead {...fields(item)} /> : null)}
        fields={(item) => (isPlace(item) ? <PlaceFields {...fields(item)} settings={state.settings} /> : null)}
        empty={<p className="campdraw__empty">Διάλεξε ένα κομμάτι.</p>}
      />
    </div>
  );
}

/** The drawing mode: route `campDraw` = the plan, or «new». */
export function CampDraw() {
  const { camp, error, save } = useCamp();
  const nav = useNav();
  const planId = nav.params.campDraw;
  const shut = camp.state === 'none' || camp.state === 'locked';
  useEffect(() => {
    if (shut) nav.set({ campDraw: undefined, campPlace: undefined });
  }, [shut]); // eslint-disable-line react-hooks/exhaustive-deps
  if (camp.state !== 'open' || !planId) return null;
  return <DrawPage key={planId} plans={camp.plans} planId={planId} error={error} save={save} />;
}
