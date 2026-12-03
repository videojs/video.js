import { safeDefine } from '../../registration/safe-define';
import { ContextMenuActionItemElement } from '../../ui/context-menu/action-item';

safeDefine(ContextMenuActionItemElement);

declare global {
  interface HTMLElementTagNameMap {
    [ContextMenuActionItemElement.tagName]: ContextMenuActionItemElement;
  }
}
