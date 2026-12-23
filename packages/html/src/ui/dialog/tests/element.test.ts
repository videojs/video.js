import { ContextProvider } from '@videojs/element/context';
import { flush } from '@videojs/store';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { containerContext } from '../../../player/context';
import { UIElement } from '../../ui-element';
import { DialogBackdropElement } from '../backdrop';
import { DialogCloseElement } from '../close';
import { DialogElement } from '../element';
import { DialogPopupElement } from '../popup';
import { DialogTitleElement } from '../title';

let tagCounter = 0;

function defineTag(Base: abstract new () => HTMLElement): string {
  const tag = `test-dialog-${tagCounter++}`;

  customElements.define(tag, class extends (Base as unknown as typeof HTMLElement) {});
  return tag;
}

function createElement<Element extends HTMLElement>(Base: abstract new () => Element): Element {
  return document.createElement(defineTag(Base)) as Element;
}

class TestContainerProviderElement extends UIElement {
  readonly provider = new ContextProvider(this, {
    context: containerContext,
    initialValue: {
      container: this,
      registerContainer: () => () => {},
    },
  });
}

async function renderInContainer() {
  const container = createElement(TestContainerProviderElement);
  const dialog = createElement(DialogElement);
  const backdrop = createElement(DialogBackdropElement);
  const popup = createElement(DialogPopupElement);

  dialog.open = true;
  dialog.append(backdrop, popup);
  container.append(dialog);
  document.body.append(container);
  await dialog.updateComplete;

  return { backdrop, popup };
}

const TEMPLATE_CONTENT = '<video data-testid="media"></video><button data-testid="action">Action</button>';

function reportsClose(event: Event): boolean {
  // SAFETY: `media-dialog` dispatches `open-change-complete` with an `{ open }` detail.
  return !(event as CustomEvent<{ open: boolean }>).detail.open;
}

async function renderWithTemplate({ open = false, defaultOpen = false, content = TEMPLATE_CONTENT } = {}) {
  const trigger = document.createElement('button');
  const dialog = createElement(DialogElement);
  const popup = createElement(DialogPopupElement);
  const title = document.createElement('h2');
  const template = document.createElement('template');
  const close = document.createElement('button');

  template.innerHTML = content;
  popup.append(title, template, close);
  dialog.append(popup);
  dialog.open = open;
  dialog.toggleAttribute('default-open', defaultOpen);
  document.body.append(trigger, dialog);
  await dialog.updateComplete;
  await popup.updateComplete;
  flush();

  const rendered = (testId: string) => popup.querySelectorAll(`[data-testid="${testId}"]`);

  return { trigger, dialog, popup, title, template, close, rendered };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('DialogElement', () => {
  it('uses modal dialog semantics', async () => {
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);

    dialog.open = true;
    dialog.append(popup);
    document.body.append(dialog);
    await dialog.updateComplete;
    await popup.updateComplete;

    expect(dialog.hasAttribute('role')).toBe(false);
    expect(popup.getAttribute('role')).toBe('dialog');
    expect(popup.getAttribute('aria-modal')).toBe('true');
    expect(popup.tabIndex).toBe(-1);
    expect(dialog.hasAttribute('data-open')).toBe(true);
    expect(popup.getAttribute('data-scope')).toBe('document');
  });

  it('opens a document-modal dialog in the top layer', async () => {
    const dialog = createElement(DialogElement);
    const backdrop = createElement(DialogBackdropElement);
    const popup = createElement(DialogPopupElement);

    dialog.append(backdrop, popup);
    document.body.append(dialog);
    await dialog.updateComplete;

    await vi.waitFor(() => {
      expect(backdrop.getAttribute('popover')).toBe('manual');
      expect(popup.getAttribute('popover')).toBe('manual');
    });
  });

  it('connects parts defined before the dialog', async () => {
    const popup = createElement(DialogPopupElement);
    const dialogTag = `test-dialog-${tagCounter++}`;

    document.body.append(document.createElement(dialogTag));
    document.body.lastElementChild!.append(popup);
    customElements.define(dialogTag, class extends DialogElement {});

    // happy-dom upgrades into a new instance, so reach the dialog through its child.
    const dialog = popup.parentElement as DialogElement;

    dialog.open = true;
    await dialog.updateComplete;

    await vi.waitFor(() => {
      expect(popup.getAttribute('role')).toBe('dialog');
      expect(popup.hasAttribute('data-open')).toBe(true);
    });
  });

  it('confines a dialog to its player', async () => {
    const { backdrop, popup } = await renderInContainer();

    await vi.waitFor(() => {
      expect(popup.hasAttribute('aria-modal')).toBe(false);
      expect(popup.getAttribute('data-scope')).toBe('player');
      expect(backdrop.getAttribute('data-scope')).toBe('player');
      expect(popup.hasAttribute('popover')).toBe(false);
      expect(backdrop.hasAttribute('popover')).toBe(false);
    });
  });

  it('confines a dialog to a player defined after it', async () => {
    const containerTag = `test-dialog-${tagCounter++}`;
    const container = document.createElement(containerTag);
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);

    dialog.open = true;
    dialog.append(popup);
    container.append(dialog);
    document.body.append(container);
    await dialog.updateComplete;
    customElements.define(containerTag, class extends TestContainerProviderElement {});

    await vi.waitFor(() => {
      expect(popup.getAttribute('data-scope')).toBe('player');
      expect(popup.hasAttribute('aria-modal')).toBe(false);
    });
  });

  it('opens from an adjacent trigger', async () => {
    const trigger = document.createElement('button');
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);

    dialog.append(popup);
    document.body.append(trigger, dialog);
    await dialog.updateComplete;
    flush();

    trigger.click();
    await dialog.updateComplete;

    expect(dialog.open).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id);
  });

  it('closes only from the explicit close part', async () => {
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);
    const playerControl = document.createElement('button');
    const close = createElement(DialogCloseElement);

    popup.append(playerControl, close);
    dialog.append(popup);
    dialog.open = true;
    document.body.append(dialog);
    await dialog.updateComplete;
    await close.updateComplete;
    flush();

    playerControl.click();
    expect(dialog.open).toBe(true);

    close.click();
    expect(dialog.open).toBe(false);
  });

  it('removes data-open attribute after close transition completes', async () => {
    const el = createElement(DialogElement);

    el.open = true;

    document.body.appendChild(el);
    await el.updateComplete;
    expect(el.hasAttribute('data-open')).toBe(true);

    el.open = false;
    await el.updateComplete;

    expect(el.hasAttribute('data-open')).toBe(true);
    expect(el.hasAttribute('data-ending-style')).toBe(true);
    await vi.waitFor(() => {
      expect(el.hasAttribute('data-open')).toBe(false);
    });
  });

  it('dispatches open-change event on close', async () => {
    const el = createElement(DialogElement);

    el.open = true;

    document.body.appendChild(el);
    await el.updateComplete;
    flush();

    const spy = vi.fn();

    el.addEventListener('open-change', spy);

    // Escape triggers dismiss layer → onOpenChange(false) → open-change event.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(el.open).toBe(false);
    expect(spy).toHaveBeenCalledOnce();
    expect((spy.mock.calls[0]![0] as CustomEvent).detail).toEqual({ open: false });
  });

  it('cleans up on disconnect', async () => {
    const el = createElement(DialogElement);

    el.open = true;

    document.body.appendChild(el);
    await el.updateComplete;
    flush();

    document.body.removeChild(el);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    // Dialog was destroyed on disconnect, so open should still be true.
    expect(el.open).toBe(true);
  });

  it('dispatches lifecycle events', async () => {
    const dialog = createElement(DialogElement);

    document.body.append(dialog);
    await dialog.updateComplete;

    const onOpenChange = vi.fn();

    dialog.addEventListener('open-change', onOpenChange);
    dialog.open = true;
    await dialog.updateComplete;

    expect(onOpenChange).toHaveBeenCalledOnce();
    expect((onOpenChange.mock.calls[0]![0] as CustomEvent).detail).toEqual({ open: true });
  });
});

describe('DialogBackdropElement', () => {
  it('is presentational and receives dialog state attributes', async () => {
    const dialog = createElement(DialogElement);
    const backdrop = createElement(DialogBackdropElement);

    dialog.open = true;
    dialog.append(backdrop);
    document.body.append(dialog);
    await dialog.updateComplete;

    await vi.waitFor(() => {
      expect(backdrop.getAttribute('role')).toBe('presentation');
      expect(backdrop.getAttribute('aria-hidden')).toBe('true');
      expect(backdrop.hasAttribute('data-open')).toBe(true);
    });
  });
});

describe('DialogPopupElement', () => {
  it('renders template contents in place before open-change fires', async () => {
    const { dialog, title, template, close, rendered } = await renderWithTemplate();

    expect(rendered('media')).toHaveLength(0);

    const mediaOnOpenChange = vi.fn();

    dialog.addEventListener('open-change', () => mediaOnOpenChange(rendered('media').length));
    dialog.open = true;
    await dialog.updateComplete;

    expect(mediaOnOpenChange).toHaveBeenCalledWith(1);

    const media = rendered('media')[0]!;

    expect(title.nextElementSibling).toBe(template);
    expect(template.nextElementSibling).toBe(media);
    expect(media.nextElementSibling).toBe(rendered('action')[0]);
    expect(rendered('action')[0]!.nextElementSibling).toBe(close);
  });

  it('removes template contents after open-change-complete reports the close', async () => {
    const { dialog, popup, title, template, close, rendered } = await renderWithTemplate({ open: true });
    const mediaOnComplete = vi.fn();

    dialog.addEventListener('open-change-complete', (event) => {
      if (reportsClose(event)) mediaOnComplete(rendered('media').length);
    });

    dialog.open = false;
    await dialog.updateComplete;

    expect(rendered('media')).toHaveLength(1);

    await vi.waitFor(() => expect(mediaOnComplete).toHaveBeenCalledWith(1));

    expect(rendered('media')).toHaveLength(0);
    expect(rendered('action')).toHaveLength(0);
    expect([...popup.children]).toEqual([title, template, close]);
  });

  it('keeps the same contents without duplicates when reopened during the close transition', async () => {
    const { trigger, dialog, rendered } = await renderWithTemplate({ open: true });
    const media = rendered('media')[0];

    dialog.open = false;
    await dialog.updateComplete;

    expect(dialog.hasAttribute('data-ending-style')).toBe(true);

    trigger.click();
    await dialog.updateComplete;

    expect(dialog.open).toBe(true);

    // Outlast the interrupted close so a stale completion would have removed the contents by now.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await vi.waitFor(() => expect(dialog.hasAttribute('data-ending-style')).toBe(false));

    expect(rendered('media')).toHaveLength(1);
    expect(rendered('action')).toHaveLength(1);
    expect(rendered('media')[0]).toBe(media);
  });

  it('keeps the contents when an open-change-complete listener reopens the dialog', async () => {
    const { trigger, dialog, rendered } = await renderWithTemplate({ open: true });
    const media = rendered('media')[0];
    const reopenOnClose = vi.fn(() => trigger.click());

    dialog.addEventListener('open-change-complete', (event) => {
      if (reportsClose(event)) reopenOnClose();
    });

    dialog.open = false;
    await vi.waitFor(() => expect(reopenOnClose).toHaveBeenCalledOnce());

    expect(dialog.open).toBe(true);
    expect(rendered('media')).toHaveLength(1);
    expect(rendered('media')[0]).toBe(media);
  });

  it('removes the contents when the dialog moves during the close transition', async () => {
    const { dialog, rendered } = await renderWithTemplate({ open: true });
    const media = rendered('media')[0];
    const host = document.createElement('div');

    document.body.append(host);
    dialog.open = false;
    await dialog.updateComplete;

    expect(dialog.hasAttribute('data-ending-style')).toBe(true);

    host.append(dialog);
    await vi.waitFor(() => expect(rendered('media')).toHaveLength(0));

    dialog.open = true;
    await dialog.updateComplete;

    expect(rendered('media')).toHaveLength(1);
    expect(rendered('media')[0]).not.toBe(media);
  });

  it('keeps the contents when an open dialog moves', async () => {
    const { dialog, popup, rendered } = await renderWithTemplate({ open: true });
    const media = rendered('media')[0];
    const host = document.createElement('div');

    document.body.append(host);
    host.append(dialog);
    await dialog.updateComplete;
    await popup.updateComplete;

    // Let the popup register with the reconnected dialog before checking what it kept.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    expect(dialog.open).toBe(true);
    expect(rendered('media')).toHaveLength(1);
    expect(rendered('media')[0]).toBe(media);
  });

  it('renders fresh contents on each open', async () => {
    const { dialog, rendered } = await renderWithTemplate({ open: true });
    const firstMedia = rendered('media')[0];

    dialog.open = false;
    await vi.waitFor(() => expect(rendered('media')).toHaveLength(0));

    dialog.open = true;
    await dialog.updateComplete;

    expect(rendered('media')).toHaveLength(1);
    expect(rendered('media')[0]).not.toBe(firstMedia);
  });

  it.each([
    ['open', { open: true }],
    ['default-open', { defaultOpen: true }],
  ])('renders template contents for a dialog that starts with %s', async (_, options) => {
    const { rendered } = await renderWithTemplate(options);

    await vi.waitFor(() => {
      expect(rendered('media')).toHaveLength(1);
      expect(rendered('action')).toHaveLength(1);
    });
  });

  it('connects dialog parts rendered from the template', async () => {
    const titleTag = defineTag(DialogTitleElement);
    const closeTag = defineTag(DialogCloseElement);
    const { dialog, popup } = await renderWithTemplate({
      content: `<${titleTag}>Video title</${titleTag}><${closeTag}>Close</${closeTag}>`,
    });

    dialog.open = true;
    await dialog.updateComplete;

    const title = popup.querySelector(titleTag)!;
    const close = popup.querySelector<HTMLElement>(closeTag)!;

    await vi.waitFor(() => {
      expect(title.id).not.toBe('');
      expect(popup.getAttribute('aria-labelledby')).toBe(title.id);
    });

    close.click();

    expect(dialog.open).toBe(false);
  });

  it('leaves popup contents in place without a template', async () => {
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);
    const media = document.createElement('video');
    const action = document.createElement('button');
    const onComplete = vi.fn();

    popup.append(media, action);
    dialog.append(popup);
    dialog.open = true;
    document.body.append(dialog);
    await dialog.updateComplete;
    await popup.updateComplete;
    dialog.addEventListener('open-change-complete', onComplete);

    dialog.open = false;
    await vi.waitFor(() =>
      expect(onComplete).toHaveBeenLastCalledWith(expect.objectContaining({ detail: { open: false } }))
    );

    expect([...popup.children]).toEqual([media, action]);

    dialog.open = true;
    await dialog.updateComplete;

    expect([...popup.children]).toEqual([media, action]);
  });

  it('moves initial focus into the rendered contents', async () => {
    const { dialog, rendered } = await renderWithTemplate();

    dialog.open = true;
    await dialog.updateComplete;

    await vi.waitFor(() => expect(document.activeElement).toBe(rendered('action')[0]));
  });

  it('ignores templates nested below the popup', async () => {
    const dialog = createElement(DialogElement);
    const popup = createElement(DialogPopupElement);
    const wrapper = document.createElement('div');
    const nested = document.createElement('template');

    nested.innerHTML = '<video></video>';
    wrapper.append(nested);
    popup.append(wrapper);
    dialog.append(popup);
    document.body.append(dialog);
    await dialog.updateComplete;
    await popup.updateComplete;

    dialog.open = true;
    await dialog.updateComplete;

    expect(popup.querySelector('video')).toBeNull();
    expect([...wrapper.children]).toEqual([nested]);
  });
});
