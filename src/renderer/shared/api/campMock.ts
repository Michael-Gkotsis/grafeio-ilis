// The locked drawing of the camp in the browser mode (`npm run ds:local`) and the benches.
//
// Purpose: `campMock` = the same states as main, with the drawing and the code in memory of the page.
// Does NOT: encrypt, write or wait after wrong codes; never part of the real app.
// Owner layer: renderer/shared/api. Why: a file apart from mockApi.ts, which is at its size limit.
// Covering test: test/camp-file.test.ts.
import { joinPlans, matchLinks, withLinks, type HereService, type LinkMatch } from '../../../core/camp/moveLinks';
import { isPlace } from '../../../core/camp/pieces';
import { readCamp } from '../../../core/camp/readCamp';
import type { CampPlan } from '../../../core/camp/types';
import type { Api } from '../../../shared/api';
import { campSample } from './campSample';

type CampMethods =
  | 'campState'
  | 'campCreate'
  | 'campOpen'
  | 'campLock'
  | 'campSave'
  | 'campChangeCode'
  | 'campForget'
  | 'campExport'
  | 'campPick'
  | 'campPeek'
  | 'campImport'
  | 'campDrop'
  | 'campPreview'
  | 'campPrint';

// the browser mode has no Excel: the drawing of each chosen sketch on a made-up page
const page = (png: string | undefined) =>
  '<div class="pg" style="width:1123px;height:794px;padding:40px;font:14px Arial;color:#000">' +
  '<h2 style="text-align:center">ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ</h2><p style="text-align:center">Δοκιμαστική σελίδα: το ' +
  'πραγματικό χαρτί φαίνεται μόνο στην εφαρμογή.</p>' +
  (png ? '<img style="width:100%" src="data:image/png;base64,' + png + '">' : '') +
  '</div>';

const WRONG = { ok: false as const, error: 'Λάθος κωδικός.' };
// `?camp` in the address starts with the sample drawing, locked
const wantsSample = () => typeof location !== 'undefined' && /[?&]camp(?:&|$)/.test(location.search);
let file: { code: string; plans: CampPlan[] } | null = wantsSample() ? { code: '123456', plans: campSample() } : null;
let isOpen = false;

const shortCode = (code: string) => code.normalize('NFC').length < 6 || code.length > 100;
const BAD_CODE = { ok: false as const, error: 'Ο κωδικός θέλει από 6 ως 100 χαρακτήρες.' };

// the made-up file of «Άνοιξε από αρχείο…»: the sample drawing, with the code 123456 and one service of another name
const otherFile = (): CampPlan[] =>
  JSON.parse(JSON.stringify(campSample()).replace(/"name":"([^"]*)","seats"/g, '"name":"$1 Β","seats"')) as CampPlan[];
let peeked: { plans: CampPlan[]; matches: LinkMatch[]; services: HereService[] } | null = null;

// The methods of the two file windows: nothing is read or written.
const fileMock: Pick<Api, 'campExport' | 'campPick' | 'campPeek' | 'campImport' | 'campDrop'> = {
  campExport: async () => (isOpen ? { ok: true } : { ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' }),
  campPick: async () => ({ ok: true, name: 'stratopedo-01-01-2027.gls' }),
  campPeek: async (code, services) => {
    if (code !== '123456') return WRONG;
    const plans = otherFile();
    peeked = { plans, matches: matchLinks(plans, services), services };
    return {
      ok: true,
      sketches: plans.length,
      places: plans.flatMap((p) => p.items.filter(isPlace)).length,
      matches: peeked.matches,
      here: isOpen ? 'open' : file ? 'locked' : 'none',
    };
  },
  campImport: async (answers) => {
    if (!peeked) return { ok: false, error: 'Δεν έγινε. Δοκίμασε ξανά.' };
    const { matches, services } = peeked;
    const chosen = matches.map((m) => {
      const id = answers[m.key];
      const here = id === undefined ? m.here : services.find((c) => c.t === m.t && c.id === id);
      return [m.key, here ?? null] as const;
    });
    const theirs = withLinks(peeked.plans, new Map(chosen));
    const plans = isOpen && file ? joinPlans(file.plans, theirs, () => crypto.randomUUID()) : theirs;
    if (!plans) return { ok: false, error: 'Πάρα πολλά σχέδια.' };
    file = { code: isOpen && file ? file.code : '123456', plans };
    isOpen = true;
    peeked = null;
    return { ok: true, plans };
  },
  campDrop: async () => {
    peeked = null;
    return { ok: true };
  },
};

/** The camp methods of `window.api` with no main process. */
export const campMock: Pick<Api, CampMethods> = {
  ...fileMock,
  campState: async () => {
    if (isOpen && file) return { ok: true, state: 'open', plans: file.plans };
    return { ok: true, state: file ? 'locked' : 'none' };
  },
  campCreate: async (code) => {
    if (file) return { ok: false, error: 'Υπάρχει ήδη σχέδιο.' };
    if (shortCode(code)) return BAD_CODE;
    file = { code: code.normalize('NFC'), plans: [] };
    isOpen = true;
    return { ok: true, plans: file.plans };
  },
  campOpen: async (code) => {
    if (!file || file.code !== code.normalize('NFC')) return WRONG;
    isOpen = true;
    return { ok: true, plans: file.plans };
  },
  campLock: async () => {
    isOpen = false;
    return { ok: true };
  },
  campSave: async (plans) => {
    if (!file || !isOpen) return { ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' };
    file.plans = readCamp({ plans }).plans;
    return { ok: true, plans: file.plans };
  },
  campChangeCode: async (old, next) => {
    if (shortCode(next)) return BAD_CODE;
    if (!file || file.code !== old.normalize('NFC')) return WRONG;
    file.code = next.normalize('NFC');
    return { ok: true };
  },
  campPreview: async (p) =>
    isOpen
      ? {
          css: '',
          warnings: [],
          marks: [],
          ms: 0,
          sheets: p.plans.map((id) => ({ name: id, pages: 1, html: page(p.pics.find((x) => x.plan === id)?.png) })),
        }
      : { ok: false, error: 'Το σχέδιο είναι κλειδωμένο.' },
  campPrint: async () => ({ ok: true, file: '(δοκιμή) ΣΧΕΔΙΟ ΣΤΡΑΤΟΠΕΔΟΥ.xlsx', warnings: [] }),
  campForget: async () => {
    if (!file) return { ok: false, error: 'Δεν υπάρχει σχέδιο.' };
    file = null;
    isOpen = false;
    return { ok: true };
  },
};
