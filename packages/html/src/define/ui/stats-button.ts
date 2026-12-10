import { safeDefine } from '../../registration/safe-define';
import { StatsButtonElement } from '../../ui/stats-button/element';

safeDefine(StatsButtonElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsButtonElement.tagName]: StatsButtonElement;
  }
}
