import { applyStyles, applyStylesWithoutTransition, hasStyleChanges } from './style';
import { watchVisibility } from './visibility';

/** @internal */
export interface VisibleStyles {
  /** Whether the user can see the element. */
  isVisible(): boolean;
  /** Write styles now. After held changes, the element jumps to them instead of transitioning. */
  apply(styles: Record<string, string>): void;
  /** Skip a write the user can't see, and call `onVisible` once the element may be visible again. */
  hold(styles: Record<string, string>): void;
  destroy(): void;
}

/**
 * Write inline styles only while the user can see the element. Callers decide per update whether to `apply` or `hold`,
 * usually from `isVisible()`, and apply the latest styles again from `onVisible`.
 *
 * @internal
 */
export function createVisibleStyles(element: HTMLElement, onVisible: () => void): VisibleStyles {
  const watcher = watchVisibility(element, onVisible);
  let held = false;

  return {
    isVisible: watcher.isVisible,
    apply(styles) {
      if (!held) {
        applyStyles(element, styles);
        return;
      }

      held = false;
      applyStylesWithoutTransition(element, styles);
    },
    hold(styles) {
      if (!hasStyleChanges(element, styles)) return;

      held = true;
      watcher.waitUntilVisible();
    },
    destroy: watcher.destroy,
  };
}
