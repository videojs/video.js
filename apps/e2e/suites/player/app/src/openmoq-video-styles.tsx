import '@videojs/html/media/openmoq-video';
import { OpenMoqVideo } from '@videojs/react/media/openmoq-video';
import type { CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

/**
 * Renders one `OpenMoqVideo` under page CSS shaped like Tailwind v4's: a layer order statement and the utilities in
 * `@layer utilities`. No relay: the test toggles `hidden` on the surfaces as the adapter does once a catalog is ready.
 * `?order=page-last` puts the page CSS after the component's hoisted `<style>`, any other value before it.
 */
export interface OpenMoqVideoStylesHarness {
  render(props: { className?: string; style?: CSSProperties }): void;
  /** An `<openmoq-video>` element in a frame, with `css` added to the page. */
  renderElement(css: string): void;
}

declare global {
  interface Window {
    openMoqVideoStyles: OpenMoqVideoStylesHarness;
  }
}

const PAGE_CSS = `
  @layer base, components, utilities;

  @layer utilities {
    .w-80 { width: 20rem; }
    .h-45 { height: 11.25rem; }
    .rounded-lg { border-radius: 0.5rem; }
    .object-cover { object-fit: cover; }
    .object-top { object-position: top; }
    .block { display: block; }
    .\\!block { display: block !important; }
  }

  .important-block { display: block !important; }
  .frame { width: 400px; height: 225px; }
`;

const pageStyle = document.createElement('style');

pageStyle.textContent = PAGE_CSS;

const pageLast = new URLSearchParams(location.search).get('order') === 'page-last';
const frame = document.getElementById('root')!;
const root = createRoot(frame);

frame.className = 'frame';

window.openMoqVideoStyles = {
  render(props) {
    flushSync(() => root.render(<OpenMoqVideo {...props} />));

    const componentStyle = document.querySelector('style[data-href="videojs-openmoq-video"]')!;

    if (pageLast) componentStyle.after(pageStyle);
    else componentStyle.before(pageStyle);
  },
  renderElement(css) {
    const style = document.createElement('style');

    style.textContent = css;
    document.head.append(style);
    frame.append(document.createElement('openmoq-video'));
  },
};
