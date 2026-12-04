import { safeDefine } from '../../registration/safe-define';
import { VideoJsVersionElement } from '../../ui/videojs-version/element';

safeDefine(VideoJsVersionElement);

declare global {
  interface HTMLElementTagNameMap {
    [VideoJsVersionElement.tagName]: VideoJsVersionElement;
  }
}
