import { safeDefine } from '../../registration/safe-define';
import { ControlsButtonElement } from '../../ui/controls-button/element';

safeDefine(ControlsButtonElement);

declare global {
  interface HTMLElementTagNameMap {
    [ControlsButtonElement.tagName]: ControlsButtonElement;
  }
}
