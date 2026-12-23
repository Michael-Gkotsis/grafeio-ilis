// The overview of «Ρυθμίσεις»: one card per group with its one-line summary and the number of settings in it.
// Purpose: `SettingsHome` (the body of the `home` section) and `settingsTotal` (the «44 ρυθμίσεις» of the head).
// Does NOT: navigate by itself (the screen passes `open`), search, or draw a section.
// Owner layer: renderer/pages/settings. Why: U11c, a calm first page instead of «Μονάδα και έντυπα».
// Covering test: test/screens-settings-guide.test.ts (render), test/settings-screen-view.test.ts (summary, counts).
import { requestLeave } from '../../../shared/lib/pending';
import { useFirstStart, useNav, useStore, Writable } from '../../../shared/model';
import { HK } from '../../../../shared/unit';
import { NextStep, SettingList, SettingRow } from '../../../shared/ui';
import { fnShown } from '../../../shared/lib/functions';
import type { Settings } from '../../../../core/model/settings';
import {
  shownCount,
  shownGroupLabel,
  shownGroups,
  shownOften,
  shownStartSteps,
  shownSummary,
  stepsSentence,
} from '../model/settingsShown';

/** @returns the text «N ρυθμίσεις» (or «1 ρύθμιση») */
export const countText = (n: number): string => (n === 1 ? '1 ρύθμιση' : `${n} ρυθμίσεις`);

/** @returns the settings of checklist §16 that show now, for the head of the overview */
export const settingsTotal = (st: Pick<Settings, 'hide'>): number =>
  shownGroups(st).reduce((sum, group) => sum + shownCount(st, group.key), 0);

/**
 * «Αρχή» (UX v2 step 7, plan section 9): «Πρώτα βήματα» with what is set and what is missing, the 4 settings that
 * change often, then the 7 cards of the groups. A whole card is one button that opens the first section of its group.
 * @param open - asks about unsaved changes and opens a section key
 */
export function SettingsHome({ open }: { open: (section: string) => void }) {
  const { state } = useStore();
  const nav = useNav();
  const startWizard = useFirstStart();
  const steps = shownStartSteps(state.settings, state.people.length > 0, state.people.filter((p) => p.active).length);
  const missing = steps.filter((x) => !x.done);
  const goTo = (to: { view: string; params: Record<string, string> }) => requestLeave(() => nav.go(to.view, to.params));
  return (
    <div className="stack">
      <NextStep
        tone={missing.length ? 'warn' : 'ok'}
        title={
          missing.length
            ? `Λείπ${missing.length === 1 ? 'ει' : 'ουν'} ${missing.length} ${missing.length === 1 ? 'πράγμα' : 'πράγματα'} για να δουλέψει όλη η εφαρμογή`
            : 'Τα πρώτα βήματα είναι έτοιμα'
        }
      >
        {stepsSentence(state.settings)}
      </NextStep>
      <SettingList>
        {steps.map((x) => (
          <SettingRow
            key={x.key}
            title={(x.done ? '✓ ' : '⚠ ') + x.title}
            text={
              x.example ? (
                <>
                  {x.text} <span className="settings__example">Παράδειγμα: {x.now} (δεν το έχεις αποθηκεύσει)</span>
                </>
              ) : (
                x.text
              )
            }
            now={x.example ? undefined : x.now}
            action={x.done ? 'Άλλαξε' : 'Άνοιξε ›'}
            onClick={() => open(x.tab)}
          />
        ))}
        <SettingRow
          title="Οδηγός πρώτου ανοίγματος"
          text="Οι 7 ερωτήσεις του πρώτου ανοίγματος: λειτουργία, γραφείο, μονάδα, όνομα, επικεφαλίδες, θάλαμοι. Ξεκινά από τις τωρινές τιμές."
          action="Άνοιξε ›"
          onClick={startWizard}
        />
        <Writable>
          {fnShown(state.settings, 'hkai') && (
            <SettingRow
              title={'Οδηγός ' + HK()}
              text={
                'Τα πέντε βήματα της ' +
                HK() +
                ': χαρτί, γραμμές και στήλες, κεφαλίδα και υπογραφές, πίσω σελίδα, δοκιμή με τη σημερινή μέρα.'
              }
              action="Άνοιξε ›"
              onClick={() => goTo({ view: 'hkai', params: { hkwiz: '1' } })}
            />
          )}
        </Writable>
        <Writable>
          {fnShown(state.settings, 'guard') && (
            <SettingRow
              title="Οδηγός υπηρεσιών"
              text="Νέο σετ υπηρεσιών ή πολλές νέες υπηρεσίες με τη σειρά, με έλεγχο του εντύπου στο τέλος. Ανοίγει στις Υπηρεσίες."
              action="Άνοιξε ›"
              onClick={() => requestLeave(() => nav.go('guard', { svcwiz: '1' }))}
            />
          )}
        </Writable>
      </SettingList>
      <h2 className="settings__sub">Αυτά αλλάζουν συχνά</h2>
      <SettingList>
        {shownOften(state.settings).map((x) => (
          <SettingRow
            key={x.key}
            title={x.title}
            text={x.text}
            onClick={() => ('view' in x.go ? goTo(x.go) : open(x.go.tab))}
          />
        ))}
      </SettingList>
      <h2 className="settings__sub">Όλες οι ρυθμίσεις</h2>
      <ul className="settings__cards">
        {shownGroups(state.settings).map((group) => (
          <li key={group.key}>
            <button type="button" className="ui-card settings__card" onClick={() => open(group.sections[0] as string)}>
              <span className="settings__card-title">{shownGroupLabel(state.settings, group)}</span>
              <span className="settings__card-text">{shownSummary(state.settings, group.key)}</span>
              <span className="settings__card-link">{countText(shownCount(state.settings, group.key))} ›</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
