import { safeDefine } from '../../registration/safe-define';
import { ContextMenuElement } from '../../ui/context-menu/element';

safeDefine(ContextMenuElement);

declare global {
  interface HTMLElementTagNameMap {
    [ContextMenuElement.tagName]: ContextMenuElement;
  }
}
