import { safeDefine } from '../../registration/safe-define';
import { StatsPanelElement } from '../../ui/stats-panel/element';

safeDefine(StatsPanelElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsPanelElement.tagName]: StatsPanelElement;
  }
}
