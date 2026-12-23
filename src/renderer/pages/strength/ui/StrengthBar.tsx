// The toolbar of «Δύναμη»: search, platoon strip, the active filter, «Πώς μετράει;» and its text.
// Purpose: `StrengthBar`, the same bar for the three views (soldiers, cadre, all). The cadre views put their own filter
//   (the sex) in `extra` and hide the platoons (`units` empty): a cadre member has no platoon.
// Does NOT: hold the filter state (useStrength.ts does) or filter anything.
// Owner layer: renderer/pages/strength. Why: moved verbatim out of StrengthScreen.tsx (PA.3) so the screen stays under
//   150 lines; the markup of the soldiers' view is byte-identical.
// Covering test: test/screens-main.test.ts, test/screens-strength-who.test.ts.
import { useState, type ReactNode } from 'react';
import { ActiveFilter, Strip } from '../../../shared/ui';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { joinWords } from '../../../shared/lib/joinWords';
import { strengthShows } from '../model/plain';

/** Props of `StrengthBar`. */
export interface StrengthBarProps {
  q: string;
  setQ: (q: string) => void;
  unit: string;
  setUnit: (u: string) => void;
  /** Short platoon names; the strip shows only with two or more. */
  units: string[];
  /** Descriptions of the active filters (falsy = off), joined in «Φίλτρο: …». */
  parts: (string | false | null | undefined)[];
  onClear: () => void;
  /** More controls, drawn after the platoon strip. */
  extra?: ReactNode;
}

/** The bar and, under it, the text of «Πώς μετράει;» when the user opened it. */
export function StrengthBar({ q, setQ, unit, setUnit, units, parts, onClear, extra }: StrengthBarProps) {
  const [how, setHow] = useState(false);
  const shows = strengthShows(useStore().state.settings);
  const { med, pun, leave, outs, guard } = shows;
  const sources = joinWords([med && 'ιατρικά', leave && 'άδειες', outs && 'εξόδους', pun && 'ποινές'], 'και');
  const stay = joinWords([guard && 'δική μας υπηρεσία', med && 'ΕΥ', pun && 'ποινή'], 'ή');
  return (
    <>
      <div className="strength__bar">
        <input
          type="search"
          className="ui-input strength__search"
          aria-label="Αναζήτηση"
          placeholder="Επώνυμο ή όνομα (χωρίς τόνους)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {units.length > 1 && (
          <Strip className="strength__seg" role="group" aria-label="Ουλαμός">
            <button type="button" className="strength__segbtn" aria-pressed={!unit} onClick={() => setUnit('')}>
              Όλοι
            </button>
            {units.map((u) => (
              <button
                key={u}
                type="button"
                className="strength__segbtn"
                aria-pressed={unit === u}
                onClick={() => setUnit(unit === u ? '' : u)}
              >
                {u}
              </button>
            ))}
          </Strip>
        )}
        {extra}
        <ActiveFilter parts={parts} onClear={onClear} />
        <button
          type="button"
          className="strength__how-btn"
          aria-expanded={how}
          aria-controls="strength-how"
          onClick={() => setHow(!how)}
        >
          Πώς μετράει;
        </button>
      </div>
      {how && (
        <div className="strength__how" id="strength-how">
          {sources && <p>Βγαίνει μόνη της από {sources}.</p>}
          <p>
            Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη, κάθε άτομο μία φορά. Κωλυόμενοι είναι όσοι δηλώθηκαν και
            αφαιρούνται από τους παρόντες, και όσοι έχουν εισαγωγή ΣΤΕΠ (αυτόματα)
            {stay && '· όσοι έχουν ' + stay + ' μένουν στους Παρόντες'}.
            {shows.hkai && <> Η {HK()} μετρά τους κωλυόμενους με δικό της ορισμό.</>}
          </p>
        </div>
      )}
    </>
  );
}
