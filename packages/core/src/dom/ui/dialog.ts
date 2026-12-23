import { createState, type State } from '@videojs/store';
import {
  containsComposed,
  ensureGlobalStyle,
  forEachOpenPopover,
  getDeepActiveElement,
  getTabbableElements,
  isOpenPopover,
  isShadowRoot,
  listen,
  tryHidePopover,
  tryShowPopover,
  walkAncestors,
} from '@videojs/utils/dom';
import { isFunction } from '@videojs/utils/predicate';

import type { DialogInput } from '../../core/ui/dialog/core';
import { createDismissLayer } from './dismiss-layer';
import { lockInteractions } from './interaction-lock';
import type { TransitionApi } from './transition';

/** @internal */
export interface DialogOptions {
  /** Transition API for animated open/close. */
  transition: TransitionApi;
  /** Called when the dialog open state changes. */
  onOpenChange: (open: boolean) => void;
  /** Called after open/close animations complete. */
  onOpenChangeComplete?: (open: boolean) => void;
  /** Whether pressing Escape closes the dialog. Defaults to `true`. */
  closeOnEscape?: () => boolean;
}

/** @internal */
export interface DialogTriggerProps {
  onClick: (event: UIEvent) => void;
}

/** @internal */
export interface DialogApi {
  /** Reactive transition state that platforms subscribe to for rendering. */
  input: State<DialogInput>;
  /** Whether the active dialog currently prevents interaction with the entire document. */
  modality: State<DialogModality>;
  /** Props for a trigger that opens the dialog. */
  triggerProps: DialogTriggerProps;
  /** Open the dialog and save the currently focused element for restoration. */
  open(): void;
  /** Close the dialog and restore focus after the close animation completes. */
  close(): void;
  /** Register the trigger for focus restoration. */
  setTriggerElement(el: HTMLElement | null): void;
  /** Register the popup for focus management and transitions. */
  setPopupElement(el: HTMLElement | null): void;
  /** Register the backdrop so a document-modal dialog can show it in the top layer beneath the popup. */
  setBackdropElement(el: HTMLElement | null): void;
  /** Limit modal interaction to this root. Pass `null` for document-wide modality. */
  setInteractionRoot(el: HTMLElement | null): void;
  /** Tear down all listeners and subscriptions. */
  destroy(): void;
}

/** @internal */
export interface DialogModality {
  documentModal: boolean;
}

const TOP_LAYER_STYLE_ID = '__media-dialog-styles';

// Clears the browser's `[popover]` styles from parts in the top layer, such as `inset: 0` with `margin: auto` and
// `width: fit-content`, so styles written for a dialog in the page still apply. The selector has no specificity and the
// layer is declared before any other, so every page, skin, and layer rule overrides it.
const TOP_LAYER_CSS = `@layer media-dialog-top-layer {
  :where([popover][data-scope="document"]) {
    inset: auto;
    width: auto;
    height: auto;
    margin: 0;
    border: 0;
    padding: 0;
    overflow: visible;
    color: inherit;
    background: none;
  }
}`;

/**
 * Manages modal dialog transitions, dismissal, initial focus, focus trapping, and focus restoration.
 *
 * A document-modal dialog shows its backdrop and popup in the top layer when they carry a `popover` attribute, so a
 * transformed or clipping ancestor cannot confine them. A dialog confined to an interaction root stays in the page.
 *
 * @internal
 */
export function createDialog(options: DialogOptions): DialogApi {
  let popupElement: HTMLElement | null = null;
  let backdropElement: HTMLElement | null = null;
  let removeToggle: (() => void) | null = null;
  let triggerElement: HTMLElement | null = null;
  let previousFocus: HTMLElement | null = null;
  let requestedInteractionRoot: HTMLElement | null = null;
  let activeInteractionRoot: HTMLElement | null = null;
  let releaseInteractionLock: (() => void) | null = null;
  let focusFrame = 0;
  const isolatedElements = new Map<HTMLElement, boolean>();
  const modality = createState<DialogModality>({ documentModal: true });

  const layer = createDismissLayer({
    transition: options.transition,
    closeOnEscape: options.closeOnEscape,
    onEscapeDismiss(event) {
      if (!shouldHandleScopedEvent(event)) return;

      event.preventDefault();
      event.stopPropagation();
      applyClose();
    },
    onDocumentActive(signal) {
      listen(document, 'keydown', handleDocumentKeydown, { capture: true, signal });
      listen(document, 'focusin', handleDocumentFocusin, { signal });
    },
  });

  const state = layer.input;

  function applyOpen(): void {
    previousFocus = getDeepActiveElement() as HTMLElement | null;

    const opening = layer.open(() => popupElement);
    if (!opening) return;

    resolveInteractionRoot();
    isolateBackground();
    options.onOpenChange(true);
    queueMicrotask(syncTopLayer);
    scheduleInitialFocus();

    opening.then(() => {
      if (layer.signal.aborted || !state.current.active || state.current.status !== 'idle') return;

      options.onOpenChangeComplete?.(true);
    });
  }

  function applyClose(): void {
    const closing = layer.close(popupElement);
    if (!closing) return;

    cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    options.onOpenChange(false);

    closing.then(() => {
      if (layer.signal.aborted || state.current.active) return;

      const active = getDeepActiveElement();
      const focusLeftScope =
        activeInteractionRoot && active instanceof Element && !containsComposed(activeInteractionRoot, active);

      hideTopLayer();
      restoreBackground();
      const restoreTarget = triggerElement?.isConnected ? triggerElement : previousFocus;

      if (!focusLeftScope && restoreTarget?.isConnected) restoreTarget.focus();

      previousFocus = null;

      options.onOpenChangeComplete?.(false);
    });
  }

  function scheduleInitialFocus(): void {
    cancelAnimationFrame(focusFrame);
    focusFrame = requestAnimationFrame(() => {
      focusFrame = 0;

      if (layer.signal.aborted || !state.current.active || !popupElement) return;

      const autofocus = popupElement.querySelector<HTMLElement>('[autofocus]');
      const target = autofocus ?? getTabbableElements(popupElement)[0] ?? popupElement;

      target.focus();
    });
  }

  function handleDocumentKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !state.current.active || !popupElement || !modality.current.documentModal) return;

    const tabbable = getTabbableElements(popupElement);

    if (tabbable.length === 0) {
      event.preventDefault();
      popupElement.focus();
      return;
    }

    const active = getDeepActiveElement();
    const first = tabbable[0]!;
    const last = tabbable[tabbable.length - 1]!;

    if (event.shiftKey && (active === first || !active || !containsComposed(popupElement, active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !active || !containsComposed(popupElement, active))) {
      event.preventDefault();
      first.focus();
    }
  }

  function handleDocumentFocusin(event: FocusEvent): void {
    if (!state.current.active || !popupElement) return;

    if (event.target instanceof Element && containsComposed(popupElement, event.target)) return;

    if (
      activeInteractionRoot &&
      event.target instanceof Element &&
      !containsComposed(activeInteractionRoot, event.target)
    ) {
      return;
    }

    const target = getTabbableElements(popupElement)[0] ?? popupElement;

    target.focus();
  }

  function setTriggerElement(el: HTMLElement | null): void {
    triggerElement = el;
  }

  function setPopupElement(el: HTMLElement | null): void {
    if (popupElement !== el) {
      restoreBackground();
      hideReplaced(popupElement);
      removeToggle?.();
      removeToggle = null;
    }

    popupElement = el;
    resolveInteractionRoot();

    if (el && state.current.active) {
      isolateBackground();
      queueMicrotask(syncTopLayer);
    }

    const active = getDeepActiveElement();

    if (el && state.current.active && (!active || !containsComposed(el, active))) {
      scheduleInitialFocus();
    }
  }

  function setBackdropElement(el: HTMLElement | null): void {
    if (backdropElement === el) return;

    hideReplaced(backdropElement);
    backdropElement = el;

    if (el && state.current.active) queueMicrotask(syncTopLayer);
  }

  function setInteractionRoot(el: HTMLElement | null): void {
    if (requestedInteractionRoot === el) return;

    restoreBackground();
    requestedInteractionRoot = el;
    resolveInteractionRoot();

    if (popupElement && state.current.active) {
      isolateBackground();

      // A scope change propagates through the root and its parts before they update their popover attributes.
      requestAnimationFrame(syncTopLayer);
    }
  }

  function syncTopLayer(): void {
    if (layer.signal.aborted || !state.current.active || state.current.status === 'ending') return;

    if (!modality.current.documentModal) {
      hideTopLayer();
      return;
    }

    const backdrop = canOpenInTopLayer(backdropElement) ? backdropElement : null;
    const popup = canOpenInTopLayer(popupElement) ? popupElement : null;
    let restoreFocus: HTMLElement | null = null;

    if (backdrop && !isOpenPopover(backdrop)) {
      // A late backdrop would cover an open popup. Reopen the popup above it and preserve focus.
      if (popup && isOpenPopover(popup)) {
        const active = getDeepActiveElement();

        if (active instanceof HTMLElement && containsComposed(popup, active)) restoreFocus = active;

        tryHidePopover(popup);
      }

      showInTopLayer(backdrop);
    }

    if (!popup) return;

    removeToggle ??= listen(popup, 'toggle', handlePopupToggle);

    if (isOpenPopover(popup)) return;

    showInTopLayer(popup);

    // A cancelled beforetoggle leaves the popup hidden without firing a closing toggle.
    if (!isOpenPopover(popup)) return applyClose();

    // A nested menu can open before the dialog or stay open while a late backdrop mounts.
    forEachOpenPopover(popup, (child) => {
      if (child.popover !== 'manual') return;

      tryHidePopover(child);
      tryShowPopover(child);
    });
    restoreFocus?.focus();
  }

  function hideTopLayer(): void {
    if (canOpenInTopLayer(popupElement)) tryHidePopover(popupElement);

    if (canOpenInTopLayer(backdropElement)) tryHidePopover(backdropElement);
  }

  // React can detach and reattach refs in one commit. Reopening the same part would cover nested menus.
  function hideReplaced(el: HTMLElement | null): void {
    if (!canOpenInTopLayer(el)) return;

    queueMicrotask(() => {
      if (el !== popupElement && el !== backdropElement && isOpenPopover(el)) tryHidePopover(el);
    });
  }

  // Something outside the dialog hid the popup, so close rather than stay open with nothing on screen. `toggle` fires
  // a task later, so skip it when the dialog has since closed, left the top layer, or shown the popup again.
  function handlePopupToggle(event: ToggleEvent): void {
    if (event.newState !== 'closed' || !state.current.active || !modality.current.documentModal) return;

    if (!popupElement || event.target !== popupElement || isOpenPopover(popupElement)) return;

    applyClose();
  }

  layer.signal.addEventListener('abort', () => {
    cancelAnimationFrame(focusFrame);
    focusFrame = 0;
    restoreBackground();
    hideTopLayer();
    removeToggle?.();
    removeToggle = null;
    popupElement = null;
    backdropElement = null;
    triggerElement = null;
    previousFocus = null;
    requestedInteractionRoot = null;
    activeInteractionRoot = null;
  });

  return {
    input: state,
    modality,
    triggerProps: {
      onClick() {
        applyOpen();
      },
    },
    open: applyOpen,
    close: applyClose,
    setTriggerElement,
    setPopupElement,
    setBackdropElement,
    setInteractionRoot,
    destroy: layer.destroy,
  };

  function isolateBackground(): void {
    if (!popupElement?.isConnected || isolatedElements.size > 0 || releaseInteractionLock) return;

    resolveInteractionRoot();

    walkAncestors(
      popupElement,
      (current) => {
        if (current === activeInteractionRoot || current === popupElement?.ownerDocument.body) return true;

        if (current.assignedSlot) {
          for (const sibling of current.assignedSlot.assignedElements({ flatten: true })) {
            if (sibling !== current && sibling instanceof HTMLElement) makeInert(sibling);
          }

          return undefined;
        }

        const parent = current.parentElement;

        if (parent) {
          for (const sibling of parent.children) {
            if (sibling !== current && sibling instanceof HTMLElement) makeInert(sibling);
          }

          return undefined;
        }

        const root = current.getRootNode();
        if (!(root instanceof ShadowRoot)) return undefined;

        for (const sibling of root.children) {
          if (sibling !== current && sibling instanceof HTMLElement) makeInert(sibling);
        }

        return undefined;
      },
      { composed: true }
    );

    if (activeInteractionRoot) releaseInteractionLock = lockInteractions(activeInteractionRoot);
  }

  function makeInert(element: HTMLElement): void {
    isolatedElements.set(element, element.hasAttribute('inert'));
    element.setAttribute('inert', '');
  }

  function restoreBackground(): void {
    for (const [element, wasInert] of isolatedElements) {
      if (!wasInert) element.removeAttribute('inert');
    }

    isolatedElements.clear();
    releaseInteractionLock?.();
    releaseInteractionLock = null;
  }

  function resolveInteractionRoot(): void {
    activeInteractionRoot =
      requestedInteractionRoot && popupElement && containsComposed(requestedInteractionRoot, popupElement)
        ? requestedInteractionRoot
        : null;

    modality.patch({ documentModal: !activeInteractionRoot });
  }

  function shouldHandleScopedEvent(event: Event): boolean {
    if (!activeInteractionRoot) return true;

    const target = event.target instanceof Element ? event.target : getDeepActiveElement();

    return target instanceof Element && containsComposed(activeInteractionRoot, target);
  }
}

function canOpenInTopLayer(el: HTMLElement | null): el is HTMLElement {
  return Boolean(el?.isConnected && el.hasAttribute('popover') && isFunction(el.showPopover));
}

function showInTopLayer(el: HTMLElement): void {
  const root = el.getRootNode();

  ensureGlobalStyle(TOP_LAYER_STYLE_ID, TOP_LAYER_CSS, {
    root: isShadowRoot(root) ? root : el.ownerDocument,
    prepend: true,
  });
  tryShowPopover(el);
}
