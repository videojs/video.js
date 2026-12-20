import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vite-plus/test';

import FeedbackFormSkeleton from '../FeedbackFormSkeleton';

/** Runs the skeleton's inline script as the browser would while parsing the page; React doesn't run it in tests. */
function runInlineScript(container: HTMLElement) {
  const script = container.querySelector('script')!;

  Object.defineProperty(document, 'currentScript', { value: script, configurable: true });
  new Function(script.textContent ?? '')();
  Reflect.deleteProperty(document, 'currentScript');
}

function visibleRows(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>('[data-param]')].filter((row) => !row.hidden).length;
}

describe('FeedbackFormSkeleton', () => {
  afterEach(() => {
    history.replaceState(null, '', '/');
  });

  it('shows the privacy notice and nothing that can be used yet', () => {
    render(<FeedbackFormSkeleton />);

    expect(screen.getByRole('status').textContent).toBe('Loading the feedback form…');
    expect(screen.getByRole('link', { name: 'Privacy Notice' }).getAttribute('href')).toBe('/privacy');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Your message').disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Send feedback' }).disabled).toBe(true);

    for (const toggle of screen.getAllByRole('button').filter((button) => button.textContent !== 'Send feedback')) {
      expect(toggle.hasAttribute('disabled') || toggle.getAttribute('aria-disabled') === 'true').toBe(true);
    }
  });

  it('shows a row for each detail a player link carries, and the browser', () => {
    history.replaceState(
      null,
      '',
      '/feedback#source=player&version=10.10.0&media=hls&error=4&site=https%3A%2F%2Fpublisher.example'
    );
    const { container } = render(<FeedbackFormSkeleton />);

    runInlineScript(container);

    expect(visibleRows(container)).toBe(4);
    expect(container.querySelector('[data-param="site"] [data-value]')!.textContent).toBe('https://publisher.example');
    expect(container.querySelector<HTMLElement>('[data-hint="player"]')!.hidden).toBe(false);
    expect(container.querySelector('[data-browser]')!.textContent).toBe(navigator.userAgent);
  });

  it('shows one row for a docs link and none when opened directly', () => {
    history.replaceState(null, '', '/feedback#page=%2Fdocs%2Fguides%2Fskins');
    const docs = render(<FeedbackFormSkeleton />);

    runInlineScript(docs.container);
    expect(visibleRows(docs.container)).toBe(1);
    expect(docs.container.querySelector('[data-param="page"] [data-value]')!.textContent).toBe('/docs/guides/skins');
    expect(docs.container.querySelector<HTMLElement>('[data-hint="docs"]')!.hidden).toBe(false);
    docs.unmount();

    history.replaceState(null, '', '/feedback#');
    const direct = render(<FeedbackFormSkeleton />);

    runInlineScript(direct.container);
    expect(visibleRows(direct.container)).toBe(0);
    expect(direct.container.querySelector<HTMLElement>('[data-hint="docs"]')!.hidden).toBe(true);
  });
});
