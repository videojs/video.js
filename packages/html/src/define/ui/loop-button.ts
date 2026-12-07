import { safeDefine } from '../../registration/safe-define';
import { LoopButtonElement } from '../../ui/loop-button/element';

safeDefine(LoopButtonElement);

declare global {
  interface HTMLElementTagNameMap {
    [LoopButtonElement.tagName]: LoopButtonElement;
  }
}
