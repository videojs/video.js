import { describe, expect, it } from 'vite-plus/test';

import { feedbackFormOrigin, retargetFeedbackHref } from '../shared/feedback-links';

describe('feedbackFormOrigin', () => {
  it('opens the local docs site in development', () => {
    expect(feedbackFormOrigin({ hostname: 'localhost', pullRequest: '' })).toBe('http://localhost:4321');
    expect(feedbackFormOrigin({ hostname: '127.0.0.1', pullRequest: '' })).toBe('http://localhost:4321');
  });

  it("opens the pull request's docs site preview on a Vercel preview", () => {
    expect(feedbackFormOrigin({ hostname: 'videojs-sandbox-git-x-mux.vercel.app', pullRequest: '10030' })).toBe(
      'https://deploy-preview-10030--vjs10-site.netlify.app'
    );
  });

  it('keeps videojs.org anywhere else', () => {
    expect(feedbackFormOrigin({ hostname: 'sandbox.videojs.org', pullRequest: '' })).toBeUndefined();
  });
});

describe('retargetFeedbackHref', () => {
  it('keeps the details the player added', () => {
    expect(
      retargetFeedbackHref('https://videojs.org/feedback?source=player&version=10.9.0', 'http://localhost:4321')
    ).toBe('http://localhost:4321/feedback?source=player&version=10.9.0');
  });

  it('leaves other links alone', () => {
    expect(retargetFeedbackHref('https://videojs.org/?utm_source=player', 'http://localhost:4321')).toBeUndefined();
    expect(retargetFeedbackHref('https://example.com/feedback', 'http://localhost:4321')).toBeUndefined();
  });
});
