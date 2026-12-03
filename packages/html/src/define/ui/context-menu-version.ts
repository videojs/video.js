import { safeDefine } from '../../registration/safe-define';
import { ContextMenuVersionElement } from '../../ui/context-menu/version';

safeDefine(ContextMenuVersionElement);

declare global {
  interface HTMLElementTagNameMap {
    [ContextMenuVersionElement.tagName]: ContextMenuVersionElement;
  }
}
