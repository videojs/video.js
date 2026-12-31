import { safeDefine } from '../../registration/safe-define';
import { StatsCopyElement } from '../../ui/stats/copy';

safeDefine(StatsCopyElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsCopyElement.tagName]: StatsCopyElement;
  }
}
