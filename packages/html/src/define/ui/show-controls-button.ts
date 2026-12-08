import { safeDefine } from '../../registration/safe-define';
import { ShowControlsButtonElement } from '../../ui/show-controls-button/element';

safeDefine(ShowControlsButtonElement);

declare global {
  interface HTMLElementTagNameMap {
    [ShowControlsButtonElement.tagName]: ShowControlsButtonElement;
  }
}
