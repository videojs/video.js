import { safeDefine } from '../../registration/safe-define';
import { StatsItemElement } from '../../ui/stats/item';

safeDefine(StatsItemElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsItemElement.tagName]: StatsItemElement;
  }
}
