import { safeDefine } from '../../registration/safe-define';
import { StatsValueElement } from '../../ui/stats/value';

safeDefine(StatsValueElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsValueElement.tagName]: StatsValueElement;
  }
}
