import { describe, expect, it } from 'vite-plus/test';

import { FeedbackButtonCore } from '../core';

describe('FeedbackButtonCore', () => {
  it('is labelled Send feedback unless given a label', () => {
    const core = new FeedbackButtonCore();

    expect(core.getState().label).toBe('Send feedback');
    expect(core.hasCustomLabel()).toBe(false);

    core.setProps({ label: 'Report a problem' });

    expect(core.getState().label).toBe('Report a problem');
    expect(core.hasCustomLabel()).toBe(true);
  });

  it('reports a disabled button', () => {
    const core = new FeedbackButtonCore({ disabled: true });

    expect(core.getAttrs(core.getState())['aria-disabled']).toBe('true');
  });

  it('links to the feedback form with the player details in the fragment', () => {
    const href = new URL(new FeedbackButtonCore().getHref({ version: '10.2.0', platform: 'html' }));

    expect(href.origin + href.pathname).toBe('https://videojs.org/feedback');
    expect(Object.fromEntries(new URLSearchParams(href.hash.slice(1)))).toEqual({
      source: 'player',
      version: '10.2.0',
      platform: 'html',
    });
  });
});
