// biome-ignore-all format: dense test code, one line per check
// UX v2 step 4 left-over (plan mockup 45): a cadre service is a row with a sentence (pages/settings/model/cadreDutyView.ts).
import { describe, expect, it } from 'vitest';
import { serviceSentence } from '../src/renderer/pages/settings/model/cadreDutyView';
import type { CadreService } from '../src/shared/domain';

const svc = (o: Partial<CadreService> = {}): CadreService => ({ id: 's1', name: 'Αξιωματικός ΑΥΔΜ', short: 'ΑΥΔΜ', perDay: 1, h24: true, hkCol: '', ...o });

describe('η πρόταση μιας υπηρεσίας στελεχών', () => {
  it('λέει κωδικό, άτομα τη μέρα, 24ωρη και «κάθε μέρα»', () => {
    expect(serviceSentence(svc(), '')).toBe('Κωδικός ΑΥΔΜ · 1 άτομο τη μέρα · 24ωρη · κάθε μέρα');
  });
  it('λέει πληθυντικό, όχι 24ωρη, μόνο αξιωματικοί, τις μέρες με τη σειρά Δευτέρα ως Κυριακή και τη στήλη ΗΚΑΙ', () => {
    const t = serviceSentence(svc({ perDay: 2, h24: false, offOnly: true, days: [0, 5, 1] }), 'ΗΚΑΙ: ΚΑ');
    expect(t).toBe('Κωδικός ΑΥΔΜ · 2 άτομα τη μέρα · όχι 24ωρη · Δευ Παρ Κυρ · μόνο αξιωματικοί · ΗΚΑΙ: ΚΑ');
  });
  it('λέει ότι λείπει ο κωδικός', () => {
    expect(serviceSentence(svc({ short: '' }), '')).toContain('Λείπει ο κωδικός');
  });
});
