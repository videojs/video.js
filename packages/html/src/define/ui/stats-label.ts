import { safeDefine } from '../../registration/safe-define';
import { StatsLabelElement } from '../../ui/stats/label';

safeDefine(StatsLabelElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsLabelElement.tagName]: StatsLabelElement;
  }
}
