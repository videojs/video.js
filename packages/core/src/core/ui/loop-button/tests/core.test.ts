import { describe, expect, it, vi } from 'vite-plus/test';

import { LoopButtonCore } from '../core';

function createMedia(loop = false) {
  const media = {
    loop,
    setLoop: vi.fn((next: boolean) => {
      media.loop = next;
    }),
  };

  return media;
}

describe('LoopButtonCore', () => {
  it('projects loop into state', () => {
    const core = new LoopButtonCore();

    core.setMedia(createMedia(true));

    expect(core.getState()).toMatchObject({ loop: true, disabled: false });
  });

  it('labels the button by what activating it does', () => {
    const core = new LoopButtonCore();

    core.setMedia(createMedia(false));
    expect(core.getState().label).toBe('Enable loop');

    core.setMedia(createMedia(true));
    expect(core.getState().label).toBe('Disable loop');
  });

  it('uses a custom label', () => {
    const core = new LoopButtonCore({ label: 'Repeat' });

    core.setMedia(createMedia());

    expect(core.getAttrs(core.getState())['aria-label']).toBe('Repeat');
  });

  it('toggles loop', () => {
    const core = new LoopButtonCore();
    const media = createMedia(false);

    core.toggle(media);
    expect(media.setLoop).toHaveBeenCalledWith(true);

    core.toggle(media);
    expect(media.setLoop).toHaveBeenLastCalledWith(false);
  });

  it('does nothing while disabled', () => {
    const core = new LoopButtonCore({ disabled: true });
    const media = createMedia(false);

    core.toggle(media);

    expect(media.setLoop).not.toHaveBeenCalled();
    expect(core.getAttrs(core.getState())['aria-disabled']).toBe('true');
  });
});
