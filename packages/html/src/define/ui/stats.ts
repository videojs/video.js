import { safeDefine } from '../../registration/safe-define';
import { StatsElement } from '../../ui/stats/element';

safeDefine(StatsElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsElement.tagName]: StatsElement;
  }
}
