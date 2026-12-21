import '@videojs/html/media/dash-video';
import '@videojs/html/media/shaka-video';

// `?media=` picks the element under test. The test sets its source, so engine options are in place before loading.
const MEDIA_ELEMENTS = ['dash-video', 'shaka-video'];

const tag = new URLSearchParams(location.search).get('media') ?? '';
if (!MEDIA_ELEMENTS.includes(tag)) throw new Error(`Unknown media element: ${tag}`);

const media = document.createElement(tag);

for (const name of ['playsinline', 'muted', 'autoplay']) media.setAttribute(name, '');

document.body.append(media);
