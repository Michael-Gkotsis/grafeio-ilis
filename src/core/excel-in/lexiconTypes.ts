// The types of the Lexicon: concepts, matches and the options to build one.
//
// Does NOT: hold any code; the Lexicon is `lexicon.ts`.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the Lexicon was one 840-line file, split to meet the size rules.
// Covering test: test/lexicon.test.ts, test/shape-accuracy.test.ts.
import type { UserLists } from '../people/ranks';

export type ConceptKind =
  | 'rank'
  | 'origin'
  | 'status'
  | 'service'
  | 'post'
  | 'person'
  | 'weapon'
  | 'hkcol'
  | 'hkrow'
  | 'label'
  | 'total'
  | 'group';
export type Confidence = 'sure' | 'suggest' | 'unknown';
export interface Concept {
  id: string;
  kind: ConceptKind;
  label: string;
  names: string[];
  weak?: string[];
  own?: boolean;
}
export interface Match {
  text: string;
  concept: string | null;
  confidence: Confidence;
  why: string;
  alts?: string[]; // other concepts the same text could be (other kinds, or ambiguous)
  parts?: Match[]; // compound header: what each part is
  compound?: boolean;
  origin?: string; // ΕΠΟΠ, ΟΒΑ, ΕΜΘ... when the text is «origin + rank»
}
export interface MatchOpts {
  kinds?: ConceptKind[];
  parent?: string;
}
export interface LexiconOpts {
  lists?: UserLists; // own ranks, leave kinds, cadre statuses (settings.lists)
  services?: string[];
  posts?: string[]; // own services and posts
  learned?: Record<string, string[]>; // conceptId -> names learned from files
  user?: Record<string, string[]>; // conceptId -> names the user added
}
