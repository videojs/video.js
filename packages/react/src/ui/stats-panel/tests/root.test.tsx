import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import type { MediaStatsReading } from '@videojs/media';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { createPlayerWrapper } from '../../../testing/mocks';
import { StatsPanel } from '../index';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function statsState(statsOpen: boolean) {
  return {
    statsOpen,
    setStatsOpen: vi.fn(),
    // SAFETY: a reading's other figures read as unknown.
    readStats: vi.fn(async () => ({ engine: 'hlsjs', read: () => undefined }) as unknown as MediaStatsReading),
  };
}

function Panel() {
  return (
    <StatsPanel.Root data-testid="panel">
      <button type="button">Close</button>
      <StatsPanel.Item stat="engine" data-testid="engine">
        <StatsPanel.Label />
        <StatsPanel.Value />
      </StatsPanel.Item>
    </StatsPanel.Root>
  );
}

describe('StatsPanel.Root', () => {
  it('stays hidden and reads nothing while closed', () => {
    const state = statsState(false);
    const { Wrapper } = createPlayerWrapper(state);
    const { getByTestId, queryByTestId } = render(<Panel />, { wrapper: Wrapper });

    expect(getByTestId('panel').hidden).toBe(true);
    expect(queryByTestId('engine')).toBeNull();
    expect(state.readStats).not.toHaveBeenCalled();
  });

  it('provides the stats to its items while open', async () => {
    const { Wrapper } = createPlayerWrapper(statsState(true));
    const { getByTestId } = render(<Panel />, { wrapper: Wrapper });
    const panel = getByTestId('panel');

    expect(panel.hidden).toBe(false);
    expect(panel.getAttribute('role')).toBe('group');
    expect(panel.getAttribute('aria-label')).toBe('Stats for nerds');
    await waitFor(() => expect(getByTestId('engine').textContent).toBe('Enginehlsjs'));
  });

  it('closes on Escape', () => {
    const state = statsState(true);
    const { Wrapper } = createPlayerWrapper(state);
    const { getByTestId } = render(<Panel />, { wrapper: Wrapper });

    fireEvent.keyDown(getByTestId('panel'), { key: 'Escape' });

    expect(state.setStatsOpen).toHaveBeenCalledWith(false);
  });

  it('refreshes every second while open', async () => {
    vi.useFakeTimers();

    const state = statsState(true);
    const { Wrapper } = createPlayerWrapper(state);

    render(<Panel />, { wrapper: Wrapper });

    const before = state.readStats.mock.calls.length;

    await act(() => vi.advanceTimersByTimeAsync(2000));

    expect(state.readStats.mock.calls.length).toBe(before + 2);
  });
});
