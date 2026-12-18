import { afterEach, describe, expect, it } from 'vite-plus/test';

import { attachDocumentContextRoot, ContextConsumer, ContextEvent, ContextProvider, createContext } from '../context';
import { ReactiveElement } from '../reactive-element';

let tagCounter = 0;

function uniqueTag(base: string): string {
  return `${base}-${tagCounter++}`;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ContextConsumer', () => {
  it('receives a value from a provider defined after it connected', async () => {
    const context = createContext<string>(Symbol('test'));

    class ConsumerElement extends ReactiveElement {
      readonly consumer = new ContextConsumer(this, { context, subscribe: true });
    }

    class ProviderElement extends ReactiveElement {
      readonly provider = new ContextProvider(this, { context, initialValue: 'provided' });
    }

    const providerTag = uniqueTag('test-provider');
    const consumerTag = uniqueTag('test-consumer');

    customElements.define(consumerTag, ConsumerElement);

    const provider = document.createElement(providerTag);
    // SAFETY: The tag was registered with ConsumerElement immediately above.
    const consumer = document.createElement(consumerTag) as ConsumerElement;

    provider.append(consumer);
    document.body.append(provider);
    expect(consumer.consumer.value).toBeUndefined();

    customElements.define(providerTag, ProviderElement);
    expect(consumer.consumer.value).toBe('provided');
  });
});

describe('attachDocumentContextRoot', () => {
  it('delivers a one-shot request when its provider is defined later', () => {
    const context = createContext<string>(Symbol('one-shot-test'));

    class ConsumerElement extends HTMLElement {
      value: string | undefined;

      connectedCallback() {
        attachDocumentContextRoot(this.ownerDocument);
        this.dispatchEvent(
          new ContextEvent(context, this, (value) => {
            this.value = value;
          })
        );
      }
    }

    class ProviderElement extends ReactiveElement {
      readonly provider = new ContextProvider(this, { context, initialValue: 'provided' });
    }

    const providerTag = uniqueTag('test-provider');
    const consumerTag = uniqueTag('test-one-shot-consumer');

    customElements.define(consumerTag, ConsumerElement);

    const provider = document.createElement(providerTag);
    // SAFETY: The tag was registered with ConsumerElement immediately above.
    const consumer = document.createElement(consumerTag) as ConsumerElement;

    provider.append(consumer);
    document.body.append(provider);
    expect(consumer.value).toBeUndefined();

    customElements.define(providerTag, ProviderElement);
    expect(consumer.value).toBe('provided');
  });

  it('replays only the latest one-shot request for a reconnected element', () => {
    const context = createContext<string>(Symbol('one-shot-dedupe-test'));

    class ConsumerElement extends HTMLElement {
      values: string[] = [];

      connectedCallback() {
        attachDocumentContextRoot(this.ownerDocument);
        this.dispatchEvent(
          new ContextEvent(context, this, (value) => {
            this.values.push(value);
          })
        );
      }
    }

    class ProviderElement extends ReactiveElement {
      readonly provider = new ContextProvider(this, { context, initialValue: 'provided' });
    }

    const providerTag = uniqueTag('test-provider');
    const consumerTag = uniqueTag('test-reconnected-one-shot-consumer');

    customElements.define(consumerTag, ConsumerElement);

    const provider = document.createElement(providerTag);
    // SAFETY: The tag was registered with ConsumerElement immediately above.
    const consumer = document.createElement(consumerTag) as ConsumerElement;

    provider.append(consumer);
    document.body.append(provider);
    consumer.remove();
    provider.append(consumer);

    customElements.define(providerTag, ProviderElement);
    expect(consumer.values).toEqual(['provided']);
  });
});
