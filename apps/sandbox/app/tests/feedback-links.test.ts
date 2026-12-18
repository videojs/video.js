import { describe, expect, it } from 'vite-plus/test';

import { feedbackFormOrigin, retargetFeedbackHref } from '../shared/feedback-links';

describe('feedbackFormOrigin', () => {
  it('opens the local docs site on the dev server', () => {
    expect(feedbackFormOrigin({ command: 'serve' })).toBe('http://localhost:4321');
  });

  it('opens a local docs site on another port when asked', () => {
    expect(feedbackFormOrigin({ command: 'serve', docsOrigin: 'http://localhost:4399' })).toBe('http://localhost:4399');
  });

  it("opens the pull request's docs site preview on a Vercel preview build", () => {
    expect(feedbackFormOrigin({ command: 'build', pullRequest: '10030' })).toBe(
      'https://deploy-preview-10030--vjs10-site.netlify.app'
    );
  });

  it('keeps videojs.org for any other build', () => {
    expect(feedbackFormOrigin({ command: 'build', pullRequest: '' })).toBe('');
    expect(feedbackFormOrigin({ command: 'build' })).toBe('');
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
