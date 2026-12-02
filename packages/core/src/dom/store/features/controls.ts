import type { MediaControlsState } from '@videojs/media';
import { isMediaPauseCapable, isMediaRemotePlaybackCapable, getRegisteredMedia } from '@videojs/media';
import { isPointInElement, listen } from '@videojs/utils/dom';
import { clamp } from '@videojs/utils/number';
import { isNil, isNull, isString } from '@videojs/utils/predicate';

import { definePlayerFeature } from '../../feature';
import { findGestureCoordinator } from '../../gesture/coordinator';
import type { PlayerFeatureConfig } from '../../player';
import { isRemotePlaybackConnected, isRemotePlaybackConnecting } from '../../presentation/remote-playback';

const DEFAULT_IDLE_DELAY = 2000;
const MIN_IDLE_DELAY = 500;
/** `setTimeout` fires at once for a delay above a signed 32-bit integer. */
const MAX_IDLE_DELAY = 2 ** 31 - 1;
const DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;
const TAP_THRESHOLD = 250;
const TOUCH_SETTLE_DELAY = 500;
/** How long after a control releases pointer capture a `mouseleave` inside the container is treated as spurious. */
const CAPTURE_RELEASE_DELAY = 100;
/** The skin's switch for showing the controls before playback starts; `hidden` unless set to `visible`. */
const BEFORE_START_PROPERTY = '--media-controls-before-start';

type RequestControlsLock = MediaControlsState['requestControlsLock'];
type ToggleControls = MediaControlsState['toggleControls'];
type SetControls = NonNullable<MediaControlsState['setControls']>;

interface ControlsDelegates {
  requestControlsLock: RequestControlsLock;
  toggleControls: ToggleControls;
  setControls: SetControls;
  restartIdle(): void;
}

interface ControlsActions extends ControlsDelegates {
  setDelegates(delegates: ControlsDelegates): void;
  reset(): void;
}

const controlsActionsByRequest = new WeakMap<RequestControlsLock, ControlsActions>();

const IDLE_DELAY = Symbol('@videojs/idle-delay');
const SET_IDLE_DELAY = Symbol('@videojs/set-idle-delay');

interface ControlsSourceState extends MediaControlsState {
  [IDLE_DELAY]: number;
  [SET_IDLE_DELAY](value: number | string | null | undefined): void;
}

function resolveIdleDelay(value: number | string | null | undefined): number {
  const input = isString(value) ? value.trim() : value;
  if (isNil(input) || input === '') return DEFAULT_IDLE_DELAY;

  const delay = isString(input) ? (DECIMAL_PATTERN.test(input) ? Number(input) : Number.NaN) : input;

  if (!Number.isFinite(delay) || delay <= 0) {
    if (__DEV__) console.warn(`[vjs] Invalid idle delay "${value}"; using the default of ${DEFAULT_IDLE_DELAY} ms.`);

    return DEFAULT_IDLE_DELAY;
  }

  if (__DEV__ && delay < MIN_IDLE_DELAY) {
    console.warn(
      `[vjs] Idle delay ${delay} is below the minimum; using ${MIN_IDLE_DELAY} ms. The unit is milliseconds.`
    );
  }

  return clamp(delay, MIN_IDLE_DELAY, MAX_IDLE_DELAY);
}

export const controlsFeature = definePlayerFeature({
  name: 'controls',
  config: {
    /**
     * Milliseconds of user inactivity before the controls hide during playback. HTML takes a number, such as
     * `idle-delay="5000"`. Missing, empty, or invalid input restores the default of `2000`, and a delay under `500`
     * becomes `500`. A change restarts a running idle timer.
     */
    idleDelay: {
      action: SET_IDLE_DELAY,
      state: IDLE_DELAY,
    },
  } satisfies PlayerFeatureConfig<ControlsSourceState>,
  state: ({ get, set }): ControlsSourceState => {
    const isHidden = () => get().controls === false;

    // Fallbacks before attach: no idle timer, just state.
    const fallbacks: ControlsDelegates = {
      requestControlsLock() {
        set({ controlsVisible: !isHidden() });
        return () => {};
      },
      toggleControls(forceShow) {
        const next = forceShow ?? !get().userActive;
        const visible = next && !isHidden();

        set({ userActive: next, controlsVisible: visible });
        return visible;
      },
      setControls(controls) {
        set({ controls, controlsVisible: controls !== false });
      },
      restartIdle() {},
    };
    const actions = createControlsActions(fallbacks);

    controlsActionsByRequest.set(actions.requestControlsLock, actions);

    return {
      [IDLE_DELAY]: DEFAULT_IDLE_DELAY,
      [SET_IDLE_DELAY]: (value) => {
        set({ [IDLE_DELAY]: resolveIdleDelay(value) });
        actions.restartIdle();
      },
      userActive: true,
      controlsVisible: true,
      controls: undefined,
      // Matches the skins' default until the player attaches and reads the container.
      controlsHiddenBeforeStart: true,
      requestControlsLock: actions.requestControlsLock,
      toggleControls: actions.toggleControls,
      setControls: actions.setControls,
    };
  },

  attach({ target, signal, get, set }) {
    const { media, container } = target;

    if (!isMediaPauseCapable(media) || isNull(container)) {
      if (__DEV__ && isNull(container)) {
        console.warn('[vjs] controlsFeature requires a container element for activity tracking.');
      }

      return;
    }

    // Idle timer
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let controlsLockCount = 0;

    const isHidden = () => get().controls === false;

    const computeVisible = (userActive: boolean): boolean => {
      if (isHidden()) return false;

      return (
        controlsLockCount > 0 ||
        userActive ||
        media.paused ||
        isRemotePlaybackConnected(media) ||
        isRemotePlaybackConnecting(media)
      );
    };

    // `controls: true` overrides the skin's `--media-controls-before-start` inline, restoring any inline value it replaced.
    const host = container;
    const containerStyle = host.style;
    const inlineBeforeStart = containerStyle.getPropertyValue(BEFORE_START_PROPERTY);

    function applyBeforeStart(controls: boolean | undefined) {
      if (controls === true) {
        containerStyle.setProperty(BEFORE_START_PROPERTY, 'visible');
      } else if (inlineBeforeStart) {
        containerStyle.setProperty(BEFORE_START_PROPERTY, inlineBeforeStart);
      } else {
        containerStyle.removeProperty(BEFORE_START_PROPERTY);
      }
    }

    // Custom properties inherit, so the container's computed value is what the controls inside it see.
    function readHiddenBeforeStart() {
      const value = getComputedStyle(host).getPropertyValue(BEFORE_START_PROPERTY).trim();
      const hidden = value !== 'visible';

      if (get().controlsHiddenBeforeStart !== hidden) set({ controlsHiddenBeforeStart: hidden });
    }

    function clearIdle() {
      clearTimeout(idleTimer);
      idleTimer = undefined;
    }

    function scheduleIdle() {
      clearIdle();

      if (controlsLockCount > 0) return;

      idleTimer = setTimeout(setInactive, get()[IDLE_DELAY]);
    }

    function setActive() {
      if (!get().userActive) {
        set({ userActive: true, controlsVisible: !isHidden() });
      }

      scheduleIdle();
    }

    function setInactive() {
      clearIdle();
      set({ userActive: false, controlsVisible: computeVisible(false) });
    }

    function requestControlsLock(): () => void {
      controlsLockCount++;
      clearIdle();

      if (!get().controlsVisible && !isHidden()) {
        set({ controlsVisible: true });
      }

      let released = false;

      return () => {
        if (released || signal.aborted) return;

        released = true;
        controlsLockCount--;

        if (controlsLockCount === 0) {
          // Give the user a full activity window after the interaction ends.
          setActive();
        }
      };
    }

    function toggleControls(forceShow?: boolean): boolean {
      if (forceShow ?? !get().controlsVisible) {
        setActive();
      } else {
        setInactive();
      }

      return get().controlsVisible;
    }

    function setControls(controls: boolean | undefined): void {
      set({ controls });
      applyBeforeStart(controls);

      if (controls === false) {
        clearIdle();
        set({ controlsVisible: false });
        return;
      }

      // Choosing to show the controls shows them now, for a full activity window.
      set({ userActive: true, controlsVisible: true });
      scheduleIdle();
    }

    function restartIdle() {
      if (idleTimer !== undefined) scheduleIdle();
    }

    const actions = controlsActionsByRequest.get(get().requestControlsLock)!;

    actions.setDelegates({ requestControlsLock, toggleControls, setControls, restartIdle });

    applyBeforeStart(get().controls);
    readHiddenBeforeStart();

    if (isHidden()) set({ controlsVisible: false });

    // Touch tap-to-toggle.
    //
    // When the skin registers `tap action="toggleControls"` alongside
    // `doubletap` gestures, the tap recognizer defers its callback by 200 ms
    // (doubletap window) and re-reads live state at fire time. Any synthetic
    // event that flips visibility during that window inverts the toggle —
    // Android first-tap flash. The guards below short-circuit such events
    // inside a touch interaction.
    //
    // `lastTouchAt` is recorded on pointerdown as well as pointerup: the
    // container's own pointerup listener calls this.focus() synchronously
    // before ours runs, firing focusin while lastTouchAt would otherwise
    // still be 0.
    let pointerDownTime = 0;
    let lastTouchAt = 0;

    const isRecentTouch = () => lastTouchAt > 0 && Date.now() - lastTouchAt < TOUCH_SETTLE_DELAY;

    let lastCaptureReleaseAt = 0;
    const isRecentCaptureRelease = () =>
      lastCaptureReleaseAt > 0 && Date.now() - lastCaptureReleaseAt < CAPTURE_RELEASE_DELAY;

    function onPointerDown(event: PointerEvent) {
      pointerDownTime = Date.now();

      if (event.pointerType === 'touch') {
        lastTouchAt = pointerDownTime;
      }
    }

    function onPointerUp(event: PointerEvent) {
      if (event.pointerType === 'touch') {
        lastTouchAt = Date.now();
      }

      if (event.pointerType === 'touch' && Date.now() - pointerDownTime < TAP_THRESHOLD) {
        // A claimed tap belongs to the gesture layer, which owns the toggle — nothing
        // to do here. An unclaimed tap (e.g. on a control button the coordinator
        // ignores) falls through and resets the idle timer below; without that,
        // repeatedly tapping a control lets the controls auto-hide mid-interaction.
        const coordinator = findGestureCoordinator(container as HTMLElement);
        if (coordinator?.claimsTap(event, 'toggleControls')) return;

        // Inline touch tap-to-toggle for standalone use (no gestures). `media` may be the player's facade, which is
        // never the event target.
        const isMediaOrContainer = [getRegisteredMedia(media), container].includes(event.target as HTMLElement);

        if (get().controlsVisible && isMediaOrContainer) {
          setInactive();
        } else {
          setActive();
        }
      } else {
        setActive();
      }
    }

    // Recompute visibility when playback state changes.
    const onPlaybackChange = () => {
      const { userActive } = get();

      set({ controlsVisible: computeVisible(userActive) });

      // When playback starts, schedule idle if user is active.
      if (!media.paused && userActive) {
        scheduleIdle();
      }
    };

    function onPointerMove(event: PointerEvent): void {
      // On touch, don't flip visibility mid-gesture — just keep the idle timer alive.
      if (event.pointerType === 'touch') {
        if (get().userActive) scheduleIdle();

        return;
      }

      setActive();
    }

    // Container event listeners
    // Capture runs before the context menu opens, so its Show controls item reads the skin's current setting.
    listen(container, 'contextmenu', readHiddenBeforeStart, { signal, capture: true });
    listen(container, 'pointermove', onPointerMove, { signal });
    listen(container, 'pointerdown', onPointerDown, { signal });
    listen(container, 'pointerup', onPointerUp, { signal });
    listen(
      container,
      'lostpointercapture',
      () => {
        lastCaptureReleaseAt = Date.now();
      },
      { signal }
    );
    listen(container, 'keydown', setActive, { signal });
    listen(container, 'keyup', setActive, { signal });
    listen(
      container,
      'focusin',
      () => {
        // Ignore focusin from the container's own pointerup focus grab.
        if (isRecentTouch()) return;

        setActive();
      },
      { signal }
    );
    // On touch devices pointerleave would fire after a pointerup event which hides the controls.
    // https://w3c.github.io/pointerevents/#dfn-pointerup
    listen(
      container,
      'mouseleave',
      (event: Event) => {
        // Ignore synthetic mouseleave that Android Chrome dispatches after touchend.
        if (isRecentTouch()) return;

        // Safari 16 dispatches mouseleave right after a control releases pointer capture, such as after a click on the
        // time slider, with the pointer still inside. Only that case is ignored: a pointer leaving the window can also
        // report a last position inside the container.
        if (isRecentCaptureRelease() && event instanceof MouseEvent && isPointInElement(container, event)) return;

        setInactive();
      },
      { signal }
    );

    // Media event listeners for playback state changes.
    listen(media, 'play', onPlaybackChange, { signal });
    listen(media, 'pause', onPlaybackChange, { signal });
    listen(media, 'ended', onPlaybackChange, { signal });

    // Recompute visibility when cast state changes.
    if (isMediaRemotePlaybackCapable(media)) {
      const onCastChange = () => {
        const { userActive } = get();

        set({ controlsVisible: computeVisible(userActive) });
      };

      listen(media.remote, 'connect', onCastChange, { signal });
      listen(media.remote, 'connecting', onCastChange, { signal });
      listen(media.remote, 'disconnect', onCastChange, { signal });
    }

    // Restore fallback behavior on detach. Active lock tokens transfer to the
    // fallback and will transfer again if the store is reattached.
    signal.addEventListener(
      'abort',
      () => {
        actions.reset();
        controlsLockCount = 0;
        clearIdle();
        applyBeforeStart(undefined);
      },
      { once: true }
    );

    // Always schedule idle initially. When paused, userActive will go false
    // but controlsVisible stays true (because paused keeps controls visible).
    scheduleIdle();
  },
});

function createControlsActions(fallbacks: ControlsDelegates): ControlsActions {
  let delegates = fallbacks;
  const locks = new Set<{ release: () => void }>();

  const requestControlsLock = () => {
    const lock = { release: delegates.requestControlsLock() };
    let released = false;

    locks.add(lock);

    return () => {
      if (released) return;

      released = true;
      locks.delete(lock);
      lock.release();
    };
  };

  const actions: ControlsActions = {
    requestControlsLock,
    toggleControls: (forceShow) => delegates.toggleControls(forceShow),
    setControls: (controls) => delegates.setControls(controls),
    restartIdle: () => delegates.restartIdle(),
    setDelegates(next) {
      const previous = delegates;

      delegates = next;

      if (next.requestControlsLock !== previous.requestControlsLock) {
        for (const lock of locks) {
          lock.release();
          lock.release = next.requestControlsLock();
        }
      }
    },
    reset() {
      actions.setDelegates(fallbacks);
    },
  };

  return actions;
}
