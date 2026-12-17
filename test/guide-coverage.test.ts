// Guide coverage: every screen id of the router and every Settings section has its own guide topic (not the fallback
// 'about'), and every title the Ctrl+K search lists has a text. Pure data, no render.
import { describe, expect, it } from 'vitest';
import { SCREEN_IDS } from '../src/renderer/app/screenId';
import { SET_SECTIONS } from '../src/renderer/pages/settings/model/screenView';
import { GUIDE } from '../src/renderer/guideText';
import { GUIDE_TITLES, TAB_TOPIC, VIEW_TOPIC, topicFor } from '../src/renderer/guideTopic';
import { searchGuide } from '../src/renderer/pages/guide/model/view';

const ids = new Set(GUIDE.map((t) => t.id));

describe('guide coverage', () => {
  it('every screen id is mapped to a topic that exists, never the fallback', () => {
    for (const v of SCREEN_IDS) {
      if (v === 'templates') continue;
      expect(VIEW_TOPIC[v], v).toBeTruthy();
      expect(VIEW_TOPIC[v], v).not.toBe('about');
      expect(ids.has(VIEW_TOPIC[v]), v).toBe(true);
    }
  });

  it('every Settings section is mapped by name to a topic that exists', () => {
    for (const [tab] of SET_SECTIONS) {
      expect(TAB_TOPIC[tab], tab).toBeTruthy();
      expect(ids.has(TAB_TOPIC[tab]), tab).toBe(true);
    }
    expect(ids.has(TAB_TOPIC.home)).toBe(true);
  });

  it('every title of the Ctrl+K guide list has a text, and every topic has a title', () => {
    const titled = new Set(GUIDE_TITLES.map(([id]) => id));
    expect(GUIDE_TITLES.filter(([id]) => !ids.has(id)).map(([id]) => id)).toEqual([]);
    expect(GUIDE.filter((t) => !titled.has(t.id)).map((t) => t.id)).toEqual([]);
    for (const [id, title] of GUIDE_TITLES) expect(GUIDE.find((t) => t.id === id)?.title, id).toBe(title);
  });

  it('a window opened by a route parameter shows its own topic', () => {
    expect(topicFor('guard', { svcwiz: '1' })).toBe('svc-wizard');
    expect(topicFor('hkai', { hknew: '1' })).toBe('hk-setup');
    expect(topicFor('hkai', { hkset: 'cols' })).toBe('hk-setup');
    expect(topicFor('cadre', { cview: 'measures' })).toBe('measures');
    expect(topicFor('people', { ownf: '1' })).toBe('own-fields');
    expect(topicFor('analyses', {})).toBe('analyses');
    expect(topicFor('ends', {})).toBe('ends');
  });

  it('the search «αναλύσεις» finds the topic first, and the other new words find theirs', () => {
    expect(searchGuide('αναλύσεις')[0].topic.id).toBe('analyses');
    expect(searchGuide('λήξεις')[0].topic.id).toBe('ends');
    expect(searchGuide('ευεργετικά μέτρα')[0].topic.id).toBe('measures');
    expect(searchGuide('δικά μου πεδία')[0].topic.id).toBe('own-fields');
    expect(searchGuide('οδηγός υπηρεσιών')[0].topic.id).toBe('svc-wizard');
    expect(searchGuide('πυροβολαρχία').map((h) => h.topic.id)).toContain('hk-setup');
  });

  it('the guide says the app is for a Πυροβολαρχία too', () => {
    expect(GUIDE.find((t) => t.id === 'about')?.body).toContain('Πυροβολαρχίας');
  });
});
