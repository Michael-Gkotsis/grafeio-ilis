// The preview part of the «ΗΚΑΙ» page: front/back switch, leaves switch, the real preview of the file and the template note.
// Purpose: `hkaiSheets`, a plain function the screen calls (not a component: render counts stay as they were).
// Does NOT: hold state (the screen passes `useHkai()` in) or fill the form (main does: the preview is the real file).
// Owner layer: renderer/pages/hkai. Why: moved verbatim from screens/other.ts (Phase 6).
// Covering test: test/screens-main.test.ts.
import { RealPreview } from '../../../widgets/real-preview';
import { TemplateNote } from '../../../widgets/export';
import { Writable } from '../../../shared/model';
import { Tabs } from '../../../shared/ui';
import type { useHkai } from '../model/useHkai';
import { HkLeavesNotice } from './HkLeavesNotice';
import { HkLeavesToggle } from './HkLeavesToggle';

/** The sheets column (the «Μπροστινή σελίδα» and «Πίσω σελίδα» tabs on a phone); `s` is the result of `useHkai()`. */
export function hkaiSheets(s: ReturnType<typeof useHkai>) {
  const { state, mobile, side, setSide, date, hp } = s;
  return (
    <div className="hkai__sheets">
      <div className="hkai__bar">
        {!mobile && (
          <Tabs
            value={side === 'sum' ? 'front' : side}
            onChange={setSide}
            items={[
              { value: 'front', label: 'Μπροστινή σελίδα' },
              { value: 'back', label: 'Πίσω σελίδα' },
            ]}
          />
        )}
        <Writable>
          <HkLeavesToggle date={date} onToggle={() => setSide('back')} />
        </Writable>
      </div>
      <Writable>
        <HkLeavesNotice date={date} onToggle={() => setSide('back')} />
      </Writable>
      {/* the same file that the export writes (main makes it): the front is sheet 0, the back sheet 1 */}
      <RealPreview req={{ kind: 'hkai', date, headId: hp.headId }} watch={state} sheet={side === 'back' ? 1 : 0} />
      <TemplateNote ids={['hkai']} />
    </div>
  );
}
