// biome-ignore-all format: dense test code, one line per check
// UX v2 step 4 (plan section 9): «Υπηρεσίες › Ρύθμιση» (before PA.6b: Ρυθμίσεις › Υπηρεσίες) opens on a hub of 7 rows, each with «Τώρα: …».
import { describe, expect, it } from 'vitest';
import { HUB_ROWS, hubNow } from '../src/renderer/pages/guard/model/setup/dutyHub';
import { fakeState } from './fixtures';

describe('το κέντρο «Υπηρεσίες» των Ρυθμίσεων', () => {
  it('έχει 7 γραμμές, μία για κάθε μέρος, με μοναδικό κλειδί', () => {
    expect(HUB_ROWS).toHaveLength(7);
    expect(new Set(HUB_ROWS.map((r) => r.key)).size).toBe(7);
    // κάθε γραμμή ανοίγει μέρος της καρτέλας «Ρύθμιση», την καρτέλα «Σ.Ι. και καταστάσεις» ή τα Στελέχη (PA.6b)
    const parts = HUB_ROWS.map((r) => ('gset' in r.go ? r.go.gset : 'gtab' in r.go ? r.go.gtab : r.go.view));
    expect(parts).toEqual(['blocks', 'rules', 'hours', 'sistat', 'sistat', 'hol', 'cadre']);
  });
  it('κάθε γραμμή λέει τι ισχύει τώρα', () => {
    const s = fakeState(5);
    for (const r of HUB_ROWS) expect(hubNow(r.key, s)).not.toBe('');
    expect(hubNow('hours', s)).toBe('ΗΚΑΙ στις 08:00');
    expect(hubNow('rules', s)).toMatch(/μέρ(α|ες) ανάπαυση · /);
    expect(hubNow('hol', s)).toBe('μόνο οι επίσημες');
  });
  it('το όριο υπηρεσιών φαίνεται στη γραμμή των κανόνων', () => {
    const s = fakeState(5);
    s.rules = { ...s.rules, dutyMax: 10, dutyMaxPer: 'month', restDays: 2 };
    expect(hubNow('rules', s)).toBe('2 μέρες ανάπαυση · όριο 10 τον μήνα');
  });
});
