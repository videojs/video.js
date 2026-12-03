import { safeDefine } from '../../registration/safe-define';
import { MenuLinkItemElement } from '../../ui/menu/link-item';

safeDefine(MenuLinkItemElement);

declare global {
  interface HTMLElementTagNameMap {
    [MenuLinkItemElement.tagName]: MenuLinkItemElement;
  }
}
