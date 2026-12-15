import { AudioSkin, audioFeatures } from '@videojs/react/audio';
import { BackgroundVideoSkin } from '@videojs/react/background';
import { CheckIcon, ChevronIcon } from '@videojs/react/icons';
import { LiveVideoSkin, liveVideoFeatures } from '@videojs/react/live-video';
import { HlsJsVideo } from '@videojs/react/media/hlsjs-video';
import { CompatVideoSkin, NeutralVideoSkin, ScaffoldVideoSkin, VideoSkin } from '@videojs/react/video';
import clsx from 'clsx';
import { type ComponentType, type CSSProperties, useEffect, useId, useRef, useState } from 'react';

import HandTapIcon from '@/assets/icons/hand-tap.svg?react';
import { Callout, type CalloutSide, CalloutTitle, calloutPoint } from '@/components/Callout';
import { createSharedMediaPlayer } from '@/components/skins/sharedMediaPlayer';
import { VJS10_DEMO_VIDEO } from '@/consts';

import '@videojs/react/video/skin.css';
import '@videojs/react/video/neutral-skin.css';
import '@videojs/react/video/compat-skin.css';
import '@videojs/react/video/scaffold-skin.css';
import '@videojs/react/background/skin.css';
import '@videojs/react/live-video/skin.css';
import '@videojs/react/audio/skin.css';

const isHidden = (container: HTMLElement) => container.closest('[inert]') !== null;

/** Players for each preset in the hero, all driving the one shared video. */
const videoPlayer = createSharedMediaPlayer({ stage: '.story-frame', isHidden });
const livePlayer = createSharedMediaPlayer({ stage: '.story-frame', isHidden, features: liveVideoFeatures });
const audioPlayer = createSharedMediaPlayer({ stage: '.story-frame', isHidden, features: audioFeatures });

const { Player, SharedMedia } = videoPlayer;

interface Look extends ReturnType<typeof createSharedMediaPlayer> {
  name: string;
  kind: 'Skin' | 'Preset';
  note: string;
  Skin: ComponentType<{ className?: string }>;
  /** Sit the player in a placeholder app instead of over the video. */
  app?: boolean;
}

/*
 * The looks in swipe order. The presets that change how a player works, not just how it looks, come early, between the
 * Default skin it leads with and the other skins.
 */
const looks: Look[] = [
  { name: 'Default', kind: 'Skin', note: 'Distinctive, with a little personality', Skin: VideoSkin, ...videoPlayer },
  {
    name: 'Audio',
    kind: 'Preset',
    note: 'Podcasts and music in a compact bar',
    Skin: AudioSkin,
    app: true,
    ...audioPlayer,
  },
  {
    name: 'Background',
    kind: 'Preset',
    note: 'Ambient video with no controls',
    Skin: BackgroundVideoSkin,
    ...videoPlayer,
  },
  { name: 'Neutral', kind: 'Skin', note: 'Quiet enough to fit any design', Skin: NeutralVideoSkin, ...videoPlayer },
  { name: 'Live', kind: 'Preset', note: 'Live streams, with a jump back to live', Skin: LiveVideoSkin, ...livePlayer },
  { name: 'Compat', kind: 'Skin', note: 'Built for the widest browser support', Skin: CompatVideoSkin, ...videoPlayer },
  {
    name: 'Scaffold',
    kind: 'Skin',
    note: 'An unstyled start for your own design',
    Skin: ScaffoldVideoSkin,
    ...videoPlayer,
  },
];

/** How long each look rests before the next one scrolls in, until the reader takes over. */
const DWELL_MS = 5000;
/** The diffuse reflection only needs a new frame about twelve times a second. */
const LIGHT_INTERVAL_MS = 80;
/** How long controls stay up after a swipe settles. */
const SETTLE_MS = 700;
/*
 * The wipe settles like native scroll snapping: on release it predicts where the swipe's momentum would carry it, picks
 * the nearer of the two looks either side of where it is, never skipping one, and glides there starting at the swipe's
 * own speed and only ever slowing.
 */
/** How far into the next look, as a share of the stage, a release's momentum must carry it to land there. */
const LAND_AT = 0.2;
/** How fast, in looks per millisecond, a release must be moving to land on the next look however far it got. */
const FLICK_SPEED = 0.0006;
/** How far, in milliseconds of travel at release speed, a drag's momentum would carry it. */
const DRAG_COAST_MS = 200;
/** The shortest and longest a glide takes, and how long one look's glide from rest takes. */
const GLIDE_MIN_MS = 250;
const GLIDE_MAX_MS = 900;
const GLIDE_MS = 420;
/** How many wheel events in a row must decay steadily before a trackpad swipe counts as released into inertia. */
const MOMENTUM_RUN = 4;
/** The smallest wheel delta, in pixels, that can be part of a trackpad's inertia; slower movement is the fingers. */
const MOMENTUM_MIN = 3;
/** The time between wheel events assumed when their timestamps can't tell it. */
const FRAME_MS = 16;
/** Controls inside a look keep their own drags, such as scrubbing, rather than swiping the looks. */
const CONTROL_SELECTOR = 'button, input, a, [role="slider"], [role="menu"], .media-slider';
/** The quiet gap in wheel events that ends a trackpad swipe released with no inertia. */
const WHEEL_END_MS = 150;
/** How far a touch moves before it counts as a swipe or a scroll. */
const TOUCH_SLOP = 10;
/** How far the reader must scroll past the intro before the breakdown takes over from the swipeable looks. */
const EXPLODE_AT = 0.02;
/** How long the breakdown skin takes to fade in over the looks, matching `story-fade-in`. */
const RESET_MS = 300;

/** Layers lifted apart while the player tilts, from the back of the stack to the front. */
const layers = ['Media', 'Poster', 'Backdrop', 'Controls', 'Popups'];

type Phase = 'tilt' | 'menus' | 'prompt' | 'own';

interface CalloutSpec {
  /** Selector inside the player for the element the callout points at; the first match with a box wins. */
  target: string;
  phase: Phase;
  /** Where the callout sits relative to its target. */
  side: CalloutSide;
  name?: string;
  tag?: string;
  /** Live content in place of a tag: what a screen reader says about the focused item, or the keys moving focus. */
  live?: 'readout' | 'keys';
  /** A quoted line in place of a tag, such as what the reader asks their agent. */
  say?: string;
  /** What the agent does about it, revealed one line at a time as the story section's `--agent` runs from 0 to 1. */
  steps?: { verb: string; path: string }[];
}

/** The swipe's look names, beside the seam. */
const PAGE_NAME =
  'pointer-events-none absolute top-4 z-60 rounded-full bg-faded-black/60 px-2.5 py-1.25 font-display text-p5 tracking-wide whitespace-nowrap text-manila-light uppercase opacity-0 backdrop-blur-md transition-opacity duration-200';

/** A quoted line in a callout. */
const READOUT = { fontSize: '0.8125rem', lineHeight: 1.3 } satisfies CSSProperties;

/** Paths and tags in a callout. */
const CODE = 'font-mono text-p4 leading-tight max-lg:text-p5';

/** The control bar: one box on wide players, the compact layout's bottom row on narrow ones. */
const BAR = '.story-skin .video-controls-content, .story-skin .video-controls-primary';

const callouts: CalloutSpec[] = [
  { target: '[data-layer="0"]', phase: 'tilt', side: 'left', name: 'Media', tag: '<HlsJsVideo>' },
  { target: '[data-layer="1"]', phase: 'tilt', side: 'left', name: 'Poster', tag: '<Poster.Root>' },
  { target: '[data-layer="2"]', phase: 'tilt', side: 'left', name: 'Backdrop', tag: '<Controls.Backdrop>' },
  { target: '[data-layer="3"]', phase: 'tilt', side: 'left', name: 'Controls', tag: '<Controls.Root>' },
  { target: '[data-layer="4"]', phase: 'tilt', side: 'left', name: 'Popups', tag: '<Menu.Popup>' },
  { target: '.story-menu', phase: 'menus', side: 'top', name: 'Keyboard', live: 'keys' },
  { target: '.story-menu .story-focus', phase: 'menus', side: 'left', name: 'Screen reader', live: 'readout' },
  {
    target: BAR,
    phase: 'prompt',
    side: 'top',
    name: 'Your agent',
    say: 'Restyle the controls to match our design system',
    steps: [
      { verb: 'Read', path: '.agents/skills/videojs/SKILL.md' },
      { verb: 'Read', path: '@videojs/react/docs/llms.txt' },
      { verb: 'Edit', path: 'components/videojs/video/skin.tsx' },
    ],
  },
  {
    target: BAR,
    phase: 'own',
    side: 'bottom',
    name: 'Your source',
    tag: 'components/videojs/video/skin.tsx',
  },
];

const rates = [0.5, 1, 1.5, 2];
const currentRate = 1;

/** The speed items keyboard focus walks through while the menus are open, down to the end and back. */
const FOCUS_PATH = [1, 2, 3, 2, 1, 0];
/** How long focus rests on each speed item. */
const FOCUS_MS = 1100;

interface MenuFocus {
  index: number;
  /** The arrow key that moved focus here, if one did. */
  key?: 'up' | 'down';
}

/** What a screen reader announces for a speed item. */
function readout(index: number) {
  const rate = rates[index]!;

  return `${rate}×, radio menu item, ${rate === currentRate ? 'checked' : 'not checked'}, ${index + 1} of ${rates.length}`;
}

/** Each popup copy and the control it opens from. */
const popupTriggers = [
  ['.media-mute-button', '.story-volume'],
  ['.media-settings-menu-trigger', '.story-menu'],
] as const;
/** The space the skin keeps between a popup and the player's edges, and between a popup and its trigger. */
const POPUP_EDGE = 12;

/**
 * Popups render in the browser's top layer, which 3D transforms cannot reach, so the breakdown draws still copies of
 * the Default skin's volume popover and speed submenu. They repeat the markup the skin renders, so the skin's own
 * styles apply, and script places each over its trigger as the live popups would be.
 */
function PopupCopies({ focus }: { focus: number }) {
  return (
    <div
      className="story-popups pointer-events-none absolute inset-0 z-40 rounded-(--story-radius) outline -outline-offset-1 outline-(--bp-line) outline-dashed in-data-own:[corner-shape:squircle]"
      aria-hidden="true"
      // On their own layer above the controls; on narrow players the skin raises its corner controls to 30.
      style={{ transform: 'translateZ(calc(var(--tilt) * var(--layer-gap) * 4))' }}
    >
      <div
        className="media-popup media-popup-safe-area media-popup-surface media-volume-popover story-volume"
        data-open=""
        data-side="top"
        data-align="center"
      >
        <div
          className="media-slider media-volume-slider"
          data-orientation="vertical"
          // SAFETY: React's CSSProperties omits CSS custom properties; the skin reads the fill as a percentage.
          style={{ '--media-slider-fill': '70%', '--media-slider-pointer': '70%' } as CSSProperties}
        >
          <div className="media-slider-track" data-orientation="vertical">
            <div className="media-slider-fill" data-orientation="vertical" />
          </div>
          <div className="media-slider-thumb media-volume-slider-thumb" data-orientation="vertical" />
        </div>
      </div>

      <div
        className="media-popup media-popup-surface media-menu-popup story-menu"
        data-open=""
        data-side="top"
        data-align="center"
      >
        <div className="media-menu-content" data-open="" data-submenu="">
          <div className="media-menu-back-item" role="menuitem">
            <ChevronIcon className="media-menu-back-chevron" />
            <span>Speed</span>
          </div>
          <div className="media-menu-separator" role="separator" />
          <div className="media-menu-radio-group" role="group">
            {rates.map((rate, index) => (
              <div
                key={rate}
                className={clsx('media-menu-radio-item', index === focus && 'story-focus')}
                role="menuitemradio"
                aria-checked={rate === currentRate}
                data-highlighted={index === focus ? '' : undefined}
              >
                <span>{rate}×</span>
                <span className="media-menu-item-indicator">
                  <CheckIcon className="media-menu-radio-item-icon" />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** An element's layout offset within one of its positioned ancestors, ignoring transforms. */
function offsetWithin(element: HTMLElement, ancestor: HTMLElement) {
  let left = 0;
  let top = 0;

  for (let node: HTMLElement | null = element; node && node !== ancestor;) {
    left += node.offsetLeft;
    top += node.offsetTop;
    // SAFETY: offsetParent is always an HTMLElement for elements inside the skin.
    node = node.offsetParent as HTMLElement | null;
  }

  return { left, top };
}

/** Put each popup copy above its trigger, inside the player's edges, as the live popups are anchored. */
function placePopups(root: HTMLElement) {
  const skin = root.querySelector<HTMLElement>('.story-skin');
  if (!skin) return;

  for (const [triggerSelector, popupSelector] of popupTriggers) {
    const trigger = skin.querySelector<HTMLElement>(`.video-controls-content ${triggerSelector}`);
    const popup = skin.querySelector<HTMLElement>(`.story-popups ${popupSelector}`);
    if (!trigger || !popup) continue;

    const offset = offsetWithin(trigger, skin);
    const center = offset.left + trigger.offsetWidth / 2;
    const half = popup.offsetWidth / 2;

    popup.style.left = `${Math.min(Math.max(center, POPUP_EDGE + half), skin.offsetWidth - POPUP_EDGE - half)}px`;
    popup.style.setProperty('--popup-bottom', `${skin.offsetHeight - offset.top}px`);
    popup.style.setProperty('--media-menu-available-height', `${offset.top - POPUP_EDGE * 2}px`);
  }
}

/** A skeleton line of text in the placeholder app: a fixed width, or `grow` to fill its row; titles are taller. */
function AppLine({
  width = 'w-3/4',
  grow = false,
  title = false,
}: {
  width?: string;
  grow?: boolean;
  title?: boolean;
}) {
  return (
    <span
      className={clsx(
        'block rounded-full',
        grow ? 'flex-1' : ['flex-none', width],
        title ? 'h-4 bg-(--app-block-strong)' : 'h-2 bg-(--app-block)'
      )}
    />
  );
}

/**
 * A placeholder music app, drawn as solid skeleton blocks over the video, for the audio player to dock in like a
 * now-playing bar. Narrow players have no room for the sidebar or the track list.
 */
function AppSkeleton() {
  return (
    <div
      className="absolute inset-0 grid grid-cols-(--app-cols) pb-22 @max-[40rem]:grid-cols-1 @max-[40rem]:pb-18"
      aria-hidden="true"
      // SAFETY: React's CSSProperties omits CSS custom properties; the classes read them as colours and track sizes.
      style={
        {
          '--app-cols': '22% 1fr',
          '--app-panel': '#1f1f23',
          '--app-block': '#2a2a30',
          '--app-block-strong': '#34343b',
          gap: '4%',
          paddingInline: '4%',
          paddingTop: '4%',
          borderRadius: 'inherit',
          background: '#18181b',
        } as CSSProperties
      }
    >
      <div className="flex flex-col gap-3 rounded-[0.75rem] bg-(--app-panel) p-4 @max-[40rem]:hidden">
        <AppLine width="w-1/2" />
        <AppLine />
        <AppLine />
        <AppLine width="w-1/2" />
      </div>
      <div className="flex min-w-0 flex-col" style={{ gap: '6%' }}>
        <div className="flex items-end" style={{ gap: '5%' }}>
          <span className="aspect-square w-(--art) flex-none rounded-[0.75rem] bg-(--app-block-strong) [--art:28%] @max-[40rem]:[--art:34%]" />
          <div className="flex flex-1 flex-col gap-3">
            <AppLine width="w-4/5" title />
            <AppLine width="w-1/2" />
          </div>
        </div>
        <div className="flex flex-col gap-2.5 @max-[40rem]:hidden">
          {[0, 1, 2, 3].map((track) => (
            <div key={track} className="flex items-center gap-3">
              <span className="size-7 flex-none rounded-[0.375rem] bg-(--app-block)" />
              <AppLine grow />
              <AppLine width="w-10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The per-event decay of a run of wheel deltas if it is a trackpad's inertia rather than fingers on it, or `null`.
 * Inertia shrinks every event by a steady ratio, all one way; fingers, even slowing ones, wobble.
 */
function inertiaDecay(deltas: number[]) {
  if (deltas.length < MOMENTUM_RUN) return null;

  const sizes = deltas.map(Math.abs);
  const ratios = sizes.slice(1).map((size, index) => size / sizes[index]!);
  const sameWay = deltas.every((delta) => Math.sign(delta) === Math.sign(deltas[0]!));
  const steady = Math.max(...ratios) - Math.min(...ratios) < 0.12;
  const decaying = ratios.every((ratio) => ratio >= 0.75 && ratio <= 1) && sizes.at(-1)! < sizes[0]!;
  if (!sameWay || !steady || !decaying || sizes.at(-1)! < MOMENTUM_MIN) return null;

  return ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
}

/**
 * The look a release lands on, one of the two either side of `at`, leaning the way it was heading: it goes on to the
 * look ahead if its momentum would carry it a short way in, or if it was flicked, and only goes back otherwise.
 */
function landing(at: number, predicted: number, heading: number, flicked: boolean) {
  const behind = Math.floor(at);
  const ahead = Math.ceil(at);
  if (behind === ahead || heading === 0) return Math.round(at);

  const [left, entered] = heading > 0 ? [behind, ahead] : [ahead, behind];
  const into = (predicted - left) * heading;
  const target = flicked || into > LAND_AT ? entered : left;

  return Math.min(looks.length - 1, Math.max(0, target));
}

/** Read a 0–1 phase value the story section's scroll script writes. */
function phase(section: HTMLElement | null, name: string) {
  return Number(section?.style.getPropertyValue(`--${name}`) || 0);
}

/**
 * One player for the whole story. Beside the intro the looks are stacked over one shared video, each clipped to its
 * share of the stage by a single wipe position, so a swipe wipes from one look to the next while every look stays in
 * place. Once the reader scrolls past the intro, an unclipped Default skin on the same video takes over to come apart
 * in 3D.
 */
export default function StoryPlayer({ poster }: { poster: string }) {
  const [media, setMedia] = useState<HTMLVideoElement | null>(null);
  const [current, setCurrent] = useState(0);
  const [scrolling, setScrolling] = useState(false);
  const [interacted, setInteracted] = useState(false);
  const [held, setHeld] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [menusOpen, setMenusOpen] = useState(false);
  const [focus, setFocus] = useState<MenuFocus>({ index: rates.indexOf(currentRate) });
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const reflection = useRef<HTMLCanvasElement>(null);
  const lightId = useId();
  /** Where the wipe stands, in looks: 0 shows the first, 1.5 is halfway from the second to the third. */
  const position = useRef(0);
  const glide = useRef(0);
  const lookRadii = useRef<number[]>([]);
  const settleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const calloutRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wasExploded = useRef(false);

  const look = looks[current]!;
  const showLight = !exploded && !look.app;

  /*
   * Draw the wipe at a position. The looks never move; one custom property clips each to its share of the stage, so
   * the looks and the seam always move together, and the frame's radius blends from one look's to the next.
   */
  function paint(value: number) {
    const element = stage.current;
    if (!element) return;

    const from = Math.floor(value);
    const blend = value - from;
    const radii = lookRadii.current;
    const radius = (radii[from] ?? 0) * (1 - blend) + (radii[from + 1] ?? radii[from] ?? 0) * blend;

    position.current = value;
    element.style.setProperty('--wipe', value.toFixed(4));
    root.current?.style.setProperty('--look-radius', `${radius.toFixed(2)}px`);

    // Keep visibility in the same frame as the wipe, even when a glide crosses several looks.
    for (let index = 0; index < element.children.length; index++) {
      element.children[index]!.toggleAttribute('hidden', Math.abs(index - value) >= 1);
    }
  }

  /** Paint the wipe as it moves, keeping the look in view and the mid-swipe chrome in step with it. */
  function draw(value: number) {
    paint(value);
    setCurrent(Math.round(value));
    setScrolling(true);
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setScrolling(false), SETTLE_MS);
  }

  /**
   * Glide the wipe to a look on an ease-out curve. Released at `velocity` (looks per millisecond) toward the look, the
   * curve starts at that speed and only slows, so the release flows straight into the landing, as native scroll
   * snapping does. Reduced motion jumps straight there.
   */
  function glideTo(target: number, velocity = 0) {
    cancelAnimationFrame(glide.current);

    const from = position.current;
    const distance = target - from;

    if (Math.abs(distance) < 0.0001 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(target);
      return;
    }

    // The release's speed along the way to the target; moving away, or from rest, it starts as if from rest.
    const toward = velocity * Math.sign(distance);
    const span = Math.abs(distance);
    let duration = Math.min(GLIDE_MAX_MS, GLIDE_MS * Math.sqrt(span));
    let power = 3;

    if (toward > 0) {
      // (1 - (1 - t)^power) starts at power / duration of the distance per millisecond; match that to the release.
      duration = Math.min(GLIDE_MAX_MS, Math.max(GLIDE_MIN_MS, (2.5 * span) / toward));
      power = Math.min(4, Math.max(1.2, (toward * duration) / span));
    }

    let start = -1;

    const step = (now: number) => {
      if (start < 0) start = now;

      const t = Math.min(1, (now - start) / duration);

      draw(t === 1 ? target : from + distance * (1 - (1 - t) ** power));

      if (t < 1) glide.current = requestAnimationFrame(step);
    };

    glide.current = requestAnimationFrame(step);
  }

  function show(index: number) {
    glideTo(index);
  }

  function choose(index: number) {
    setInteracted(true);
    show(index);
  }

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);

    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!media) return;

    const update = () => setPlaying(!media.paused);

    media.addEventListener('play', update);
    media.addEventListener('pause', update);
    return () => {
      media.removeEventListener('play', update);
      media.removeEventListener('pause', update);
    };
  }, [media]);

  // The poster shows through the canvas until the first play or seek. Copying a tiny frame preserves the
  // colours across the width of the player without reading pixels back.
  useEffect(() => {
    const canvas = reflection.current;
    if (!canvas || !media || !showLight || !onScreen || reducedMotion) return;

    const draw = () => {
      if (media.readyState < media.HAVE_CURRENT_DATA || (playing && document.fullscreenElement)) return;

      canvas.getContext('2d')?.drawImage(media, 0, 0, canvas.width, canvas.height);
    };

    if (media.currentTime || media.played.length) draw();

    // Seeking can replace the poster before the first play.
    if (!playing || !media.requestVideoFrameCallback) {
      const event = playing ? 'timeupdate' : 'seeked';

      media.addEventListener(event, draw);
      return () => media.removeEventListener(event, draw);
    }

    let last = 0;

    const update = (now: number) => {
      if (now - last >= LIGHT_INTERVAL_MS) {
        draw();
        last = now;
      }

      frame = media.requestVideoFrameCallback(update);
    };

    let frame = media.requestVideoFrameCallback(update);

    return () => media.cancelVideoFrameCallback(frame);
  }, [media, playing, showLight, onScreen, reducedMotion]);

  // Each look's own corner radius, which the frame blends between as the wipe moves.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;

    lookRadii.current = [...element.querySelectorAll('.story-look')].map(
      (look) => Number.parseFloat(getComputedStyle(look).borderTopLeftRadius) || 0
    );
    paint(position.current);

    return () => {
      cancelAnimationFrame(glide.current);
      clearTimeout(settleTimer.current);
    };
  }, []);

  /*
   * Every sideways swipe on the hero drives the wipe, over the stage or anywhere around it: trackpad, touch, and a
   * mouse drag on the stage. While the fingers move, the wipe follows them exactly, through as many looks as they go.
   * On release it settles like native scroll snapping: a trackpad's release is its inertia starting, whose speed and
   * decay predict where it would coast to; a drag's is its pointer coming up, at its last speed.
   */
  useEffect(() => {
    const element = stage.current;
    const area = element?.closest<HTMLElement>('[data-story]');
    if (!element || !area) return;

    // The wheel's state: following the fingers, or riding out the inertia of a swipe that has already settled.
    let wheel: 'idle' | 'following' | 'coasting' = 'idle';
    let recent: number[] = [];
    let times: number[] = [];
    let wheelEnd: ReturnType<typeof setTimeout> | undefined;
    let startAt = 0;
    let drag: { id: number; x: number; y: number; swiping: boolean; time: number; velocity: number } | null = null;
    let suppressClick = false;

    const applies = (target: EventTarget | null) => {
      if (!(target instanceof Element) || element.inert) return false;

      const blocked = target.closest('.story-steps, [inert]');

      // The looks not in view are inert, but they are still part of what the swipe moves.
      return (!blocked || element.contains(blocked)) && !target.closest(CONTROL_SELECTOR);
    };

    const begin = () => {
      cancelAnimationFrame(glide.current);
      startAt = position.current;
      setInteracted(true);
    };

    const moveTo = (value: number) => {
      draw(Math.min(looks.length - 1, Math.max(0, value)));
    };

    /** Settle from a release at `velocity` (looks per millisecond) that would coast on by `coast` looks. */
    /** Settle a release at `velocity` (looks per millisecond); with none, it leans the way the swipe went overall. */
    const release = (velocity: number, coast: number) => {
      const at = position.current;
      const heading = velocity ? Math.sign(velocity) : Math.sign(at - startAt);

      glideTo(landing(at, at + coast, heading, Math.abs(velocity) > FLICK_SPEED), velocity);
    };

    const onWheel = (event: WheelEvent) => {
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (wheel === 'idle' && (!sideways || !applies(event.target))) return;

      // Also keeps the browser's back and forward swipe from firing over the hero.
      event.preventDefault();
      clearTimeout(wheelEnd);
      wheelEnd = setTimeout(() => {
        // The fingers lifted without any inertia: settle from rest on the nearer look.
        if (wheel === 'following') release(0, 0);

        wheel = 'idle';
      }, WHEEL_END_MS);

      // Inertia only ever slows the same way. A delta that grows, or turns, is the fingers again, whether a fresh swipe
      // or one taken for released too soon; they take over from the landing.
      const previous = recent.at(-1) ?? 0;
      const grows = Math.abs(event.deltaX) > Math.abs(previous) * 1.15 && Math.abs(event.deltaX) >= MOMENTUM_MIN;
      const turns = event.deltaX !== 0 && Math.sign(event.deltaX) !== Math.sign(previous);

      if (wheel === 'coasting' && sideways && (grows || turns)) wheel = 'idle';

      recent = [...(wheel === 'idle' ? [] : recent), event.deltaX].slice(-MOMENTUM_RUN);
      times = [...(wheel === 'idle' ? [] : times), event.timeStamp].slice(-MOMENTUM_RUN);

      if (wheel === 'coasting') return;

      if (wheel === 'idle') {
        wheel = 'following';
        begin();
      }

      moveTo(position.current + event.deltaX / element.clientWidth);

      const decay = inertiaDecay(recent);
      if (decay === null) return;

      // The fingers have lifted: what the inertia would still travel is a geometric series of its shrinking deltas, and
      // its speed is the last delta over the time between events.
      const delta = recent.at(-1)!;
      const coast = (delta * decay) / (1 - decay) / element.clientWidth;
      const interval = (times.at(-1)! - times[0]!) / (times.length - 1);
      const spacing = Number.isFinite(interval) && interval > 0 ? Math.min(50, Math.max(8, interval)) : FRAME_MS;

      release(delta / spacing / element.clientWidth, coast);
      wheel = 'coasting';
    };

    const onPointerDown = (event: PointerEvent) => {
      if (drag || !event.isPrimary || !applies(event.target)) return;

      // A mouse only drags the stage; elsewhere on the hero it selects text as usual.
      const onStage = event.target instanceof Element && element.contains(event.target);
      if (event.pointerType === 'mouse' && (event.button !== 0 || !onStage)) return;

      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        swiping: false,
        time: event.timeStamp,
        velocity: 0,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== drag?.id) return;

      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;

      if (!drag.swiping) {
        if (Math.hypot(dx, dy) < TOUCH_SLOP) return;

        // A mostly vertical drag is a page scroll; let it go.
        if (Math.abs(dy) >= Math.abs(dx)) {
          drag = null;
          return;
        }

        drag.swiping = true;
        begin();
      }

      const previous = (startAt - position.current) * element.clientWidth;
      const elapsed = Math.max(1, event.timeStamp - drag.time);

      // Smoothed a little, so one uneven pointer event doesn't decide the release.
      drag.velocity = drag.velocity * 0.3 + ((dx - previous) / elapsed) * 0.7;
      drag.time = event.timeStamp;
      moveTo(startAt - dx / element.clientWidth);
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerId !== drag?.id) return;

      if (drag.swiping) {
        // Dragging right moves back through the looks; a pointer held still before release has no speed left.
        const stale = event.timeStamp - drag.time > 100;
        const velocity = stale ? 0 : -drag.velocity / element.clientWidth;

        release(velocity, velocity * DRAG_COAST_MS);
        // The click that ends a mouse drag must not also play or pause the video under it. That click follows this
        // pointerup in the same task; released elsewhere there is none, so the flag must not wait for a later one.
        suppressClick = event.pointerType === 'mouse';
        setTimeout(() => {
          suppressClick = false;
        });
      }

      drag = null;
    };

    const onClick = (event: MouseEvent) => {
      if (!suppressClick) return;

      suppressClick = false;
      event.stopPropagation();
      event.preventDefault();
    };

    area.addEventListener('wheel', onWheel, { passive: false });
    area.addEventListener('pointerdown', onPointerDown);
    area.addEventListener('click', onClick, { capture: true });
    addEventListener('pointermove', onPointerMove);
    addEventListener('pointerup', onPointerEnd);
    addEventListener('pointercancel', onPointerEnd);

    return () => {
      clearTimeout(wheelEnd);
      area.removeEventListener('wheel', onWheel);
      area.removeEventListener('pointerdown', onPointerDown);
      area.removeEventListener('click', onClick, { capture: true });
      removeEventListener('pointermove', onPointerMove);
      removeEventListener('pointerup', onPointerEnd);
      removeEventListener('pointercancel', onPointerEnd);
    };
  }, []);

  // Rotate through the looks until the reader swipes, pausing while they watch, point at, or scroll past the hero.
  useEffect(() => {
    if (interacted || held || playing || !onScreen || reducedMotion || scrolling || exploded) return;

    const timer = setTimeout(() => show((current + 1) % looks.length), DWELL_MS);

    return () => clearTimeout(timer);
  });

  // Behind the breakdown, reset the looks to Default so the reader comes back to where the story starts.
  useEffect(() => {
    if (exploded && !wasExploded.current) {
      const timer = setTimeout(() => {
        cancelAnimationFrame(glide.current);
        draw(0);
      }, RESET_MS);

      wasExploded.current = true;
      return () => clearTimeout(timer);
    }

    wasExploded.current = exploded;
  });

  // While the menus are open, walk keyboard focus through the speeds so the readout has something to announce.
  useEffect(() => {
    if (!menusOpen || reducedMotion) return;

    let step = 0;
    const timer = setInterval(() => {
      const from = FOCUS_PATH[step]!;

      step = (step + 1) % FOCUS_PATH.length;
      const index = FOCUS_PATH[step]!;

      setFocus({ index, key: index > from ? 'down' : 'up' });
    }, FOCUS_MS);

    return () => clearInterval(timer);
  }, [menusOpen, reducedMotion]);

  // Follow the section's scroll phases: hand over to the breakdown, and keep the flat callouts on the parts they name.
  useEffect(() => {
    const element = root.current;
    const section = element?.closest<HTMLElement>('[data-story]') ?? null;

    if (!element) return;

    let frame = 0;
    let visible = false;

    const place = () => {
      frame = visible ? requestAnimationFrame(place) : 0;

      setExploded(phase(section, 'handover') > EXPLODE_AT);
      setMenusOpen(phase(section, 'menus') > 0.5);
      placePopups(element);

      const origin = element.getBoundingClientRect();
      const amounts = {
        // The layer callouts wait until the layers are mostly apart, so they don't pile up while the stack lifts.
        tilt: Math.max(0, phase(section, 'tilt') - 0.6) / 0.4,
        menus: phase(section, 'menus'),
        prompt: phase(section, 'prompt'),
        own: phase(section, 'own'),
      };

      callouts.forEach((spec, index) => {
        const callout = calloutRefs.current[index];
        if (!callout) return;

        const amount = amounts[spec.phase];
        const rect = [...element.querySelectorAll(spec.target)]
          .map((target) => target.getBoundingClientRect())
          .find(({ width }) => width > 0);

        if (!rect || amount <= 0.01) {
          callout.style.opacity = '0';
          return;
        }

        const [x, y] = calloutPoint(rect, spec.side, origin);

        callout.style.opacity = String(amount);
        callout.style.transform = `translate(${x}px, ${y}px)`;
      });
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      setOnScreen(visible);

      if (visible && !frame) frame = requestAnimationFrame(place);
    });

    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      ref={root}
      className="story-player relative mt-3 max-lg:z-1 lg:mt-(--player-top)"
      data-exploded={exploded || undefined}
      data-scrolling={scrolling || undefined}
      data-interacted={interacted || undefined}
    >
      <div
        aria-hidden="true"
        className={clsx(
          'pointer-events-none absolute inset-x-0 top-(--player-height) -z-1 -mt-1 h-26 origin-top transition-opacity duration-300 after:absolute after:inset-0 after:bg-(image:--light-wash) motion-reduce:transition-none lg:h-(--light-height)',
          !showLight && 'opacity-0'
        )}
        style={{
          transform: 'perspective(58cqw) rotateX(40deg)',
          maskImage: 'linear-gradient(#0009 0.25rem, black 0.5rem, #000b 24%, #0008 45%, #0003 70%, transparent)',
        }}
      >
        {/* Blur down the reflection more than across it so the colours stay aligned with the video. */}
        <svg className="absolute size-0" aria-hidden="true">
          <filter id={lightId} primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="0.03 0.28" />
          </filter>
        </svg>
        <canvas
          ref={reflection}
          width={48}
          height={24}
          className="size-full -scale-y-100"
          style={{
            backgroundImage: `url("${poster}")`,
            backgroundSize: '100% 100%',
            filter: `url(#${lightId}) saturate(3) brightness(1.65)`,
            maskImage: 'linear-gradient(to right, transparent, #0008 14%, black 30% 70%, #0008 86%, transparent)',
          }}
        />
      </div>

      {/* Exploded, the frame lets the skin's layers out and tilts them apart in 3D, until they lie flat again. */}
      <div
        className={clsx(
          'story-frame relative isolate aspect-video overflow-hidden rounded-(--frame-radius) bg-faded-black in-data-own:[corner-shape:squircle]',
          'in-data-exploded:isolation-auto in-data-exploded:overflow-visible in-data-exploded:bg-transparent in-data-exploded:shadow-(--frame-shadow) in-data-exploded:transform-(--tilt-transform) in-data-exploded:transition-[border-radius] in-data-exploded:transform-3d in-data-exploded:duration-200 in-data-flat:in-data-exploded:transform-flat'
        )}
      >
        {/* While the layers are lifted, the footage washes out to a grey print. */}
        <div className="absolute inset-0 overflow-hidden rounded-(--frame-radius) not-in-data-flat:opacity-(--bp-media-opacity) not-in-data-flat:filter-(--bp-media-filter) in-data-exploded:outline in-data-exploded:-outline-offset-1 in-data-exploded:outline-(--bp-line) in-data-exploded:transition-[border-radius] in-data-exploded:duration-200 in-data-own:[corner-shape:squircle]">
          <HlsJsVideo
            ref={setMedia}
            className="size-full object-cover [:fullscreen_&]:object-contain"
            src={VJS10_DEMO_VIDEO.hls}
            poster={poster}
            playsInline
            crossOrigin="anonymous"
          >
            <track
              kind="metadata"
              label="thumbnails"
              src={`https://image.mux.com/${VJS10_DEMO_VIDEO.id}/storyboard.vtt`}
              default
            />
          </HlsJsVideo>
        </div>

        <div
          ref={stage}
          className="story-looks absolute inset-0 cursor-grab touch-pan-y touch-pinch-zoom overflow-clip transition-[visibility] duration-0 select-none [--wipe:0] active:cursor-grabbing in-data-exploded:invisible in-data-exploded:delay-300"
          inert={exploded}
          onPointerEnter={(event) => event.pointerType === 'mouse' && setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          {looks.map(({ name, Skin, app, Player: LookPlayer, SharedMedia: LookMedia }, index) => (
            <div
              key={name}
              // Move the window and offset the skin to keep it over the video. Clipping with overflow
              // lets the controls blur the shared video behind the window.
              className="story-page before:bg-manila-light absolute inset-0 overflow-clip before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:z-60 before:w-0.5 before:opacity-0 before:shadow-(--seam-shadow) before:transition-opacity before:duration-200 in-data-scrolling:before:opacity-(--after-wipe)"
              data-look={name.toLowerCase()}
              // Only Default is visible before hydration. From then on paint() owns the wipe.
              hidden={index !== 0}
              inert={index !== current}
              aria-hidden={index !== current || undefined}
              // SAFETY: React's CSSProperties omits CSS custom properties; --index is this page's position.
              style={
                {
                  '--index': index,
                  '--page-x': 'calc((var(--index) - var(--wipe)) * 100%)',
                  transform: 'translateX(var(--page-x))',
                  '--after-wipe': 'clamp(0, calc((var(--index) - var(--wipe)) * 1000), 1)',
                  '--before-wipe': 'clamp(0, calc((var(--wipe) - var(--index)) * 1000), 1)',
                } as CSSProperties
              }
            >
              {/* The app is dark whatever the site's theme, so the audio skin takes its dark colours too. */}
              <div
                className={clsx('absolute inset-0', app && 'scheme-dark')}
                style={{ transform: 'translateX(calc(-1 * var(--page-x)))' }}
              >
                {app && <AppSkeleton />}
                <LookPlayer>
                  <LookMedia media={media} lockControls={scrolling} />
                  {/* The shared video supplies the poster. Empty skin images can draw a broken-image border. */}
                  <Skin className="story-look [&_.media-poster-image:not([src],[srcset])]:invisible" />
                </LookPlayer>
              </div>
              <span className={clsx(PAGE_NAME, 'left-3.5 in-data-scrolling:opacity-(--after-wipe)')} aria-hidden="true">
                {name}
              </span>
              <span
                className={clsx(PAGE_NAME, 'right-3.5 in-data-scrolling:opacity-(--before-wipe)')}
                aria-hidden="true"
              >
                {name}
              </span>
            </div>
          ))}
        </div>

        {exploded && (
          <Player>
            <SharedMedia media={media} lockControls />
            <VideoSkin className="story-skin">
              {layers.map((name, index) => (
                // A point for each layer's callout, lifted with the layer it names.
                <span
                  key={name}
                  className="pointer-events-none absolute top-1/2 left-0 size-px"
                  data-layer={index}
                  style={{ transform: `translateZ(calc(var(--tilt) * var(--layer-gap) * ${index}))` }}
                />
              ))}
              <PopupCopies focus={focus.index} />
            </VideoSkin>
          </Player>
        )}
      </div>

      <div
        className="mt-4 flex touch-pan-y touch-pinch-zoom flex-wrap items-center justify-between gap-x-6 gap-y-3"
        // The caption row fades away as the player leaves the hero.
        style={{ opacity: 'clamp(0, 1 - var(--handover) * 3, 1)' }}
        inert={exploded}
      >
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1" aria-live="polite">
          <span className="font-display text-p5 tracking-wide uppercase opacity-75">{look.kind}</span>
          <span className="font-display text-p3 font-bold uppercase">{look.name}</span>
          <span className="text-p3">{look.note}</span>
        </div>

        <div className="flex items-center gap-4">
          {/* Room on the left for the hand to drag within the hint. */}
          <p
            className="inline-flex items-center gap-1.5 pl-5 opacity-90"
            style={{ fontSize: '0.8125rem' }}
            aria-hidden="true"
          >
            {/* A hand that presses, drags sideways, and lifts, until the reader has swiped or picked a look. */}
            <HandTapIcon className="story-hint-icon h-4.5 w-auto flex-none origin-bottom" />
            Swipe to change skin
          </p>
          <div className="flex items-center" role="group" aria-label="Player looks">
            {looks.map(({ name, kind }, index) => (
              <button
                key={name}
                type="button"
                className="focus-visible:outline-orange grid h-6 w-5 cursor-pointer place-items-center before:size-1.5 before:rounded-full before:bg-current before:opacity-25 before:[transition:width_300ms_cubic-bezier(0.32,0.72,0,1),opacity_200ms_ease] hover:not-aria-pressed:before:opacity-60 focus-visible:rounded-[0.375rem] focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:before:w-4 aria-pressed:before:opacity-100"
                aria-label={`${name} ${kind.toLowerCase()}`}
                aria-pressed={current === index}
                data-ph-capture-attribute-cta={`hero-look-${name.toLowerCase()}`}
                onClick={() => choose(index)}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="pointer-events-none absolute inset-0 z-4" aria-hidden="true">
        {callouts.map((spec, index) => (
          <Callout
            key={`${spec.phase} ${spec.target}`}
            ref={(element) => {
              calloutRefs.current[index] = element;
            }}
            side={spec.side}
            className={clsx(
              'opacity-0 will-change-transform',
              // Narrow screens have no room beside the player, and below 90rem the layer callouts would cover the text.
              (spec.side === 'left' || spec.side === 'right' || spec.live === 'keys') && 'max-lg:hidden',
              spec.phase === 'tilt' && 'max-[90rem]:hidden'
            )}
          >
            {spec.name && <CalloutTitle>{spec.name}</CalloutTitle>}
            {spec.tag && <code className={CODE}>{spec.tag}</code>}
            {spec.live === 'readout' && (
              <span className="story-callout-readout" style={READOUT}>
                “{readout(focus.index)}”
              </span>
            )}
            {spec.say && <span style={READOUT}>“{spec.say}”</span>}
            {spec.steps && (
              <span className="mt-1.5 grid gap-0.75 border-t border-current/18 pt-1.75">
                {spec.steps.map(({ verb, path }, step) => (
                  <span
                    key={path}
                    className="flex items-baseline gap-2"
                    // Each step fades in over its own third of `--agent`, the line before the restyle lands.
                    // SAFETY: React's CSSProperties omits CSS custom properties; `--shown` runs 0–1 as the step arrives.
                    style={
                      {
                        '--shown': `clamp(0, calc((var(--agent) * 3 - ${step}) * 2), 1)`,
                        opacity: 'var(--shown)',
                        translate: '0 calc((1 - var(--shown)) * 0.25rem)',
                      } as CSSProperties
                    }
                  >
                    <span className="font-display text-p5 text-orange min-w-6 tracking-wide uppercase">{verb}</span>
                    <code className={CODE}>{path}</code>
                  </span>
                ))}
              </span>
            )}
            {spec.live === 'keys' && (
              <span className="story-callout-keys flex gap-1">
                {(['up', 'down'] as const).map((key) => (
                  <kbd
                    key={key}
                    className="text-p4 data-pressed:bg-orange data-pressed:text-faded-black grid size-6 place-items-center rounded-sm font-mono opacity-55 inset-ring inset-ring-current/35 transition-[background-color,color,opacity] duration-150 data-pressed:opacity-100 data-pressed:inset-ring-0"
                    data-pressed={focus.key === key || undefined}
                  >
                    {key === 'up' ? '↑' : '↓'}
                  </kbd>
                ))}
              </span>
            )}
          </Callout>
        ))}
      </div>
    </div>
  );
}
