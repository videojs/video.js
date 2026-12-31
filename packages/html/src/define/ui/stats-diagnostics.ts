import { safeDefine } from '../../registration/safe-define';
import { StatsDiagnosticsElement } from '../../ui/stats/diagnostics';

safeDefine(StatsDiagnosticsElement);

declare global {
  interface HTMLElementTagNameMap {
    [StatsDiagnosticsElement.tagName]: StatsDiagnosticsElement;
  }
}
