import { safeDefine } from '../../registration/safe-define';
import { FeedbackButtonElement } from '../../ui/feedback-button/element';

safeDefine(FeedbackButtonElement);

declare global {
  interface HTMLElementTagNameMap {
    [FeedbackButtonElement.tagName]: FeedbackButtonElement;
  }
}
