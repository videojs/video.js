import { safeDefine } from '../../registration/safe-define';
import { MenuActionItemElement } from '../../ui/menu/action-item';

safeDefine(MenuActionItemElement);

declare global {
  interface HTMLElementTagNameMap {
    [MenuActionItemElement.tagName]: MenuActionItemElement;
  }
}
