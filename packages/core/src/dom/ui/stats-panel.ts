import {
  addAnchorName,
  supportsAnchorPositioning,
  supportsPopoverAPI,
  tryHidePopover,
  tryShowPopover,
} from '@videojs/utils/dom';

/**
 * Show an open stats panel as a manual popover anchored to the player container, so it sits above everything in the
 * page and keeps to the player's corner wherever the player goes. Its styles place it with `anchor()` insets against
 * the container. The player hides every open popover before it asks for fullscreen, so the panel shows itself again
 * once the change happens or fails, which also puts it above a newly fullscreen player.
 *
 * Without anchor positioning or the Popover API, the panel stays in the player and nothing changes. Returns a cleanup
 * that undoes it all.
 *
 * @internal
 */
export function anchorStatsPanel(panel: HTMLElement, container: HTMLElement | null, name: string): () => void {
  if (!container || !supportsAnchorPositioning() || !supportsPopoverAPI()) return () => {};

  const abort = new AbortController();
  const removeAnchorName = addAnchorName(container, name);

  const reshow = () => {
    tryHidePopover(panel);
    tryShowPopover(panel);
  };

  panel.setAttribute('popover', 'manual');
  panel.style.setProperty('position-anchor', `--${name}`);
  tryShowPopover(panel);

  for (const type of ['fullscreenchange', 'webkitfullscreenchange', 'fullscreenerror', 'webkitfullscreenerror']) {
    panel.ownerDocument.addEventListener(type, reshow, { signal: abort.signal });
  }

  return () => {
    abort.abort();
    tryHidePopover(panel);
    panel.removeAttribute('popover');
    panel.style.removeProperty('position-anchor');
    removeAnchorName();
  };
}
