// The tab «Πίσω σελίδα» of «ΗΚΑΙ › Στήσιμο»: the parts of the back page as a list, the panel of one, and the text picture of the day.
// Purpose: `BackTab` draws a row for each part of the paper (title, source, switch, «Άλλαξε»), then the user's own parts with ▲ ▼ and
//   «+ Νέα ενότητα…». The panel of the open row is at the right, with the picture of today's lines below it.
// Does NOT: save anything itself (the switches, panels and rows run one command each) or change the paper layout: the form of the app
//   is a fixed Excel, so the built-in parts keep their place; only the own parts follow the order of this list.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14). `compact` = inside the wizard: no picture, the panel under the list.
// Covering test: test/pc6c-parts-screen.test.ts, test/pb2-hk-wizard-ui.test.ts.
import { useState } from 'react';
import { hkOn } from '../../../../../shared/domain';
import { HK } from '../../../../../shared/unit';
import { requestLeave } from '../../../../shared/lib/pending';
import { useShownUnit, useStore } from '../../../../shared/model';
import { usePool } from '../../../../shared/model/pool';
import { Button, useToast } from '../../../../shared/ui';
import { BACK_ROWS, ownSource, rowSource } from '../../model/backView';
import { PART_KINDS, newPart } from '../../model/partsEdit';
import { useBackEdit } from '../../model/useBackEdit';
import { useBackToday } from '../../model/useBackToday';
import { useHkaiSections } from '../../model/useHkaiSections';
import { BackPanel } from './BackPanel';
import { BackPicture } from './BackPicture';
import { PartList, PartRow } from './PartRow';

/** «+ Νέα ενότητα…»: the three kinds of source. */
function NewPart({ onPick }: { onPick: (kind: (typeof PART_KINDS)[number][0]) => void }) {
  return (
    <div className="hkback__new">
      {PART_KINDS.map(([kind, label, help]) => (
        <Button key={kind} size="sm" variant="outline" title={help} onClick={() => onPick(kind)}>
          {label}
        </Button>
      ))}
    </div>
  );
}

/** The tab. */
export function BackTab({ compact = false }: { compact?: boolean }) {
  const { state, today } = useStore();
  const unit = useShownUnit();
  const { pools } = usePool();
  const toast = useToast();
  const sec = useHkaiSections();
  const edit = useBackEdit(sec);
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const pic = useBackToday(state, today, !compact, pools);
  const st = state.settings;
  const open = (id: string) => requestLeave(() => setSel(sel === id ? null : id));
  const add = async (kind: (typeof PART_KINDS)[number][0]) => {
    const part = newPart(edit.parts, st, kind);
    if (await edit.savePart(part, 'νέα ενότητα πίσω σελίδας')) {
      toast({ text: 'Νέα ενότητα στην πίσω σελίδα. Διάλεξε τι γράφει.' });
      setAdding(false);
      setSel(part.id);
    }
  };
  const panel = sel && <BackPanel id={sel} edit={edit} sec={sec} onGone={() => setSel(null)} />;
  return (
    <div className="hkback">
      <p className="note">
        Οι ενότητες της πίσω σελίδας της {HK()}. Κλείσε όσες {unit.the} δεν
        συμπληρώνει: δεν φαίνονται και δεν γράφονται στο έντυπο. Το έντυπο της εφαρμογής έχει σταθερές θέσεις· οι δικές
        σου ενότητες γράφονται κάτω από το «6. ΛΟΙΠΑ».
      </p>
      <div className="hkstates__grid">
        <div className="hkstates__main">
          <h3 className="hkback__h">Ενότητες της {HK()}</h3>
          <PartList label="Ενότητες της πίσω σελίδας">
            {BACK_ROWS.map((r) => (
              <PartRow
                key={r.id}
                title={r.title}
                source={rowSource(r.id, st)}
                sw={r.sw ? { checked: hkOn(st, r.sw), onChange: (on) => sec.toggle(r.sw!, on) } : undefined}
                open={sel === r.id}
                onOpen={() => open(r.id)}
              />
            ))}
            {edit.parts.map((p, i) => (
              <PartRow
                key={p.id}
                title={p.title || 'Νέα ενότητα'}
                source={ownSource(p, st)}
                sw={{ checked: p.on !== false, onChange: (on) => edit.flipPart(p.id, on) }}
                open={sel === p.id}
                onOpen={() => open(p.id)}
                extra={
                  <>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Πάνω"
                      disabled={i === 0}
                      onClick={() => edit.shiftPart(p.id, -1)}
                    >
                      ▲
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Κάτω"
                      disabled={i === edit.parts.length - 1}
                      onClick={() => edit.shiftPart(p.id, 1)}
                    >
                      ▼
                    </Button>
                  </>
                }
              />
            ))}
          </PartList>
          <div className="hkstates__foot">
            <Button size="sm" variant="outline" onClick={() => setAdding(!adding)}>
              + Νέα ενότητα…
            </Button>
          </div>
          {adding && <NewPart onPick={add} />}
          {compact && panel}
        </div>
        {!compact && (
          <div className="hkstates__side hkback__side">
            {panel}
            <BackPicture parts={pic} day={today} sel={sel} />
          </div>
        )}
      </div>
    </div>
  );
}
