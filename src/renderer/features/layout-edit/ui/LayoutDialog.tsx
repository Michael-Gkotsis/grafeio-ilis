// The «Θέσεις στο χαρτί» dialog (Michael, 20/10): the form as it will come out, with the header, the place/date and every
// signature as a box you drag where you want (it snaps to the cells). Keyboard: Tab to a box, then the arrow keys.
// Purpose: `LayoutDialog` draws the dialog; the state and the boxes come from `useLayoutDialog` (model/).
// Does NOT: save the layout (it calls `onSave` with the cleaned layout) or know which form it belongs to beyond `form`.
// Owner layer: renderer/features/layout-edit. Why: moved verbatim from renderer/layout.ts (Phase 5.3b).
// Covering test: test/layout.test.ts, test/layout-fit.test.ts.
import { LAYOUT_SHEETS, blockLabel, cleanLayout, moved } from '../../../../shared/layout';
import { REP_IMAGES_MAX } from '../../../../shared/reports';
import { cx } from '../../../shared/lib/cx';
import { Alert, Button, Dialog, Segmented, Select } from '../../../shared/ui';
import { useLayoutDialog, type LayExtra, type LayoutDialogProps } from '../model/useLayoutDialog';
import { LayoutSide } from './LayoutSide';

export type { LayExtra, LayoutDialogProps };
type Dlg = ReturnType<typeof useLayoutDialog>;

/** The footer: «Αρχικό» (this sheet back to the form's own positions), «Άκυρο», «Αποθήκευση». */
function layoutFoot(d: Dlg, onClose: () => void, save: () => void, any: boolean, withPictures: boolean) {
  const { setLayout, tab, im, sel } = d;
  const full = im.imgs.length >= REP_IMAGES_MAX;
  return (
    <>
      {withPictures && (
        <Button
          variant="outline"
          disabled={full}
          why={full ? 'Έως ' + REP_IMAGES_MAX + ' εικόνες' : undefined}
          onClick={() => im.pick(null, sel)}
          style={{ marginRight: '8px' }}
          data-tip="Βάλε μια εικόνα (λογότυπο, σφραγίδα) όπου θέλεις πάνω στο χαρτί"
        >
          + Εικόνα…
        </Button>
      )}
      <Button
        variant="ghost"
        disabled={!any}
        why="Όλα είναι ήδη στη θέση του εντύπου"
        onClick={() =>
          setLayout((l) => {
            const x = { ...l };
            delete x[tab];
            return x;
          })
        }
        style={{ marginRight: 'auto' }}
        data-tip="Όλα στη θέση του εντύπου, σε αυτό το φύλλο"
      >
        Αρχικό
      </Button>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button onClick={save}>Αποθήκευση</Button>
    </>
  );
}

/** The dialog title; in «Έντυπα» it also holds the picker of the report's header. */
function layoutTitle(title: string, d: Dlg, heads: LayoutDialogProps['heads']) {
  if (!heads) return 'Θέσεις στο χαρτί: ' + title;
  return (
    <span className="lay-head">
      <span>Θέσεις στο χαρτί: {title}</span>
      {/* biome-ignore lint/a11y/noLabelWithoutControl: the Select inside the label is its control */}
      <label className="lay-head__sel">
        Επικεφαλίδα:{' '}
        <Select
          className="ui-select"
          value={d.im.hd}
          aria-label="Επικεφαλίδα του εντύπου"
          onChange={(e: { target: { value: string } }) => d.im.setHd(e.target.value)}
        >
          {heads.map((h) => (
            <option key={h.value} value={h.value}>
              {h.label}
            </option>
          ))}
        </Select>
      </label>
    </span>
  );
}

/**
 * Θέσεις πάνω στο χαρτί. req: η αίτηση για την προεπισκόπηση με τις θέσεις που βλέπεις τώρα· onSave: οι θέσεις ανά φύλλο.
 * In «Έντυπα» (`extra`, `heads`) the dialog also picks the report's header and places its own pictures.
 */
export function LayoutDialog(props: LayoutDialogProps) {
  const { title, sigs, form, onSave, onClose, extra, heads } = props;
  const d = useLayoutDialog(props);
  const { layout, pv, busy, err, tab, setTab, sel, host, sheet, im } = d;
  const mine = layout[tab] || {};
  const any = Object.values(mine).some(moved);
  const save = () => {
    onClose();
    onSave(cleanLayout(layout), im.extraRef.current);
  };
  const page = (
    <div className={cx('rep-pv', 'lay-pv', busy && 'is-busy')}>
      <div ref={host} className="rep-pv__page lay-pv__page" />
      {!pv && !err && <div className="empty">Φτιάχνεται η σελίδα…</div>}
    </div>
  );
  return (
    <Dialog
      title={layoutTitle(title, d, extra && heads)}
      description="Σύρε την κεφαλίδα, την ημερομηνία, τον τίτλο ή μια υπογραφή όπου θέλεις. Κουμπώνει στα κελιά του Excel. Με το πληκτρολόγιο: Tab σε ένα κουτάκι και βελάκια."
      onClose={onClose}
      size="xl"
      footer={layoutFoot(d, onClose, save, any, !!extra)}
    >
      {pv && pv.sheets.length > 1 && (
        <div>
          <Segmented
            small={true}
            value={tab}
            onChange={(v: string) => {
              setTab(v);
              sel.current = '';
            }}
            items={pv.sheets.map((s) => ({
              value: s.key,
              label:
                ((form ? LAYOUT_SHEETS[form] : []).find((x) => x.key === s.key)?.label || s.sheet) +
                (Object.values(layout[s.key] || {}).some(moved) ? ' •' : ''),
            }))}
          />
        </div>
      )}
      {/* the old call passed `variant="destructive"`, which Alert ignores: no tone, as it was drawn */}
      {err && <Alert>{err}</Alert>}
      {extra ? (
        <div className="lay-row lay-row--side">
          {page}
          <LayoutSide sheet={sheet} sigs={sigs} im={im} sel={sel} />
        </div>
      ) : (
        page
      )}
      {sheet && (
        <p className="note" style={{ margin: 0 }}>
          {sheet.blocks.length
            ? sheet.blocks.map((b) => blockLabel(b.id, sigs) + (moved(mine[b.id]) ? ' (μετακινήθηκε)' : '')).join(' · ')
            : 'Δεν βρέθηκε τίποτα να μετακινηθεί σε αυτό το φύλλο.'}
        </p>
      )}
      {pv?.warnings.length ? (
        <p className="note" style={{ margin: 0 }}>
          {pv.warnings.join(' ')}
        </p>
      ) : null}
    </Dialog>
  );
}
