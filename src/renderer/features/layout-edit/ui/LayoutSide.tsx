// The side panel of «Θέσεις στο χαρτί» when it is opened from «Έντυπα»: the pieces on the paper and the selected picture.
// Purpose: `LayoutSide` lists the boxes of the sheet and gives the controls of the selected picture (height, pages,
//   colour, another file, delete).
// Does NOT: keep the pictures (`useLayImages` does) or draw the boxes on the page.
// Owner layer: renderer/features/layout-edit. Why: its own file so that LayoutDialog stays small.
// Covering test: test/report-head-images.test.ts.
import { blockLabel } from '../../../../shared/layout';
import type { Sig } from '../../../../shared/sigs';
import type { PvSheet } from '../model/drawBlocks';
import type { LayImages } from '../model/useLayImages';
import { REP_IMAGES_NOTE } from '../model/notes';
import { cx } from '../../../shared/lib/cx';
import { Button, Segmented } from '../../../shared/ui';

const IMG_ID = /^img\d+$/;

/** Props of `LayoutSide`. */
export interface LayoutSideProps {
  sheet: PvSheet | undefined;
  sigs?: Sig[];
  im: LayImages;
  sel: { current: string };
}

/** The controls of the selected picture. */
function PictureCard({ im, sel }: Pick<LayoutSideProps, 'im' | 'sel'>) {
  const { cur, index, change } = im;
  if (!cur) return null;
  return (
    <div className="lay-card">
      <b>Εικόνα {index + 1}</b>
      <label className="lay-card__r">
        <span>Ύψος</span>
        <input
          type="range"
          min="0.5"
          max="8"
          step="0.1"
          value={cur.h}
          onChange={(e) => change({ h: Math.round(+e.target.value * 10) / 10 })}
        />
        <output>{String(cur.h).replace('.', ',')} εκ.</output>
      </label>
      <div className="lay-card__r">
        <span>Σελίδες</span>
        <Segmented
          small={true}
          value={cur.pages === 'all' ? 'all' : 'one'}
          onChange={(v: string) => change({ pages: v === 'all' ? 'all' : undefined })}
          items={[
            { value: 'one', label: 'Μόνο στην 1η' },
            { value: 'all', label: 'Σε όλες' },
          ]}
        />
      </div>
      <p className="note" style={{ margin: 0 }}>
        «Σε όλες» επαναλαμβάνεται σε κάθε σελίδα μόνο αν η εικόνα είναι πάνω από τον πίνακα, μέσα στις γραμμές που
        επαναλαμβάνονται· αλλιώς βγαίνει μόνο στην πρώτη.
      </p>
      <div className="lay-card__r">
        <span>Χρώμα</span>
        <Segmented
          small={true}
          value={cur.gray ? 'g' : 'c'}
          onChange={(v: string) => change({ gray: v === 'g' ? true : undefined })}
          items={[
            { value: 'c', label: 'Ίδια' },
            { value: 'g', label: 'Ασπρόμαυρη' },
          ]}
        />
      </div>
      <div className="toolbar" style={{ margin: 0 }}>
        <Button size="sm" variant="outline" onClick={() => im.pick(index, sel)}>
          Άλλη εικόνα…
        </Button>
        <Button size="sm" variant="outline" onClick={() => im.remove(sel)}>
          Σβήσε
        </Button>
      </div>
    </div>
  );
}

/** «Κομμάτια στο χαρτί»: the list of boxes, then the picture card or the help text. */
export function LayoutSide({ sheet, sigs, im, sel }: LayoutSideProps) {
  const { imgs, selI, cur } = im;
  return (
    <div className="lay-side">
      <b>Κομμάτια στο χαρτί</b>
      <ul className="lay-side__l">
        {(sheet?.blocks || []).map((b) => (
          <li key={b.id} className={cx(b.id === selI && 'on')}>
            {blockLabel(b.id, sigs)}
            {IMG_ID.test(b.id) ? ' · ' + (imgs[+b.id.slice(3)]?.id || '').slice(0, 6) : ''}
          </li>
        ))}
      </ul>
      {cur ? (
        <PictureCard im={im} sel={sel} />
      ) : (
        <p className="note" style={{ margin: 0 }}>
          {imgs.length ? 'Πάτα μια εικόνα για να αλλάξεις το ύψος της.' : REP_IMAGES_NOTE} Σύρε την εικόνα όπου θέλεις·
          οι γωνίες τη μεγαλώνουν. Κουμπώνει στα κελιά, για να μένει στο ίδιο σημείο και στο Excel.
        </p>
      )}
    </div>
  );
}
