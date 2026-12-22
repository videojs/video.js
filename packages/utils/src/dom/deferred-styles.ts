import { applyStyles, applyStylesWithoutTransition, hasStyleChanges } from './style';
import { watchVisibility } from './visibility';

/** @internal */
export interface DeferredStyles {
  /** Whether the user can see the element. */
  isVisible(): boolean;
  /** Write styles now. After deferred changes, the element jumps to them instead of transitioning. */
  apply(styles: Record<string, string>): void;
  /** Skip a write the user can't see, and call `onVisible` once the element may be visible again. */
  defer(styles: Record<string, string>): void;
  destroy(): void;
}

/**
 * Write inline styles only while the user can see the element. Callers decide per update whether to `apply` or `defer`,
 * usually from `isVisible()`, and apply the latest styles again from `onVisible`.
 *
 * @internal
 */
export function createDeferredStyles(element: HTMLElement, onVisible: () => void): DeferredStyles {
  const watcher = watchVisibility(element, onVisible);
  let deferred = false;

  return {
    isVisible: watcher.isVisible,
    apply(styles) {
      if (!deferred) {
        applyStyles(element, styles);
        return;
      }

      deferred = false;
      applyStylesWithoutTransition(element, styles);
    },
    defer(styles) {
      if (!hasStyleChanges(element, styles)) return;

      deferred = true;
      watcher.waitUntilVisible();
    },
    destroy: watcher.destroy,
  };
}
