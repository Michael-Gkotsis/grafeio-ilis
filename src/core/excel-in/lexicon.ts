// The Lexicon: every concept of the app (rank, status, service, post, person field, ΗΚΑΙ column and row, form label...) with
// all the names units use for it: built-in synonyms + learned names (stored later in settings) + names the user added.
// Matching survives accents, case, dots, spaces, hyphens, final sigma, singular/plural, abbreviations (ΛΧΙΑΣ = ΛΟΧΙΑΣ),
// Latin look-alike letters inside Greek words and small typos. Every match says how sure it is:
//   sure     the text IS the concept (exact name, inflected form, or a one-letter slip in a long name)
//   suggest  probably, but the user should confirm (compound header, extra words, typo, weak synonym)
//   unknown  no idea. The rule of the engine: prefer unknown to a wrong sure.
//
// Purpose: class `Lexicon` (`match`, `concept`, `label`, `ofKind`), `defaultLexicon`, `buildLexicon`, `listsLexicon`.
//   The types are in lexiconTypes.ts, the text tools in lexiconText.ts and the built-in concepts in lexiconData.ts; this
//   file re-exports them.
// Does NOT: read a file or write settings (the learned and user names arrive in `LexiconOpts`).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); one 840-line file, split to meet the size rules.
// Covering test: test/lexicon.test.ts, test/shape-accuracy.test.ts.
import { hkColsOf } from '../people/hkRows';
import { listOf } from '../people/ranks';
import { ALL_BUILTIN, HKROWS, HKROW_NAMES, RANKS, STATUSES } from './lexiconData';
import { editDistance, normText, phraseForms, phraseKey } from './lexiconText';
import type { Concept, ConceptKind, Confidence, LexiconOpts, Match, MatchOpts } from './lexiconTypes';
import type { UserLists } from '../model/lists';

export { editDistance, normText, phraseForms, phraseKey } from './lexiconText';
export { hkRowOfRankId } from './lexiconData';
export type * from './lexiconTypes';

// Qualifiers in brackets that do not change the meaning of a rank (yet the match is only a suggestion: the row may count other ranks)
const BRACKET_WORDS = /\([^)]*\)/g;

const DEFAULT_ORDER: ConceptKind[] = [
  'person',
  'rank',
  'status',
  'hkcol',
  'hkrow',
  'service',
  'post',
  'weapon',
  'label',
  'total',
  'group',
  'origin',
];
export interface Entry {
  key: string;
  concept: Concept;
  weak: boolean;
  words: number;
  exact: boolean;
}

export class Lexicon {
  readonly concepts = new Map<string, Concept>();
  private exact = new Map<string, Entry[]>();
  private fuzzyKeys: Entry[] = [];
  private cache = new Map<string, Match>();
  private originWords = new Set<string>();
  constructor(readonly opts: LexiconOpts = {}) {
    const list = ALL_BUILTIN.map((c) => ({ ...c, names: [...c.names], weak: [...(c.weak || [])] }));
    const by = new Map(list.map((c) => [c.id, c]));
    const add = (id: string, names: string[], weak = false) => {
      let c = by.get(id);
      if (!c) {
        const kind = id.slice(0, id.indexOf(':')) as ConceptKind;
        c = { id, kind, label: names[0] || id, names: [], weak: [], own: true };
        by.set(id, c);
        list.push(c);
      }
      (weak ? c.weak! : c.names).push(...names);
    };
    // own ranks, leave kinds and statuses of the unit's settings (anything not already known becomes its own concept)
    const known = new Set(RANKS.flatMap((c) => c.names.map(phraseKey)));
    for (const id of ['soldierRanks', 'cadreRanks'] as const)
      for (const n of listOf(opts.lists, id))
        if (!known.has(phraseKey(n))) {
          add('rank:' + phraseKey(n), [n]);
          known.add(phraseKey(n));
        }
    const kstat = new Set(STATUSES.flatMap((c) => c.names.map(phraseKey)));
    for (const n of listOf(opts.lists, 'leaveKinds'))
      if (!kstat.has(phraseKey(n))) {
        add('status:' + phraseKey(n), [n]);
        kstat.add(phraseKey(n));
      }
    for (const n of listOf(opts.lists, 'cadreAbs'))
      if (!kstat.has(phraseKey(n))) {
        add('status:' + phraseKey(n), [n]);
        kstat.add(phraseKey(n));
      }
    // the unit's own columns of the ΗΚΑΙ (Ρυθμίσεις › Δικές μου στήλες): a template column with that name counts that state (the short name is only a guess)
    for (const o of hkColsOf(opts.lists)) {
      add('hkcol:' + o.key, [o.name]);
      if (o.short && phraseKey(o.short).length >= 3 && phraseKey(o.short) !== phraseKey(o.name))
        add('hkcol:' + o.key, [o.short], true);
    }
    for (const n of opts.services || []) add('service:' + phraseKey(n), [n]);
    for (const n of opts.posts || []) add('post:' + phraseKey(n), [n]);
    for (const [id, names] of Object.entries(opts.learned || {})) add(id, names);
    for (const [id, names] of Object.entries(opts.user || {})) add(id, names);
    for (const c of list) {
      this.concepts.set(c.id, c);
      if (c.kind === 'origin') for (const n of c.names) this.originWords.add(phraseKey(n));
      for (const w of [false, true]) for (const n of w ? c.weak! : c.names) this.index(c, n, w);
    }
    // origin words the user taught are NOT used as prefixes unless they are ≥ 2 letters
    for (const o of [...this.originWords]) if (o.length < 2) this.originWords.delete(o);
  }
  private index(c: Concept, name: string, weak: boolean) {
    const key = phraseKey(name);
    if (!key) return;
    const words = key.split(' ').length;
    const original = key;
    // names of columns/fields are written as they are (the plural «ΒΑΘΜΟΙ» of the field «ΒΑΘΜΟΣ» is a group of ranks)
    for (const f of c.kind === 'person' || c.kind === 'weapon' ? [key] : phraseForms(key)) {
      const arr = this.exact.get(f);
      const e: Entry = { key: f, concept: c, weak, words, exact: f === original };
      if (arr) {
        if (!arr.some((x) => x.concept === c)) arr.push(e);
        else if (f === original) {
          const x = arr.find((y) => y.concept === c)!;
          x.exact = true;
          if (!weak) x.weak = false;
        }
      } else this.exact.set(f, [e]);
    }
    if (!/\d/.test(key) && key.length >= 6) this.fuzzyKeys.push({ key, concept: c, weak, words, exact: true });
  }
  concept(id: string): Concept | undefined {
    return this.concepts.get(id);
  }
  label(id: string | null): string {
    return id ? this.concepts.get(id)?.label || id : '';
  }

  // The kinds a match may take, in order of preference. Without kinds: all.
  match(text: unknown, o: MatchOpts = {}): Match {
    const raw = String(text ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    const ck = (o.kinds ? o.kinds.join(',') : '*') + '|' + (o.parent || '') + '|' + raw;
    const hit = this.cache.get(ck);
    if (hit) return hit;
    const r = this.matchRaw(raw, o);
    if (this.cache.size > 20000) this.cache.clear();
    this.cache.set(ck, r);
    return r;
  }
  private unknown(text: string, why: string): Match {
    return { text, concept: null, confidence: 'unknown', why };
  }
  private matchRaw(raw: string, o: MatchOpts): Match {
    if (!raw) return this.unknown(raw, 'κενό');
    if (/^[\d\s.,:/+\-–]+$/.test(raw)) return this.unknown(raw, 'αριθμός ή ημερομηνία');
    // brackets: «Λχίες (ΕΠΟΠ)» – the base may be right, the extra condition is not known
    if (/\(/.test(raw)) {
      const base = raw.replace(BRACKET_WORDS, ' ').replace(/\s+/g, ' ').trim();
      const q = [...raw.matchAll(BRACKET_WORDS)]
        .map((m) => m[0].slice(1, -1).trim())
        .filter((x) => x && !/^[\d\s.]+$/.test(x));
      if (base && q.length) {
        const m = this.matchPlain(base, o);
        if (m.concept)
          return {
            ...m,
            text: raw,
            confidence: 'suggest',
            why: m.why + ' · με επιπλέον όρο (' + q.join(', ') + '): ίσως μετράει κάτι διαφορετικό',
          };
        return { ...m, text: raw };
      }
    }
    // «Μ.ΛΧΙΑΣ», «Μ. ΛΧΙΑΣ» = permanent + rank (the letter «Μ» alone is too short for an origin word: it looks like «ΑΛΧΙΑΣ»)
    const mon = /^[ΜMμm]\s*\.\s*(\S.*)$/u.exec(raw);
    if (mon && this.rankKinds(o)) {
      const pm = this.matchPlain('ΜΟΝΙΜΟΣ ' + mon[1], o);
      if (pm.concept && pm.origin) return { ...pm, text: raw };
    }
    const m = this.matchPlain(raw, o);
    return { ...m, text: raw };
  }
  private kindsOk(c: Concept, o: MatchOpts) {
    return !o.kinds || o.kinds.includes(c.kind);
  }
  private rankKinds(o: MatchOpts) {
    return !o.kinds || o.kinds.includes('rank') || o.kinds.includes('hkrow');
  }
  private pick(text: string, es: Entry[], o: MatchOpts, why: string, level: Confidence): Match | null {
    const ok = es.filter((e) => this.kindsOk(e.concept, o));
    if (!ok.length) return null;
    // the first preferred kind that has a hit
    const order = o.kinds || DEFAULT_ORDER;
    const rankOf = (e: Entry) => {
      const i = order.indexOf(e.concept.kind);
      return i < 0 ? 99 : i;
    };
    ok.sort((a, b) => rankOf(a) - rankOf(b) || Number(a.weak) - Number(b.weak));
    const top = ok[0];
    const same = ok.filter((e) => rankOf(e) === rankOf(top) && e.concept.id !== top.concept.id && e.weak === top.weak);
    const alts = ok.filter((e) => e.concept.id !== top.concept.id).map((e) => e.concept.id);
    if (same.length)
      return {
        text,
        concept: top.concept.id,
        confidence: 'suggest',
        why: 'διφορούμενο: ' + [top, ...same].map((e) => e.concept.label).join(' ή '),
        alts,
      };
    const weak = top.weak || level === 'suggest';
    return {
      text,
      concept: top.concept.id,
      confidence: weak ? 'suggest' : 'sure',
      why: weak ? (top.weak ? 'παρόμοια λέξη του λεξικού: «' + top.concept.label + '»' : why) : why,
      ...(alts.length ? { alts } : {}),
    };
  }
  private matchPlain(raw: string, o: MatchOpts): Match {
    const key = phraseKey(raw);
    if (!key) return this.unknown(raw, 'κενό');
    // 1. the name itself (or its singular/plural)
    const hit = this.exact.get(key);
    const same =
      hit && this.pick(raw, hit, o, hit.some((e) => e.exact) ? 'ακριβές όνομα' : 'ενικός/πληθυντικός', 'sure');
    if (same) return same;
    const words = key.split(' ');
    return (
      this.originRank(raw, words, o) ??
      this.compound(raw, o) ??
      this.typo(raw, key, o) ??
      this.contained(raw, key, words, o) ??
      this.unknown(raw, 'δεν υπάρχει στο λεξικό')
    );
  }
  // «origin rank»: ΕΠΟΠ ΔΝΕΑΣ, ΕΜΘ ΑΝΘΣΤΗΣ, Εποπ Στρ
  private originRank(raw: string, words: string[], o: MatchOpts): Match | null {
    if (words.length < 2 || !this.rankKinds(o)) return null;
    for (let i = 0; i < words.length; i++) {
      const org = [...this.originWords].find((w) => w === words[i] && w.length >= 2);
      if (!org) continue;
      const rest = words.filter((_, j) => j !== i).join(' ');
      const rk = this.exact.get(rest)?.filter((e) => e.concept.kind === 'rank');
      if (!rk?.length) continue;
      const orig = this.originConcept(org);
      const rank = rk[0].concept;
      if (
        o.kinds &&
        o.kinds.includes('hkrow') &&
        (!o.kinds.includes('rank') || o.kinds.indexOf('hkrow') < o.kinds.indexOf('rank'))
      ) {
        const row = this.hkRowOfRank(rank.id, orig);
        if (row) return { text: raw, concept: row.concept, confidence: row.confidence, why: row.why, origin: orig };
      } else
        return {
          text: raw,
          concept: rank.id,
          confidence: 'sure',
          why: 'προέλευση ' + orig + ' + βαθμός ' + rank.label,
          origin: orig,
        };
    }
    return null;
  }
  // 2. compound header «Α - Β / Γ»
  private compound(raw: string, o: MatchOpts): Match | null {
    const parts = this.splitParts(raw);
    if (parts.length < 2) return null;
    const ms = parts.map((p) => this.matchPlain(p, o));
    const found = ms.filter((m) => m.concept);
    if (!found.length) return null;
    const ids = new Set(found.map((m) => m.concept));
    const all = found.length === ms.length;
    if (ids.size === 1 && all && found.every((m) => m.confidence === 'sure'))
      return {
        text: raw,
        concept: found[0].concept,
        confidence: 'sure',
        why: 'όλα τα μέρη είναι το ίδιο: «' + this.label(found[0].concept) + '»',
        parts: ms,
        compound: true,
      };
    return {
      text: raw,
      concept: found[0].concept,
      confidence: 'suggest',
      why:
        'σύνθετη επικεφαλίδα: ' +
        ms.map((m) => '«' + m.text + '»→' + (m.concept ? this.label(m.concept) : '?')).join(' · '),
      parts: ms,
      compound: true,
      ...(ids.size > 1 ? { alts: [...ids].filter((x) => x !== found[0].concept) as string[] } : {}),
    };
  }
  // 3. typos
  private typo(raw: string, key: string, o: MatchOpts): Match | null {
    if (key.length < 6 || /\d/.test(key)) return null;
    let bestD = 99;
    let cands: Entry[] = [];
    for (const e of this.fuzzyKeys) {
      if (!this.kindsOk(e.concept, o)) continue;
      const L = e.key.length;
      const max = L >= 20 ? 3 : L >= 10 ? 2 : L >= 6 ? 1 : 0;
      const d = editDistance(key, e.key, max);
      if (d > max) continue;
      if (d < bestD) {
        bestD = d;
        cands = [e];
      } else if (d === bestD) cands.push(e);
    }
    if (!cands.length) return null;
    const ids = new Set(cands.map((e) => e.concept.id));
    const L = Math.min(...cands.map((e) => e.key.length));
    const m = this.pick(raw, cands, o, 'μικρό ορθογραφικό λάθος του «' + cands[0].key + '»', 'suggest');
    if (!m) return null;
    return {
      ...m,
      confidence:
        bestD === 1 && L >= 12 && ids.size === 1 && !m.alts?.length && m.confidence !== 'unknown' && !cands[0].weak
          ? 'sure'
          : 'suggest',
      why: 'μικρό ορθογραφικό λάθος του «' + this.label(m.concept) + '»',
    };
  }
  // 4. the name inside a longer text («Φυλάκιο Κορυφή-900», «Κανονικές Άδειες ΑΜΔ»)
  private contained(raw: string, key: string, words: string[], o: MatchOpts): Match | null {
    if (words.length > 8) return null;
    const padded = ' ' + key + ' ';
    let best: Entry | null = null;
    for (const [k, es] of this.exact) {
      if (k.length < (k.includes(' ') ? 8 : 7) || !padded.includes(' ' + k + ' ')) continue;
      for (const e of es)
        if (this.kindsOk(e.concept, o) && (!best || k.length > best.key.length)) best = { ...e, key: k };
    }
    if (!best) return null;
    const m = this.pick(raw, this.exact.get(best.key)!, o, 'περιέχει «' + best.key + '»', 'suggest');
    return m ? { ...m, confidence: 'suggest', why: 'περιέχει «' + this.label(m.concept) + '» και άλλες λέξεις' } : null;
  }
  private originConcept(w: string): string {
    for (const c of this.concepts.values())
      if (c.kind === 'origin' && c.names.some((n) => phraseKey(n) === w)) return c.label;
    return w;
  }
  private hkRowOfRank(rankId: string, origin: string): { concept: string; confidence: Confidence; why: string } | null {
    if (rankId === 'rank:ΣΤΡΑΤΙΩΤΗΣ') {
      if (origin === 'ΕΠΟΠ') return { concept: 'hkrow:ΕΠΟΠ Στρατιώτης', confidence: 'sure', why: 'ΕΠΟΠ στρατιώτης' };
      if (origin === 'ΟΒΑ') return { concept: 'hkrow:ΟΒΑ Στρατιώτης', confidence: 'sure', why: 'ΟΒΑ στρατιώτης' };
    }
    const row = HKROWS.find((c) => HKROW_NAMES[c.label]?.ranks?.includes(rankId.slice(5)));
    return row
      ? {
          concept: row.id,
          confidence: 'suggest',
          why: 'βαθμός ' + this.label(rankId) + ' με προέλευση ' + origin + ': η ΗΚΑΙ έχει ενιαία γραμμή',
        }
      : null;
  }
  private splitParts(raw: string): string[] {
    const t = raw.replace(BRACKET_WORDS, ' ');
    // hyphens inside Latin/Greek single letters are abbreviations (Ο-Σ): normText joins them first
    const n = normText(t);
    const parts = n
      .split(/\s*(?:[/,&+]|\s-\s|-|\sΚΑΙ\s)\s*/)
      .map((x) => x.trim())
      .filter((x) => x.length > 1 && !/^[\d\s.]+$/.test(x));
    return parts.length >= 2 ? parts : [];
  }
  // All concepts of a kind (for the screens that list them)
  ofKind(k: ConceptKind): Concept[] {
    return [...this.concepts.values()].filter((c) => c.kind === k);
  }
}

let DEFAULT: Lexicon | null = null;
export const defaultLexicon = (): Lexicon => (DEFAULT ||= new Lexicon());
export const buildLexicon = (o?: LexiconOpts): Lexicon => (o ? new Lexicon(o) : defaultLexicon());
// Keyed by the `settings.lists` object: the commands copy it on every change and never edit it in place, so a new
// version is a new key, and a lexicon goes away with its object (no global entry, no stale reuse across test files)
const listsIdx = new WeakMap<UserLists, Lexicon>();
/**
 * The same as `buildLexicon({ lists })`, built once per `lists` object (a build costs about 40 ms on a fast PC; one export
 * or roster read asked for it several times). `undefined` = the default lexicon, which knows the same names.
 * Memory: one lexicon (~0.4 MB, its match cache at most 20000 texts) per live `lists` object.
 * @see test/lexicon.test.ts
 */
export function listsLexicon(lists: UserLists | undefined): Lexicon {
  if (!lists) return defaultLexicon();
  let lex = listsIdx.get(lists);
  if (!lex) {
    lex = new Lexicon({ lists });
    listsIdx.set(lists, lex);
  }
  return lex;
}
