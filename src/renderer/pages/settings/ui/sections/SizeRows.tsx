// «Μέγεθος όλης της εφαρμογής» and «Μέγεθος γραμμάτων» of Ρυθμίσεις › Εμφάνιση (PE.3), with the sample box; «Πλάτος πλαϊνών παραθύρων» (PE.6), «Βοήθεια στα πεδία» (PE.5) and «Γράφε μόνο κεφαλαία» (PE.4).
// Purpose: the two rows, the 1024×768 warning, the sample («Δείγμα · 110% · Μεγάλα γράμματα») and the line «Μόνο για αυτόν τον υπολογιστή…».
// Does NOT: apply the values (`applyPrefs` does, when the pref changes) or hold the rules (shared/lib/sizePrefs.ts).
// Owner layer: renderer/pages/settings. Why: AppearanceCard stays short; the rows use the same `.pref` look as the others.
// Covering test: test/pe3-size.test.ts, test/pe4-caps.test.ts, test/pe5-tips.test.ts, test/screens-settings-guide.test.ts.
import { fnShown } from '../../../../shared/lib/functions';
import { roomsShown } from '../../../../shared/lib/sectionRules';
import { usePrefs } from '../../../../shared/lib/prefs';
import {
  LETTERS_LABEL,
  ZOOM_STEPS,
  lettersOf,
  sampleTitle,
  zoomOf,
  zoomWarning,
  type Letters,
} from '../../../../shared/lib/sizePrefs';
import { DOCK_LABEL, dockOf, type Dock } from '../../../../shared/lib/dockPrefs';
import { TIPS_LABEL, TIPS_ROW, tipsOf, type Tips } from '../../../../shared/lib/tipsPrefs';
import { CAPS_ROW, capsOn } from '../../../../shared/lib/capsInput';
import type { Settings } from '../../../../../core/model/settings';
import { useStore } from '../../../../shared/model';
import { Segmented, Switch } from '../../../../shared/ui';

const LETTERS: Letters[] = ['n', 'l', 'xl'];
/** The scale of each letter size for the three small lines of the sample (the same numbers as base.css). */
const SCALE: Record<Letters, string> = { n: '1', l: '1.08', xl: '1.16' };

/** The two rows at the top of the card. */
export function SizeRows() {
  const { prefs, set } = usePrefs();
  const zoom = zoomOf(prefs);
  const screen = window.screen;
  const warn = screen ? zoomWarning(zoom, screen.width, screen.height) : null;
  return (
    <>
      <div className="pref">
        <div>
          <b>Μέγεθος όλης της εφαρμογής</b>
          <small>Μεγαλώνει ό,τι βλέπεις. Και με Ctrl + και Ctrl −· Ctrl 0 = 100%.</small>
        </div>
        <Segmented
          small={true}
          value={zoom}
          onChange={(v: number) => set('zoom', v)}
          items={ZOOM_STEPS.map((z) => ({ value: z, label: `${z}%` }))}
        />
      </div>
      {warn && <div className="sizerow__warn">{warn}</div>}
      <div className="pref">
        <div>
          <b>Μέγεθος γραμμάτων</b>
          <small>Μόνο τα γράμματα. Τα κουμπιά και οι γραμμές μένουν ίδια.</small>
        </div>
        <Segmented
          small={true}
          value={lettersOf(prefs)}
          onChange={(v: Letters) => set('letters', v)}
          items={LETTERS.map((l) => ({ value: l, label: LETTERS_LABEL[l] }))}
        />
      </div>
    </>
  );
}

/** «Πλάτος πλαϊνών παραθύρων» (PE.6): after «Βαθμός και όπλο πριν το όνομα». `applyPrefs` puts it on the root as `data-dock`. */
export function DockRow() {
  const { prefs, set } = usePrefs();
  const { state } = useStore();
  const panels = [
    fnShown(state.settings, 'people') && 'στρατιώτη',
    fnShown(state.settings, 'cadre') && 'στελέχους',
    fnShown(state.settings, 'weapons') && 'όπλου',
  ];
  const cards = 'Η καρτέλα ' + panels.filter(Boolean).join(', ');
  return (
    <div className="pref">
      <div>
        <b>Πλάτος πλαϊνών παραθύρων</b>
        <small>{cards}.</small>
      </div>
      <Segmented
        small={true}
        value={dockOf(prefs)}
        onChange={(v: Dock) => set('dock', v)}
        items={(['narrow', 'wide'] as Dock[]).map((d) => ({ value: d, label: DOCK_LABEL[d] }))}
      />
    </div>
  );
}

/** «Βοήθεια στα πεδία» (PE.5): after the width row. `applyPrefs` puts it on the root as `data-tips`; the field labels do not re-render. */
export function TipsRow() {
  const { prefs, set } = usePrefs();
  return (
    <div className="pref">
      <div>
        <b>{TIPS_ROW.title}</b>
        <small>{TIPS_ROW.help}</small>
      </div>
      <Segmented
        small={true}
        value={tipsOf(prefs)}
        onChange={(v: Tips) => set('tips', v)}
        items={(['q', 'hover', 'off'] as Tips[]).map((t) => ({ value: t, label: TIPS_LABEL[t] }))}
      />
    </div>
  );
}

/**
 * «Γράφε μόνο κεφαλαία» (PE.4): the one row of this card that is saved WITH THE DATA (`Settings.capsOnly`, one `setSettings`,
 * one undo), not on this PC, so it sits below the line «Μόνο για αυτόν τον υπολογιστή» (@decision Michael 15/12, Q21). The forms read it with `useCapsInput`.
 */
export function CapsRow() {
  const { state, run } = useStore();
  const on = capsOn(state.settings);
  return (
    <div className="pref">
      <div>
        <b>{CAPS_ROW.title}</b>
        <small>{CAPS_ROW.help}</small>
      </div>
      <Switch
        checked={on}
        label={CAPS_ROW.title}
        onChange={(v: boolean) =>
          run(
            {
              t: 'setSettings',
              settings: { capsOnly: v },
              text: v ? 'Γράφε μόνο κεφαλαία: ναι' : 'Γράφε μόνο κεφαλαία: όχι',
            },
            false,
          )
        }
      >
        {on ? 'Ναι · για όλο το γραφείο' : 'Όχι'}
      </Switch>
    </div>
  );
}

/** The made-up texts of the sample: no soldier, room or duty of a closed function. */
function sampleWords(st: Pick<Settings, 'hide'>) {
  const soldiers = fnShown(st, 'people');
  const guard = fnShown(st, 'guard');
  const small = [roomsShown(st) && 'Θάλαμος 3', guard && 'τελευταία υπηρεσία Σαβ 12/12'].filter(Boolean).join(' · ');
  return {
    title: guard ? 'ΣΚΟΠΟΣ ΠΥΛΗΣ · 1ος 13:00-15:00' : 'ΠΑΡΟΝΤΕΣ ΣΗΜΕΡΑ',
    who: soldiers ? 'ΣΤΡ (ΠΖ) ΑΛΦΑ Α.' : 'ΛΟΧΙΑΣ ΑΛΦΑ Α.',
    short: soldiers ? 'ΣΤΡ ΑΛΦΑ Α.' : 'ΛΟΧΙΑΣ ΑΛΦΑ Α.',
    small: small || 'Τελευταία αλλαγή Σαβ 12/12',
  };
}

/** The sample box and the closing line, at the bottom of the card. */
export function SizeSample() {
  const { prefs } = usePrefs();
  const { state } = useStore();
  const letters = lettersOf(prefs);
  const s = sampleWords(state.settings);
  return (
    <>
      <div className="sizesample">
        <div className="sizesample__title">{sampleTitle(zoomOf(prefs), letters)}</div>
        <div className="sizesample__seat">
          <div>
            <b>{s.title}</b>
            <div className="sizesample__who">{s.who}</div>
            <small>{s.small}</small>
          </div>
          <span className="sizesample__btn">Άλλαξε</span>
        </div>
        <div className="sizesample__all">
          {LETTERS.map((l) => (
            <div key={l} className="sizesample__line" style={{ '--ls': SCALE[l] } as React.CSSProperties}>
              {LETTERS_LABEL[l]}: {s.short} · 15/12
            </div>
          ))}
        </div>
      </div>
      <small className="sizerow__only">Μόνο για αυτόν τον υπολογιστή. Τα χαρτιά (Excel, Word) δεν αλλάζουν.</small>
    </>
  );
}
