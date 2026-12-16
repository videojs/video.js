import { safeDefine } from '../../registration/safe-define';
import { FeedbackParamsElement } from '../../ui/feedback-params/element';

safeDefine(FeedbackParamsElement);

declare global {
  interface HTMLElementTagNameMap {
    [FeedbackParamsElement.tagName]: FeedbackParamsElement;
  }
}
