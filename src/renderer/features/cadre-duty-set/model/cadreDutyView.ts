// The sentence of a cadre service in «Ρυθμίσεις › Υπηρεσίες στελεχών» (UX v2 step 4 left-over, plan section 11).
// Purpose: `serviceSentence`, «ΑΥΔΜ · 1 άτομο τη μέρα · 24ωρη · κάθε μέρα · μόνο αξιωματικοί»; `wrongNames` and
//   `needWhyOf`, what closes «Αποθήκευση» in the groups and services.
// Does NOT: render anything or change a service.
// Owner layer: renderer/features/cadre-duty-set. Why: rule R12, the person reads the service on its row, with no click.
// Covering test: test/ux-cadre-duty-rows.test.ts.
import type { OwnField } from '../../../../core/model/ownField';
import type { CadreDutyGroup, CadreService } from '../../../../shared/domain';
import { needWhy } from '../../../entities/own-field';

const DOW_SHORT = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];

/**
 * The sentence of a service.
 * @param v - the service
 * @param hkText - the ΗΚΑΙ column in words («ΗΚΑΙ: ΚΑ»), or `''` when it has none
 * @param need - what the service asks for («Δίπλωμα: Γ ή Δ · αυστηρά»), or `''`
 * @returns parts joined with « · »; a service with no code or name yet says what is missing
 */
export function serviceSentence(v: CadreService, hkText: string, need = ''): string {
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
    need,
    hkText,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** A group or a service with no name, a service with no code or with less than 1 person a day. */
export const wrongNames = (groups: CadreDutyGroup[]): boolean =>
  groups.some((g) => !g.name.trim() || g.services.some((v) => !v.name.trim() || !v.short.trim() || !(v.perDay >= 1)));

/** The first service whose «Ζητά από τα δικά μου πεδία» is not ready, with why; `''` when all are ready. */
export function needWhyOf(fields: readonly OwnField[] | undefined, groups: CadreDutyGroup[]): string {
  for (const v of groups.flatMap((g) => g.services)) {
    const why = needWhy(fields, v.need?.list || [], 'c');
    if (why) return '«' + (v.name || 'Νέα υπηρεσία') + '»: ' + why;
  }
  return '';
}
