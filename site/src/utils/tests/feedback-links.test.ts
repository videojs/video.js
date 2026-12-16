import { describe, expect, it } from 'vite-plus/test';

import { localFeedbackHref } from '../feedback-links';

const PLAYER_LINK = 'https://videojs.org/feedback?source=player&version=10.2.0&state=error#form';

describe('localFeedbackHref', () => {
  it("points a player's feedback link at this site, keeping its details", () => {
    expect(localFeedbackHref(PLAYER_LINK, 'http://localhost:4321')).toBe(
      'http://localhost:4321/feedback?source=player&version=10.2.0&state=error#form'
    );
    expect(localFeedbackHref(PLAYER_LINK, 'https://deploy-preview-10030--videojs.netlify.app')).toBe(
      'https://deploy-preview-10030--videojs.netlify.app/feedback?source=player&version=10.2.0&state=error#form'
    );
  });

  it('leaves links alone on videojs.org', () => {
    expect(localFeedbackHref(PLAYER_LINK, 'https://videojs.org')).toBeUndefined();
  });

  it('leaves other links alone', () => {
    expect(localFeedbackHref('https://videojs.org/?utm_source=player', 'http://localhost:4321')).toBeUndefined();
    expect(localFeedbackHref('https://example.com/feedback', 'http://localhost:4321')).toBeUndefined();
    expect(localFeedbackHref('/feedback', 'http://localhost:4321')).toBeUndefined();
  });
});
