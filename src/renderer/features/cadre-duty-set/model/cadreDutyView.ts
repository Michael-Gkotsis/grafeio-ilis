// The sentence of a cadre service in «Ρυθμίσεις › Υπηρεσίες στελεχών» (UX v2 step 4 left-over, plan section 11).
// Purpose: `serviceSentence`, «ΑΥΔΜ · 1 άτομο τη μέρα · 24ωρη · κάθε μέρα · μόνο αξιωματικοί».
// Does NOT: render anything or change a service.
// Owner layer: renderer/features/cadre-duty-set. Why: rule R12, the person reads the service on its row, with no click.
// Covering test: test/ux-cadre-duty-rows.test.ts.
import type { CadreService } from '../../../../shared/domain';

const DOW_SHORT = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * The sentence of a service.
 * @param v - the service
 * @param hkText - the ΗΚΑΙ column in words («ΗΚΑΙ: ΚΑ»), or `''` when it has none
 * @returns parts joined with « · »; a service with no code or name yet says what is missing
 */
export function serviceSentence(v: CadreService, hkText: string): string {
  const days = v.days?.length
    ? DOW_ORDER.filter((d) => v.days?.includes(d))
        .map((d) => DOW_SHORT[d])
        .join(' ')
    : 'κάθε μέρα';
  return [
    v.short ? 'Κωδικός ' + v.short : 'Λείπει ο κωδικός',
    v.perDay + (v.perDay === 1 ? ' άτομο' : ' άτομα') + ' τη μέρα',
    v.h24 ? '24ωρη' : 'όχι 24ωρη',
    days,
    v.limit != null ? 'ως ' + v.limit + ' τον μήνα' : '',
    v.offOnly ? 'μόνο αξιωματικοί' : '',
    hkText,
  ]
    .filter(Boolean)
    .join(' · ');
}
