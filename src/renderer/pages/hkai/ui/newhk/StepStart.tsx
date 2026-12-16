// Step 1 «Από πού ξεκινάς;» of the wizard «Νέα ΗΚΑΙ»: the start, the name, the word, who is counted, the page.
//
// Purpose: `StepStart` (mockup C15): three tiles (from zero, from the app's form, from the unit's Excel), «Όνομα», «Το χαρτί
//   λέγεται» (ΗΚΑΙ / ΗΚΑΛ / ΗΚΑΠ / Άλλο…), «Ποιους μετρά» and «Χαρτί».
// Does NOT: make anything: every choice changes the draft only; «Από το Excel της μονάδας» opens the «Οδηγός ΗΚΑΙ».
// Owner layer: renderer/pages/hkai. Why: PC.6d2.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { HK_T_TEXT_MAX } from '../../../../../core/hkai/hkTableDef';
import { HK_NAME_MAX } from '../../../../../core/reports/hkForm';
import { NEW_WORDS, type NewStart } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';

const TILES: [NewStart, string, string][] = [
  ['zero', 'Από το μηδέν', 'Διαλέγεις στήλες και γραμμές'],
  ['app', 'Από την ΗΚΑΙ της εφαρμογής', 'Αλλάζεις ό,τι θες'],
  ['excel', 'Από το Excel της μονάδας', 'Με τον «Χάρτη…»'],
];

/** The step. */
export function StepStart({ m }: { m: NewHk }) {
  const { draft: d, setDraft } = m;
  const own = !NEW_WORDS.includes(d.word);
  const set = (p: Partial<typeof d>) => setDraft((x) => ({ ...x, ...p }));
  return (
    <div className="hknew__step">
      {!m.editing && (
        <div className="hknew__tiles">
          {TILES.map(([k, title, sub]) => (
            <button
              key={k}
              type="button"
              className="hknew__tile"
              aria-pressed={d.start === k}
              onClick={() => m.start(k)}
            >
              <b>{title}</b>
              <span className="hknew__help">{sub}</span>
            </button>
          ))}
        </div>
      )}
      <label className="hknew__field">
        <span className="hknew__label">Όνομα</span>
        <input
          className="ui-input"
          value={d.name}
          maxLength={HK_NAME_MAX}
          placeholder="π.χ. ΗΚΑΙ ΑΣΚΗΣΗΣ"
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <fieldset className="hknew__field">
        <legend className="hknew__label">Το χαρτί λέγεται</legend>
        <div className="hknew__choices">
          {NEW_WORDS.map((w) => (
            <button
              key={w}
              type="button"
              className="hknew__chip"
              aria-pressed={d.word === w}
              onClick={() => set({ word: w })}
            >
              {w}
            </button>
          ))}
          <button type="button" className="hknew__chip" aria-pressed={own} onClick={() => set({ word: '' })}>
            Άλλο…
          </button>
          {own && (
            <input
              className="ui-input hknew__word"
              aria-label="Η λέξη του χαρτιού"
              value={d.word}
              maxLength={HK_T_TEXT_MAX}
              onChange={(e) => set({ word: e.target.value })}
            />
          )}
        </div>
      </fieldset>
      <fieldset className="hknew__field">
        <legend className="hknew__label">Ποιους μετρά</legend>
        <div className="hknew__choices">
          {(
            [
              ['all', 'Στρατιώτες και στελέχη'],
              ['soldiers', 'Μόνο στρατιώτες'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              className="hknew__chip"
              aria-pressed={d.def.who === k}
              onClick={() => setDraft((x) => ({ ...x, def: { ...x.def, who: k } }))}
            >
              {l}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="hknew__field">
        <legend className="hknew__label">Χαρτί</legend>
        <div className="hknew__choices">
          {(
            [
              [true, 'A4 οριζόντιο'],
              [false, 'A4 όρθιο'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={l}
              type="button"
              className="hknew__chip"
              aria-pressed={d.land === k}
              onClick={() => set({ land: k })}
            >
              {l}
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
