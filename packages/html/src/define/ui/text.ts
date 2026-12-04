import { safeDefine } from '../../registration/safe-define';
import { TextElement } from '../../ui/text/element';

safeDefine(TextElement);

declare global {
  interface HTMLElementTagNameMap {
    [TextElement.tagName]: TextElement;
  }
}
