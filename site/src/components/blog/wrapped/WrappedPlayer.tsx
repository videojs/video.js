import { createPlayer, defineTextTrack, useCreateTextTrack } from '@videojs/react';
import { HyperFramesVideo } from '@videojs/react/media/hyperframes-video';
import { VideoSkin, videoFeatures } from '@videojs/react/video';
import type { CSSProperties } from 'react';

import { getChapterCues, WRAPPED_CARDS, WRAPPED_DURATION } from './cards';
import { adoptFonts, createWrappedTimeline } from './timeline';
import { WrappedComposition } from './WrappedComposition';

import '@videojs/react/video/skin.css';

const { Player } = createPlayer({ features: videoFeatures });

const chaptersTrack = defineTextTrack({ kind: 'chapters', label: 'Cards', language: 'en' });
const chapterCues = getChapterCues(WRAPPED_CARDS);

function Chapters() {
  useCreateTextTrack(chaptersTrack, { cues: chapterCues });

  return null;
}

function buildTimeline(root: HTMLElement) {
  adoptFonts(document, root.ownerDocument);
  // Astro hashes the Instrument Sans family name, so hand the composition the page's resolved stack.
  root.style.setProperty('--wrapped-sans', getComputedStyle(document.documentElement).getPropertyValue('--font-sans'));

  return createWrappedTimeline(root, WRAPPED_DURATION);
}

/** Video.js Wrapped 2026: an HTML composition, one chapter per card, played by the Default skin. */
export default function WrappedPlayer() {
  return (
    <Player>
      <Chapters />
      <VideoSkin
        className="aspect-video w-full"
        // SAFETY: a custom property is a valid inline style; React's CSSProperties type only lists standard ones.
        style={{ '--media-controls-before-start': 'visible' } as CSSProperties}
      >
        <HyperFramesVideo compositionId="wrapped-2026" timeline={buildTimeline} muted playsInline>
          <WrappedComposition />
        </HyperFramesVideo>
      </VideoSkin>
    </Player>
  );
}
