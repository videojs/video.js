import { cleanup, render, waitFor } from '@testing-library/react';
import type { MediaStatsReading } from '@videojs/media';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { Stats } from '../index';

afterEach(cleanup);

const url = 'https://example.com/a.m3u8?token=secret';

function renderStats(children: React.ReactNode, figures: Record<string, unknown> = {}) {
  // SAFETY: a reading's other figures read as unknown.
  const reading = { sourceUrl: url, bufferAhead: 3, read: () => undefined, ...figures } as unknown as MediaStatsReading;
  const { Wrapper } = createPlayerWrapper({
    statsOpen: false,
    setStatsOpen: vi.fn(),
    readStats: vi.fn(async () => reading),
  });

  return render(<Stats.Root>{children}</Stats.Root>, { wrapper: Wrapper });
}

describe('Stats.Root', () => {
  it('reads the stats while mounted, whether or not the stats panel is open', async () => {
    const { getByTestId, queryByTestId } = renderStats(
      <>
        <Stats.Item stat="url">
          <Stats.Label data-testid="label" />
          <Stats.Value data-testid="value" />
        </Stats.Item>
        <Stats.Item stat="latency" data-testid="latency" />
      </>
    );

    await waitFor(() => expect(getByTestId('value').textContent).toBe('example.com/a.m3u8'));
    expect(getByTestId('label').textContent).toBe('Source');
    expect(getByTestId('label').getAttribute('role')).toBe('term');
    expect(getByTestId('value').getAttribute('role')).toBe('definition');
    expect(queryByTestId('latency')).toBeNull();
  });
});

describe('Stats.Item', () => {
  it('shows the label and value it is given without a stat', () => {
    const { getByTestId } = renderStats(
      <Stats.Item data-testid="app">
        <Stats.Label>Relay</Stats.Label>
        <Stats.Value>relay.example.com</Stats.Value>
      </Stats.Item>
    );

    expect(getByTestId('app').textContent).toBe('Relayrelay.example.com');
  });
});

describe('Stats.Diagnostics', () => {
  it('renders its item once per diagnostic the media reports, with a copy button where one asks for it', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn(async () => {}) }, configurable: true });

    const diagnostics = [
      { id: 'relay', label: 'Relay', value: 'relay.example.com', copy: true },
      { id: 'draft', label: 'Draft', value: '14' },
    ];
    const { getAllByTestId } = renderStats(
      <Stats.Diagnostics>
        <Stats.Item data-testid="diagnostic">
          <Stats.Label />
          <Stats.Value />
          <Stats.Copy />
        </Stats.Item>
      </Stats.Diagnostics>,
      { diagnostics }
    );

    await waitFor(() => expect(getAllByTestId('diagnostic')).toHaveLength(2));
    expect(getAllByTestId('diagnostic').map((item) => item.textContent)).toEqual([
      'Relayrelay.example.comCopy',
      'Draft14',
    ]);
  });

  it('renders nothing while the media reports none', async () => {
    const { container, getByTestId } = renderStats(
      <>
        <Stats.Item stat="url">
          <Stats.Value data-testid="value" />
        </Stats.Item>
        <Stats.Diagnostics data-testid="diagnostics">
          <Stats.Item />
        </Stats.Diagnostics>
      </>
    );

    await waitFor(() => expect(getByTestId('value').textContent).toBe('example.com/a.m3u8'));
    expect(container.querySelector('[data-testid="diagnostics"]')).toBeNull();
  });
});

describe('Stats.Graph', () => {
  it('draws the figure’s history, and renders nothing for a figure without one', async () => {
    const { container } = renderStats(
      <>
        <Stats.Item stat="buffer">
          <Stats.Graph data-testid="graph" />
        </Stats.Item>
        <Stats.Item stat="url">
          <Stats.Graph />
        </Stats.Item>
      </>
    );

    await waitFor(() => expect(container.querySelectorAll('svg')).toHaveLength(1));

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('Stats.Copy', () => {
  it('copies the full value and reads as copied, and renders nothing where there is nothing to copy', async () => {
    const writeText = vi.fn(async () => {});

    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    const { getByTestId, queryByTestId } = renderStats(
      <>
        <Stats.Item stat="url">
          <Stats.Copy data-testid="copy" />
        </Stats.Item>
        <Stats.Item stat="buffer">
          <Stats.Copy data-testid="buffer-copy" />
        </Stats.Item>
      </>
    );

    await waitFor(() => expect(getByTestId('copy').textContent).toBe('Copy'));
    expect(queryByTestId('buffer-copy')).toBeNull();

    await act(async () => getByTestId('copy').click());

    await waitFor(() => expect(getByTestId('copy').textContent).toBe('Copied'));
    expect(getByTestId('copy').hasAttribute('data-copied')).toBe(true);
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it('renders nothing where the page has no clipboard to write to', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });

    const { getByTestId, queryByTestId } = renderStats(
      <Stats.Item stat="url">
        <Stats.Value data-testid="value" />
        <Stats.Copy data-testid="copy" />
      </Stats.Item>
    );

    await waitFor(() => expect(getByTestId('value').textContent).toBe('example.com/a.m3u8'));
    expect(queryByTestId('copy')).toBeNull();
  });
});
