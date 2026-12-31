import { safeDefine } from '../../registration/safe-define';
import { StatsGraphElement } from '../../ui/stats/graph';

safeDefine(StatsGraphElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsGraphElement.tagName]: StatsGraphElement;
  }
}
