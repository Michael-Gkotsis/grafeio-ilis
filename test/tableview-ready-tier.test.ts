// The app offers no view of its own at any level: the list of a user with no view is empty, with offices below or not.
import { describe, expect, it } from 'vitest';
import { listViews, pickView } from '../src/renderer/pages/tableview/model/savedViews';

const none = listViews({ own: [], copy: [], desk: 'main', deskNames: {} });

describe('a user with no view', () => {
  it('has no view to open, also for the ids the app had before', () => {
    expect(none).toEqual([]);
    for (const id of [undefined, 'month-days', 'unit-today', 'gaps']) {
      expect(pickView(none, id, undefined)).toBeUndefined();
      expect(pickView(none, undefined, id)).toBeUndefined();
    }
  });
});
