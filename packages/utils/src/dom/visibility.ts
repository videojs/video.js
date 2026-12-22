import { listen } from './listen';
import { supportsIntersectionObserver } from './supports';

/** @internal */
export interface WatchVisibilityOptions {
  /** Milliseconds between `waitUntilVisible` checks of an element whose opacity or visibility hides it. Defaults to 250. */
  interval?: number | undefined;
}

/** @internal */
export interface VisibilityWatcher {
  /**
   * Whether the user can see the element: the page is visible, the element is on screen, and neither it nor an ancestor
   * is hidden or fully transparent.
   */
  isVisible(): boolean;
  /**
   * Call `onChange` once the element may have become visible. Page and viewport changes fire events. Opacity and
   * visibility changes don't, so those are polled until the element shows.
   */
  waitUntilVisible(): void;
  destroy(): void;
}

/**
 * Watch whether the user can see an element. `onChange` runs when the page's visibility or the element's intersection
 * with the viewport changes, and when a `waitUntilVisible` poll finds the element visible.
 *
 * @internal
 */
export function watchVisibility(
  element: Element,
  onChange: () => void,
  { interval = 250 }: WatchVisibilityOptions = {}
): VisibilityWatcher {
  const doc = element.ownerDocument;
  let onScreen = true;
  let poll: ReturnType<typeof setTimeout> | undefined;

  const stopListening = listen(doc, 'visibilitychange', onChange);
  const observer = supportsIntersectionObserver()
    ? new IntersectionObserver((entries) => {
        onScreen = entries[entries.length - 1]!.isIntersecting;
        onChange();
      })
    : null;

  observer?.observe(element);

  const isVisible = () =>
    !doc.hidden && onScreen && (element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true);

  const waitUntilVisible = () => {
    // A hidden page or an off-screen element reports its change through an event.
    if (poll !== undefined || doc.hidden || !onScreen) return;

    poll = setTimeout(() => {
      poll = undefined;

      if (isVisible()) onChange();
      else waitUntilVisible();
    }, interval);
  };

  return {
    isVisible,
    waitUntilVisible,
    destroy() {
      stopListening();
      observer?.disconnect();
      clearTimeout(poll);
      poll = undefined;
    },
  };
}
