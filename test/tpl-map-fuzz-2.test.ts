// The mapping screen «Πρότυπο μονάδας» end to end (detection → the user's choices → profile → fillHkai) on random unit templates,
// part 2 of 2 of the seeds (FUZZ_N, default 24; split only so that the seeds run in parallel). The rest: test/tpl-map.test.ts.
import { fuzzPart } from './tpl-map-sim';

fuzzPart(1, 2);
